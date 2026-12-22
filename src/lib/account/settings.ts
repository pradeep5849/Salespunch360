import { supportsCustomFieldPrint } from "./custom-field-print-policy";
import { Prisma, CustomFieldDataType, CustomFieldEntity, PrintPaperSize } from "@prisma/client";
import { z } from "zod";
import { businessCurrencySchema, recordedCurrencyHistory } from "./business-currency";
import { db } from "@/lib/db";
import { AuthorizationError, requirePermission, requirePermissionForMutation } from "@/lib/auth/authorization";
import {LEGACY_DEFAULT_ACCOUNT_MODULES} from "./modules";
import type {ProjectActor} from "./projects";
import {assertItemSettings,resolveItemSettings} from "./item-settings-policy";
import { normalizeTransactionPreferences, PREFIX_TYPES, transactionPreferencesSchema } from "./transaction-settings";

const defaultsSchema = z.object({ defaultDueDays: z.coerce.number().int().min(0).max(365).optional(), salesTerms: z.string().max(10000).optional(), purchaseTerms: z.string().max(10000).optional(), projectTerms: z.string().max(10000).optional() }).strict();
const printProfileSchema = z.object({ displayName: z.string().max(160).optional(), bankName: z.string().max(120).optional(), accountName: z.string().max(120).optional(), accountNumber: z.string().regex(/^[0-9Xx* -]{4,30}$/).optional(), ifsc: z.string().regex(/^[A-Z]{4}0[A-Z0-9]{6}$/).optional(), upiId: z.string().regex(/^[\w.\-]{2,256}@[A-Za-z]{2,64}$/).optional(), upiPayeeName: z.string().max(120).optional(), authorizedSignatory: z.string().max(120).optional() }).strict();

export async function getAccountSettings() { const actor = await requirePermission("ACCOUNT_SETTINGS"); return db.accountSettings.findUnique({ where: { companyId: actor.companyId! } }); }
export function listDefaultItemUnits(companyId: string) {
  return db.accountUnit.findMany({
    where: { companyId, isActive: true },
    orderBy: [{ name: "asc" }, { id: "asc" }],
    select: { name: true, symbol: true },
  });
}

