import {AccountModule,BusinessType,ProductEdition,type AccountRole} from "@prisma/client";
import {z} from "zod";
import {db} from "@/lib/db";
import {AuthorizationError,requirePermission,requirePermissionForMutation} from "@/lib/auth/authorization";
import {BASIC_ACCOUNTING_MODULES,BUSINESS_TYPES,MODULE_SETUP_CATALOG,expandSetupModules,optionalModulesFromStored,recommendedSetupModules} from "./module-setup";

export type ModuleKey=AccountModule;
export const IMPLEMENTED_ACCOUNT_MODULES=[...BASIC_ACCOUNTING_MODULES,"ASSETS","PROJECTS","PROJECT_COSTING","BARCODE","POS"] as const satisfies readonly ModuleKey[];
export const FUTURE_ACCOUNT_MODULES=[] as const satisfies readonly ModuleKey[];
type Entry={name:string;description:string;parent?:ModuleKey;implemented:boolean};
const e=(name:string,parent?:ModuleKey):Entry=>({name,description:`${name} workflows.`,parent,implemented:true});
export const ACCOUNT_MODULE_CATALOG:Record<ModuleKey,Entry>={QUOTATIONS_BOQ:e("Quotations / BOQ"),SALES:e("Sales"),SALES_ORDER:e("Sales Orders","SALES"),PROFORMA_INVOICE:e("Proforma Invoices","SALES"),DELIVERY_CHALLAN:e("Delivery Challans","SALES"),DELIVERY_CHALLAN_RETURN:e("Delivery Challan Returns","SALES"),CREDIT_NOTE:e("Credit Notes","SALES"),CUSTOMER_RECEIPTS:e("Customer Receipts","SALES"),CUSTOMER_ADVANCES:e("Customer Advances","SALES"),PAYMENT_REMINDERS:e("Payment Reminders","SALES"),PURCHASES:e("Purchases"),PURCHASE_ORDER:e("Purchase Orders","PURCHASES"),PURCHASE_BILLS:e("Purchase Bills","PURCHASES"),DEBIT_NOTE:e("Debit Notes","PURCHASES"),VENDOR_PAYMENTS:e("Vendor Payments","PURCHASES"),VENDOR_ADVANCES:e("Vendor Advances","PURCHASES"),SUBCONTRACTORS:e("Subcontract Purchases","PURCHASES"),PROJECTS:e("Projects"),PROJECT_COSTING:e("Project Costing","PROJECTS"),INVENTORY:e("Inventory"),BARCODE:e("Barcode","INVENTORY"),POS:e("POS"),EXPENSES:e("Expenses"),ASSETS:e("Assets"),GST_ADVANCED:e("Advanced GST")};
export const LEGACY_DEFAULT_ACCOUNT_MODULES=[...BASIC_ACCOUNTING_MODULES,"ASSETS","PROJECTS","PROJECT_COSTING"] as const satisfies readonly ModuleKey[];
export function recommendedModulesForBusinessType(raw:BusinessType|string):ModuleKey[]{const type=z.nativeEnum(BusinessType).parse(raw);return expandSetupModules(recommendedSetupModules(type))}
export function validateEnabledModules(raw:unknown):ModuleKey[]{const selected=[...new Set(z.array(z.nativeEnum(AccountModule)).parse(raw))],future=selected.find(x=>!ACCOUNT_MODULE_CATALOG[x].implemented);if(future)throw new Error(`MODULE_NOT_AVAILABLE:${future}`);for(const key of selected){const parent=ACCOUNT_MODULE_CATALOG[key].parent;if(parent&&!selected.includes(parent))throw new Error(`MODULE_DEPENDENCY_REQUIRED:${key}:${parent}`)}return IMPLEMENTED_ACCOUNT_MODULES.filter(x=>selected.includes(x))}
export const editionHasAccount=(x:ProductEdition)=>x==="SALESPUNCH360_ACCOUNT"||x==="SALESPUNCH360_PLUS";
/** Basic Accounting is a core capability. Legacy workflow arrays are retained but can no longer disable its features. */
export async function enabledModulesForCompany(companyId:string){const company=await db.company.findUnique({where:{id:companyId},select:{productEdition:true,accountSettings:{select:{enabledModules:true}}}});if(!company||!editionHasAccount(company.productEdition))return [];const stored=company.accountSettings?.enabledModules??LEGACY_DEFAULT_ACCOUNT_MODULES;return [...new Set([...BASIC_ACCOUNTING_MODULES,...stored])] as ModuleKey[]}
export async function requireAccountModules(actor:{companyId:string|null},...keys:ModuleKey[]){if(!actor.companyId)throw new AuthorizationError();const enabled=await enabledModulesForCompany(actor.companyId);for(const key of keys)if(!enabled.includes(key))throw new Error(`MODULE_DISABLED:${key}`)}
export async function getModuleSettings(){const a=await requirePermission("ACCOUNT_SETTINGS"),settings=await db.accountSettings.findUnique({where:{companyId:a.companyId!}}),stored=settings?.enabledModules??LEGACY_DEFAULT_ACCOUNT_MODULES,businessType=settings?.businessType??BusinessType.OTHER_MIXED;return{businessType,enabledModules:optionalModulesFromStored(stored),businessTypes:BUSINESS_TYPES,moduleCatalog:MODULE_SETUP_CATALOG,recommendedModules:recommendedSetupModules(businessType)}}
export async function updateModuleSettingsForActor(a:{id:string;companyId:string|null;accountRole?:string|null},raw:unknown){
 if(!a.companyId||a.accountRole!=="ACCOUNT_ADMIN")throw new AuthorizationError();
 const d=z.object({businessType:z.nativeEnum(BusinessType),enabledModules:z.array(z.enum(["ASSETS","PROJECTS","BARCODE","POS"]))}).strict().parse(raw),enabledModules=expandSetupModules(d.enabledModules);
 return db.$transaction(async tx=>{
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${a.companyId!+":account-settings"}))`;
  const data={businessType:d.businessType,enabledModules};
  const saved=await tx.accountSettings.upsert({where:{companyId:a.companyId!},create:{companyId:a.companyId!,...data},update:data});
  await tx.accountingAuditEvent.create({data:{companyId:a.companyId!,actorUserId:a.id,eventType:"SETTINGS_CHANGED",entityType:"ACCOUNT_SETTINGS",entityId:a.companyId!,metadata:{sections:["MODULES"],businessType:d.businessType,optionalModules:optionalModulesFromStored(enabledModules)}}});
  return saved;
 });
}
export async function updateModuleSettings(raw:unknown){return updateModuleSettingsForActor(await requirePermissionForMutation("ACCOUNT_SETTINGS"),raw)}
export const canAdministerModules=(role:AccountRole|null)=>role==="ACCOUNT_ADMIN";
