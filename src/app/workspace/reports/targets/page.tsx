import {ReportEmployeeSelect,ReportForm,ReportResults} from "@/components/workspace/report-session";
import {selectedEmployeeIds} from "@/lib/reports/selection";
import {wasReportGenerated} from "@/lib/reports/request";
import {resolveEmployeeScope} from "@/lib/reports/scope";
import {reportActor} from "@/lib/reports/scope";
import {monthlyTargetRowsForActor} from "@/lib/targets/service";
import type {SearchParams} from "@/lib/reports/validation";
import {ReportHeader,Summary} from "../report-ui";

export default async function Page({searchParams}:{searchParams:Promise<SearchParams>}){
 const p=await searchParams,actor=await reportActor(),selected=selectedEmployeeIds(p);
 const filters=<ReportForm className="report-filters">{actor.salesRole!=="SALES"&&<ReportEmployeeSelect type="targets" selected={selected}/>}</ReportForm>;
 if(!wasReportGenerated(p))return <main className="reports-content"><ReportHeader title="Target Analysis" description="Current-month targets. Choose employees and Generate Report."/>{filters}</main>;
 const ids=await resolveEmployeeScope(actor,selected),r=await monthlyTargetRowsForActor(actor,ids);
 const rows=r.rows.filter(x=>ids.includes(x.id));
 const leadsTarget=rows.reduce((s,x)=>s+x.leadTarget,0),created=rows.reduce((s,x)=>s+x.created,0),wonTarget=rows.reduce((s,x)=>s+x.wonTarget,0),won=rows.reduce((s,x)=>s+x.won,0);
 return <main className="reports-content">
  <ReportHeader title="Target Analysis" description="Current-month targets are company-wide per employee. Actuals use accessible records; branch actuals are separate and targets are never split or summed across branches."/>
  {filters}<ReportResults>
  <Summary items={[{label:"Leads Created Target",value:leadsTarget},{label:"Leads Created",value:created},{label:"Leads Won Target",value:wonTarget},{label:"Leads Won",value:won}]}/>
  <div className="monthly-target-table"><div className="monthly-target-head"><span>Employee</span><span>Leads Created Target / Actual</span><span>Leads Won Target / Actual</span></div>
   {rows.map(row=><div className="monthly-target-row target-analysis-row" key={row.id}><div><strong>{row.name}</strong><small>{row.salesRole==="MANAGER"?"Field Manager":"Sales"}</small><small>Company target · {row.actualScope==="AUTHORIZED_BRANCHES"?"actuals from accessible records":"company actuals"}</small><details data-branch-ui><summary>Actuals by branch</summary>{row.branchActuals.map(branch=><small key={branch.branchId}>{branch.branchName}: {branch.created} leads · {branch.won} won</small>)}</details></div><div className="target-metric"><strong>{row.leadTarget}</strong><span>/ {row.created}</span></div><div className="target-metric"><strong>{row.wonTarget}</strong><span>/ {row.won}</span></div></div>)}
  </div>
  {!rows.length&&<div className="empty-state">No target data is available for this employee selection.</div>}
 </ReportResults></main>;
}
