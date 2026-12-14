import {directoryPageForActor} from "@/lib/users/directory-page";
import {googleBackupStatus} from "@/lib/account/google-drive-backup";
import {ACCOUNT_NOTIFICATION_TABS,accountNotificationCategory} from "@/lib/account/notification-tabs";
import { pendingExpenseAlertsForActor } from "@/lib/account/expense-alerts";
import { updateQuickItemSettingForActor } from "@/lib/account/item-settings-quick";
import {
  updatePartySettingsForActor,
  savePartyAdditionalFieldsForActor,
} from "@/lib/account/party-settings";
import { backupReminderDue } from "@/lib/account/backup-settings";
import { duePaymentReminders } from "@/lib/account/payment-reminder-execution";
import {
  dueServiceReminders,
  completeServiceReminder,
} from "@/lib/account/service-reminders";
import { z } from "zod";
import { db } from "@/lib/db";
import { canUsePermission } from "@/lib/auth/permissions";
import { assertOperationalWrite } from "@/lib/billing/entitlement";
import {
  enabledModulesForCompany,
  updateModuleSettingsForActor,
} from "@/lib/account/modules";
import {
  BUSINESS_TYPES,
  MODULE_SETUP_CATALOG,
  optionalModulesFromStored,
  recommendedSetupModules,
} from "@/lib/account/module-setup";
import {
  updateAccountSettingsForActor,
  listDefaultItemUnits,
  updateItemSettingsForActor,
  updateTransactionSettingsForActor,
  saveCustomFieldForActor,
  updateGeneralSettingsForActor,
} from "@/lib/account/settings";
import { taxProfileInput } from "@/lib/account/tax";
import { mobileAccountActor } from "./account-transactions";
import type { MobileAppPrincipal } from "./auth";
import { PREFIX_TYPES } from "@/lib/account/transaction-settings";

const actor = (
  u: MobileAppPrincipal,
  permission: Parameters<typeof canUsePermission>[2],
) => {
  const a = mobileAccountActor(u);
  if (!canUsePermission(a, u.productEdition, permission))
    throw new Error("MOBILE_FORBIDDEN");
  return a;
};
const admin = (u: MobileAppPrincipal) => {
  const a = actor(u, "ACCOUNT_SETTINGS");
  if (a.accountRole !== "ACCOUNT_ADMIN") throw new Error("MOBILE_FORBIDDEN");
  return a;
};
const branchWhere = (a: ReturnType<typeof mobileAccountActor>) =>
  a.branchAccessScope === "SELECTED_BRANCHES"
    ? { id: { in: a.branchIds ?? [] } }
    : {};
