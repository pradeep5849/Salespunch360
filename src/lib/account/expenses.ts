import {
  expenseSummarySql,
  expenseSummaryResult,
  type ExpenseSummaryScope,
  type ExpenseSummaryRow,
} from "./expense-summary";
import { nextRecurringDueDate } from "./recurrence";
import {
  indiaDateText,
  parseIndiaBusinessDate,
} from "@/lib/follow-up-tasks/date";
import { expenseCapabilities } from "./expense-capabilities";
import { createHash } from "node:crypto";
import { retrySerializable } from "./transaction-retry";
import { billedItemSchema, expenseTotals } from "./expense-totals";
import {
  ACCOUNT_ROLE_PERMISSIONS,
  type Permission,
} from "@/lib/auth/permissions";
import { attachmentDisplayName } from "./attachment-name";
import { randomUUID } from "node:crypto";
import {
  ExpenseCategoryScope,
  ExpenseTransactionStatus,
  ExpenseTransactionType,
  Prisma,
  type ExpenseTransaction,
  RecurringFrequency,
} from "@prisma/client";
import { z } from "zod";
import { db } from "@/lib/db";
import {
  AuthorizationError,
  requirePermission,
  requirePermissionForMutation,
} from "@/lib/auth/authorization";
import { requireAccountModules } from "./modules";
import {
  authorizedProjectBranchIds,
  projectRecordScope,
  type ProjectActor,
} from "./projects";
import { allocateDocumentNumberInTx } from "./numbering";
import { postJournalInTx, reverseJournalInTx } from "@/lib/accounting/service";
import { privateStorage } from "@/lib/storage";

const D = Prisma.Decimal,
  Z = new D(0),
  money = z.string().regex(/^\d{1,16}(\.\d{1,2})?$/);
export function expensePosting(input: {
  type: "PROJECT_EXPENSE" | "OFFICE_EXPENSE" | "OTHER_INCOME" | "REIMBURSEMENT";
  taxable: Prisma.Decimal;
  taxRate: Prisma.Decimal;
  categoryLedgerId: string;
  inputTaxLedgerId: string;
  destinationLedgerId: string;
}) {
  if (input.taxable.lte(0) || input.taxRate.lt(0))
    throw new Error("INVALID_EXPENSE_AMOUNT");
  if (input.type === "OTHER_INCOME" && input.taxRate.gt(0))
    throw new Error("OTHER_INCOME_TAX_REQUIRES_A12");
  const tax = input.taxable.mul(input.taxRate).div(100).toDecimalPlaces(2),
    total = input.taxable.add(tax);
  return input.type === "OTHER_INCOME"
    ? {
        total,
        lines: [
          {
            ledgerAccountId: input.destinationLedgerId,
            debit: total,
            credit: Z,
          },
          { ledgerAccountId: input.categoryLedgerId, debit: Z, credit: total },
        ],
      }
    : {
        total,
        lines: [
          {
            ledgerAccountId: input.categoryLedgerId,
            debit: input.taxable,
            credit: Z,
          },
          ...(tax.gt(0)
            ? [
                {
                  ledgerAccountId: input.inputTaxLedgerId,
                  debit: tax,
                  credit: Z,
                },
              ]
            : []),
          {
            ledgerAccountId: input.destinationLedgerId,
            debit: Z,
            credit: total,
          },
        ],
      };
}
export const requiresExpenseApproval = (
  total: Prisma.Decimal,
  required: boolean,
  threshold: Prisma.Decimal,
) => required && total.gt(threshold);
async function approvalRequired(
  tx: Prisma.TransactionClient,
  companyId: string,
  total: Prisma.Decimal,
) {
  const settings = await tx.accountSettings.findUnique({
    where: { companyId },
  });
  return requiresExpenseApproval(
    total,
    settings?.expenseApprovalRequired ?? false,
    settings?.expenseApprovalThreshold ?? Z,
  );
}
export const recurringOccurrenceKey = (templateId: string, due: Date) =>
  `${templateId}:${due.toISOString().slice(0, 10)}`;
type Actor = ProjectActor;
async function actor(
  permission:
    | "ACCOUNT_EXPENSE_VIEW"
    | "ACCOUNT_EXPENSE_ENTRY"
    | "ACCOUNT_EXPENSE_APPROVE",
  mutation = false,
) {
  const a = (
    mutation
      ? await requirePermissionForMutation(permission)
      : await requirePermission(permission)
  ) as Actor;
  await requireAccountModules(a, "EXPENSES");
  return a;
}
async function assertExpenseAccess(
  a: Actor,
  permission: Permission = "ACCOUNT_EXPENSE_VIEW",
) {
  if (
    !a.companyId ||
    !a.accountRole ||
    !ACCOUNT_ROLE_PERMISSIONS[a.accountRole]?.includes(permission)
  )
    throw new AuthorizationError();
  await requireAccountModules(a, "EXPENSES");
  if (a.accountRole === "PROJECT_MANAGER")
    await requireAccountModules(a, "PROJECTS");
}
const branchOk = (a: Actor, id: string) =>
  a.branchAccessScope !== "SELECTED_BRANCHES" || a.branchIds?.includes(id);
export async function expenseRecordScope(
  a: Actor,
): Promise<Prisma.ExpenseTransactionWhereInput> {
  await assertExpenseAccess(a);
  const branchIds = await authorizedProjectBranchIds(a);
  const branchScope =
    a.branchAccessScope === "SELECTED_BRANCHES"
      ? { branchId: { in: branchIds } }
      : {};
  if (a.accountRole !== "PROJECT_MANAGER")
    return { companyId: a.companyId, ...branchScope };
  const projects = await db.project.findMany({
    where: projectRecordScope(a, branchIds),
    select: { id: true },
  });
  return {
    companyId: a.companyId,
    type: { in: ["PROJECT_EXPENSE", "REIMBURSEMENT"] },
    projectId: { in: projects.map((project) => project.id) },
  };
}
async function scopedExpense(
  a: Actor,
  id: string,
  status?: ExpenseTransactionStatus,
) {
  const row = await db.expenseTransaction.findFirst({
    where: {
      id,
      ...(await expenseRecordScope(a)),
      ...(status ? { status } : {}),
    },
  });
  if (!row) throw new AuthorizationError();
  return row;
}
async function audit(
  tx: Prisma.TransactionClient,
  a: Actor,
  eventType: string,
  entityType: string,
  entityId: string,
  metadata?: Prisma.InputJsonValue,
) {
  await tx.accountOperationalAudit.create({
    data: {
      companyId: a.companyId,
      actorUserId: a.id,
      eventType,
      entityType,
      entityId,
      metadata,
    },
  });
}
const categoryInput = z
  .object({
    name: z.string().trim().min(1).max(160),
    scope: z.nativeEnum(ExpenseCategoryScope),
    defaultLedgerAccountId: z.string().guid(),
    incomeLedgerAccountId: z.string().guid().nullable().optional(),
  })
  .strict();
