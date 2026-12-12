import {beforeEach,describe,expect,it,vi} from "vitest";
const m=vi.hoisted(()=>({projects:vi.fn(),products:vi.fn(),settings:vi.fn(),company:vi.fn()}));
vi.mock("@/lib/db",()=>({db:{project:{findMany:m.projects},accountProduct:{findMany:m.products},accountSettings:{findUnique:m.settings},company:{findUnique:m.company}}}));
vi.mock("@/lib/auth/authorization",()=>({AuthorizationError:class extends Error{constructor(){super("Not authorized")}},requirePermission:vi.fn()}));
import {assertExportRole,availableTransferTypes} from "./transfer-access";
import {exportAccountDataForActor} from "./exports";
beforeEach(()=>{vi.clearAllMocks();m.company.mockResolvedValue({productEdition:"SALESPUNCH360_ACCOUNT",accountSettings:{enabledModules:["PROJECTS"]}});m.settings.mockResolvedValue(null);m.projects.mockResolvedValue([]);m.products.mockResolvedValue([])});
describe("shared master-export and assigned-project policy",()=>{
 it.each(["customers","vendors","items","chart-of-accounts"])("denies Project Manager %s exports before business-row reads",async type=>{
  await expect(exportAccountDataForActor({id:"manager",companyId:"company",accountRole:"PROJECT_MANAGER"},type,"csv")).rejects.toThrow("Not authorized");expect(m.projects).not.toHaveBeenCalled();
 });
 it("offers only scoped project exports to managers and retains explicit import capability discovery",async()=>{
  expect(await availableTransferTypes({companyId:"company",accountRole:"PROJECT_MANAGER"})).toEqual(["projects"]);
  await exportAccountDataForActor({id:"manager",companyId:"company",accountRole:"PROJECT_MANAGER",branchAccessScope:"SELECTED_BRANCHES",branchIds:["branch"]},"projects","csv");
  expect(m.projects).toHaveBeenCalledWith(expect.objectContaining({where:{companyId:"company",projectManagerId:"manager",branchId:{in:["branch"]}}}));
  expect(await availableTransferTypes({companyId:"company",accountRole:"DATA_ENTRY"},"IMPORT")).toContain("customers");
 });
 it("keeps Account Admin/Accountant master exports and rejects other export roles",()=>{
  for(const accountRole of ["ACCOUNT_ADMIN","ACCOUNTANT"])for(const type of ["customers","vendors","items","projects","chart-of-accounts"])expect(()=>assertExportRole({accountRole},type)).not.toThrow();
  expect(()=>assertExportRole({accountRole:"DATA_ENTRY"},"customers")).toThrow("Not authorized");
 });
 it("uses the same item setting for export discovery and the shared export service", async () => {
  const actor = { id: "admin", companyId: "company", accountRole: "ACCOUNT_ADMIN" };
  m.settings.mockResolvedValue({ itemSettings: { enabled: false } });
  expect(await availableTransferTypes(actor)).not.toContain("items");
  await expect(exportAccountDataForActor(actor, "items", "csv")).rejects.toThrow("ITEMS_DISABLED");
  expect(m.products).not.toHaveBeenCalled();

  m.settings.mockResolvedValue({ itemSettings: { enabled: true } });
  expect(await availableTransferTypes(actor)).toContain("items");
  await expect(exportAccountDataForActor(actor, "items", "csv")).resolves.toMatchObject({
   contentType: "text/csv; charset=utf-8",
  });
  expect(m.products).toHaveBeenCalledOnce();
 });
 it("omits unavailable inventory from export discovery and blocks the shared export service", async () => {
  const actor = { id: "admin", companyId: "company", accountRole: "ACCOUNT_ADMIN" };
  m.company.mockResolvedValue({ productEdition: "SALESPUNCH360_SALES" });
  expect(await availableTransferTypes(actor)).not.toContain("items");
  await expect(exportAccountDataForActor(actor, "items", "xlsx")).rejects.toThrow("MODULE_DISABLED:INVENTORY");
  expect(m.products).not.toHaveBeenCalled();
 });
});
