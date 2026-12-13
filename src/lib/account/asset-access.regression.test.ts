import {beforeEach,describe,expect,it,vi} from "vitest";
import { AssetType, Prisma } from "@prisma/client";
const m=vi.hoisted(()=>({company:vi.fn(),branch:vi.fn(),asset:vi.fn(),list:vi.fn(),transaction:vi.fn(),create:vi.fn(),number:vi.fn(),audit:vi.fn(),execute:vi.fn(),unique:vi.fn(),document:vi.fn(),line:vi.fn(),ledger:vi.fn(),update:vi.fn(),query:vi.fn()}));
vi.mock("@/lib/db",()=>({db:{company:{findUnique:m.company},branch:{findFirst:m.branch},asset:{findFirst:m.asset,findMany:m.list},$transaction:m.transaction}}));
vi.mock("./numbering",()=>({allocateDocumentNumberInTx:m.number}));
import {assetOptionsForActor,createAssetForActor,getAssetForActor,assignAssetForActor,listAssetsForActor,returnAssetForActor,setAssetStatusForActor,updateAssetForActor} from "./assets";
import type {ProjectActor} from "./projects";
const branchId="11111111-1111-4111-8111-111111111111",other="22222222-2222-4222-8222-222222222222";
const a={id:"actor",companyId:"company",accountRole:"ACCOUNT_ADMIN",branchAccessScope:"SELECTED_BRANCHES",branchIds:[branchId]} as ProjectActor;
const input={branchId,name:"Machine",assetType:"EQUIPMENT",purchaseValue:"100",purchaseDate:"2026-10-09"};
beforeEach(()=>{
 vi.resetAllMocks();
 m.company.mockResolvedValue({productEdition:"SALESPUNCH360_ACCOUNT",accountSettings:{enabledModules:["ASSETS"]}});
 m.branch.mockResolvedValue({id:branchId});
 m.number.mockResolvedValue("AST-000001");
 m.create.mockResolvedValue({id:"asset"});
 m.query.mockResolvedValue([]);
 m.transaction.mockImplementation(fn=>fn({
  customFieldDefinition:{findMany:async()=>[]},
  asset:{create:m.create,findUnique:m.unique,findFirst:m.asset,update:m.update},
  branch:{findFirst:m.branch},
  commercialDocument:{findFirst:m.document},
  commercialDocumentLine:{findFirst:m.line},
  ledgerAccount:{findFirst:m.ledger},
  $executeRaw:m.execute,
  $queryRaw:m.query,
  accountOperationalAudit:{create:m.audit},
 }));
});
const calls=(actor:ProjectActor)=>[()=>assetOptionsForActor(actor),()=>createAssetForActor(actor,input),()=>getAssetForActor(actor,"asset"),()=>updateAssetForActor(actor,"asset",input),()=>assignAssetForActor(actor,"asset","user"),()=>returnAssetForActor(actor,"asset"),()=>setAssetStatusForActor(actor,"asset","ACTIVE")];
describe("A044-F01/F03 asset service access",()=>{
 it("rejects all entry points when Assets is OFF without reading asset data or writing",async()=>{m.company.mockResolvedValue({productEdition:"SALESPUNCH360_ACCOUNT",accountSettings:{enabledModules:[]}});for(const call of calls(a))await expect(call()).rejects.toThrow("MODULE_DISABLED:ASSETS");expect(m.asset).not.toHaveBeenCalled();expect(m.branch).not.toHaveBeenCalled();expect(m.transaction).not.toHaveBeenCalled()});
 it.each(["DATA_ENTRY","PROJECT_MANAGER"])("rejects %s on every service operation",async role=>{for(const call of calls({...a,accountRole:role} as ProjectActor))await expect(call()).rejects.toThrow();expect(m.transaction).not.toHaveBeenCalled()});
 it.each(["ACCOUNT_ADMIN","ACCOUNTANT"])("allows %s creation in the exact authorized active branch",async role=>{await createAssetForActor({...a,accountRole:role} as ProjectActor,input);expect(m.branch).toHaveBeenCalledWith({where:{id:branchId,companyId:"company",isActive:true}});expect(m.create).toHaveBeenCalled()});
 it("rejects a submitted unauthorized branch before allocating a number",async()=>{await expect(createAssetForActor(a,{...input,branchId:other})).rejects.toThrow();expect(m.branch).not.toHaveBeenCalled();expect(m.number).not.toHaveBeenCalled();expect(m.audit).not.toHaveBeenCalled()});
 it("rejects inactive/foreign-company branches without writes",async()=>{m.branch.mockResolvedValue(null);await expect(createAssetForActor(a,input)).rejects.toThrow();expect(m.create).not.toHaveBeenCalled();expect(m.number).not.toHaveBeenCalled()});
 it("scopes detail lookup by company and authorized branches",async()=>{m.asset.mockResolvedValue(null);await expect(getAssetForActor(a,"foreign")).rejects.toThrow();expect(m.asset).toHaveBeenCalledWith({where:{id:"foreign",companyId:"company",branchId:{in:[branchId]}}})});
 it("A046-F02 skips a legacy number collision in the company-wide series",async()=>{m.number.mockResolvedValueOnce("AST-000001").mockResolvedValueOnce("AST-000002");m.unique.mockResolvedValueOnce({id:"legacy"}).mockResolvedValueOnce(null);await createAssetForActor(a,input);expect(m.create).toHaveBeenCalledWith(expect.objectContaining({data:expect.objectContaining({assetNumber:"AST-000002"})}))});
 it("A046-F03 returns a retry's original asset and rejects a changed payload using that key",async()=>{
  const requestKey="33333333-3333-4333-8333-333333333333";
  m.create.mockImplementation(({data})=>({id:"asset",...data}));m.unique.mockResolvedValue(null);
  const original=await createAssetForActor(a,{...input,requestKey});
  m.unique.mockResolvedValue(original);m.create.mockClear();m.number.mockClear();
  expect(await createAssetForActor(a,{...input,requestKey})).toEqual(original);
  expect(m.create).not.toHaveBeenCalled();expect(m.number).not.toHaveBeenCalled();
  await expect(createAssetForActor(a,{...input,name:"Different",requestKey})).rejects.toThrow("IDEMPOTENCY_KEY_REUSED");
 });

});

