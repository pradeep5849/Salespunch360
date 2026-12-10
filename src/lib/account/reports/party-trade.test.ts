import {beforeEach,it,expect,vi} from "vitest";
import {Prisma} from "@prisma/client";
const m=vi.hoisted(()=>({documents:vi.fn(),transaction:vi.fn(),company:vi.fn()}));
vi.mock("@/lib/db",()=>({db:{$transaction:m.transaction,company:{findUnique:m.company}}}));
import {runFinancialReportForActor} from "./service";
import {formatReport} from "./display";
import {DEFAULT_DISPLAY_PREFERENCES} from "../display-preferences";
import type {ProjectActor} from "../projects";
const actor={id:"actor",companyId:"company",accountRole:"ACCOUNT_ADMIN",branchAccessScope:"SELECTED_BRANCHES",branchIds:["branch"]} as ProjectActor;
const doc=(id:string,type:string,amount:string,partyId="same")=>({id,type,partyId,partyName:"Same name",grandTotal:new Prisma.Decimal(amount),discountTotal:new Prisma.Decimal(amount).mul("0.1")});
beforeEach(()=>{vi.clearAllMocks();m.company.mockResolvedValue({productEdition:"SALESPUNCH360_ACCOUNT",accountSettings:{enabledModules:[]}});m.transaction.mockImplementation(async work=>work({commercialDocument:{findMany:m.documents}}));m.documents.mockResolvedValue([doc("sale","SALES_INVOICE","118"),doc("credit","CREDIT_NOTE","23.60"),doc("purchase","PURCHASE_BILL","59"),doc("debit","DEBIT_NOTE","11.80")])});
it("nets return signs and keeps customer/vendor identities separate",async()=>{const r=await runFinancialReportForActor(actor,"sale-purchase-party",{});expect(r.rows).toEqual([["Same name","Customer","94.40","0.00"],["Same name","Vendor","0.00","47.20"]]);expect(r.totals).toEqual(["Total","","94.40","47.20"]);expect(r.summary?.map(x=>x.value)).toEqual(["94.40","47.20"]);expect(m.transaction).toHaveBeenCalledWith(expect.any(Function),{isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead,timeout:30000})});
it("enforces posted economic company/branch/period scope",async()=>{await runFinancialReportForActor(actor,"sale-purchase-party",{from:"2026-10-01",to:"2026-10-18"});expect(m.documents.mock.calls[0][0].where).toMatchObject({companyId:"company",branchId:{in:["branch"]},status:{in:["POSTED","CANCELLED"]},journalEntry:{is:expect.any(Object)},issueDate:{gte:new Date("2026-10-01"),lte:new Date("2026-10-18")},type:{in:["SALES_INVOICE","CREDIT_NOTE","PURCHASE_BILL","DEBIT_NOTE"]}})});
it("rejects restricted roles and unsupported filters before reading",async()=>{await expect(runFinancialReportForActor({...actor,accountRole:"PROJECT_MANAGER"},"sale-purchase-party",{})).rejects.toThrow();await expect(runFinancialReportForActor(actor,"sale-purchase-party",{productId:"11111111-1111-4111-8111-111111111111"})).rejects.toThrow("REPORT_FILTER_NOT_SUPPORTED");expect(m.documents).not.toHaveBeenCalled()});
it("paginates without dropping documents or losing decimal precision",async()=>{m.documents.mockResolvedValueOnce(Array.from({length:1000},(_,i)=>doc(String(i),"SALES_INVOICE","9007199254740999.91"))).mockResolvedValueOnce([doc("last","CREDIT_NOTE","0.01")]);const r=await runFinancialReportForActor(actor,"sale-purchase-party",{});expect(r.summary?.[0].value).toBe("9007199254740999909.99");expect(m.documents.mock.calls[1][0]).toMatchObject({cursor:{id:"999"},skip:1})});
it("keeps different parties with identical names separate and returns empty zero totals",async()=>{m.documents.mockResolvedValueOnce([doc("one","SALES_INVOICE","1","one"),doc("two","SALES_INVOICE","2","two")]);expect((await runFinancialReportForActor(actor,"sale-purchase-party",{})).rows).toHaveLength(2);m.documents.mockResolvedValue([]);const r=await runFinancialReportForActor(actor,"sale-purchase-party",{});expect(r.rows).toEqual([]);expect(r.summary?.map(x=>x.value)).toEqual(["0.00","0.00"])});
it("formats both amounts in business currency and preserves export numbers",async()=>{const r=await runFinancialReportForActor(actor,"sale-purchase-party",{});expect(formatReport(r,{...DEFAULT_DISPLAY_PREFERENCES,baseCurrency:"USD"}).rows[0][2]).toContain("$");expect(formatReport(r,DEFAULT_DISPLAY_PREFERENCES,true).rows[0][2]).toBe("94.40")});