export async function getItemSettingsData() {
  const actor = await requirePermission("ACCOUNT_SETTINGS");
  const companyId = actor.companyId!;
  const [settings, units] = await Promise.all([
    db.accountSettings.findUnique({ where: { companyId } }),
    listDefaultItemUnits(companyId),
  ]);
  return { settings, units };
}
export async function getTransactionSettingsData() { const actor=await requirePermission("ACCOUNT_SETTINGS");const [settings,branches]=await Promise.all([db.accountSettings.findUnique({where:{companyId:actor.companyId!}}),db.branch.findMany({where:{companyId:actor.companyId!,isActive:true,...(actor.branchAccessScope==="SELECTED_BRANCHES"?{id:{in:actor.branchIds??[]}}:{})},orderBy:{name:"asc"},select:{id:true,name:true}})]);return{companyId:actor.companyId!,settings,branches}; }
export async function updateAccountSettingsForActor(actor:{id:string;companyId:string|null;accountRole?:string|null},raw:unknown){
 if(!actor.companyId||actor.accountRole!=="ACCOUNT_ADMIN")throw new AuthorizationError();
 const input=z.object({expenseApprovalRequired:z.boolean(),expenseApprovalThreshold:z.string(),negativeStockAllowed:z.boolean(),transactionDefaults:defaultsSchema,printProfile:printProfileSchema}).strict().parse(raw);
 const threshold=new Prisma.Decimal(input.expenseApprovalThreshold);if(!threshold.isFinite()||threshold.isNegative())throw new Error("INVALID_APPROVAL_THRESHOLD");
 return db.$transaction(async tx=>{
 await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${actor.companyId!+":account-settings"}))`;
 const current=await tx.accountSettings.findUnique({where:{companyId:actor.companyId!},select:{transactionDefaults:true,printProfile:true}}),transactionDefaults={...((current?.transactionDefaults as Record<string,unknown>|null)??{}),...input.transactionDefaults},printProfile={...((current?.printProfile as Record<string,unknown>|null)??{}),...input.printProfile} as Prisma.InputJsonValue;
 const data={expenseApprovalRequired:input.expenseApprovalRequired,expenseApprovalThreshold:threshold,negativeStockAllowed:input.negativeStockAllowed,transactionDefaults,printProfile};
 const row=await tx.accountSettings.upsert({where:{companyId:actor.companyId!},create:{companyId:actor.companyId!,...data},update:data});
 await tx.accountingAuditEvent.create({data:{companyId:actor.companyId!,actorUserId:actor.id,eventType:"SETTINGS_CHANGED",entityType:"ACCOUNT_SETTINGS",entityId:actor.companyId!,metadata:{sections:["TRANSACTIONS","INVENTORY","APPROVALS","PRINT_PROFILE"]}}});return row;
 });
}
export async function updateAccountSettings(raw:unknown){return updateAccountSettingsForActor(await requirePermissionForMutation("ACCOUNT_SETTINGS"),raw)}


export async function updateItemSettingsForActor(
  actor: { id: string; companyId: string | null; accountRole?: string | null },
  raw: unknown,
) {
  const { companyId } = actor;
  if (!companyId || actor.accountRole !== "ACCOUNT_ADMIN")
    throw new AuthorizationError();
  const input = resolveItemSettings(raw);
  input.defaultUnit = input.defaultUnit.trim();
  assertItemSettings(input);
  return db.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${companyId + ":account-settings"}))`;
    const current = await tx.accountSettings.findUnique({
      where: { companyId },
      select: { itemSettings: true },
    });
    const existing = (current?.itemSettings as Record<string, unknown> | null) ?? {};
    // Existing legacy values can be preserved on an unrelated settings save.
    if (input.defaultUnit && input.defaultUnit !== existing.defaultUnit) {
      const match = { equals: input.defaultUnit, mode: "insensitive" as const };
      const unit = await tx.accountUnit.findFirst({
        where: { companyId, isActive: true, OR: [{ name: match }, { symbol: match }] },
        select: { symbol: true },
      });
      if (!unit) throw new Error("INVALID_DEFAULT_UNIT");
    }
    const itemSettings = { ...existing, ...input } as Prisma.InputJsonValue;
    const row = await tx.accountSettings.upsert({
      where: { companyId },
      create: { companyId, itemSettings },
      update: { itemSettings },
    });
    await tx.accountingAuditEvent.create({
      data: {
        companyId,
        actorUserId: actor.id,
        eventType: "SETTINGS_CHANGED",
        entityType: "ACCOUNT_SETTINGS",
        entityId: companyId,
        metadata: { sections: ["ITEMS"], before: existing as Prisma.InputJsonValue, after: itemSettings },
      },
    });
    return row;
  });
}
export async function updateItemSettings(raw:unknown){return updateItemSettingsForActor(await requirePermissionForMutation("ACCOUNT_SETTINGS"),raw)}