export function categoryPostingLedger(
  category: {
    scope: ExpenseCategoryScope;
    defaultLedgerAccountId: string;
    incomeLedgerAccountId?: string | null;
  },
  income: boolean,
) {
  if (![income ? "INCOME" : "EXPENSE", "BOTH"].includes(category.scope))
    throw new Error("EXPENSE_CATEGORY_CLASS_MISMATCH");
  const id =
    income && category.scope === "BOTH"
      ? category.incomeLedgerAccountId
      : category.defaultLedgerAccountId;
  if (!id) throw new Error("CATEGORY_INCOME_LEDGER_REQUIRED");
  return id;
}
async function lockCategory(tx: Prisma.TransactionClient, companyId: string) {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${companyId + ":expense-category"}))`;
}
export async function saveExpenseCategoryForActor(
  a: Actor,
  raw: unknown,
  id?: string,
) {
  await assertExpenseAccess(a, "ACCOUNT_EXPENSE_APPROVE");
  if (a.accountRole !== "ACCOUNT_ADMIN") throw new AuthorizationError();
  const d = categoryInput.parse(raw);
  return db.$transaction(async (tx) => {
    await lockCategory(tx, a.companyId);
    if (
      await tx.expenseCategory.findFirst({
        where: {
          companyId: a.companyId,
          name: d.name,
          ...(id ? { id: { not: id } } : {}),
        },
        select: { id: true },
      })
    )
      throw new Error("EXPENSE_CATEGORY_NAME_EXISTS");
    const ledger = await tx.ledgerAccount.findFirst({
      where: {
        id: d.defaultLedgerAccountId,
        companyId: a.companyId,
        isActive: true,
        allowPosting: true,
        accountClass: d.scope === "INCOME" ? "INCOME" : "EXPENSE",
      },
    });
    if (!ledger) throw new Error("INVALID_CATEGORY_LEDGER");
    if (
      d.scope === "BOTH" &&
      (!d.incomeLedgerAccountId ||
        !(await tx.ledgerAccount.findFirst({
          where: {
            id: d.incomeLedgerAccountId,
            companyId: a.companyId,
            isActive: true,
            allowPosting: true,
            accountClass: "INCOME",
          },
        })))
    )
      throw new Error("CATEGORY_INCOME_LEDGER_REQUIRED");
    const data = {
      ...d,
      incomeLedgerAccountId:
        d.scope === "BOTH" ? d.incomeLedgerAccountId : null,
    };
    if (id) {
      const previous = await tx.expenseCategory.findFirst({
        where: { id, companyId: a.companyId },
      });
      if (!previous) throw new AuthorizationError();
      const count = await tx.expenseCategory.updateMany({
        where: { id, companyId: a.companyId },
        data,
      });
      if (count.count !== 1) throw new AuthorizationError();
      await audit(tx, a, "EXPENSE_CATEGORY_UPDATED", "EXPENSE_CATEGORY", id, {
        before: {
          name: previous.name,
          scope: previous.scope,
          defaultLedgerAccountId: previous.defaultLedgerAccountId,
          incomeLedgerAccountId: previous.incomeLedgerAccountId,
          isActive: previous.isActive,
        },
        after: data,
      });
      return tx.expenseCategory.findFirst({
        where: { id, companyId: a.companyId },
      });
    }
    const row = await tx.expenseCategory.create({
      data: { ...data, companyId: a.companyId },
    });
    await audit(tx, a, "EXPENSE_CATEGORY_CREATED", "EXPENSE_CATEGORY", row.id, {
      before: null,
      after: { ...data, isActive: true },
    });
    return row;
  });
}
export async function deactivateExpenseCategoryForActor(a: Actor, id: string) {
  await assertExpenseAccess(a, "ACCOUNT_EXPENSE_APPROVE");
  if (a.accountRole !== "ACCOUNT_ADMIN") throw new AuthorizationError();
  return db.$transaction(async (tx) => {
    await lockCategory(tx, a.companyId);
    const previous = await tx.expenseCategory.findFirst({
      where: { id, companyId: a.companyId },
    });
    if (!previous) throw new AuthorizationError();
    const changed = await tx.expenseCategory.updateMany({
      where: { id, companyId: a.companyId },
      data: { isActive: false },
    });
    if (changed.count !== 1) throw new AuthorizationError();
    await audit(tx, a, "EXPENSE_CATEGORY_DEACTIVATED", "EXPENSE_CATEGORY", id);
  });
}

export async function saveExpenseCategory(raw: unknown, id?: string) {
  return saveExpenseCategoryForActor(
    await actor("ACCOUNT_EXPENSE_APPROVE", true),
    raw,
    id,
  );
}
export async function deactivateExpenseCategory(id: string) {
  return deactivateExpenseCategoryForActor(
    await actor("ACCOUNT_EXPENSE_APPROVE", true),
    id,
  );
}
const optionalUuid = z.preprocess(
  (v) => (v === "" ? undefined : v),
  z.string().guid().optional(),
);
const expenseInput = z
  .object({
    branchId: z.string().guid(),
    projectId: optionalUuid,
    categoryId: z.string().guid(),
    type: z.nativeEnum(ExpenseTransactionType),
    transactionDate: z.coerce.date(),
    taxableAmount: money,
    requestKey: z.string().guid().optional(),
    billedItems: z.array(billedItemSchema).max(200).optional(),
    additionalCharges: money.prefault("0"),
    roundOffEnabled: z.boolean().prefault(false),
    taxRate: money
      .refine((v) => new D(v).lte(100), "Rate cannot exceed 100%")
      .prefault("0"),
    cessRate: money
      .refine((v) => new D(v).lte(100), "Rate cannot exceed 100%")
      .prefault("0"),
    taxMode: z.enum(["EXCLUSIVE", "INCLUSIVE"]).prefault("EXCLUSIVE"),
    stateOfSupplyCode: z.preprocess(
      (v) => (v === "" ? undefined : v),
      z
        .string()
        .regex(/^\d{2}$/)
        .optional(),
    ),
    taxCreditTreatment: z
      .enum(["ELIGIBLE", "INELIGIBLE", "BLOCKED"])
      .prefault("ELIGIBLE"),
    moneyAccountId: optionalUuid,
    employeeReimbursementId: optionalUuid,
    reference: z.string().max(160).optional(),
    notes: z.string().max(5000).optional(),
    recordAsPaid: z.boolean().prefault(false),
  })
  .strict();
async function validateExpenseRelations(
  a: Actor,
  d: z.infer<typeof expenseInput>,
  client: Prisma.TransactionClient | typeof db = db,
) {
  if (
    !branchOk(a, d.branchId) ||
    !(await client.branch.findFirst({
      where: { id: d.branchId, companyId: a.companyId, isActive: true },
    }))
  )
    throw new Error("INVALID_BRANCH");
  const category = await client.expenseCategory.findFirst({
    where: { id: d.categoryId, companyId: a.companyId, isActive: true },
  });
  if (!category) throw new Error("INVALID_EXPENSE_CATEGORY");
  if (
    a.accountRole === "PROJECT_MANAGER" &&
    !["PROJECT_EXPENSE", "REIMBURSEMENT"].includes(d.type)
  )
    throw new AuthorizationError();
  if (
    d.type === "OTHER_INCOME" &&
    (new D(d.taxRate).gt(0) || new D(d.cessRate).gt(0))
  )
    throw new Error("OTHER_INCOME_TAX_REQUIRES_A12");
  const ledger = await client.ledgerAccount.findFirst({
      where: {
        id: categoryPostingLedger(category, d.type === "OTHER_INCOME"),
        companyId: a.companyId,
        isActive: true,
        allowPosting: true,
      },
    }),
    income = d.type === "OTHER_INCOME";
  if (
    !ledger ||
    (category.scope !== (income ? "INCOME" : "EXPENSE") &&
      category.scope !== "BOTH") ||
    ledger.accountClass !== (income ? "INCOME" : "EXPENSE")
  )
    throw new Error("EXPENSE_CATEGORY_CLASS_MISMATCH");
  if (
    (d.type === "PROJECT_EXPENSE" || a.accountRole === "PROJECT_MANAGER") &&
    !d.projectId
  )
    throw new Error("PROJECT_REQUIRED");
  if (d.projectId) {
    await requireAccountModules(a, "PROJECTS");
    const ids = await authorizedProjectBranchIds(a),
      project = await client.project.findFirst({
        where: {
          id: d.projectId,
          branchId: d.branchId,
          status: { notIn: ["CLOSED", "CANCELLED"] },
          AND: [projectRecordScope(a, ids)],
        },
      });
    if (!project) throw new AuthorizationError();
  }
  if (d.type !== "REIMBURSEMENT" && !d.moneyAccountId)
    throw new Error("MONEY_ACCOUNT_REQUIRED");
  if (
    d.moneyAccountId &&
    !(await client.moneyAccount.findFirst({
      where: {
        id: d.moneyAccountId,
        companyId: a.companyId,
        isActive: true,
        OR: [{ branchId: null }, { branchId: d.branchId }],
      },
    }))
  )
    throw new Error("INVALID_MONEY_ACCOUNT");
  if (
    d.employeeReimbursementId &&
    !(await client.employeeReimbursement.findFirst({
      where: {
        id: d.employeeReimbursementId,
        companyId: a.companyId,
        branchId: d.branchId,
        status: "APPROVED",
      },
    }))
  )
    throw new Error("INVALID_REIMBURSEMENT");
  return category;
}
export async function createExpenseForActor(
  a: Actor,
  raw: unknown,
  occurrenceKey?: string,
  transaction?: Prisma.TransactionClient,
) {
  await assertExpenseAccess(a, "ACCOUNT_EXPENSE_ENTRY");
  const parsed = expenseInput.parse(raw);
  if (parsed.recordAsPaid) {
    if (!parsed.requestKey)
      throw new Error("PAID_EXPENSE_REQUEST_KEY_REQUIRED");
    if (parsed.type === "REIMBURSEMENT")
      throw new Error("REIMBURSEMENT_NOT_PAID_ENTRY");
    const date = (raw as Record<string, unknown>).transactionDate;
    if (typeof date === "string") z.string().date().parse(date);
  }
  const d = parsed;
  const { requestKey, recordAsPaid, ...values } = d,
    requestHash = createHash("sha256")
      .update(
        JSON.stringify(
          recordAsPaid ? { ...values, recordAsPaid: true } : values,
        ),
      )
      .digest("hex");
  const work=async (tx:Prisma.TransactionClient)=>{
          if (recordAsPaid)
            await tx.$queryRaw`SELECT "id" FROM "companies" WHERE "id"=${a.companyId}::uuid FOR UPDATE`;
          await lockCategory(tx, a.companyId);
          if (requestKey) {
            const existing = await tx.expenseTransaction.findUnique({
              where: {
                companyId_creationRequestKey: {
                  companyId: a.companyId,
                  creationRequestKey: requestKey,
                },
              },
            });
            if (existing) {
              if (existing.creationRequestHash !== requestHash)
                throw new Error("IDEMPOTENCY_KEY_REUSED");
              const scope = await expenseRecordScope(a);
              const accessible = await tx.expenseTransaction.findFirst({
                where: { id: existing.id, ...scope },
              });
              if (!accessible) throw new AuthorizationError();
              return accessible;
            }
          }
          const category = await validateExpenseRelations(a, d, tx),
            inputAmount = new D(d.taxableAmount),
            context = await tx.branch.findFirst({
              where: { id: d.branchId, companyId: a.companyId },
              select: { gstStateCode: true },
            }),
            settings = await tx.accountSettings.findUnique({
              where: { companyId: a.companyId! },
            }),
            calculated = expenseTotals({
              amount: inputAmount,
              billedItems: d.billedItems,
              additionalCharges: d.additionalCharges,
              roundOffEnabled: d.roundOffEnabled,
              taxRate: new D(d.taxRate),
              cessRate: new D(d.cessRate),
              taxMode: d.taxMode,
              sellerStateCode:
                context?.gstStateCode ?? settings?.defaultStateCode,
              stateOfSupplyCode:
                d.stateOfSupplyCode ??
                context?.gstStateCode ??
                settings?.defaultStateCode,
              itcEligible: d.taxCreditTreatment === "ELIGIBLE",
              composition: settings?.compositionEnabled,
            }),
            taxable = calculated.taxable,
            tax = calculated.totalTax,
            total = calculated.grandTotal;
          const currentCategory = category;
          const reviewRequired =
            recordAsPaid && (await approvalRequired(tx, a.companyId, total));
          const transactionNumber = await allocateDocumentNumberInTx(tx, {
              companyId: a.companyId,
              branchId: d.branchId,
              seriesKey: "EXPENSE",
              defaults: {
                prefix: d.type === "OTHER_INCOME" ? "OI-" : "EXP-",
                padding: 6,
              },
            }),
            row = await tx.expenseTransaction.create({
              data: {
                ...values,
                billedItems: calculated.billedItems,
                additionalCharges: calculated.additionalCharges,
                roundOffAmount: calculated.roundOffAmount,
                creationRequestKey: requestKey,
                creationRequestHash: requestKey ? requestHash : null,
                categoryLedgerAccountId: categoryPostingLedger(
                  currentCategory,
                  d.type === "OTHER_INCOME",
                ),
                companyId: a.companyId,
                transactionNumber,
                taxableAmount: taxable,
                taxRate: new D(d.taxRate),
                taxAmount: tax,
                cgstAmount: calculated.cgst,
                sgstAmount: calculated.sgst,
                igstAmount: calculated.igst,
                cessAmount: calculated.cess,
                totalAmount: total,
                status: recordAsPaid ? "APPROVED" : "DRAFT",
                paidDate: recordAsPaid ? d.transactionDate : null,
                approvalReviewStatus: recordAsPaid
                  ? reviewRequired
                    ? "PENDING"
                    : "NOT_REQUIRED"
                  : null,
                approvedAt: null,
                approvedById: null,
                occurrenceKey,
                createdById: a.id,
              },
            });
          await audit(tx, a, "EXPENSE_CREATED", "EXPENSE", row.id, {
            categoryId: currentCategory.id,
            recordAsPaid,
          });
          if (recordAsPaid) {
            await postExpenseInTx(tx, a, row);
            return tx.expenseTransaction.findFirstOrThrow({
              where: { id: row.id, companyId: a.companyId },
            });
          }
          return row;

  };
  if(transaction)return work(transaction);
  return retrySerializable(()=>db.$transaction(work,{isolationLevel:Prisma.TransactionIsolationLevel.Serializable}),4,["companyId","creationRequestKey"]);
}

export async function updateExpenseForActor(
  a: Actor,
  id: string,
  raw: unknown,
) {
  await assertExpenseAccess(a, "ACCOUNT_EXPENSE_ENTRY");
  const current = await scopedExpense(a, id, "DRAFT");
  const d = expenseInput.parse(raw);
  if (
    current.occurrenceKey &&
    d.transactionDate.getTime() !== current.transactionDate.getTime()
  )
    throw new Error("RECURRING_DUE_DATE_IMMUTABLE");
  const category = await validateExpenseRelations(a, d);
  const [branch, settings] = await Promise.all([
      db.branch.findFirst({
        where: { id: d.branchId, companyId: a.companyId },
      }),
      db.accountSettings.findUnique({ where: { companyId: a.companyId! } }),
    ]),
    calculated = expenseTotals({
      amount: new D(d.taxableAmount),
      billedItems: d.billedItems,
      additionalCharges: d.additionalCharges,
      roundOffEnabled: d.roundOffEnabled,
      taxRate: new D(d.taxRate),
      cessRate: new D(d.cessRate),
      taxMode: d.taxMode,
      sellerStateCode: branch?.gstStateCode ?? settings?.defaultStateCode,
      stateOfSupplyCode:
        d.stateOfSupplyCode ??
        branch?.gstStateCode ??
        settings?.defaultStateCode,
      composition: settings?.compositionEnabled,
      itcEligible: d.taxCreditTreatment === "ELIGIBLE",
    }),
    updateData = {
      ...Object.fromEntries(
        Object.entries(d).filter(
          ([k]) => k !== "requestKey" && k !== "recordAsPaid",
        ),
      ),
      projectId: d.projectId ?? null,
      moneyAccountId: d.moneyAccountId ?? null,
      employeeReimbursementId: d.employeeReimbursementId ?? null,
      stateOfSupplyCode: d.stateOfSupplyCode ?? null,
      billedItems: calculated.billedItems,
      additionalCharges: calculated.additionalCharges,
      roundOffAmount: calculated.roundOffAmount,
      categoryLedgerAccountId: categoryPostingLedger(
        category,
        d.type === "OTHER_INCOME",
      ),
      taxableAmount: calculated.taxable,
      taxRate: new D(d.taxRate),
      taxAmount: calculated.totalTax,
      cgstAmount: calculated.cgst,
      sgstAmount: calculated.sgst,
      igstAmount: calculated.igst,
      cessAmount: calculated.cess,
      totalAmount: calculated.grandTotal,
    };
  await retrySerializable(() =>
    db.$transaction(
      async (tx) => {
        const changed = await tx.expenseTransaction.updateMany({
          where: {
            id,
            companyId: a.companyId,
            status: "DRAFT",
            createdById: a.id,
          },
          data: updateData,
        });
        if (changed.count !== 1) throw new Error("EXPENSE_NOT_EDITABLE");
        await audit(tx, a, "EXPENSE_DRAFT_UPDATED", "EXPENSE", id, {
          categoryId: d.categoryId,
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    ),
  );
}
export async function transitionExpenseForActor(
  a: Actor,
  id: string,
  to: ExpenseTransactionStatus,
  reason?: string,
) {
  await assertExpenseAccess(
    a,
    ["APPROVED", "REJECTED"].includes(to)
      ? "ACCOUNT_EXPENSE_APPROVE"
      : "ACCOUNT_EXPENSE_ENTRY",
  );
  await scopedExpense(a, id);
  const rejectionReason =
    to === "REJECTED"
      ? z
          .string()
          .trim()
          .min(1, "Enter a rejection reason")
          .max(500)
          .parse(reason)
      : undefined;
  return db.$transaction(
    async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "expense_transactions" WHERE "id"=${id}::uuid AND "companyId"=${a.companyId}::uuid FOR UPDATE`;
      const row = await tx.expenseTransaction.findFirst({
        where: { id, companyId: a.companyId },
      });
      if (!row) throw new AuthorizationError();
      if (row.status === "POSTED" && ["APPROVED", "REJECTED"].includes(to)) {
        if (a.accountRole !== "ACCOUNT_ADMIN") throw new AuthorizationError();
        const reviewStatus = to === "APPROVED" ? "APPROVED" : "REJECTED";
        if (row.approvalReviewStatus === reviewStatus) {
          if (
            reviewStatus === "REJECTED" &&
            row.approvalReviewReason !== rejectionReason
          )
            throw new Error("EXPENSE_REVIEW_RETRY_CONFLICT");
          return row;
        }
        if (row.approvalReviewStatus !== "PENDING")
          throw new Error("INVALID_EXPENSE_REVIEW_TRANSITION");
        const reviewed = await tx.expenseTransaction.update({
          where: { id },
          data: {
            approvalReviewStatus: reviewStatus,
            approvalReviewAt: new Date(),
            approvalReviewById: a.id,
            approvalReviewReason: rejectionReason ?? null,
          },
        });
        await audit(tx, a, `EXPENSE_REVIEW_${reviewStatus}`, "EXPENSE", id, {
          journalEntryId: row.journalEntryId,
          ...(rejectionReason ? { reason: rejectionReason } : {}),
        });
        return reviewed;
      }
      if (
        a.accountRole === "PROJECT_MANAGER" &&
        ["APPROVED", "REJECTED"].includes(to)
      )
        throw new AuthorizationError();
      const allowed: Partial<
        Record<ExpenseTransactionStatus, ExpenseTransactionStatus[]>
      > = {
        DRAFT: ["PENDING_APPROVAL", "CANCELLED"],
        PENDING_APPROVAL: ["APPROVED", "REJECTED", "CANCELLED"],
      };
      if (!allowed[row.status]?.includes(to))
        throw new Error("INVALID_EXPENSE_TRANSITION");
      if (
        ["APPROVED", "REJECTED"].includes(to) &&
        a.accountRole !== "ACCOUNT_ADMIN"
      )
        throw new AuthorizationError();
      const effectiveTo =
        row.status === "DRAFT" &&
        to === "PENDING_APPROVAL" &&
        !(await approvalRequired(tx, a.companyId, row.totalAmount))
          ? "APPROVED"
          : to;
      const updated = await tx.expenseTransaction.update({
        where: { id },
        data: {
          status: effectiveTo,
          ...(effectiveTo === "APPROVED" && to === "APPROVED"
            ? { approvedById: a.id, approvedAt: new Date() }
            : {}),
        },
      });
      await audit(tx, a, `EXPENSE_${effectiveTo}`, "EXPENSE", id, {
        explicitApproval: to === "APPROVED",
        ...(rejectionReason ? { reason: rejectionReason } : {}),
      });
      return updated;
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
}
async function postExpenseInTx(
  tx: Prisma.TransactionClient,
  a: Actor,
  row: ExpenseTransaction,
) {
  await lockCategory(tx, a.companyId);
  const [category, money, fy, system] = await Promise.all([
    tx.expenseCategory.findFirst({
      where: { id: row.categoryId, companyId: a.companyId, isActive: true },
    }),
    row.moneyAccountId
      ? tx.moneyAccount.findFirst({
          where: {
            id: row.moneyAccountId,
            companyId: a.companyId,
            isActive: true,
            OR: [{ branchId: null }, { branchId: row.branchId }],
          },
        })
      : null,
    tx.financialYear.findFirst({
      where: {
        companyId: a.companyId,
        isActive: true,
        startDate: { lte: row.paidDate ?? row.transactionDate },
        endDate: { gte: row.paidDate ?? row.transactionDate },
      },
    }),
    tx.ledgerAccount.findMany({
      where: {
        companyId: a.companyId,
        systemKey: {
          in: [
            "INPUT_TAX_CREDIT",
            "ACCOUNTS_PAYABLE",
            "CGST_ITC",
            "SGST_ITC",
            "IGST_ITC",
            "CESS_ITC",
          ],
        },
        isActive: true,
        allowPosting: true,
      },
    }),
  ]);
  if (!category || !fy) throw new Error("EXPENSE_POSTING_CONTEXT_INVALID");
  const categoryLedgerId = categoryPostingLedger(
    category,
    row.type === "OTHER_INCOME",
  );
  if (
    row.categoryLedgerAccountId &&
    row.categoryLedgerAccountId !== categoryLedgerId
  )
    throw new Error("CATEGORY_MAPPING_CHANGED_RESUBMIT");
  if (
    !(await tx.ledgerAccount.findFirst({
      where: {
        id: categoryLedgerId,
        companyId: a.companyId,
        isActive: true,
        allowPosting: true,
        accountClass: row.type === "OTHER_INCOME" ? "INCOME" : "EXPENSE",
      },
    }))
  )
    throw new Error("EXPENSE_CATEGORY_CLASS_MISMATCH");
  if (row.moneyAccountId && !money) throw new Error("INVALID_MONEY_ACCOUNT");
  if (row.type !== "REIMBURSEMENT" && !money)
    throw new Error("MONEY_ACCOUNT_REQUIRED");
  if (row.type === "OTHER_INCOME" && (row.taxRate.gt(0) || row.cessRate.gt(0)))
    throw new Error("OTHER_INCOME_TAX_REQUIRES_A12");
  const byKey = new Map(system.map((x) => [x.systemKey, x.id])),
    destination = money?.ledgerAccountId ?? byKey.get("ACCOUNTS_PAYABLE");
  if (!destination) throw new Error("EXPENSE_DESTINATION_MISSING");
  const eligible = row.taxCreditTreatment === "ELIGIBLE",
    components = [
      ["CGST_ITC", row.cgstAmount],
      ["SGST_ITC", row.sgstAmount],
      ["IGST_ITC", row.igstAmount],
      ["CESS_ITC", row.cessAmount],
    ] as const,
    postingLines =
      row.type === "OTHER_INCOME"
        ? [
            {
              ledgerAccountId: destination,
              debit: row.totalAmount,
              credit: Z,
            },
            {
              ledgerAccountId: categoryLedgerId,
              debit: Z,
              credit: row.totalAmount,
            },
          ]
        : [
            {
              ledgerAccountId: categoryLedgerId,
              debit: row.taxableAmount
                .add(eligible ? Z : row.taxAmount)
                .add(row.roundOffAmount),
              credit: Z,
            },
            ...components
              .filter(([, amount]) => eligible && amount.gt(0))
              .map(([key, amount]) => ({
                ledgerAccountId: byKey.get(key) ?? "",
                debit: amount,
                credit: Z,
              })),
            {
              ledgerAccountId: destination,
              debit: Z,
              credit: row.totalAmount,
            },
          ],
    journal = await postJournalInTx(tx, a, {
      financialYearId: fy.id,
      branchId: row.branchId,
      entryDate: row.paidDate ?? row.transactionDate,
      reference: row.reference,
      narration: row.notes,
      sourceType: row.type,
      sourceId: row.id,
      postingPurpose: "PRIMARY",
      lines: postingLines.map((l) => ({
        ledgerAccountId: l.ledgerAccountId,
        debit: l.debit.toFixed(2),
        credit: l.credit.toFixed(2),
      })),
    }),
    changed = await tx.expenseTransaction.updateMany({
      where: {
        id: row.id,
        companyId: a.companyId,
        status: "APPROVED",
        journalEntryId: null,
      },
      data: { status: "POSTED", journalEntryId: journal.id },
    });
  if (changed.count !== 1) throw new Error("STALE_EXPENSE");
  await audit(
    tx,
    a,
    row.type === "OTHER_INCOME" ? "OTHER_INCOME_POSTED" : "EXPENSE_POSTED",
    "EXPENSE",
    row.id,
    { journalEntryId: journal.id },
  );
  return journal;
}
export async function postExpenseForActor(a: Actor, id: string) {
  await assertExpenseAccess(a, "ACCOUNT_EXPENSE_ENTRY");
  if (!["ACCOUNT_ADMIN", "ACCOUNTANT"].includes(a.accountRole ?? ""))
    throw new AuthorizationError();
  await scopedExpense(a, id);
  return retrySerializable(() =>
    db.$transaction(
      async (tx) => {
        await tx.$queryRaw`SELECT "id" FROM "companies" WHERE "id"=${a.companyId}::uuid FOR UPDATE`;
        await tx.$queryRaw`SELECT "id" FROM "expense_transactions" WHERE "id"=${id}::uuid AND "companyId"=${a.companyId}::uuid FOR UPDATE`;
        const row = await tx.expenseTransaction.findFirst({
          where: { id, companyId: a.companyId },
        });
        if (!row) throw new AuthorizationError();
        if (row.status === "POSTED" && row.journalEntryId)
          return tx.journalEntry.findFirstOrThrow({
            where: { id: row.journalEntryId, companyId: a.companyId },
          });
        if (row.status !== "APPROVED") throw new Error("EXPENSE_NOT_APPROVED");
        if (row.occurrenceKey)
          throw new Error("RECURRING_PAYMENT_DATE_REQUIRED");
        return postExpenseInTx(tx, a, row);
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    ),
  );
}
export async function reverseExpenseForActor(
  a: Actor,
  id: string,
  entryDate: Date,
  reason: string,
  parent?: {transaction: Prisma.TransactionClient; partyTransferId: string},
) {
  await assertExpenseAccess(a, "ACCOUNT_EXPENSE_APPROVE");
  if (a.accountRole !== "ACCOUNT_ADMIN") throw new AuthorizationError();
  const row = await scopedExpense(a, id, "POSTED");
  if (!row?.journalEntryId) throw new Error("EXPENSE_NOT_REVERSIBLE");
  const work = async (tx: Prisma.TransactionClient) => {
      await tx.$queryRaw`SELECT "id" FROM "companies" WHERE "id"=${a.companyId}::uuid FOR UPDATE`;
      await tx.$queryRaw`SELECT "id" FROM "expense_transactions" WHERE "id"=${id}::uuid AND "companyId"=${a.companyId}::uuid FOR UPDATE`;
      const current = await tx.expenseTransaction.findFirst({
        where: {
          id,
          companyId: a.companyId,
          status: "POSTED",
          reversalJournalId: null,
        },
      });
      if (!current?.journalEntryId) throw new Error("EXPENSE_NOT_REVERSIBLE");
      const reversal = await reverseJournalInTx(
        tx,
        a,
        {
          journalEntryId: current.journalEntryId,
          entryDate,
          reason,
        },
        { expenseId: current.id, ...(parent ? {partyTransferId: parent.partyTransferId} : {}) },
      );
      const changed = await tx.expenseTransaction.updateMany({
        where: {
          id,
          companyId: a.companyId,
          status: "POSTED",
          reversalJournalId: null,
        },
        data: {
          status: "REVERSED",
          reversalJournalId: reversal.id,
          ...(current.approvalReviewStatus === "PENDING"
            ? {
                approvalReviewStatus: "CANCELLED" as const,
                approvalReviewAt: new Date(),
                approvalReviewById: a.id,
                approvalReviewReason: reason,
              }
            : {}),
        },
      });
      if (changed.count !== 1) throw new Error("EXPENSE_ALREADY_REVERSED");
      await audit(tx, a, "EXPENSE_REVERSED", "EXPENSE", id, {
        reversalJournalId: reversal.id,
      });
      return reversal;
    };
  if(parent)return work(parent.transaction);
  return db.$transaction(work,{ isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
}
export const recurringPaymentInput = z
  .object({
    requestKey: z.string().guid(),
    moneyAccountId: z.string().guid(),
    paymentDate: z.string().date(),
  })
  .strict();
export async function payRecurringExpenseForActor(
  a: Actor,
  id: string,
  raw: unknown,
) {
  await assertExpenseAccess(a, "ACCOUNT_EXPENSE_ENTRY");
  const input = recurringPaymentInput.parse(raw);
  const scope = await expenseRecordScope(a);
  const hash = createHash("sha256")
    .update(JSON.stringify({ id, ...input }))
    .digest("hex");
  return retrySerializable(() =>
    db.$transaction(
      async (tx) => {
        await tx.$queryRaw`SELECT "id" FROM "companies" WHERE "id"=${a.companyId}::uuid FOR UPDATE`;
        const row = await tx.expenseTransaction.findFirst({
          where: { id, ...scope },
        });
        if (!row) throw new AuthorizationError();
        const replay = await tx.accountOperationalAudit.findFirst({
          where: {
            companyId: a.companyId,
            eventType: "RECURRING_EXPENSE_PAID",
            metadata: { path: ["requestKey"], equals: input.requestKey },
          },
        });
        if (replay) {
          const metadata = replay.metadata as { requestHash?: string } | null;
          if (replay.entityId !== id || metadata?.requestHash !== hash)
            throw new Error("IDEMPOTENCY_KEY_REUSED");
          return row;
        }
        if (
          !row.occurrenceKey ||
          row.journalEntryId ||
          !["DRAFT", "PENDING_APPROVAL", "APPROVED"].includes(row.status)
        )
          throw new Error("RECURRING_BILL_NOT_PAYABLE");
        const paidDate = parseIndiaBusinessDate(input.paymentDate);
        const relations = expenseInput.parse({
          branchId: row.branchId,
          projectId: row.projectId ?? undefined,
          categoryId: row.categoryId,
          type: row.type,
          transactionDate: input.paymentDate,
          moneyAccountId: input.moneyAccountId,
          taxableAmount: row.taxableAmount.toFixed(2),
          taxRate: row.taxRate.toString(),
          cessRate: row.cessRate.toString(),
          taxMode: row.taxMode,
          taxCreditTreatment: row.taxCreditTreatment,
        });
        await validateExpenseRelations(a, relations, tx);
        const reviewRequired = await approvalRequired(
          tx,
          a.companyId,
          row.totalAmount,
        );
        const ready = await tx.expenseTransaction.update({
          where: { id },
          data: {
            status: "APPROVED",
            paidDate,
            moneyAccountId: input.moneyAccountId,
            approvalReviewStatus: reviewRequired ? "PENDING" : "NOT_REQUIRED",
          },
        });
        await postExpenseInTx(tx, a, ready);
        await audit(tx, a, "RECURRING_EXPENSE_PAID", "EXPENSE", id, {
          requestKey: input.requestKey,
          requestHash: hash,
          dueDate: row.transactionDate.toISOString().slice(0, 10),
          paymentDate: input.paymentDate,
        });
        return tx.expenseTransaction.findUniqueOrThrow({ where: { id } });
      },
      { isolationLevel: "Serializable" },
    ),
  );
}

const expenseCursorParts = z.tuple([z.iso.date(), z.iso.datetime(), z.string().guid()]);

function expensePageCursor(row: { transactionDate: Date; createdAt: Date; id: string }) {
  return [row.transactionDate.toISOString().slice(0, 10), row.createdAt.toISOString(), row.id].join("~");
}

function expensePageBoundary(
  cursor: z.infer<typeof expenseCursorParts>,
  comparison: "lt" | "gt",
): Prisma.ExpenseTransactionWhereInput {
  const [day, timestamp, id] = cursor;
  const transactionDate = new Date(day), createdAt = new Date(timestamp);
  return {
    OR: [
      { transactionDate: { [comparison]: transactionDate } },
      { transactionDate, createdAt: { [comparison]: createdAt } },
      { transactionDate, createdAt, id: { [comparison]: id } },
    ],
  };
}

export const expenseListQuerySchema = z
  .object({
    q: z.string().trim().max(160).optional(),
    status: z.nativeEnum(ExpenseTransactionStatus).optional(),
    type: z.nativeEnum(ExpenseTransactionType).optional(),
    categoryId: z.string().guid().optional(),
    templateId: z.string().guid().optional(),
    branchId: z.string().guid().optional(),
    cursor: z.string().max(80).refine(value => expenseCursorParts.safeParse(value.split("~")).success).optional(),
    direction: z.enum(["next", "previous"]).optional(),
    offset: z.coerce.number().int().min(0).max(10000000).prefault(0),
    limit: z.coerce.number().int().min(1).max(200).prefault(50),
  })
  .strict();
function expenseAggregateScope(
  a: Actor,
  recordScope: Prisma.ExpenseTransactionWhereInput,
): ExpenseSummaryScope {
  if (
    recordScope.companyId !== a.companyId ||
    Object.keys(recordScope).some(
      (key) => !["companyId", "branchId", "projectId", "type"].includes(key),
    )
  )
    throw new Error("UNSUPPORTED_EXPENSE_SUMMARY_SCOPE");
  const scope: ExpenseSummaryScope = { companyId: a.companyId! };
  for (const [field, target] of [
    ["branchId", "branchIds"],
    ["projectId", "projectIds"],
    ["type", "types"],
  ] as const) {
    const filter = recordScope[field];
    if (filter !== undefined) {
      if (
        !filter ||
        typeof filter !== "object" ||
        !("in" in filter) ||
        !Array.isArray(filter.in)
      )
        throw new Error("UNSUPPORTED_EXPENSE_SUMMARY_SCOPE");
      scope[target] = filter.in as string[];
    }
  }
  return scope;
}
export async function expensePageForActor(a: Actor, raw: unknown = {}) {
  const query = expenseListQuerySchema.parse(raw);
  const scope = await expenseRecordScope(a);
  if (query.branchId) {
    const branches = await authorizedProjectBranchIds(a);
    if (!branches.includes(query.branchId)) throw new AuthorizationError();
  }
  const where: Prisma.ExpenseTransactionWhereInput = {
    AND: [
      scope,
      {
        ...(query.branchId ? { branchId: query.branchId } : {}),
        ...(query.status ? { status: query.status } : {}),
        ...(query.type ? { type: query.type } : {}),
        ...(query.categoryId ? { categoryId: query.categoryId } : {}),
        ...(query.templateId
          ? { occurrenceKey: { startsWith: query.templateId + ":" } }
          : {}),
        ...(query.q
          ? {
              OR: [
                {
                  transactionNumber: { contains: query.q, mode: "insensitive" },
                },
                { reference: { contains: query.q, mode: "insensitive" } },
              ],
            }
          : {}),
      },
    ],
  };
  const anchor = query.cursor ? expenseCursorParts.parse(query.cursor.split("~")) : null;
  const backwards = anchor !== null && query.direction === "previous";
  const sort = backwards ? "asc" : "desc";
  const [pageRows, total, summaryRows, beforeAnchor] = await db.$transaction(
    [
      db.expenseTransaction.findMany({
        where: anchor ? { AND: [where, expensePageBoundary(anchor, backwards ? "gt" : "lt")] } : where,
        orderBy: [{ transactionDate: sort }, { createdAt: sort }, { id: sort }],
        skip: anchor ? 0 : query.offset,
        take: query.limit,
      }),
      db.expenseTransaction.count({ where }),
      db.$queryRaw<ExpenseSummaryRow[]>(
        expenseSummarySql(expenseAggregateScope(a, scope), query),
      ),
      ...(anchor ? [db.expenseTransaction.count({
        where: {
          AND: [where, {
            OR: [
              expensePageBoundary(anchor, "gt"),
              ...(!backwards ? [{ id: anchor[2], transactionDate: new Date(anchor[0]), createdAt: new Date(anchor[1]) }] : []),
            ],
          }],
        },
      })] : []),
    ],
    { isolationLevel: "RepeatableRead" },
  );
  const rows = backwards ? pageRows.reverse() : pageRows;
  const offset = beforeAnchor === undefined
    ? query.offset
    : backwards ? beforeAnchor - rows.length : beforeAnchor;
  const nextOffset = offset + rows.length < total ? offset + rows.length : null;
  const first = rows[0], last = rows.at(-1);
  return {
    rows,
    total,
    summary: expenseSummaryResult(summaryRows),
    offset,
    limit: query.limit,
    nextOffset,
    nextCursor: last && nextOffset !== null ? expensePageCursor(last) : null,
    previousCursor: first && offset > 0 ? expensePageCursor(first) : null,
  };
}
export async function expenseSummaryForActor(
  a: Actor,
  raw: unknown = {},
  categorySearch?: string,
) {
  const query = expenseListQuerySchema.parse(raw);
  const recordScope = await expenseRecordScope(a);
  if (
    query.branchId &&
    !(await authorizedProjectBranchIds(a)).includes(query.branchId)
  )
    throw new AuthorizationError();
  const scope = expenseAggregateScope(a, recordScope);
  return expenseSummaryResult(
    await db.$queryRaw<ExpenseSummaryRow[]>(
      expenseSummarySql(scope, {
        ...query,
        categorySearch: categorySearch?.trim().slice(0, 160),
      }),
    ),
  );
}
export async function listExpensesForActor(a: Actor, raw: unknown = {}) {
  return (await expensePageForActor(a, { limit: 200, ...(raw as object) }))
    .rows;
}
export async function getExpenseForActor(a: Actor, id: string) {
  const expense = await scopedExpense(a, id);
  const [
    attachments,
    history,
    category,
    branch,
    project,
    moneyAccount,
    people,
  ] = await Promise.all([
    db.expenseAttachment.findMany({
      where: { companyId: a.companyId, expenseId: id },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        displayName: true,
        mimeType: true,
        sizeBytes: true,
        createdAt: true,
      },
    }),
    db.accountOperationalAudit.findMany({
      where: { companyId: a.companyId, entityType: "EXPENSE", entityId: id },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    }),
    db.expenseCategory.findFirst({
      where: { companyId: a.companyId, id: expense.categoryId },
      select: { id: true, name: true, scope: true },
    }),
    db.branch.findFirst({
      where: { companyId: a.companyId, id: expense.branchId },
      select: { id: true, name: true },
    }),
    expense.projectId
      ? db.project.findFirst({
          where: { companyId: a.companyId, id: expense.projectId },
          select: { id: true, name: true },
        })
      : null,
    expense.moneyAccountId
      ? db.moneyAccount.findFirst({
          where: { companyId: a.companyId, id: expense.moneyAccountId },
          select: { id: true, name: true },
        })
      : null,
    db.user.findMany({
      where: { companyId: a.companyId },
      select: { id: true, name: true },
    }),
  ]);
  return {
    ...expense,
    capabilities: expenseCapabilities(a, expense),
    attachments,
    history,
    category,
    branch,
    project,
    moneyAccount,
    people,
  };
}
export async function expenseCategoryOptionsForActor(a: Actor, q = "") {
  await assertExpenseAccess(a);
  const search = q.trim().slice(0, 160);
  const [categories, ledgers] = await Promise.all([
    db.expenseCategory.findMany({
      where: {
        companyId: a.companyId,
        ...(search
          ? { name: { contains: search, mode: "insensitive" as const } }
          : {}),
      },
      orderBy: [{ isActive: "desc" }, { name: "asc" }],
    }),
    db.ledgerAccount.findMany({
      where: {
        companyId: a.companyId,
        isActive: true,
        allowPosting: true,
        accountClass: { in: ["EXPENSE", "INCOME"] },
      },
      select: { id: true, name: true, code: true, accountClass: true },
      orderBy: { name: "asc" },
    }),
  ]);
  return { categories, ledgers, canManage: a.accountRole === "ACCOUNT_ADMIN" };
}
export async function expenseOptionsForActor(a: Actor) {
  await assertExpenseAccess(a);
  const branchIds = await authorizedProjectBranchIds(a),
    projectScope = projectRecordScope(a, branchIds);
  const [company, settings, categoryOptions] = await Promise.all([
    db.company.findUnique({
      where: { id: a.companyId },
      select: { name: true },
    }),
    db.accountSettings.findUnique({ where: { companyId: a.companyId } }),
    a.accountRole === "ACCOUNT_ADMIN"
      ? expenseCategoryOptionsForActor(a)
      : null,
  ]);
  const { enabledModulesForCompany } = await import("./modules");
  const projectsEnabled = (
    await enabledModulesForCompany(a.companyId)
  ).includes("PROJECTS");
  return {
    companyName: company?.name ?? "",
    defaultTaxMode: settings?.defaultTaxMode ?? "EXCLUSIVE",
    defaultStateCode: settings?.defaultStateCode ?? "",
    compositionEnabled: settings?.compositionEnabled ?? false,
    ledgers: categoryOptions?.ledgers ?? [],
    numbering: (
      await db.numberingSeries.findMany({
        where: {
          companyId: a.companyId,
          branchId: { in: branchIds },
          seriesKey: "EXPENSE",
          isActive: true,
        },
        select: {
          branchId: true,
          prefix: true,
          suffix: true,
          padding: true,
          nextSequence: true,
        },
      })
    ).map((row) => ({ ...row, nextSequence: row.nextSequence.toString() })),
    allowedTypes: (a.accountRole === "PROJECT_MANAGER"
      ? ["PROJECT_EXPENSE", "REIMBURSEMENT"]
      : ["OFFICE_EXPENSE", "PROJECT_EXPENSE", "OTHER_INCOME", "REIMBURSEMENT"]
    ).filter((type) => type !== "PROJECT_EXPENSE" || projectsEnabled),
    canCreateCategory: a.accountRole === "ACCOUNT_ADMIN",
    canCreateExpense:
      !!a.accountRole &&
      ACCOUNT_ROLE_PERMISSIONS[a.accountRole].includes("ACCOUNT_EXPENSE_ENTRY"),
    categories: await db.expenseCategory.findMany({
      where: { companyId: a.companyId, isActive: true },
    }),
    branches: await db.branch.findMany({
      where: { companyId: a.companyId, id: { in: branchIds }, isActive: true },
    }),
    moneyAccounts: await db.moneyAccount.findMany({
      where: {
        companyId: a.companyId,
        isActive: true,
        OR: [{ branchId: null }, { branchId: { in: branchIds } }],
      },
    }),
    projects: await projectOptions(a, projectScope),
  };
}
async function projectOptions(
  a: Actor,
  projectScope: Prisma.ProjectWhereInput,
) {
  const { enabledModulesForCompany } = await import("./modules");
  if (!(await enabledModulesForCompany(a.companyId)).includes("PROJECTS"))
    return [];
  return db.project.findMany({
    where: { status: { notIn: ["CLOSED", "CANCELLED"] }, ...projectScope },
  });
}
const templateInput = z
  .object({
    branchId: z.string().guid(),
    projectId: optionalUuid,
    categoryId: z.string().guid(),
    frequency: z.nativeEnum(RecurringFrequency),
    creationRequestKey: z.string().guid(),
    nextDueDate: z.string().transform((value, context) => {
      try {
        return parseIndiaBusinessDate(value);
      } catch {
        context.addIssue({ code: "custom", message: "Choose a valid first due date." });
        return z.NEVER;
      }
    }),
    amount: z.string().refine(
      (value) => money.safeParse(value).success && new D(value).gt(0),
      "Enter a positive amount with up to 16 digits before and two digits after the decimal.",
    ),
  })
  .strict();
function recurringCreationHash(input: {
  branchId: string;
  projectId?: string | null;
  categoryId: string;
  frequency: RecurringFrequency;
  amount: string | Prisma.Decimal;
  nextDueDate: Date;
}) {
  return createHash("sha256")
    .update(
      JSON.stringify({
        branchId: input.branchId,
        projectId: input.projectId ?? null,
        categoryId: input.categoryId,
        frequency: input.frequency,
        amount: new D(input.amount).toFixed(2),
        nextDueDate: input.nextDueDate.toISOString().slice(0, 10),
      }),
    )
    .digest("hex");
}
export async function createRecurringTemplateForActor(a: Actor, raw: unknown) {
  await assertExpenseAccess(a, "ACCOUNT_EXPENSE_ENTRY");
  const d = templateInput.parse(raw);
  if (
    !branchOk(a, d.branchId) ||
    !(await db.branch.findFirst({
      where: { id: d.branchId, companyId: a.companyId, isActive: true },
    }))
  )
    throw new AuthorizationError();
  const category = await db.expenseCategory.findFirst({
    where: { id: d.categoryId, companyId: a.companyId, isActive: true },
  });
  if (!category) throw new Error("INVALID_EXPENSE_CATEGORY");
  const ledger = await db.ledgerAccount.findFirst({
    where: {
      id: category.defaultLedgerAccountId,
      companyId: a.companyId,
      isActive: true,
      allowPosting: true,
      accountClass: "EXPENSE",
    },
  });
  if (!ledger || !["EXPENSE", "BOTH"].includes(category.scope))
    throw new Error("EXPENSE_CATEGORY_CLASS_MISMATCH");
  if (a.accountRole === "PROJECT_MANAGER" && !d.projectId)
    throw new AuthorizationError();
  if (d.projectId) {
    await requireAccountModules(a, "PROJECTS");
    const ids = await authorizedProjectBranchIds(a);
    if (
      !(await db.project.findFirst({
        where: {
          id: d.projectId,
          branchId: d.branchId,
          status: { notIn: ["CLOSED", "CANCELLED"] },
          AND: [projectRecordScope(a, ids)],
        },
      }))
    )
      throw new AuthorizationError();
  }
  return retrySerializable(() =>
    db.$transaction(
      async (tx) => {
        await tx.$queryRaw`SELECT "id" FROM "companies" WHERE "id"=${a.companyId}::uuid FOR UPDATE`;
        if (d.creationRequestKey) {
          const existing = await tx.recurringExpenseTemplate.findFirst({
            where: {
              companyId: a.companyId,
              creationRequestKey: d.creationRequestKey,
            },
          });
          if (existing) {
            if (!branchOk(a, existing.branchId)) throw new AuthorizationError();
            const identities = await tx.accountOperationalAudit.findMany({
              where: {
                companyId: a.companyId,
                entityId: existing.id,
                eventType: {
                  in: [
                    "RECURRING_TEMPLATE_CREATED",
                    "RECURRING_CREATION_IDENTITY_CAPTURED",
                  ],
                },
              },
              orderBy: { createdAt: "asc" },
            });
            const savedHash = identities
              .map(
                (event) =>
                  (event.metadata as { requestHash?: string } | null)
                    ?.requestHash,
              )
              .find(Boolean);
            const legacyHash = recurringCreationHash({
              ...existing,
              nextDueDate: existing.anchorDate ?? existing.nextDueDate,
            });
            if ((savedHash ?? legacyHash) !== recurringCreationHash(d))
              throw new Error("IDEMPOTENCY_CONFLICT");
            return existing;
          }
        }
        const row = await tx.recurringExpenseTemplate.create({
          data: {
            ...d,
            anchorDate: d.nextDueDate,
            amount: new D(d.amount),
            companyId: a.companyId,
            createdById: a.id,
          },
        });
        await audit(
          tx,
          a,
          "RECURRING_TEMPLATE_CREATED",
          "RECURRING_EXPENSE_TEMPLATE",
          row.id,
          {
            requestHash: recurringCreationHash(d),
            before: null,
            after: {
              branchId: row.branchId,
              categoryId: row.categoryId,
              projectId: row.projectId,
              nextDueDate: row.nextDueDate.toISOString().slice(0, 10),
              frequency: row.frequency,
              amount: row.amount.toFixed(2),
            },
          },
        );
        return row;
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    ),
  );
}
export async function generateRecurringExpense(
  templateId: string,
  moneyAccountId: string,
  expectedDueDate: string,
) {
  return generateRecurringExpenseForActor(
    await actor("ACCOUNT_EXPENSE_ENTRY", true),
    templateId,
    moneyAccountId,
    expectedDueDate,
  );
}
export async function generateRecurringExpenseForActor(
  a: Actor,
  templateId: string,
  moneyAccountId: string,
  expectedDueDate: string,
) {
  await assertExpenseAccess(a, "ACCOUNT_EXPENSE_ENTRY");
  const due = parseIndiaBusinessDate(expectedDueDate);
  if (due > parseIndiaBusinessDate(indiaDateText(new Date())))
    throw new Error("RECURRING_NOT_DUE");
  return retrySerializable(() =>
    db.$transaction(
      async (tx) => {
        await tx.$queryRaw`SELECT "id" FROM "recurring_expense_templates" WHERE "id"=${templateId}::uuid AND "companyId"=${a.companyId}::uuid FOR UPDATE`;
        const t = await tx.recurringExpenseTemplate.findFirst({
          where: { id: templateId, companyId: a.companyId, isActive: true },
        });
        if (!t || !branchOk(a, t.branchId)) throw new AuthorizationError();
        if (
          !(await tx.branch.findFirst({
            where: { id: t.branchId, companyId: a.companyId, isActive: true },
          })) ||
          (a.accountRole === "PROJECT_MANAGER" && !t.projectId)
        )
          throw new AuthorizationError();
        if (t.projectId) {
          await requireAccountModules(a, "PROJECTS");
          const ids = await authorizedProjectBranchIds(a);
          if (
            !(await tx.project.findFirst({
              where: {
                id: t.projectId,
                branchId: t.branchId,
                status: { notIn: ["CLOSED", "CANCELLED"] },
                AND: [projectRecordScope(a, ids)],
              },
            }))
          )
            throw new AuthorizationError();
        }
        const category = await tx.expenseCategory.findFirst({
          where: { id: t.categoryId, companyId: a.companyId, isActive: true },
        });
        if (!category) throw new Error("INVALID_EXPENSE_CATEGORY");
        if (
          !["EXPENSE", "BOTH"].includes(category.scope) ||
          !(await tx.ledgerAccount.findFirst({
            where: {
              id: category.defaultLedgerAccountId,
              companyId: a.companyId,
              isActive: true,
              allowPosting: true,
              accountClass: "EXPENSE",
            },
          }))
        )
          throw new Error("EXPENSE_CATEGORY_CLASS_MISMATCH");
        const key = recurringOccurrenceKey(t.id, due),
          existing = await tx.expenseTransaction.findFirst({
            where: { companyId: a.companyId, occurrenceKey: key },
          });
        if (existing) {
          if (existing.moneyAccountId !== moneyAccountId)
            throw new Error("IDEMPOTENCY_CONFLICT");
          return existing;
        }
        if (t.nextDueDate.getTime() !== due.getTime())
          throw new Error("RECURRING_DUE_DATE_CHANGED");
        const number = await allocateDocumentNumberInTx(tx, {
            companyId: a.companyId,
            branchId: t.branchId,
            seriesKey: "EXPENSE",
            defaults: { prefix: "EXP-", padding: 6 },
          }),
          money = await tx.moneyAccount.findFirst({
            where: {
              id: moneyAccountId,
              companyId: a.companyId,
              isActive: true,
              OR: [{ branchId: null }, { branchId: t.branchId }],
            },
          });
        if (!money) throw new Error("INVALID_MONEY_ACCOUNT");
        const needsApproval = await approvalRequired(tx, a.companyId, t.amount);
        const row = await tx.expenseTransaction.create({
          data: {
            companyId: a.companyId,
            branchId: t.branchId,
            projectId: t.projectId,
            categoryId: t.categoryId,
            type: t.projectId ? "PROJECT_EXPENSE" : "OFFICE_EXPENSE",
            status: needsApproval ? "PENDING_APPROVAL" : "DRAFT",
            transactionNumber: number,
            transactionDate: t.nextDueDate,
            taxableAmount: t.amount,
            taxAmount: Z,
            taxRate: Z,
            totalAmount: t.amount,
            moneyAccountId,
            occurrenceKey: key,
            createdById: a.id,
          },
        });
        await tx.recurringExpenseTemplate.update({
          where: { id: t.id },
          data: {
            nextDueDate: nextRecurringDueDate(
              t.nextDueDate,
              t.frequency,
              t.anchorDate ?? t.nextDueDate,
            ),
            anchorDate: t.anchorDate ?? t.nextDueDate,
          },
        });
        await audit(tx, a, "RECURRING_OCCURRENCE_CREATED", "EXPENSE", row.id, {
          templateId: t.id,
        });
        return row;
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    ),
  );
}
export async function recurringTemplates() {
  return recurringTemplatesForActor(await actor("ACCOUNT_EXPENSE_VIEW"));
}
export async function recurringTemplatesForActor(a: Actor) {
  const scope = await expenseRecordScope(a);
  return db.recurringExpenseTemplate.findMany({
    where: {
      companyId: a.companyId,
      ...(scope.branchId
        ? {
            branchId:
              scope.branchId as Prisma.RecurringExpenseTemplateWhereInput["branchId"],
          }
        : {}),
      ...(scope.projectId
        ? {
            projectId:
              scope.projectId as Prisma.RecurringExpenseTemplateWhereInput["projectId"],
          }
        : {}),
    },
    orderBy: [{ isActive: "desc" }, { nextDueDate: "asc" }],
  });
}
export async function setRecurringTemplateActive(
  id: string,
  isActive: boolean,
) {
  return setRecurringTemplateActiveForActor(
    await actor("ACCOUNT_EXPENSE_ENTRY", true),
    id,
    isActive,
  );
}
function templateScope(a: Actor, scope: Prisma.ExpenseTransactionWhereInput) {
  return {
    companyId: a.companyId,
    ...(scope.branchId
      ? {
          branchId:
            scope.branchId as Prisma.RecurringExpenseTemplateWhereInput["branchId"],
        }
      : {}),
    ...(scope.projectId
      ? {
          projectId:
            scope.projectId as Prisma.RecurringExpenseTemplateWhereInput["projectId"],
        }
      : {}),
  };
}
export async function setRecurringTemplateActiveForActor(
  a: Actor,
  id: string,
  rawActive: boolean,
) {
  await assertExpenseAccess(a, "ACCOUNT_EXPENSE_ENTRY");
  const isActive = z.boolean().parse(rawActive);
  const scope = templateScope(a, await expenseRecordScope(a));
  return retrySerializable(() =>
    db.$transaction(
      async (tx) => {
        await tx.$queryRaw`SELECT "id" FROM "companies" WHERE "id"=${a.companyId}::uuid FOR UPDATE`;
        const row = await tx.recurringExpenseTemplate.findFirst({
          where: { id, ...scope },
        });
        if (!row) throw new AuthorizationError();
        if (row.isActive === isActive) return;
        await tx.recurringExpenseTemplate.update({
          where: { id },
          data: { isActive },
        });
        await audit(
          tx,
          a,
          "RECURRING_TEMPLATE_UPDATED",
          "RECURRING_EXPENSE_TEMPLATE",
          id,
          { isActive },
        );
      },
      { isolationLevel: "Serializable" },
    ),
  );
}
export const recurringTemplateEditInput = z
  .object({
    frequency: z.nativeEnum(RecurringFrequency),
    amount: money.refine(
      (value) => new D(value).gt(0),
      "Amount must be positive",
    ),
    nextDueDate: z.string().date(),
    expectedUpdatedAt: z.string().datetime(),
  })
  .strict();
export async function updateRecurringTemplateForActor(
  a: Actor,
  id: string,
  raw: unknown,
) {
  await assertExpenseAccess(a, "ACCOUNT_EXPENSE_ENTRY");
  const input = recurringTemplateEditInput.parse(raw);
  const scope = templateScope(a, await expenseRecordScope(a));
  const due = parseIndiaBusinessDate(input.nextDueDate);
  return retrySerializable(() =>
    db.$transaction(
      async (tx) => {
        await tx.$queryRaw`SELECT "id" FROM "companies" WHERE "id"=${a.companyId}::uuid FOR UPDATE`;
        const current = await tx.recurringExpenseTemplate.findFirst({
          where: { id, ...scope },
        });
        if (!current) throw new AuthorizationError();
        if (current.updatedAt.toISOString() !== input.expectedUpdatedAt)
          throw new Error("RECURRING_SCHEDULE_CHANGED");
        if (
          await tx.expenseTransaction.findFirst({
            where: {
              companyId: a.companyId,
              occurrenceKey: recurringOccurrenceKey(id, due),
            },
          })
        )
          throw new Error("RECURRING_OCCURRENCE_ALREADY_EXISTS");
        if (current.creationRequestKey) {
          const identities = await tx.accountOperationalAudit.findMany({
            where: {
              companyId: a.companyId,
              entityId: current.id,
              eventType: {
                in: [
                  "RECURRING_TEMPLATE_CREATED",
                  "RECURRING_CREATION_IDENTITY_CAPTURED",
                ],
              },
            },
          });
          if (
            !identities.some(
              (event) =>
                !!(event.metadata as { requestHash?: string } | null)
                  ?.requestHash,
            )
          )
            await audit(
              tx,
              a,
              "RECURRING_CREATION_IDENTITY_CAPTURED",
              "RECURRING_EXPENSE_TEMPLATE",
              id,
              {
                requestHash: recurringCreationHash({
                  ...current,
                  nextDueDate: current.anchorDate ?? current.nextDueDate,
                }),
              },
            );
        }
        const updated = await tx.recurringExpenseTemplate.update({
          where: { id },
          data: {
            frequency: input.frequency,
            amount: new D(input.amount),
            nextDueDate: due,
            ...(current.frequency !== input.frequency ||
            current.nextDueDate.getTime() !== due.getTime()
              ? { anchorDate: due }
              : {}),
          },
        });
        await audit(
          tx,
          a,
          "RECURRING_SCHEDULE_EDITED",
          "RECURRING_EXPENSE_TEMPLATE",
          id,
          {
            before: {
              frequency: current.frequency,
              amount: current.amount.toFixed(2),
              nextDueDate: current.nextDueDate.toISOString().slice(0, 10),
            },
            after: {
              frequency: updated.frequency,
              amount: updated.amount.toFixed(2),
              nextDueDate: input.nextDueDate,
            },
          },
        );
        return updated;
      },
      { isolationLevel: "Serializable" },
    ),
  );
}
export async function updateRecurringTemplate(id: string, raw: unknown) {
  return updateRecurringTemplateForActor(
    await actor("ACCOUNT_EXPENSE_ENTRY", true),
    id,
    raw,
  );
}
const allowedMime = new Set(["application/pdf", "image/jpeg", "image/png"]);
export async function addExpenseAttachmentForActor(
  a: Actor,
  expenseId: string,
  file: File,
) {
  if (!file.size || file.size > 10 * 1024 * 1024 || !allowedMime.has(file.type))
    throw new Error("INVALID_EXPENSE_ATTACHMENT");
  await scopedExpense(a, expenseId);
  const id = randomUUID(),
    key = `companies/${a.companyId}/expenses/${expenseId}/${id}`;
  await privateStorage().put(key, Buffer.from(await file.arrayBuffer()));
  try {
    return await db.$transaction(async (tx) => {
      const row = await tx.expenseAttachment.create({
        data: {
          id,
          companyId: a.companyId,
          expenseId,
          storageKey: key,
          displayName: attachmentDisplayName(file.name),
          mimeType: file.type,
          sizeBytes: file.size,
          uploadedById: a.id,
        },
      });
      await audit(tx, a, "ATTACHMENT_ADDED", "EXPENSE", expenseId, {
        attachmentId: id,
      });
      return row;
    });
  } catch (e) {
    await privateStorage()
      .delete(key)
      .catch(() => undefined);
    throw e;
  }
}
export async function downloadExpenseAttachmentForActor(a: Actor, id: string) {
  const row = await db.expenseAttachment.findFirst({
    where: { id, companyId: a.companyId },
  });
  if (!row) throw new AuthorizationError();
  await scopedExpense(a, row.expenseId);
  return {
    data: await privateStorage().get(row.storageKey),
    name: attachmentDisplayName(row.displayName),
    mimeType: row.mimeType,
  };
}

export async function createExpense(raw: unknown, occurrenceKey?: string) {
  return createExpenseForActor(
    await actor("ACCOUNT_EXPENSE_ENTRY", true),
    raw,
    occurrenceKey,
  );
}
export async function updateExpense(id: string, raw: unknown) {
  return updateExpenseForActor(
    await actor("ACCOUNT_EXPENSE_ENTRY", true),
    id,
    raw,
  );
}
export async function transitionExpense(
  id: string,
  to: ExpenseTransactionStatus,
  reason?: string,
) {
  const p = ["APPROVED", "REJECTED"].includes(to)
    ? "ACCOUNT_EXPENSE_APPROVE"
    : "ACCOUNT_EXPENSE_ENTRY";
  return transitionExpenseForActor(await actor(p, true), id, to, reason);
}
export async function postExpense(id: string) {
  return postExpenseForActor(await actor("ACCOUNT_EXPENSE_ENTRY", true), id);
}
export async function reverseExpense(
  id: string,
  entryDate: Date,
  reason: string,
) {
  return reverseExpenseForActor(
    await actor("ACCOUNT_EXPENSE_APPROVE", true),
    id,
    entryDate,
    reason,
  );
}
export async function listExpenses() {
  return listExpensesForActor(await actor("ACCOUNT_EXPENSE_VIEW"));
}
export async function getExpense(id: string) {
  return getExpenseForActor(await actor("ACCOUNT_EXPENSE_VIEW"), id);
}
export async function expenseOptions() {
  return expenseOptionsForActor(await actor("ACCOUNT_EXPENSE_VIEW"));
}
export async function createRecurringTemplate(raw: unknown) {
  return createRecurringTemplateForActor(
    await actor("ACCOUNT_EXPENSE_ENTRY", true),
    raw,
  );
}
export async function addExpenseAttachment(expenseId: string, file: File) {
  return addExpenseAttachmentForActor(
    await actor("ACCOUNT_EXPENSE_ENTRY", true),
    expenseId,
    file,
  );
}
export async function downloadExpenseAttachment(id: string) {
  return downloadExpenseAttachmentForActor(
    await actor("ACCOUNT_EXPENSE_VIEW"),
    id,
  );
}

export async function payRecurringExpense(id: string, raw: unknown) {
  return payRecurringExpenseForActor(
    await actor("ACCOUNT_EXPENSE_ENTRY", true),
    id,
    raw,
  );
}
