import {beforeEach,it,expect,vi} from "vitest";
import {Prisma} from "@prisma/client";
const m=vi.hoisted(()=>({documents:vi.fn(),costs:vi.fn(),transaction:vi.fn()}));
vi.mock("@/lib/db",()=>({db:{$transaction:m.transaction}}));
import {MAX_PROFITABILITY_REPORT_DOCUMENTS,MAX_PROFITABILITY_REPORT_LINES,runFinancialReportForActor} from "./service";
import {formatReport} from "./display";
import {DEFAULT_DISPLAY_PREFERENCES} from "../display-preferences";
import type {ProjectActor} from "../projects";
const actor={id:"actor",companyId:"company",accountRole:"ACCOUNT_ADMIN",branchAccessScope:"SELECTED_BRANCHES",branchIds:["branch"]} as ProjectActor;
const D=Prisma.Decimal;
const document=(id:string,type="SALES_INVOICE",revenue="100",quantity="2",partyId="customer",charges={freight:"0",other:"0",roundOff:"0"})=>({id,type,documentNumber:`DOC-${id}`,partyId,partyName:"Customer",issueDate:new Date("2026-10-18"),freightAmount:new D(charges.freight),otherChargesAmount:new D(charges.other),roundOffAmount:new D(charges.roundOff),lines:[{id:`line-${id}`,productId:"product",itemName:"Item",unitName:"Pieces",unitSymbol:"Nos",taxableAmount:new D(revenue),quantity:new D(quantity)}]});
const setDocuments=(docs:ReturnType<typeof document>[])=>m.documents.mockReset().mockResolvedValueOnce(docs.map(doc=>({id:doc.id,_count:{lines:doc.lines.length}}))).mockResolvedValueOnce(docs);
beforeEach(()=>{vi.clearAllMocks();setDocuments([document("sale"),document("return","CREDIT_NOTE","25","0.5")]);m.costs.mockResolvedValue([{sourceLineId:"line-sale",_sum:{totalCost:new D(60)}},{sourceLineId:"line-return",_sum:{totalCost:new D(15)}}]);m.transaction.mockImplementation(async work=>work({commercialDocument:{findMany:m.documents},stockMovement:{groupBy:m.costs}}))});
it("shows bill date/party/type without changing original profit columns or signed credits",async()=>{
 const r=await runFinancialReportForActor(actor,"invoices",{from:"2026-10-01",to:"2026-10-18"});expect(r.columns).toEqual(["Invoice","Quantity","Revenue","COGS","Profit","Margin %","Date","Party","Type"]);expect(r.rows[0]).toEqual(["DOC-sale","2.0000 Nos","100","60","40","40.00","2026-10-18","Customer","SALES_INVOICE"]);expect(r.rows[1].slice(2,5)).toEqual(["-25","-15","-10"]);expect(r.summary?.map(x=>x.value)).toEqual(["75","30"]);expect(r.rowLinks).toEqual(["/workspace/account/sales/sale","/workspace/account/transactions/return"]);expect(r.nativeRowLinks).toEqual(["/workspace/account/sales/sale","/workspace/account/sales/return"]);
});
it("uses net row scope for party summaries and keeps mixed quantities separate",async()=>{
 const docs=[document("sale"),document("return","CREDIT_NOTE","25","0.5")];docs[1].lines[0].unitSymbol="kg";setDocuments(docs);const r=await runFinancialReportForActor(actor,"customers",{});expect(r.rows[0].slice(0,5)).toEqual(["Customer","Mixed units","75","45","30"]);expect(r.summary?.map(x=>x.value)).toEqual(["75","30"]);expect(r.rowLinks).toBeUndefined();
});
it("keeps identically named parties separate by saved party identity",async()=>{
 setDocuments([document("one","SALES_INVOICE","100","1","one"),document("two","SALES_INVOICE","200","1","two")]);const r=await runFinancialReportForActor(actor,"customers",{});expect(r.rows).toHaveLength(2);expect(r.columns.at(-1)).toBe("Party ID");expect(r.rows.map(row => row.at(-1))).toEqual(["one", "two"]);expect(r.summary?.[0].value).toBe("300");
});
it("never invents a service cost and shows zero totals for no matching documents",async()=>{
 m.costs.mockResolvedValue([]);expect((await runFinancialReportForActor(actor,"invoices",{})).summary?.map(x=>x.value)).toEqual(["75","75"]);setDocuments([]);const r=await runFinancialReportForActor(actor,"invoices",{});expect(r.rows).toEqual([]);expect(r.summary?.map(x=>x.value)).toEqual(["0","0"]);
});
it("includes posted document charges once in invoice and party revenue, reverses credit-note charges, and leaves item attribution line-only",async()=>{
 const docs=[document("sale","SALES_INVOICE","100","1","customer",{freight:"10",other:"5",roundOff:"0.25"}),document("return","CREDIT_NOTE","25","0.25","customer",{freight:"2",other:"1",roundOff:"0.05"})];docs[0].lines.push({...docs[0].lines[0],id:"line-sale-2",taxableAmount:new D("50")});
 setDocuments(docs);m.costs.mockResolvedValue([]);const invoices=await runFinancialReportForActor(actor,"invoices",{});expect(invoices.rows.map(row=>row[2])).toEqual(["165.25","-28.05"]);expect(invoices.summary?.[0].value).toBe("137.2");
 setDocuments(docs);const customers=await runFinancialReportForActor(actor,"customers",{});expect(customers.rows[0][2]).toBe("137.2");
 setDocuments(docs);const items=await runFinancialReportForActor(actor,"items",{});expect(items.rows[0][2]).toBe("125");expect(items.note).toContain("not allocated to item rows");
 setDocuments(docs);const productFiltered=await runFinancialReportForActor(actor,"invoices",{productId:"11111111-1111-4111-8111-111111111111"});expect(productFiltered.summary?.[0].value).toBe("125");expect(productFiltered.note).toContain("not allocated to item rows or product-filtered reports");
});
it("retains company/branch/period/product filters and denies restricted roles",async()=>{
 const productId="11111111-1111-4111-8111-111111111111";await runFinancialReportForActor(actor,"invoices",{from:"2026-10-01",to:"2026-10-18",productId});expect(m.documents.mock.calls[0][0]).toMatchObject({where:{companyId:"company",type:{in:["SALES_INVOICE","CREDIT_NOTE"]},journalEntry:{is:{entryDate:{gte:new Date("2026-10-01"),lte:new Date("2026-10-18")}}},branchId:{in:["branch"]},lines:{some:{productId}}},orderBy:[{issueDate:"asc"},{id:"asc"}],take:MAX_PROFITABILITY_REPORT_DOCUMENTS+1,select:{id:true,_count:{select:{lines:{where:{productId}}}}}});expect(m.documents.mock.calls[1][0]).toMatchObject({include:{lines:{where:{productId}}},orderBy:[{issueDate:"asc"},{id:"asc"}]});expect(m.costs.mock.calls[0][0].where).toMatchObject({companyId:"company",sourceId:{in:["sale","return"]}});expect(m.transaction.mock.calls[0][1]).toEqual({isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead,timeout:30000});await expect(runFinancialReportForActor({...actor,accountRole:"PROJECT_MANAGER"},"invoices",{})).rejects.toThrow();
});
it("rejects over-limit document and line sets without returning partial report totals",async()=>{
 m.documents.mockReset().mockResolvedValueOnce(Array.from({length:MAX_PROFITABILITY_REPORT_DOCUMENTS+1},(_,i)=>({id:`doc-${i}`,_count:{lines:1}})));
 await expect(runFinancialReportForActor(actor,"invoices",{})).rejects.toThrow("REPORT_RESULT_LIMIT_EXCEEDED");expect(m.documents).toHaveBeenCalledTimes(1);expect(m.costs).not.toHaveBeenCalled();
 m.documents.mockReset().mockResolvedValueOnce([{id:"too-many-lines",_count:{lines:MAX_PROFITABILITY_REPORT_LINES+1}}]);
 await expect(runFinancialReportForActor(actor,"customers",{})).rejects.toThrow("REPORT_RESULT_LIMIT_EXCEEDED");expect(m.documents).toHaveBeenCalledTimes(1);expect(m.costs).not.toHaveBeenCalled();
});
it("formats date/money metadata and keeps summary cents exact",async()=>{
 setDocuments([document("one","SALES_INVOICE","9007199254740999.91"),document("two","SALES_INVOICE","9007199254740999.91")]);m.costs.mockResolvedValue([]);const r=await runFinancialReportForActor(actor,"invoices",{});expect(r.summary?.[0].value).toBe("18014398509481999.82");const formatted=formatReport(r,{...DEFAULT_DISPLAY_PREFERENCES,baseCurrency:"USD",dateFormat:"MM/DD/YYYY"});expect(formatted.rows[0][2]).toContain("$");expect(formatted.rows[0][6]).toBe("10/18/2026");
});