export async function updateTransactionSettingsForActor(actor:ProjectActor,raw: unknown) {
  if (actor.accountRole !== "ACCOUNT_ADMIN") throw new AuthorizationError();
  const input = z.object({
    preferences: transactionPreferencesSchema,
    branchId: z.string().guid(),
    prefixes: z.record(z.string(), z.string().trim().max(30)),
  }).strict().parse(raw);
  const branch = await db.branch.findFirst({ where: { id: input.branchId, companyId: actor.companyId!, isActive: true } });
  if (!branch || actor.branchAccessScope === "SELECTED_BRANCHES" && !actor.branchIds?.includes(branch.id)) throw new AuthorizationError();
  const allowedPrefixes = new Set(PREFIX_TYPES.map(([key]) => key));
  if (Object.keys(input.prefixes).some(key => !allowedPrefixes.has(key as never))) throw new Error("INVALID_PREFIX_TYPE");
  return db.$transaction(async tx => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${actor.companyId! + ":account-settings"}))`;
    const current = await tx.accountSettings.findUnique({ where: { companyId: actor.companyId! }, select: { transactionDefaults: true, itemSettings: true } });
    const defaults = (current?.transactionDefaults as Record<string, unknown> | null) ?? {};
    const itemSettings = (current?.itemSettings as Record<string, unknown> | null) ?? {};
    const preferences = normalizeTransactionPreferences(input.preferences);
    const settings = await tx.accountSettings.upsert({
      where: { companyId: actor.companyId! },
      create: { companyId: actor.companyId!, transactionDefaults: { ...defaults, transactionPreferences: preferences }, itemSettings: { ...itemSettings, barcodeScanning: preferences.barcodeScanning } },
      update: { transactionDefaults: { ...defaults, transactionPreferences: preferences }, itemSettings: { ...itemSettings, barcodeScanning: preferences.barcodeScanning } },
    });
    for (const [seriesKey, prefix] of Object.entries(input.prefixes)) {
      const existing = await tx.numberingSeries.findFirst({ where: { companyId: actor.companyId!, branchId: branch.id, seriesKey } });
      if (existing) await tx.numberingSeries.update({ where: { id: existing.id }, data: { prefix } });
      else await tx.numberingSeries.create({ data: { companyId: actor.companyId!, branchId: branch.id, seriesKey, prefix, padding: seriesKey === "SALES_INVOICE" ? 2 : 6 } });
    }
    await tx.accountingAuditEvent.create({ data: { companyId: actor.companyId!, actorUserId: actor.id, eventType: "SETTINGS_CHANGED", entityType: "ACCOUNT_SETTINGS", entityId: actor.companyId!, metadata: { sections: ["TRANSACTION_SETTINGS", "NUMBERING_PREFIXES"], branchId: branch.id } } });
    return settings;
  });
}

export async function updateTransactionSettings(raw:unknown){return updateTransactionSettingsForActor(await requirePermissionForMutation("ACCOUNT_SETTINGS") as ProjectActor,raw)}

export async function updateShareAsPreferenceForActor(actor: ProjectActor, raw: unknown) {
  if (actor.accountRole !== "ACCOUNT_ADMIN" || !actor.companyId) throw new AuthorizationError();
  const input = z.object({ shareAs: z.enum(["ASK", "PDF", "IMAGE"]) }).strict().parse(raw);
  return db.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${actor.companyId! + ":account-settings"}))`;
    const current = await tx.accountSettings.findUnique({
      where: { companyId: actor.companyId! },
      select: { transactionDefaults: true },
    });
    const defaults = (current?.transactionDefaults as Record<string, unknown> | null) ?? {};
    const preferences = normalizeTransactionPreferences({
      ...(defaults.transactionPreferences && typeof defaults.transactionPreferences === "object"
        ? defaults.transactionPreferences
        : {}),
      shareAs: input.shareAs,
    });
    await tx.accountSettings.upsert({
      where: { companyId: actor.companyId! },
      create: {
        companyId: actor.companyId!,
        transactionDefaults: { ...defaults, transactionPreferences: preferences },
      },
      update: {
        transactionDefaults: { ...defaults, transactionPreferences: preferences },
      },
    });
    await tx.accountingAuditEvent.create({
      data: {
        companyId: actor.companyId!,
        actorUserId: actor.id,
        eventType: "SETTINGS_CHANGED",
        entityType: "ACCOUNT_SETTINGS",
        entityId: actor.companyId!,
        metadata: { sections: ["SHARE_PREFERENCE"], shareAs: input.shareAs },
      },
    });
    return { shareAs: preferences.shareAs };
  });
}

/** Updates the existing canonical sale series; allocation remains save-time only. */
export async function updateSalesInvoicePrefix(branchId:string,prefix:string){
 const actor=await requirePermissionForMutation("ACCOUNT_SETTINGS");if(actor.accountRole!=="ACCOUNT_ADMIN")throw new AuthorizationError();const value=z.string().trim().max(30).parse(prefix);
 const branch=await db.branch.findFirst({where:{id:branchId,companyId:actor.companyId!,isActive:true}});if(!branch||actor.branchAccessScope==="SELECTED_BRANCHES"&&!actor.branchIds?.includes(branch.id))throw new AuthorizationError();
 return db.$transaction(async tx=>{const existing=await tx.numberingSeries.findFirst({where:{companyId:actor.companyId!,branchId,seriesKey:"SALES_INVOICE"}});const series=existing?await tx.numberingSeries.update({where:{id:existing.id},data:{prefix:value}}):await tx.numberingSeries.create({data:{companyId:actor.companyId!,branchId,seriesKey:"SALES_INVOICE",prefix:value,padding:2}});await tx.accountingAuditEvent.create({data:{companyId:actor.companyId!,actorUserId:actor.id,eventType:"SETTINGS_CHANGED",entityType:"ACCOUNT_SETTINGS",entityId:actor.companyId!,metadata:{sections:["NUMBERING_PREFIXES"],branchId}}});return{prefix:series.prefix,padding:series.padding,nextSequence:Number(series.nextSequence),suffix:series.suffix}});
}