it.each(Object.values(AssetType))("stores a supported asset type and fractional value: %s", async (assetType) => {
  m.create.mockImplementation(async ({ data }) => data);
  const saved = await createAssetForActor(a, { ...input, assetType, purchaseValue: "100.25" });
  expect(saved.assetType).toBe(assetType);
  expect(saved.purchaseValue.toString()).toBe("100.25");
});

it("preserves a TOOL asset's separate dates when only its name changes", async () => {
  m.asset.mockResolvedValue({
    ...input, id: "asset", assetType: "TOOL",
    purchaseValue: new Prisma.Decimal("100.25"),
    depreciationMethod: "STRAIGHT_LINE", usefulLifeMonths: 12,
    purchaseDate: new Date("2026-10-09"),
    depreciationStartDate: new Date("2026-11-01"),
  });
  m.update.mockImplementation(async ({ data }) => data);
  const saved = await updateAssetForActor(a, "asset", { name: "Renamed tool" });
  expect(saved).toMatchObject({
    name: "Renamed tool", assetType: "TOOL",
    purchaseDate: new Date("2026-10-09"),
    depreciationStartDate: new Date("2026-11-01"),
  });
  expect(saved.purchaseValue.toString()).toBe("100.25");
});

it("rejects an unsupported type or excessive precision before persistence", async () => {
  await expect(createAssetForActor(a, { ...input, assetType: "UNSUPPORTED" })).rejects.toThrow();
  await expect(createAssetForActor(a, { ...input, purchaseValue: "100.251" })).rejects.toThrow();
  expect(m.create).not.toHaveBeenCalled();
});

it("uses a linked line's exact purchase value and keeps the depreciation expense class distinct", async () => {
  const billId = "44444444-4444-4444-8444-444444444444";
  const lineId = "55555555-5555-4555-8555-555555555555";
  const ledgerId = "66666666-6666-4666-8666-666666666666";
  m.document.mockResolvedValue({ id: billId });
  m.line.mockResolvedValue({ taxableAmount: new Prisma.Decimal("123.45") });
  m.ledger.mockResolvedValue({ id: ledgerId });
  m.create.mockImplementation(async ({ data }) => data);
  const saved = await createAssetForActor(a, {
    ...input, purchaseDocumentId: billId, purchaseDocumentLineId: lineId,
    depreciationExpenseLedgerId: ledgerId,
  });
  expect(saved.purchaseValue.toString()).toBe("123.45");
  expect(m.line).toHaveBeenCalledWith({ where: { id: lineId, documentId: billId, companyId: a.companyId } });
  expect(m.ledger).toHaveBeenCalledWith({ where: {
    id: ledgerId, companyId: a.companyId, accountClass: "EXPENSE", isActive: true, allowPosting: true,
  } });
});

it("paginates a scoped late asset search before reading rows", async () => {
  m.list.mockResolvedValue(Array.from({ length: 51 }, (_, index) => ({ id: String(index + 250) })));
  const result = await listAssetsForActor(a, { q: "late", status: "ACTIVE", offset: 250, limit: 50 });
  expect(result).toMatchObject({ hasMore: true, offset: 250, limit: 50 });
  expect(result.items).toHaveLength(50);
  expect(m.list).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
    where: expect.objectContaining({ companyId: a.companyId, branchId: { in: [branchId] }, status: "ACTIVE" }),
    orderBy: [{ createdAt: "desc" }, { id: "asc" }],
    skip: 250, take: 51,
  }));
});