it("denies companies without the accounting edition before document reads",async()=>{m.company.mockResolvedValue({productEdition:"SALESPUNCH360",accountSettings:null});await expect(runFinancialReportForActor(actor,"sale-purchase-party",{})).rejects.toThrow("MODULE_DISABLED:SALES");expect(m.documents).not.toHaveBeenCalled()});

it("reports recorded discounts instead of document totals and nets returns",async()=>{const r=await runFinancialReportForActor(actor,"discount-party",{});expect(r.title).toBe("Discount Report");expect(r.columns).toEqual(["Party","Party Type","Sale Discount","Purchase/Expense Discount"]);expect(r.rows).toEqual([["Same name","Customer","9.44","0.00"],["Same name","Vendor","0.00","4.72"]]);expect(r.summary?.map(x=>x.value)).toEqual(["9.44","4.72"]);expect(r.note).toContain("no expense discount is inferred");expect(formatReport(r,{...DEFAULT_DISPLAY_PREFERENCES,baseCurrency:"USD"}).rows[0][2]).toContain("$");expect(formatReport(r,DEFAULT_DISPLAY_PREFERENCES,true).rows[1][3]).toBe("4.72")});
it("retains zero-discount parties without fabricating discounts",async()=>{m.documents.mockResolvedValue([doc("zero","SALES_INVOICE","0")]);const r=await runFinancialReportForActor(actor,"discount-party",{});expect(r.rows).toEqual([["Same name","Customer","0.00","0.00"]]);expect(r.summary?.map(x=>x.value)).toEqual(["0.00","0.00"])});

it("reports GST by saved party identity with signed return taxes and no TDS/TCS",async()=>{
 m.documents.mockResolvedValue([doc("s","SALES_INVOICE","100"),doc("c","CREDIT_NOTE","20"),doc("p","PURCHASE_BILL","50"),doc("d","DEBIT_NOTE","10")].map(row=>({...row,cgstTotal:row.grandTotal.mul("0.09"),sgstTotal:row.grandTotal.mul("0.09"),igstTotal:new Prisma.Decimal(0),cessTotal:row.grandTotal.mul("0.02"),tdsAmount:new Prisma.Decimal(700),tcsAmount:new Prisma.Decimal(800)})));
 const r=await runFinancialReportForActor(actor,"gst-party",{from:"2026-10-01",to:"2026-10-21"});
 expect(r.title).toBe("GST Report");expect(r.columns).toEqual(["Party","Party Type","Sale Tax","Purchase/Expense Tax"]);
 expect(r.rows).toEqual([["Same name","Customer","16.00","0.00"],["Same name","Vendor","0.00","8.00"]]);expect(r.totals).toEqual(["Total","","16.00","8.00"]);
 expect(r.note).toContain("Standalone expenses have no party identity");expect(r.note).toContain("TDS and TCS");
 expect(formatReport(r,{...DEFAULT_DISPLAY_PREFERENCES,baseCurrency:"USD"}).rows[0][2]).toContain("$");expect(formatReport(r,DEFAULT_DISPLAY_PREFERENCES,true).rows[1][3]).toBe("8.00");
 expect(m.documents.mock.calls[0][0].where).toMatchObject({companyId:"company",branchId:{in:["branch"]},OR:[{previousLifecycleSources:{none:{}},issueDate:{gte:new Date("2026-10-01"),lte:new Date("2026-10-21")}},{previousLifecycleSources:{some:{}},journalEntry:{is:{entryDate:{gte:new Date("2026-10-01"),lte:new Date("2026-10-21")}}}}]});
});
it("requires accounting edition and report permission before tax document reads",async()=>{
 m.company.mockResolvedValue({productEdition:"SALESPUNCH360",accountSettings:null});
 await expect(runFinancialReportForActor(actor,"gst-party",{})).rejects.toThrow("MODULE_DISABLED:GST_ADVANCED");
 await expect(runFinancialReportForActor({...actor,accountRole:"PROJECT_MANAGER"},"gst-party",{})).rejects.toThrow();expect(m.documents).not.toHaveBeenCalled();
});
it("keeps zero tax parties and exact large signed decimal tax values",async()=>{
 m.documents.mockResolvedValue([{...doc("large","SALES_INVOICE","1"),cgstTotal:new Prisma.Decimal("9007199254740999.91"),sgstTotal:new Prisma.Decimal("0.01"),igstTotal:new Prisma.Decimal(0),cessTotal:new Prisma.Decimal(0)}]);
 expect((await runFinancialReportForActor(actor,"gst-party",{})).summary?.[0].value).toBe("9007199254740999.92");
 m.documents.mockResolvedValue([]);expect((await runFinancialReportForActor(actor,"gst-party",{})).totals).toEqual(["Total","","0.00","0.00"]);
});