const fieldSchema = z.object({ showInPrint:z.boolean().optional(), id: z.string().guid().optional(), entityType: z.nativeEnum(CustomFieldEntity), fieldKey: z.string().regex(/^[a-z][a-z0-9_]{1,59}$/), label: z.string().min(1).max(100), dataType: z.nativeEnum(CustomFieldDataType), isRequired: z.boolean().prefault(false), isActive:z.boolean().optional(), position: z.number().int().min(0).max(1000).prefault(0), options: z.array(z.string().min(1).max(100)).max(100).optional() }).strict();
export async function saveCustomFieldForActor(actor:{id:string;companyId:string|null;accountRole?:string|null},raw:unknown){
 if(!actor.companyId||actor.accountRole!=="ACCOUNT_ADMIN")throw new AuthorizationError();
 const input=fieldSchema.parse(raw);if(input.showInPrint&&!supportsCustomFieldPrint(input.entityType))throw new Error("CUSTOM_FIELD_PRINT_UNSUPPORTED");if(input.dataType==="SELECT"&&!input.options?.length)throw new Error("SELECT_OPTIONS_REQUIRED");
 return db.$transaction(async tx=>{
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${actor.companyId!+":custom-fields"}))`;
  let existingValidation:Prisma.JsonValue|null=null;
  if(input.id){const existing=await tx.customFieldDefinition.findFirst({where:{id:input.id,companyId:actor.companyId!}});if(!existing)throw new Error("CUSTOM_FIELD_NOT_FOUND");existingValidation=existing.validation;
   if((existing.entityType!==input.entityType||existing.fieldKey!==input.fieldKey||existing.dataType!==input.dataType)&&await tx.customFieldValue.count({where:{companyId:actor.companyId!,definitionId:input.id}})>0)throw new Error("USED_CUSTOM_FIELD_TYPE_LOCKED");
  }
  const data={...(input.showInPrint!==undefined?{validation:{...(existingValidation&&typeof existingValidation==="object"&&!Array.isArray(existingValidation)?existingValidation:{}),showInPrint:input.showInPrint}}:{}),companyId:actor.companyId!,entityType:input.entityType,fieldKey:input.fieldKey,label:input.label,dataType:input.dataType,isRequired:input.isRequired,position:input.position,options:input.options??Prisma.JsonNull,...(input.isActive!==undefined?{isActive:input.isActive}:{})};
  const row=input.id?await tx.customFieldDefinition.update({where:{id:input.id},data}):await tx.customFieldDefinition.create({data});
  await tx.accountingAuditEvent.create({data:{companyId:actor.companyId!,actorUserId:actor.id,eventType:"SETTINGS_CHANGED",entityType:"CUSTOM_FIELD",entityId:row.id}});return row;
 });
}
export async function saveCustomField(raw:unknown){return saveCustomFieldForActor(await requirePermissionForMutation("ACCOUNT_SETTINGS"),raw)}

export async function deactivateCustomField(id: string) { const actor = await requirePermissionForMutation("ACCOUNT_SETTINGS"); if (actor.accountRole !== "ACCOUNT_ADMIN") throw new AuthorizationError(); return db.customFieldDefinition.updateMany({ where: { id, companyId: actor.companyId! }, data: { isActive: false } }); }
export async function saveCustomFieldValues(entityType: CustomFieldEntity, entityId: string, values: Record<string, unknown>) { const actor = await requirePermissionForMutation("ACCOUNT_ACCOUNTS"); const definitions = await db.customFieldDefinition.findMany({ where: { companyId: actor.companyId!, entityType, isActive: true } }); const missing = definitions.filter((x) => x.isRequired && (values[x.fieldKey] === undefined || values[x.fieldKey] === "")); if (missing.length) throw new Error(`CUSTOM_FIELDS_REQUIRED:${missing.map((x) => x.fieldKey).join(",")}`); return db.$transaction(definitions.filter((x) => values[x.fieldKey] !== undefined).map((definition) => db.customFieldValue.upsert({ where: { companyId_definitionId_entityId: { companyId: actor.companyId!, definitionId: definition.id, entityId } }, create: { companyId: actor.companyId!, definitionId: definition.id, entityType, entityId, value: values[definition.fieldKey] as Prisma.InputJsonValue }, update: { value: values[definition.fieldKey] as Prisma.InputJsonValue } }))); }

const templateSchema = z.object({ branchId: z.string().guid().nullable().optional(), documentType: z.enum(["INVOICE", "QUOTATION", "PURCHASE_ORDER", "RECEIPT", "BOQ"]), name: z.string().min(1).max(120), paperSize: z.nativeEnum(PrintPaperSize), isDefault: z.boolean().prefault(false), config: z.object({ accentColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).prefault("#075985"), showBank: z.boolean().prefault(true), showUpiQr: z.boolean().prefault(false), showSignature: z.boolean().prefault(true), footer: z.string().max(500).optional() }).strict() }).strict();
export async function createPrintTemplate(raw: unknown) { const actor = await requirePermissionForMutation("ACCOUNT_SETTINGS"); if (actor.accountRole !== "ACCOUNT_ADMIN") throw new AuthorizationError(); const input = templateSchema.parse(raw); if (input.branchId && !await db.branch.findFirst({ where: { id: input.branchId, companyId: actor.companyId!, isActive: true } })) throw new Error("INVALID_BRANCH"); return db.$transaction(async (tx) => { if (input.isDefault) await tx.printTemplate.updateMany({ where: { companyId: actor.companyId!, branchId: input.branchId ?? null, documentType: input.documentType, paperSize: input.paperSize }, data: { isDefault: false } }); const latest = await tx.printTemplate.aggregate({ where: { companyId: actor.companyId!, branchId: input.branchId ?? null, documentType: input.documentType, name: input.name }, _max: { version: true } }); const row = await tx.printTemplate.create({ data: { ...input, branchId: input.branchId ?? null, companyId: actor.companyId!, version: (latest._max.version ?? 0) + 1, createdById: actor.id } }); await tx.accountingAuditEvent.create({ data: { companyId: actor.companyId!, actorUserId: actor.id, eventType: "SETTINGS_CHANGED", entityType: "PRINT_TEMPLATE", entityId: row.id } }); return row; }); }
export async function resolvePrintTemplate(companyId: string, branchId: string, documentType: string, paperSize: PrintPaperSize) { return db.printTemplate.findFirst({ where: { companyId, documentType, paperSize, isActive: true, OR: [{ branchId }, { branchId: null }] }, orderBy: [{ branchId: "desc" }, { isDefault: "desc" }, { version: "desc" }] }); }
export function buildUpiUri(profile: { upiId?: string; upiPayeeName?: string }, amount?: Prisma.Decimal, reference?: string, currency="INR") { if (currency!=="INR"||!profile.upiId) return null; const params = new URLSearchParams({ pa: profile.upiId, pn: profile.upiPayeeName ?? "" }); if (amount) params.set("am", amount.toFixed(2)); if (reference) params.set("tn", reference.slice(0, 80)); params.set("cu", "INR"); return `upi://pay?${params.toString()}`; }

export function resolveMoreTransactionFlags(raw: unknown) {
  const defaults = raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  return {
    otherIncomeEnabled: defaults.otherIncomeEnabled !== false,
    printAmountOnChallan: defaults.printAmountOnChallan !== false,
  };
}

export const generalSettingsSchema=z.object({appLanguage:z.enum(["en","hi"]),baseCurrency:z.string().trim().toUpperCase().pipe(businessCurrencySchema),displayDecimalPlaces:z.coerce.number().int().min(0).max(4),dateFormat:z.enum(["DD/MM/YYYY","MM/DD/YYYY","YYYY-MM-DD"]),warnUnsavedChanges:z.boolean(),appearance:z.literal("STANDARD"),fixedAssetsEnabled:z.boolean().optional(),estimateEnabled:z.boolean().optional(),proformaEnabled:z.boolean().optional(),ordersEnabled:z.boolean().optional(),deliveryChallanEnabled:z.boolean().optional(),otherIncomeEnabled:z.boolean().optional(),printAmountOnChallan:z.boolean().optional()}).strict();
export async function updateGeneralSettingsForActor(actor:ProjectActor,raw:unknown){
 if(!actor.companyId||actor.accountRole!=="ACCOUNT_ADMIN")throw new AuthorizationError();
 const {fixedAssetsEnabled,estimateEnabled,proformaEnabled,ordersEnabled,deliveryChallanEnabled,otherIncomeEnabled,printAmountOnChallan,...input}=generalSettingsSchema.parse(raw);
 return db.$transaction(async tx=>{
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${actor.companyId! + ":account-settings"}))`;
  await tx.$executeRaw`SELECT 1 FROM "companies" WHERE "id"=${actor.companyId!}::uuid FOR UPDATE`;
  const current=await tx.accountSettings.findUnique({where:{companyId:actor.companyId!},select:{enabledModules:true,baseCurrency:true,transactionDefaults:true}});
  if(input.baseCurrency!==(current?.baseCurrency??"INR")&&await recordedCurrencyHistory(tx,actor.companyId!))throw new Error("BUSINESS_CURRENCY_LOCKED");
  const stored=current?.enabledModules??[...LEGACY_DEFAULT_ACCOUNT_MODULES];
  const hasModuleUpdates=[fixedAssetsEnabled,estimateEnabled,proformaEnabled,ordersEnabled,deliveryChallanEnabled].some(v=>v!==undefined);
  const nextModules=new Set(stored);
  const toggle=(flag:boolean|undefined,mods:Array<typeof stored[number]>)=>{if(flag===undefined)return;for(const m of mods){if(flag)nextModules.add(m);else nextModules.delete(m)}};
  toggle(fixedAssetsEnabled,["ASSETS"]);
  toggle(estimateEnabled,["QUOTATIONS_BOQ"]);
  toggle(proformaEnabled,["PROFORMA_INVOICE"]);
  toggle(ordersEnabled,["SALES_ORDER","PURCHASE_ORDER"]);
  toggle(deliveryChallanEnabled,["DELIVERY_CHALLAN"]);
  const enabledModules=hasModuleUpdates?[...nextModules]:undefined;
  const hasDefaultUpdates=otherIncomeEnabled!==undefined||printAmountOnChallan!==undefined;
  const existingDefaults=current?.transactionDefaults&&typeof current.transactionDefaults==="object"&&!Array.isArray(current.transactionDefaults)?(current.transactionDefaults as Record<string,unknown>):{};
  const transactionDefaults=hasDefaultUpdates?({...existingDefaults,...(otherIncomeEnabled!==undefined?{otherIncomeEnabled}:{}),...(printAmountOnChallan!==undefined?{printAmountOnChallan}:{})} as Prisma.InputJsonValue):undefined;
  const data={...input,...(enabledModules?{enabledModules}:{}),...(transactionDefaults?{transactionDefaults}:{})};
  const row=await tx.accountSettings.upsert({where:{companyId:actor.companyId!},create:{companyId:actor.companyId!,...data},update:data});
  await tx.accountingAuditEvent.create({data:{companyId:actor.companyId!,actorUserId:actor.id,eventType:"SETTINGS_CHANGED",entityType:"ACCOUNT_SETTINGS",entityId:actor.companyId!,metadata:{sections:["GENERAL"],...(fixedAssetsEnabled!==undefined?{fixedAssetsEnabled}:{}),...(estimateEnabled!==undefined?{estimateEnabled}:{}),...(proformaEnabled!==undefined?{proformaEnabled}:{}),...(ordersEnabled!==undefined?{ordersEnabled}:{}),...(deliveryChallanEnabled!==undefined?{deliveryChallanEnabled}:{}),...(otherIncomeEnabled!==undefined?{otherIncomeEnabled}:{}),...(printAmountOnChallan!==undefined?{printAmountOnChallan}:{})}}});
  return row;
 });
}
export async function updateGeneralSettings(raw:unknown){return updateGeneralSettingsForActor(await requirePermissionForMutation("ACCOUNT_SETTINGS") as ProjectActor,raw)}
