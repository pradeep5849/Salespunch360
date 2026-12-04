import {ReportResults} from "@/components/workspace/report-session";
import {draftReportFilters,requireReportDates} from "@/lib/reports/request";
import {DeleteOwnVisit} from "./delete-visit";
import {ReportVisitDetails} from "./visit-details";
import {reportPageHref as pageHref} from "@/lib/reports/page-href";
import Image from "next/image";
import Link from "next/link";
import {DownloadExcel,reportQueryWasRun} from "@/components/workspace/download-excel";
import { checkInReport } from "@/lib/reports/check-ins";
import {db} from "@/lib/db";
import {operationalBranchContext} from "@/lib/branches/operational-scope";
import {reportUuid} from "@/lib/reports/validation";
import { reportActor } from "@/lib/reports/scope";
import type { SearchParams } from "@/lib/reports/validation";
import { dateTime,distance,duration,Filters,Summary } from "../report-ui";
import styles from "../sales-report-cards.module.css";

const one=(value:string|string[]|undefined)=>Array.isArray(value)?value[0]:value;


function RelatedReports(){return <nav className={styles.pager} aria-label="Related reports"><Link href="/workspace/reports/leads">Leads Report</Link><Link href="/workspace/reports/check-ins/advanced">Advanced Check-in Report</Link></nav>}