export async function mobileSettings(u: MobileAppPrincipal) {
  const a = actor(u, "ACCOUNT_SETTINGS");
  const [settings, fields, templates, modules, branches, numberingSeries, invoiceBanks, defaultItemUnits] =
    await Promise.all([
      db.accountSettings.findUnique({ where: { companyId: a.companyId } }),
      db.customFieldDefinition.findMany({
        where: { companyId: a.companyId },
        orderBy: [{ entityType: "asc" }, { position: "asc" }],
      }),
      db.printTemplate.findMany({
        where: { companyId: a.companyId },
        orderBy: [{ documentType: "asc" }, { version: "desc" }],
      }),
      enabledModulesForCompany(a.companyId),
      db.branch.findMany({
        where: { companyId: a.companyId, ...branchWhere(a) },
        orderBy: { name: "asc" },
      }),
      db.numberingSeries.findMany({
        where: {
          companyId: a.companyId,
          ...(a.branchAccessScope === "SELECTED_BRANCHES"
            ? { branchId: { in: a.branchIds ?? [] } }
            : {}),
          seriesKey: { in: PREFIX_TYPES.map(([key]) => key) },
        },
        select: { branchId: true, seriesKey: true, prefix: true },
      }),
      db.moneyAccount.findMany({where:{companyId:a.companyId,type:"BANK",isActive:true,...(a.branchAccessScope==="SELECTED_BRANCHES"?{OR:[{branchId:null},{branchId:{in:a.branchIds??[]}}]}:{})},select:{id:true,name:true},orderBy:{name:"asc"}}),
      listDefaultItemUnits(a.companyId),
    ]);
  return {
    defaultItemUnits,
    googleBackup:a.accountRole==="ACCOUNT_ADMIN"?await googleBackupStatus(a.companyId):undefined,
    invoiceBanks,
    settings,
    fields,
    templates,
    modules: optionalModulesFromStored(modules),
    businessTypes: BUSINESS_TYPES,
    catalog: MODULE_SETUP_CATALOG,
    recommendations: recommendedSetupModules(
      settings?.businessType ?? "OTHER_MIXED",
    ),
    recommendationsByBusinessType: Object.fromEntries(
      BUSINESS_TYPES.map((type) => [
        type.key,
        recommendedSetupModules(type.key),
      ]),
    ),
    branches,
    numberingSeries,
  };
}
export async function mobileSaveSettings(
  u: MobileAppPrincipal,
  section: string,
  raw: unknown,
) {
  const a = admin(u);
  await assertOperationalWrite(a.companyId);
  if(section === "manual-backup-confirmation") {const {confirmManualBackupSaved}=await import("@/lib/account/backup-settings");return confirmManualBackupSaved(a,raw);}
  if(section === "tax-catalog") {
    const {saveTaxCatalogEntry}=await import("@/lib/account/tax-catalog");
    const input=z.object({kind:z.enum(["RATE","GROUP"]),name:z.string(),rate:z.string(),cgst:z.string().optional(),sgst:z.string().optional()}).strict().parse(raw);
    const fd=new FormData();for(const [key,value] of Object.entries(input))if(key!=="kind"&&value!==undefined)fd.set(key,value);
    return saveTaxCatalogEntry(a,input.kind,fd);
  }
  if (section === "item-settings-quick")
    return updateQuickItemSettingForActor(a, raw);
  if (section === "sales-invoice-prefix") {
    const v = z
      .object({
        branchId: z.string().guid(),
        prefix: z.string().trim().max(30),
      })
      .strict()
      .parse(raw);
    if (
      !(await db.branch.findFirst({
        where: {
          id: v.branchId,
          companyId: a.companyId,
          isActive: true,
          ...branchWhere(a),
        },
      }))
    )
      throw new Error("MOBILE_FORBIDDEN");
    return db.$transaction(async (tx) => {
      const existing = await tx.numberingSeries.findFirst({
        where: {
          companyId: a.companyId,
          branchId: v.branchId,
          seriesKey: "SALES_INVOICE",
        },
      });
      const series = existing
        ? await tx.numberingSeries.update({
            where: { id: existing.id },
            data: { prefix: v.prefix },
          })
        : await tx.numberingSeries.create({
            data: {
              companyId: a.companyId,
              branchId: v.branchId,
              seriesKey: "SALES_INVOICE",
              prefix: v.prefix,
              padding: 2,
            },
          });
      await tx.accountingAuditEvent.create({
        data: {
          companyId: a.companyId,
          actorUserId: a.id,
          eventType: "SETTINGS_CHANGED",
          entityType: "ACCOUNT_SETTINGS",
          entityId: a.companyId,
          metadata: {
            sections: ["NUMBERING_PREFIXES"],
            branchId: v.branchId,
            source: "ANDROID_SALE",
          },
        },
      });
      return {
        branchId: v.branchId,
        prefix: series.prefix,
        suffix: series.suffix,
        padding: series.padding,
        nextSequence: Number(series.nextSequence),
      };
    });
  }
  if (section === "settings") return updateAccountSettingsForActor(a, raw);
  if (section === "general") {
    return updateGeneralSettingsForActor(a, raw);
  }
  if (section === "party-settings") return updatePartySettingsForActor(a, raw);
  if (section === "party-additional-fields")
    return savePartyAdditionalFieldsForActor(a, raw);
  if (section === "transaction-settings")
    return updateTransactionSettingsForActor(a, raw);
  if (section === "modules") return updateModuleSettingsForActor(a, raw);
  if (section === "item-settings") return updateItemSettingsForActor(a, raw);
  if (section === "custom-fields") return saveCustomFieldForActor(a, raw);
  if (section === "print-templates") {
    const v = z
      .object({
        documentType: z.enum([
          "INVOICE",
          "QUOTATION",
          "PURCHASE_ORDER",
          "RECEIPT",
          "BOQ",
        ]),
        name: z.string().min(1).max(120),
        paperSize: z.enum(["A4", "THERMAL_80MM"]),
        isDefault: z.boolean(),
        config: z.object({
          accentColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
          showBank: z.boolean(),
          showUpiQr: z.boolean(),
          showSignature: z.boolean(),
          footer: z.string().max(500),
        }),
        branchId: z.string().guid().nullable().optional(),
      })
      .parse(raw);
    if (
      v.branchId &&
      !(await db.branch.findFirst({
        where: { id: v.branchId, companyId: a.companyId, ...branchWhere(a) },
      }))
    )
      throw new Error("MOBILE_FORBIDDEN");
    const latest = await db.printTemplate.aggregate({
      where: {
        companyId: a.companyId,
        branchId: v.branchId ?? null,
        documentType: v.documentType,
        name: v.name,
      },
      _max: { version: true },
    });
    return db.printTemplate.create({
      data: {
        ...v,
        branchId: v.branchId ?? null,
        companyId: a.companyId,
        version: (latest._max.version ?? 0) + 1,
        createdById: a.id,
      },
    });
  }
  throw new Error("INVALID_SECTION");
}
export async function mobileNotifications(
  u: MobileAppPrincipal,
  query: unknown = {},
) {
  const a = actor(u, "ACCOUNT_DASHBOARD");
  const alerts = await pendingExpenseAlertsForActor(a, query);
  const rows = [
    ...alerts.rows.map((x) => ({
      ...x,
      type: "EXPENSE_APPROVAL",
      isRead: false,
      navigationTarget: `/workspace/account/expenses/${x.id}`,
    })),
    ...(await dueServiceReminders(alerts.scopedActor)).map((x) => ({
      ...x,
      isRead: false,
    })),
    ...(await duePaymentReminders(alerts.scopedActor)).map((x) => ({
      ...x,
      isRead: false,
    })),
    ...(a.accountRole === "ACCOUNT_ADMIN" &&
    (await backupReminderDue(a.companyId))
      ? [
          {
            id: "BACKUP_DUE",
            type: "BACKUP_REMINDER",
            title: "Your manual backup is due",
            navigationTarget: "/workspace/account/utilities/backup",
            isRead: false,
          },
        ]
      : []),
  ];
  return {
    rows:rows.map(row=>({...row,notificationCategory:accountNotificationCategory(row.type)})),
    tabs:ACCOUNT_NOTIFICATION_TABS,
    expenseTotal: alerts.total,
    expenseOffset: alerts.offset,
    expenseLimit: alerts.limit,
    hasMoreExpenses: alerts.hasMore,
    branchContext: alerts.branchContext,
  };
}
export async function mobileTax(
  u: MobileAppPrincipal,
  raw?: Record<string, string>,
) {
  const a = actor(u, "ACCOUNT_REPORTS");
  const settings = await db.accountSettings.findUnique({
      where: { companyId: a.companyId },
    }),
    branches = await db.branch.findMany({
      where: { companyId: a.companyId, isActive: true, ...branchWhere(a) },
      orderBy: { name: "asc" },
    });
  if (!raw) return { settings, branches };
  return { settings, branches, report: await gstReportForMobile(a, raw) };
}
async function gstReportForMobile(
  a: ReturnType<typeof mobileAccountActor>,
  raw: Record<string, string>,
) {
  const from = new Date(raw.from),
    to = new Date(raw.to);
  if (to < from) throw new Error("INVALID_DATE_RANGE");
  const branchId = raw.branchId || undefined;
  if (
    branchId &&
    a.branchAccessScope === "SELECTED_BRANCHES" &&
    !a.branchIds?.includes(branchId)
  )
    throw new Error("MOBILE_FORBIDDEN");
  const docs = await db.commercialDocument.findMany({
    where: {
      companyId: a.companyId,
      status: "POSTED",
      issueDate: { gte: from, lte: to },
      type: {
        in: ["SALES_INVOICE", "CREDIT_NOTE", "PURCHASE_BILL", "DEBIT_NOTE"],
      },
      ...(branchId
        ? { branchId }
        : a.branchAccessScope === "SELECTED_BRANCHES"
          ? { branchId: { in: a.branchIds ?? [] } }
          : {}),
    },
    orderBy: { issueDate: "asc" },
  });
  return docs;
}
export async function mobileSaveTax(u: MobileAppPrincipal, raw: unknown) {
  const a = admin(u);
  await assertOperationalWrite(a.companyId);

  const d = raw as Record<string, unknown>;
  if (d.branchId) {
    const branchId = String(d.branchId),
      v = taxProfileInput.parse(d.profile);
    if (
      a.branchAccessScope === "SELECTED_BRANCHES" &&
      !a.branchIds?.includes(branchId)
    )
      throw new Error("MOBILE_FORBIDDEN");
    return db.branch.updateMany({
      where: { id: branchId, companyId: a.companyId, isActive: true },
      data: {
        gstin: v.gstin ?? null,
        gstStateCode: v.stateCode,
        gstRegistrationType: v.registrationType,
      },
    });
  }
  const v = z
    .object({
      gstRegistrationType: z.enum([
        "UNREGISTERED",
        "REGULAR",
        "COMPOSITION",
        "SEZ",
      ]),
      defaultStateCode: z
        .string()
        .regex(/^\d{2}$/)
        .optional(),
      compositionEnabled: z.boolean(),
      defaultTaxMode: z.enum(["EXCLUSIVE", "INCLUSIVE"]),
    })
    .parse(raw);
  if (v.compositionEnabled && v.gstRegistrationType !== "COMPOSITION")
    throw new Error("COMPOSITION_REGISTRATION_REQUIRED");
  return db.accountSettings.upsert({
    where: { companyId: a.companyId },
    create: { companyId: a.companyId, ...v },
    update: v,
  });
}
export async function mobileUtilities(u: MobileAppPrincipal, kind: string,query:unknown={}) {
  const a = actor(
    u,
    kind === "audit" || kind === "recycle-bin" || kind === "verification"
      ? "ACCOUNT_SETTINGS"
      : "ACCOUNT_REPORTS",
  );
  if (kind === "audit") {
    const {auditHistoryPageForActor}=await import("@/lib/account/audit-history");
    return auditHistoryPageForActor(a,query);
  }
  if (kind === "recycle-bin") {
    if (!query || typeof query !== "object" || !("paged" in query) || query.paged !== "true") {
      return db.accountRecycleRecord.findMany({ where: { companyId: a.companyId, restoredAt: null, purgedAt: null }, orderBy: [{ archivedAt: "desc" }, { id: "desc" }], take: 100 });
    }
    const { recycleListForCompany } = await import("@/lib/account/recycle-list");
    const result = await recycleListForCompany(a.companyId, query);
    return result.hasMore ? [...result.items, { hasMore: true }] : result.items;
  }
  if (kind === "verification") {
    const { verifyCompanyAccountDataForActor } = await import("@/lib/account/utilities");
    return verifyCompanyAccountDataForActor(a);
  }
  if(kind==="export-types")return (await import("@/lib/account/transfer-access")).availableTransferTypes(a);
  if (kind === "imports") {
    const importer = actor(u, "ACCOUNT_ACCOUNTS");
    const { assertImportPreviewScope } = await import("@/lib/account/imports");
    const jobs = await db.accountImportJob.findMany({
      where: { companyId: importer.companyId },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 100,
      select: { id: true, fileName: true, importType: true, status: true, createdAt: true, metadata: true },
    });
    return jobs.flatMap(({ metadata, ...job }) => {
      if (!metadata || typeof metadata !== "object" || !("rows" in metadata) || !Array.isArray(metadata.rows)) return [];
      try {
        assertImportPreviewScope(importer, metadata as never);
        return [job];
      } catch (error) {
        if (error instanceof Error && error.message === "IMPORT_BRANCH_OUTSIDE_SCOPE") return [];
        throw error;
      }
    });
  }
  throw new Error("INVALID_SECTION");
}

