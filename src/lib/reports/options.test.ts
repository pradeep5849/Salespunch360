import {beforeEach,describe,it,expect,vi} from "vitest";
const m=vi.hoisted(()=>({employees:vi.fn(),attendanceEmployees:vi.fn(),targets:vi.fn(),customers:vi.fn(),branches:vi.fn()}));
vi.mock("./scope",()=>({attendanceEmployeeOptions:m.attendanceEmployees,reportEmployeeOptions:m.employees}));
vi.mock("@/lib/targets/service",()=>({targetOptionsForActor:m.targets}));
vi.mock("@/lib/db",()=>({db:{customer:{findMany:m.customers}}}));
vi.mock("@/lib/branches/operational-scope",()=>({operationalBranchContext:m.branches}));
import {reportFilterOptions,SALES_REPORT_TYPES} from "./options";
import type {ReportActor} from "./scope";
const actor={id:"self",name:"Admin",companyId:"tenant-a",salesRole:"ADMIN"} as ReportActor;
beforeEach(()=>{vi.clearAllMocks();m.employees.mockResolvedValue([{id:"one",name:"One"}]);m.attendanceEmployees.mockResolvedValue([{id:"caller",name:"Caller"}]);m.targets.mockResolvedValue([{id:"target-user",name:"Target user"}]);m.customers.mockResolvedValue([]);m.branches.mockResolvedValue({branchId:{in:["allowed"]}})});
describe("independent report metadata",()=>{
 for(const type of SALES_REPORT_TYPES)it(`${type} loads options without a report dataset`,async()=>{const options=await reportFilterOptions(actor,type);expect(options.employees.length).toBe(1);expect(options).not.toHaveProperty("rows");expect(options).not.toHaveProperty("summary")});
 it("uses attendance's Telecaller-aware selector",async()=>{expect((await reportFilterOptions(actor,"attendance")).employees[0].id).toBe("caller");expect(m.employees).not.toHaveBeenCalled()});
 it("keeps customer metadata inside the actor's company and branches",async()=>{await reportFilterOptions(actor,"check-ins");expect(m.customers).toHaveBeenCalledWith(expect.objectContaining({where:{companyId:"tenant-a",branchId:{in:["allowed"]}}}))});
 it("rejects unrecognized reports before any database/options work",async()=>{await expect(reportFilterOptions(actor,"foreign-report")).rejects.toThrow("INVALID_REPORT");expect(m.branches).not.toHaveBeenCalled();expect(m.employees).not.toHaveBeenCalled()});
});
