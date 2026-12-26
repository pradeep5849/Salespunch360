import {ReportForm,ReportEmployeeSelect,ReportResults} from "@/components/workspace/report-session";
import {CalendarDatePicker} from "@/components/ui/calendar-date-picker";
import {wasReportGenerated,requireReportDates} from "@/lib/reports/request";
import {selectedEmployeeIds} from "@/lib/reports/selection";
import {reportActor} from "@/lib/reports/scope";
import {DownloadExcel} from "@/components/workspace/download-excel";
import {gpsReport,type GpsTimelineEvent} from "@/lib/reports/gps";
import type {SearchParams} from "@/lib/reports/validation";
import {dateTime,distance,ReportHeader,Summary} from "../report-ui";
import {GoogleRouteMap} from "../google-route-map";

const names:Record<GpsTimelineEvent["type"],string>={
 ATTENDANCE_STARTED:"Attendance Started",
 GPS_STARTED:"GPS Started",
 VISIT:"Customer Visit",
 GPS_ENDED:"GPS Ended",
 GPS_LAST_RECORDED:"Last GPS Recorded",
 ATTENDANCE_ENDED:"Attendance Ended",
};

export default async function Page({searchParams}:{searchParams:Promise<SearchParams>}){
 const raw=await searchParams;
 const actor=await reportActor(),selected=selectedEmployeeIds(raw);
 const controls=<ReportForm className="report-filters gps-daily-filters">{actor.salesRole!=="SALES"&&<ReportEmployeeSelect type="gps" selected={selected}/>}<label>Date<CalendarDatePicker name="date" defaultValue={typeof raw.date==="string"?raw.date:""} required allowClear={false} ariaLabel="GPS report date"/></label></ReportForm>;
 if(!wasReportGenerated(raw))return <main className="reports-content"><ReportHeader title="GPS Report" description="Select employees and a calendar date to generate the report."/>{controls}</main>;
 requireReportDates(raw,true);
 const r=await gpsReport(raw,actor);

 return <main className="reports-content">
  <ReportHeader title="GPS Report" description="Choose an authorized employee and one calendar date. GPS distance is counted only while attendance is active."/>
  <DownloadExcel report="gps" params={raw} ready={Boolean(r.employee)}/>
  {controls}<ReportResults>
  {r.employee&&<>
   {"employeeReports" in r&&r.employeeReports?.map(person=><p key={person.employeeId}>{person.employee?.name}: {distance(person.routeDistanceMeters)} · {person.visitCount} visits</p>)}
   <Summary items={[
    {label:"Employee",value:r.employee.name},
    {label:"Measured GPS points",value:r.points.length},
    {label:"Customer visits",value:r.visitCount},
    {label:"Total Distance Covered",value:distance(r.routeDistanceMeters)},
   ]}/>
   <section className="gps-warning"><strong>Last spotted</strong><p>{r.lastSpottedAt?dateTime(r.lastSpottedAt):"No GPS point recorded for this day."}</p></section>
   <section className="gps-warning"><strong>GPS recording quality</strong>
    <Summary items={[
     {label:"Recorded points",value:r.quality.recordedPoints},
     {label:"Measured points",value:r.quality.measuredPoints},
     {label:"Poor-accuracy points",value:r.quality.poorAccuracyPoints},
     {label:"Tracking gaps",value:r.quality.gapCount},
     {label:"Gap duration (minutes)",value:Math.round(r.quality.gapDurationMs/60000)},
    ]}/>
    <p>Distance is measured from available reliable readings only; missing travel is not estimated.</p>
   </section>
   <GoogleRouteMap points={r.points} segments={r.segments} markers={r.markers}/>
   <section className="gps-timeline"><h2>Daily timeline</h2>{r.events.length?r.events.map((e,index)=><article key={e.id}><i>{index+1}</i><div><strong>{names[e.type]}{e.customer?` · ${e.customer}`:""}</strong><time>{dateTime(e.at)}</time>{e.detail&&<p>{e.detail}</p>}{e.latitude!=null&&e.longitude!=null&&<small>{e.latitude.toFixed(6)}, {e.longitude.toFixed(6)}</small>}</div></article>):<div className="empty-state">No stored attendance, GPS, or visit events exist for this date.</div>}</section>
   <section className="gps-warning"><strong>Attendance-linked GPS</strong><p>The map and distance use the same quality-filtered GPS points captured while attendance was ON. Poor accuracy, jitter and implausible movement are excluded. Separate attendance periods and long recording gaps are not connected. Last spotted uses the latest stored GPS timestamp; it does not confirm current tracking.</p></section>
  </>}
  {!r.employee&&<div className="empty-state">Choose an employee and date to view the authorized daily GPS report.</div>}
 </ReportResults></main>;
}