export default async function Page({searchParams}:{searchParams:Promise<SearchParams>}){
 const raw=await searchParams;
 const actor=await reportActor();
 const selectedDate=one(raw.date)||"";
 const effectiveRaw=actor.salesRole==="SALES"&&selectedDate?{...raw,start:selectedDate,end:selectedDate}:raw;
 if(!reportQueryWasRun(effectiveRaw)){
 const branches=await operationalBranchContext(actor,reportUuid(raw,"branchId"));
 const customers=await db.customer.findMany({where:{companyId:actor.companyId,branchId:branches.branchId},select:{id:true,name:true},orderBy:{name:"asc"}});
 return <main className={styles.salesPage}><header className={styles.heading}><h1>Check-in Report</h1><p>Select filters to generate the report.</p></header><RelatedReports/><Filters filters={draftReportFilters(raw)} showEmployee={actor.salesRole!=="SALES"}><label>Customer<select name="customerId" defaultValue={one(raw.customerId)||""}><option value="">All Customers</option>{one(raw.customerId)&&!customers.some(c=>c.id===one(raw.customerId))&&<option value={one(raw.customerId)}>Unavailable selection</option>}{customers.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label><label>Status<select name="status" defaultValue={one(raw.status)||"ALL"}>{["ALL","ACTIVE","COMPLETED"].map(v=><option key={v}>{v}</option>)}</select></label><label>Sentiment<select name="sentiment" defaultValue={one(raw.sentiment)||"ALL"}>{["ALL","POSITIVE","NEUTRAL","NEGATIVE"].map(v=><option key={v}>{v}</option>)}</select></label></Filters></main>;
 }
 requireReportDates(effectiveRaw);const r=await checkInReport(effectiveRaw,false,actor);
 if(actor.salesRole==="SALES")return <SalesCheckInReport r={r} selectedDate={selectedDate} raw={raw}/>;
 return <main className={styles.salesPage}>
  <header className={styles.heading}><h1>Check-in Report</h1><p>Showing check-ins matching your selected filters.</p></header>
  <RelatedReports/>
  <section className={styles.searchCard}>
   <DownloadExcel report="check-ins" params={raw} ready={reportQueryWasRun(raw)}/>
   <Filters filters={r.filters} employees={r.employees}>
    <label>Customer<select name="customerId" defaultValue={r.customerId||""}><option value="">All Customers</option>{r.customers.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
    <label>Status<select name="status" defaultValue={r.status}><option value="ALL">All</option><option value="ACTIVE">Active</option><option value="COMPLETED">Completed</option></select></label>
    <label>Sentiment<select name="sentiment" defaultValue={r.sentiment}><option value="ALL">All</option><option value="POSITIVE">Positive</option><option value="NEUTRAL">Neutral</option><option value="NEGATIVE">Negative</option></select></label>
   </Filters>
  </section>
  <ReportResults><Summary items={[{label:'Total check-ins',value:r.summary.total},{label:'Completed',value:r.summary.completed},{label:'Active',value:r.summary.pending},{label:'Leads generated',value:r.summary.leadsGenerated}]}/>
  <CheckInCards rows={r.rows} showEmployee/>
  {r.totalPages>1&&<nav className={styles.pager} aria-label="Check-in report pages">{r.filters.page>1&&<Link href={pageHref(raw,r.filters.page-1)}>Previous</Link>}<span>Page {r.filters.page} of {r.totalPages}</span>{r.filters.page<r.totalPages&&<Link href={pageHref(raw,r.filters.page+1)}>Next</Link>}</nav>}
 </ReportResults></main>
}

type CheckInResult=Awaited<ReturnType<typeof checkInReport>>;
function CheckInCards({rows,showEmployee=false}:{rows:CheckInResult['rows'];showEmployee?:boolean}){
 if(!rows.length)return <div className={styles.empty}>No check-ins found for the selected filters.</div>;
 return <section className={styles.cards}>{rows.map(v=><article className={styles.checkinCard} key={v.id}>
  {v.photo&&<Image className={styles.checkinPhoto} src={`/api/visit-photos/${v.id}/thumbnail`} alt="Check-in photo" width={900} height={560} unoptimized/>}
  <div className={styles.checkinBody}>
   <div className={styles.checkinTop}><h2>{v.leadId?<Link href={`/workspace/leads/${v.leadId}`}>{v.contactName||v.customer?.name||"Contact"}</Link>:v.contactName||v.customer?.name||"Contact"}</h2><span className={styles.timePill}>{v.checkedOutAt?"Completed":"Active"}</span></div>
   {showEmployee&&<p className={styles.meta}><strong>{v.user.name}</strong> · {v.user.salesRole}</p>}
   <p className={styles.meta}>Phone: {v.contactPhone?.trim()||"Not recorded"}</p>
   <p className={styles.meta}>{dateTime(v.checkedInAt)}{v.checkedOutAt?` · Checkout ${dateTime(v.checkedOutAt)}`:""}</p>
   <p className={styles.address}>{v.checkInAddress||`${v.checkInLatitude.toFixed(5)}, ${v.checkInLongitude.toFixed(5)}`}</p>
   {(v.checkoutSentiment||v.checkoutRemarks||v.visitNotes)&&<p className={styles.meta}>{[v.checkoutSentiment,v.checkoutRemarks,v.visitNotes].filter(Boolean).join(" · ")}</p>}
   <ReportVisitDetails row={v}/>{v.canDelete&&<DeleteOwnVisit visitId={v.id} revision={v.updatedAt.toISOString()}/>}
   {v.leadId&&<p><Link href={`/workspace/leads/${v.leadId}`}>Open Lead Details</Link></p>}
  </div>
 </article>)}</section>;
}

function SalesCheckInReport({r,raw}:{r:CheckInResult;selectedDate:string;raw:SearchParams}){
 const page=r.filters.page;
 const salesPageHref=(next:number)=>pageHref(raw,next);
 return <main className={styles.salesPage}>
  <header className={styles.heading}><h1>Check-in Report</h1><p>All your check-ins, latest first. Search any particular day using the date below.</p></header>
  <RelatedReports/>
  <Filters filters={r.filters} showEmployee={false}/><DownloadExcel report="check-ins" params={raw} ready/>
  <ReportResults>
  <CheckInCards rows={r.rows}/>
  {r.totalPages>1&&<nav className={styles.pager} aria-label="Check-in report pages">{page>1&&<Link href={salesPageHref(page-1)}>Previous</Link>}<span>Page {page} of {r.totalPages}</span>{page<r.totalPages&&<Link href={salesPageHref(page+1)}>Next</Link>}</nav>}
 </ReportResults></main>
}

export function VisitTable({rows}:{rows:CheckInResult['rows']}){if(!rows.length)return <div className="empty-state">No check-ins match the selected filters and date range.</div>;return <div className="report-table-wrap"><table className="report-table"><thead><tr><th>Employee / customer</th><th>Check-in / checkout</th><th>Status / duration</th><th>Visit details</th><th>Check-in address / coordinates</th><th>Leads</th></tr></thead><tbody>{rows.map(v=><tr key={v.id}><td><strong>{v.user.name}</strong><small>{v.user.salesRole} · {v.leadId?<Link href={`/workspace/leads/${v.leadId}`}>{v.contactName||v.customer?.name||"Contact"}</Link>:v.contactName||v.customer?.name||"Contact"}</small></td><td>{dateTime(v.checkedInAt)}<small>{dateTime(v.checkedOutAt)}</small></td><td>{v.checkedOutAt?'COMPLETED':'ACTIVE'}<small>{duration(v.durationMs)}</small></td><td>{v.visitNotes||'—'}<p>Phone: {v.contactPhone?.trim()||'Not recorded'}</p><ReportVisitDetails row={v}/>{v.canDelete&&<DeleteOwnVisit visitId={v.id} revision={v.updatedAt.toISOString()}/>}<small>{v.visitKind?`${v.visitKind} · `:''}{v.checkoutSentiment||'No sentiment'} · {v.checkoutRemarks||'No remarks'}</small></td><td>{v.checkInAddress||`${v.checkInLatitude.toFixed(5)}, ${v.checkInLongitude.toFixed(5)}`}<small>{v.checkOutLatitude?.toFixed(5)||'—'}, {v.checkOutLongitude?.toFixed(5)||'—'} · Ref. {distance(v.referenceDistanceMeters)}</small></td><td>{v.leadId?<Link href={`/workspace/leads/${v.leadId}`}>Open lead</Link>:v._count.sourceLeads}</td></tr>)}</tbody></table></div>}