export async function mobileSignatureUpload(u: MobileAppPrincipal, file: File) {
  const a = admin(u);
  await assertOperationalWrite(a.companyId);

  const { uploadAuthorizedSignatureForActor } =
    await import("@/lib/account/signatures");
  return uploadAuthorizedSignatureForActor(a, file);
}
export async function mobileSignatureRemove(u: MobileAppPrincipal) {
  const a = admin(u);
  await assertOperationalWrite(a.companyId);

  const { removeCurrentAuthorizedSignatureForActor } =
    await import("@/lib/account/signatures");
  return removeCurrentAuthorizedSignatureForActor(a);
}
export async function mobileSignatureImage(u: MobileAppPrincipal) {
  const a = actor(u, "ACCOUNT_SETTINGS"),
    row = await db.authorizedSignatureVersion.findFirst({
      where: { companyId: a.companyId, isCurrent: true },
      orderBy: { createdAt: "desc" },
    });
  if (!row) throw new Error("SIGNATURE_NOT_FOUND");
  const { privateStorage } = await import("@/lib/storage");
  return privateStorage().get(row.objectKey);
}
export async function mobileImportPreview(
  u: MobileAppPrincipal,
  type: string,
  file: File,
  updateExisting: boolean,
) {
  const permission =
      type === "OPENING_BALANCES"
        ? "ACCOUNT_OPENING_BALANCE"
        : "ACCOUNT_ACCOUNTS",
    a = actor(u, permission);
  await assertOperationalWrite(a.companyId);
  if (file.size < 1 || file.size > 10 * 1024 * 1024)
    throw new Error("INVALID_IMPORT_FILE");
  const {
    ACCOUNT_IMPORT_TYPES,
    previewAccountImportForActor,
    saveImportPreviewForActor,
  } = await import("@/lib/account/imports");
  if (!ACCOUNT_IMPORT_TYPES.includes(type as never))
    throw new Error("UNSUPPORTED_IMPORT");
  const preview = await previewAccountImportForActor(a, {
    type: type as never,
    fileName: file.name,
    bytes: new Uint8Array(await file.arrayBuffer()),
    updateExisting,
  });
  const job = await saveImportPreviewForActor(a, preview);
  const stored=await db.accountImportJob.findFirstOrThrow({where:{id:job.id,companyId:a.companyId},select:{metadata:true}});
  return { job, ...(stored.metadata as unknown as typeof preview) };
}
export async function mobileImportDetail(u: MobileAppPrincipal, id: string) {
  const a = actor(u, "ACCOUNT_ACCOUNTS"),
    row = await db.accountImportJob.findFirst({
      where: { id, companyId: a.companyId },
    });
  if (!row) throw new Error("MOBILE_FORBIDDEN");
  const {assertImportPreviewScope} = await import("@/lib/account/imports");
  assertImportPreviewScope(a, row.metadata as never);
  return row;
}
export async function mobileImportExecute(u: MobileAppPrincipal, id: string) {
  const a = actor(u, "ACCOUNT_ACCOUNTS");
  await assertOperationalWrite(a.companyId);
  const { executeAccountImportForActor } =
    await import("@/lib/account/imports");
  return executeAccountImportForActor(a, id);
}
export async function mobileExport(
  u: MobileAppPrincipal,
  type: string,
  format: string,
) {
  const a = actor(u, "ACCOUNT_REPORTS"),
    { exportAccountDataForActor } = await import("@/lib/account/exports");
  return exportAccountDataForActor(a, type, format);
}
export async function mobileBackup(u: MobileAppPrincipal,includePrivateFiles=false) {
  const a = admin(u),
    { createAccountBackupForActor } = await import("@/lib/account/utilities");
  const {isCompanyRestoreOwner}=await import("@/lib/account/restore-owner");
  return createAccountBackupForActor(a,false,includePrivateFiles,undefined,undefined,await isCompanyRestoreOwner(a));
}
export async function mobileProjectArchive(u: MobileAppPrincipal, projectId: string) {
  const a = admin(u);
  await assertOperationalWrite(a.companyId);
  const { archiveProjectForActor } = await import("@/lib/account/utilities");
  return archiveProjectForActor(a, projectId, "Archived by account administrator");
}
export async function mobileRecycleRestore(u: MobileAppPrincipal, id: string) {
  const a = admin(u);
  await assertOperationalWrite(a.companyId);

  const { restoreMasterForActor } = await import("@/lib/account/utilities");
  return restoreMasterForActor(a, id);
}
export async function mobileAccountUsers(u: MobileAppPrincipal,query?:{q?:string;page?:string}) {
  const a=actor(u, "ACCOUNT_USER_ADMIN");
  const { getProductUserManagementContextForActor } =
    await import("@/lib/users/product-user-management");
  const context=await getProductUserManagementContextForActor(a as never,{omitDirectory:!!query});
  if(!query)return context;
  const page=await directoryPageForActor(a,"account-access",query);
  return {...context,users:page.users,directory:{q:page.q,page:page.page,pageSize:page.pageSize,total:page.total,totalPages:page.totalPages,hasMore:page.hasMore}};
}
export async function mobileAccountUserSave(
  u: MobileAppPrincipal,
  raw: unknown,
  edit = false,
) {
  const a=actor(u, "ACCOUNT_USER_ADMIN");
  await assertOperationalWrite(u.companyId);
  const service = await import("@/lib/users/product-user-management");
  const saved=await (edit
    ? service.editAccountUserForActor(a as never, raw)
    : service.createAccountUserForActor(a as never, raw));
  const id=saved&&typeof saved==="object"&&"id" in saved?String(saved.id):edit?(raw as {userId?:string}).userId:undefined;
  return {ok:true,id};
}

export async function mobileCompleteServiceReminder(
  u: MobileAppPrincipal,
  raw: unknown,
) {
  const a = actor(u, "ACCOUNT_DASHBOARD");
  await assertOperationalWrite(a.companyId);
  const input = z
    .object({
      lineId: z.string().guid(),
      branchId: z.string().guid().optional(),
      scope: z.literal("all").optional(),
    })
    .strict()
    .parse(raw);
  const alerts = await pendingExpenseAlertsForActor(
    a,
    { branchId: input.branchId, scope: input.scope },
    true,
  );
  return completeServiceReminder(alerts.scopedActor, input.lineId);
}
