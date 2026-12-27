import { CalendarDatePicker } from "@/components/ui/calendar-date-picker";
import {ReportForm,ReportResults} from "@/components/workspace/report-session";
import {loanStatementOptions} from "@/lib/account/reports/loan-statement";
import {itemDiscountCategories} from "@/lib/account/reports/item-discount";
import {ProfitReportView} from "@/components/account/profit-report-view";
import {StockLevelView} from "@/components/account/stock-level-view";
import {bankStatementOptions} from "@/lib/account/reports/bank-statement";
import {stockDetailCategories} from "@/lib/account/reports/stock-detail-options";
import tabsStyles from "./cash-bank-tabs.module.css";
import Link from "next/link";
import {TransactionReportView} from "@/components/account/transaction-report-view";
import {ReportSummary} from "@/components/account/report-summary";
import {accountErrorMessage,isAccountDomainError} from "@/lib/account/action-feedback";
import {ReportDateRange} from "@/components/account/report-date-range";
import {ACCOUNT_REPORT_KEYS,REPORT_CATALOGUE,reportSpecificFilters} from "@/lib/account/reports/catalogue";
import { reportExportQuery } from "@/lib/account/reports/queries";
import { reportCalendarDate } from "@/lib/account/reports/dates";
import { ReportTable } from "@/components/account/report-table";
import { ReportShareActions } from "@/components/account/report-share-actions";
import {StockDetailView} from "@/components/account/stock-detail-view";
import { notFound } from "next/navigation";
import { AuthorizationError } from "@/lib/auth/authorization";
import {
  reportOptions,
  runFinancialReport,
} from "@/lib/account/reports/service";
const valid = new Set(ACCOUNT_REPORT_KEYS);
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ report: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const { report } = await params;
  if (!valid.has(report)) notFound();
  const q = await searchParams,
    options = await reportOptions(),
    projectLifetime = report === "projects" || report === "budget-vs-actual",
    applicableFilters = reportSpecificFilters(report),
    to = q.to || q.asOf || (report === "day-book" ? q.from : undefined) || "",
    from = report === "day-book" ? to : q.from || "";
  const generated=q.generate==="1";
  let data: Awaited<ReturnType<typeof runFinancialReport>>={title:REPORT_CATALOGUE.find(entry=>entry.key===report)?.name??report.replaceAll("-"," "),columns:[],rows:[]};
  try {
    if(generated) {
    if(!projectLifetime&&(!to||(!["day-book","stock-category","stock-summary","low-stock-summary","item-serial","item-batch"].includes(report)&&!from)))throw new Error("Select the report dates first.");
    data = await runFinancialReport(
      report,
      projectLifetime
        ? { scope:q.scope, branchId: q.branchId, projectId: q.projectId }
        : {
            scope:q.scope,
            from,
            to,
            asOf: q.asOf,
            branchId: q.branchId,
            projectId: q.projectId,
            customerId: q.customerId,
            vendorId: q.vendorId,
            productId: q.productId,
            ledgerId: q.ledgerId,
            ownerId: q.ownerId,
            classificationSide:q.classificationSide,
            orderType:q.orderType,orderStatus:q.orderStatus,
            accountType:q.accountType,
            loanId:q.loanId,
            moneyAccountId:q.moneyAccountId,
            categoryId:q.categoryId,
            itemSearch:q.itemSearch,
            itemStatus:q.itemStatus,
            stockLevel:q.stockLevel,
          },
    );
    }
  } catch (e) {
    if (e instanceof AuthorizationError) throw e;
    data = {
      title: report.replaceAll("-", " "),
      columns: [],
      rows: [],
      note: isAccountDomainError(e)?accountErrorMessage((e as Error).message):e instanceof Error ? e.message : "Unable to load report",
    };
  }
  const loans = report==="loan-statement"?await loanStatementOptions():[];
  const banks = report === "bank-statement" ? await bankStatementOptions() : [];
  const categories = report==="item-discount"?await itemDiscountCategories():["stock-detail","stock-summary","low-stock-summary"].includes(report) ? await stockDetailCategories() : [];
  const query = reportExportQuery(q,from,to,projectLifetime);
  const clearSearchQuery=new URLSearchParams(query);clearSearchQuery.delete("itemSearch");
  const hubQuery=new URLSearchParams([...new URLSearchParams(query)].filter(([key])=>["scope","from","to","asOf","branchId"].includes(key))).toString();
  return (
    <div className="employees-shell">
      <section className="employees-content">
        <Link className={tabsStyles.back} href={`/workspace/account/reports?${hubQuery}`} aria-label="Back to reports">← Reports</Link>
        <h1>{data.title}</h1>
        <ReportForm className="stack">
          {q.scope === "all" ? <input type="hidden" name="scope" value="all" /> : null}
          {projectLifetime ? (
            <p>
              Project profitability and budget-versus-actual figures are
              lifetime-to-date. Date filters do not apply.
            </p>
          ) : report === "day-book" ? (<label>Date <CalendarDatePicker name="to" defaultValue={to} required /></label>) : ["stock-category","stock-summary","low-stock-summary","item-serial","item-batch"].includes(report) ? (
            <label>As of <CalendarDatePicker name="to" defaultValue={to} required /></label>
          ) : (
            <ReportDateRange initialFrom={from} initialTo={to} today={reportCalendarDate()}/>

          )}
          <Select
            name="branchId"
            label="Branch"
            value={q.branchId}
            rows={options.branches}
          />
          {applicableFilters.includes("projectId")&&<Select
            name="projectId"
            label="Project"
            value={q.projectId}
            rows={options.projects}
          />}
          {!projectLifetime && (
            <>
              {applicableFilters.includes("customerId")&&<Select
                name="customerId"
                label="Customer"
                value={q.customerId}
                rows={options.customers}
              />}
              {applicableFilters.includes("vendorId") && <Select
                name="vendorId"
                label="Vendor"
                value={q.vendorId}
                rows={options.vendors}
              />}
              {applicableFilters.includes("productId")&&<Select
                name="productId"
                label="Product"
                value={q.productId}
                rows={options.products}
              />}
              {(report === "owner-capital" ||
                report === "profit-withdrawal") && (
                <Select
                  name="ownerId"
                  label="Owner / Partner"
                  value={q.ownerId}
                  rows={options.owners}
                />
              )}
              {applicableFilters.includes("ledgerId") && <Select
                name="ledgerId"
                label="Ledger"
                value={q.ledgerId}
                rows={options.ledgers}
              />}
            </>
          )}
          {["order-transactions","order-items"].includes(report)&&<><Select name="orderType" label="Order type" value={q.orderType??"SALES_ORDER"} rows={[{id:"SALES_ORDER",name:"Sale Orders"},{id:"PURCHASE_ORDER",name:"Purchase Orders"}]}/><Select name="orderStatus" label="Order status" value={q.orderStatus} rows={[{id:"OPEN",name:"Open orders"},{id:"CLOSED",name:"Closed orders"},{id:"DRAFT",name:"Draft orders"},{id:"CANCELLED",name:"Cancelled orders"},{id:"UNRESOLVED",name:"Unresolved orders"}]}/></>}
          {report==="sac-sales"&&<Select name="classificationSide" label="Transaction type" value={q.classificationSide??"SALES"} rows={[{id:"SALES",name:"Sales"},{id:"PURCHASES",name:"Purchases"}]}/>}
          {report==="cash-bank"&&q.accountType&&<input type="hidden" name="accountType" value={q.accountType}/>}
          {report==="loan-statement"&&<Select name="loanId" label="Loan account" value={q.loanId} rows={loans}/>}
          {report === "bank-statement" && <Select name="moneyAccountId" label="Bank account" value={q.moneyAccountId} rows={banks}/>}
          {applicableFilters.includes("itemSearch") && <>
            <label>{report==="item-discount"?"Item name":"Search items"}<input placeholder={report==="item-discount"?"All items":undefined} key={q.itemSearch??""} type="search" name="itemSearch" defaultValue={q.itemSearch??""} maxLength={240}/></label>
            {q.itemSearch&&<Link href={`/workspace/account/reports/${report}?${clearSearchQuery.toString()}`}>Clear item search</Link>}
          </>}
          {report==="item-discount"&&<Select name="categoryId" label="Item category" value={q.categoryId} rows={categories}/>}
          {["stock-detail","stock-summary","low-stock-summary"].includes(report) && <>
            <Select name="categoryId" label="Item category" value={q.categoryId} rows={categories}/>
            <Select name="itemStatus" label="Item status" value={q.itemStatus} rows={[{id:"ACTIVE",name:"Active"},{id:"INACTIVE",name:"Inactive"}]}/>
          </>}
          {report === "stock-summary" && <Select name="stockLevel" label="Stock level" value={q.stockLevel} rows={[{id:"AVAILABLE",name:"Available"},{id:"LOW",name:"Low"},{id:"NEGATIVE",name:"Negative"}]}/>}
        </ReportForm>
        {generated&&data.columns.length>0&&<ReportResults notice={false}><div>
          <a href={`/api/account/reports/${report}/csv?${query}`}>CSV</a> ·{" "}
          <a href={`/api/account/reports/${report}/xlsx?${query}`}>Excel</a> ·{" "}
          <a href={`/api/account/reports/${report}/pdf?${query}`}>PDF</a>
          <ReportShareActions report={report} title={data.title} query={query} />
        </div></ReportResults>}
        {report==="cash-bank"&&<nav aria-label="Cash and bank account types" className={tabsStyles.tabs}>{[["","All accounts"],["CASH","Cash"],["BANK","Bank"],["PETTY_CASH","Petty cash"]].map(([value,label])=>{const tab=new URLSearchParams(query);if(value)tab.set("accountType",value);else tab.delete("accountType");return <Link key={value} href={`/workspace/account/reports/cash-bank?${tab.toString()}`} aria-current={(q.accountType??"")===value?"page":undefined}>{label}</Link>})}</nav>}
        <ReportResults>{data.summary&&<ReportSummary items={data.summary}/>}
        {data.note && <p>{data.note}</p>}
        {data.columns.length > 0 && (
          <div
            className="report-table-scroll"
            tabIndex={0}
            role="region"
            aria-label="Report results"
          >
            {report==="item-discount"&&!data.rows.length?<p>No Items</p>:report==="stock-detail"?<StockDetailView data={data}/>: ["stock-summary","low-stock-summary"].includes(report)?<StockLevelView data={data}/>:["invoices","customers"].includes(report)?<ProfitReportView data={data} billWise={report==="invoices"}/>: ["sale-report","purchase-report","expense-transactions"].includes(report)?<TransactionReportView data={data}/>:<ReportTable data={data}/>}
          </div>
        )}
        </ReportResults>
      </section>
    </div>
  );
}
function Select({
  name,
  label,
  value,
  rows,
}: {
  name: string;
  label: string;
  value?: string;
  rows: Array<{
    id: string;
    name: string;
    code?: string | null;
    projectNumber?: string;
  }>;
}) {
  return (
    <label data-branch-ui={name==="branchId"?true:undefined}>
      {label}
      <select name={name} aria-label={label} defaultValue={value ?? ""}>
        <option value="">All / select</option>
        {value&&!rows.some(row=>row.id===value)&&<option value={value}>Unavailable selection</option>}
        {rows.map((x) => (
          <option key={x.id} value={x.id}>
            {x.projectNumber ?? x.code ?? ""} {x.name}
          </option>
        ))}
      </select>
    </label>
  );
}
