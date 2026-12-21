import crypto from "crypto";
import { AssetType, Prisma } from "@prisma/client";
import { z } from "zod";
import { AuthorizationError } from "@/lib/auth/authorization";
import { canUsePermission } from "@/lib/auth/permissions";
import { postJournalInTx } from "@/lib/accounting/service";
import { ensureOpenFinancialYearForDate } from "./financial-year";
import { inAccountTransaction } from "./transaction-scope";
import type { ProjectActor } from "./project-accounting-guard";

const D = Prisma.Decimal;

export const ownerAssetContributionSchema = z.object({
  idempotencyKey: z.string().guid(),
  branchId: z.string().guid(),
  ownerFinancialAccountId: z.string().guid(),
  name: z.string().trim().min(1).max(240),
  assetType: z.nativeEnum(AssetType).prefault("EQUIPMENT"),
  category: z.string().trim().max(120).optional(),
  agreedValue: z
    .union([z.number(), z.string()])
    .refine(
      (value) => /^\d+(?:\.\d{1,2})?$/.test(String(value).trim()),
      "Enter a valid positive agreed value with up to 2 decimal places.",
    ),
  contributionDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  description: z.string().trim().max(2000).optional(),
});

function contributionHash(
  input: z.infer<typeof ownerAssetContributionSchema>,
): string {
  return crypto
    .createHash("sha256")
    .update(
      JSON.stringify({
        branchId: input.branchId,
        ownerFinancialAccountId: input.ownerFinancialAccountId,
        name: input.name,
        assetType: input.assetType,
        category: input.category ?? "",
        agreedValue: new D(input.agreedValue).toFixed(2),
        contributionDate: input.contributionDate,
        description: input.description ?? "",
      }),
    )
    .digest("hex");
}

/**
 * Records a direct non-cash owner asset contribution:
 *   DR Fixed Assets (agreedValue)
 *   CR Owner Capital Ledger (agreedValue)
 * Creates the Asset register entry in the same serializable transaction
 * with no artificial cash/bank movement. Idempotent via creationRequestKey.
 */
export async function postOwnerAssetContributionForActor(
  actor: ProjectActor,
  raw: unknown,
) {
  if (
    !actor.companyId ||
    !canUsePermission(actor, "SALESPUNCH360_ACCOUNT", "ACCOUNT_JOURNAL_POST") ||
    !canUsePermission(actor, "SALESPUNCH360_ACCOUNT", "ACCOUNT_MASTER_WRITE")
  ) {
    throw new AuthorizationError();
  }
  const d = ownerAssetContributionSchema.parse(raw);
  if (
    actor.branchAccessScope === "SELECTED_BRANCHES" &&
    !actor.branchIds?.includes(d.branchId)
  ) {
    throw new AuthorizationError();
  }
  const value = new D(d.agreedValue);
  if (!value.isFinite() || value.lte(0)) {
    throw new Error("INVALID_AMOUNT");
  }
  const requestHash = contributionHash(d);

  return inAccountTransaction(undefined, async (tx) => {
    const existing = await tx.asset.findFirst({
      where: {
        companyId: actor.companyId!,
        creationRequestKey: d.idempotencyKey,
      },
      select: { id: true, assetNumber: true, creationRequestHash: true },
    });
    if (existing) {
      if (
        existing.creationRequestHash &&
        existing.creationRequestHash !== requestHash
      ) {
        throw new Error("IDEMPOTENCY_KEY_REUSED");
      }
      return {
        id: existing.id,
        assetNumber: existing.assetNumber,
        replayed: true,
      };
    }

    const [branch, owner] = await Promise.all([
      tx.branch.findFirst({
        where: {
          id: d.branchId,
          companyId: actor.companyId!,
          isActive: true,
        },
        select: { id: true },
      }),
      tx.ownerFinancialAccount.findFirst({
        where: {
          id: d.ownerFinancialAccountId,
          companyId: actor.companyId!,
          isActive: true,
        },
        select: { id: true, name: true, capitalLedgerId: true },
      }),
    ]);
    if (!branch || !owner) throw new Error("NOT_FOUND");

    const entryDate = new Date(`${d.contributionDate}T00:00:00.000Z`);
    const fy = await ensureOpenFinancialYearForDate(
      actor.companyId!,
      entryDate,
      tx,
    );

    const fixedAssetLedger =
      (await tx.ledgerAccount.findFirst({
        where: {
          companyId: actor.companyId!,
          systemKey: "FIXED_ASSETS",
        },
        select: { id: true },
      })) ??
      (await tx.ledgerAccount.create({
        data: {
          companyId: actor.companyId!,
          code: "1500",
          name: "Fixed Assets",
          accountClass: "ASSET",
          normalBalance: "DEBIT",
          systemKey: "FIXED_ASSETS",
          isSystem: true,
          isActive: true,
        },
        select: { id: true },
      }));

    const assetId = crypto.randomUUID();
    const assetNumber = `AST-OC-${d.contributionDate.replace(/-/g, "")}-${assetId.slice(0, 6).toUpperCase()}`;

    await postJournalInTx(tx, {
      id: actor.id,
      companyId: actor.companyId!,
      branchAccessScope: actor.branchAccessScope,
      branchIds: actor.branchIds,
    }, {
      financialYearId: fy.id,
      branchId: branch.id,
      entryDate,
      reference: `Owner Asset Contribution: ${d.name} (${owner.name})`.slice(0, 160),
      sourceType: "MANUAL_JOURNAL",
      sourceId: assetId,
      postingPurpose: "PRIMARY",
      lines: [
        {
          ledgerAccountId: fixedAssetLedger.id,
          debit: value.toFixed(2),
          credit: "0",
        },
        {
          ledgerAccountId: owner.capitalLedgerId,
          debit: "0",
          credit: value.toFixed(2),
        },
      ],
    });

    const created = await tx.asset.create({
      data: {
        id: assetId,
        companyId: actor.companyId!,
        branchId: branch.id,
        assetNumber,
        creationRequestKey: d.idempotencyKey,
        creationRequestHash: requestHash,
        name: d.name,
        assetType: d.assetType,
        category: d.category || null,
        purchaseDate: entryDate,
        effectiveDate: entryDate,
        purchaseValue: value,
        description: d.description
          ? `${d.description}\n[Contributed directly by ${owner.name}]`
          : `Contributed directly by ${owner.name} (non-cash capital contribution)`,
        assetLedgerId: fixedAssetLedger.id,
        createdById: actor.id,
      },
      select: { id: true, assetNumber: true },
    });

    return { id: created.id, assetNumber: created.assetNumber, replayed: false };
  });
}
