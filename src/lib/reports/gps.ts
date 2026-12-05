import {selectedEmployeeIds} from "./selection";
import {measuredGpsSegments,latestRecordedGpsPoint} from "./gps-route";
import { operationalBranchContext } from "@/lib/branches/operational-scope";
import {AuthorizationError} from "@/lib/auth/authorization";
import {db} from "@/lib/db";
import {calculateTravelDistanceBySession,TRAVEL_ROUTE_CONFIG} from "@/lib/location/travel-route";
import {orderedRoute} from "./metrics";
import {indiaDateBoundary,reportUuid,type SearchParams} from "./validation";
import {reportActor,reportEmployeeOptions,resolveEmployeeScope,type ReportActor} from "./scope";

const one=(v:string|string[]|undefined)=>Array.isArray(v)?v[0]:v;
export type GpsTimelineEvent={
 id:string;
 type:"ATTENDANCE_STARTED"|"GPS_STARTED"|"VISIT"|"GPS_ENDED"|"GPS_LAST_RECORDED"|"ATTENDANCE_ENDED";
 at:Date;
 customer?:string;
 latitude?:number;
 longitude?:number;
 detail?:string;
 sessionId:string;
};

async function singleGpsReport(raw:SearchParams,providedActor?:ReportActor,providedEmployees?:Awaited<ReturnType<typeof reportEmployeeOptions>>){
 const actor=providedActor??await reportActor();
 const employees=providedEmployees??await reportEmployeeOptions(actor);
 const date=one(raw.date);
 const requested=reportUuid(raw,"employeeId");
 const employeeId=actor.salesRole==="SALES"?actor.id:requested;
 const branches=await operationalBranchContext(actor,reportUuid(raw,"branchId"));
 const company=await db.company.findUnique({
  where:{id:actor.companyId},
  select:{
   attendanceGeofenceEnabled:true,
   attendanceReferenceLatitude:true,
   attendanceReferenceLongitude:true,
   attendanceGeofenceRadiusMeters:true,
  },
 });
 const geofence=company?.attendanceGeofenceEnabled&&company.attendanceReferenceLatitude!=null&&company.attendanceReferenceLongitude!=null&&company.attendanceGeofenceRadiusMeters!=null
  ?{latitude:company.attendanceReferenceLatitude,longitude:company.attendanceReferenceLongitude,radiusMeters:company.attendanceGeofenceRadiusMeters}
  :null;
 if(!date||!employeeId)return{
  actor,employees,date,employeeId,segments:[],points:[],markers:[],events:[],sessionDistances:[],routeDistanceMeters:0,dailyDistanceMeters:0,
  employee:undefined,lastSpottedAt:null,visitCount:0,geofence,
  quality:{recordedPoints:0,measuredPoints:0,poorAccuracyPoints:0,gapCount:0,gapDurationMs:0},
 };
 const ids=await resolveEmployeeScope(actor,employeeId);
 if(ids.length!==1)throw new AuthorizationError();
 const start=indiaDateBoundary(date),end=indiaDateBoundary(date,true);
 const employee=await db.user.findFirst({where:{id:employeeId,companyId:actor.companyId},select:{id:true,name:true,salesRole:true}});
 if(!employee)throw new AuthorizationError();

 // Attendance remains the authority for GPS collection. Each attendance period is a separate
 // route segment so movement while attendance is OFF is never measured or drawn.
 const sessions=await db.attendance.findMany({
  where:{companyId:actor.companyId,branchId:branches.branchId,userId:employeeId,startedAt:{lt:end},OR:[{endedAt:null},{endedAt:{gte:start}}]},
  include:{
   locationPoints:{
    where:{companyId:actor.companyId,branchId:branches.branchId,userId:employeeId,capturedAt:{gte:start,lt:end}},
    orderBy:[{sequenceNumber:"asc"},{capturedAt:"asc"},{id:"asc"}],
   },
   customerVisits:{
    where:{companyId:actor.companyId,branchId:branches.branchId,userId:employeeId,OR:[{checkedInAt:{gte:start,lt:end}},{checkedOutAt:{gte:start,lt:end}}]},
    include:{customer:{select:{name:true}}},
    orderBy:{checkedInAt:"asc"},
   },
  },
  orderBy:[{startedAt:"asc"},{id:"asc"}],
 });

 const recordedRoutes=sessions.map(s=>orderedRoute(s.locationPoints));
 const segments=measuredGpsSegments(recordedRoutes);
 const points=segments.flat();
 const recordedPoints=recordedRoutes.flat();
 const quality={recordedPoints:recordedPoints.length,measuredPoints:points.length,
  poorAccuracyPoints:recordedPoints.filter(p=>p.accuracyMeters==null||p.accuracyMeters<0||p.accuracyMeters>TRAVEL_ROUTE_CONFIG.maximumAccuracyMeters).length,
  gapCount:0,gapDurationMs:0};
 for(const session of recordedRoutes){
  const sorted=[...session].sort((a,b)=>a.capturedAt.getTime()-b.capturedAt.getTime());
  for(let i=1;i<sorted.length;i++){
   const gap=sorted[i].capturedAt.getTime()-sorted[i-1].capturedAt.getTime();
   if(gap>TRAVEL_ROUTE_CONFIG.maximumGapMs){quality.gapCount++;quality.gapDurationMs+=gap;}
  }
 }
 const distanceBySession=calculateTravelDistanceBySession(recordedRoutes);
 const sessionDistances=sessions.map((session,index)=>({
  sessionId:session.id,
  startedAt:session.startedAt,
  endedAt:session.endedAt,
  distanceMeters:distanceBySession.sessionDistanceMeters[index]??0,
 }));
 const routeDistanceMeters=distanceBySession.totalDistanceMeters;
 const events:GpsTimelineEvent[]=[];
 const markers:Array<{latitude:number;longitude:number;label:string;icon:string}>=[];
 const seenVisits=new Set<string>();

 for(const s of sessions){
  if(s.startedAt>=start&&s.startedAt<end){
   events.push({id:`${s.id}:start`,type:"ATTENDANCE_STARTED",at:s.startedAt,sessionId:s.id,latitude:s.startLatitude??undefined,longitude:s.startLongitude??undefined});
   if(s.startLatitude!=null&&s.startLongitude!=null)markers.push({latitude:s.startLatitude,longitude:s.startLongitude,label:"Attendance Started",icon:"https://maps.google.com/mapfiles/ms/icons/green-dot.png"});
  }
  const route=orderedRoute(s.locationPoints);
  if(route.length){
   events.push({
    id:`${s.id}:gps-start`,type:"GPS_STARTED",at:route[0].capturedAt,sessionId:s.id,
    latitude:route[0].latitude,longitude:route[0].longitude,
    detail:`${route.length} stored GPS point${route.length===1?"":"s"}; the map and distance use quality-filtered points`,
   });
   const last=latestRecordedGpsPoint(route)!;
   const endedInDay=Boolean(s.endedAt&&s.endedAt>=start&&s.endedAt<end);
   events.push({
    id:`${s.id}:gps-end`,type:endedInDay?"GPS_ENDED":"GPS_LAST_RECORDED",at:endedInDay?s.endedAt!:last.capturedAt,sessionId:s.id,
    latitude:last.latitude,longitude:last.longitude,
    detail:endedInDay?"Attendance ended; location shows the last recorded GPS point":"Last recorded GPS point; this does not confirm tracking stopped",
   });
  }

  for(const v of s.customerVisits){
   if(seenVisits.has(v.id))continue;
   seenVisits.add(v.id);
   const useCheckout=Boolean(v.checkedOutAt&&v.checkedOutAt>=start&&v.checkedOutAt<end);
   const at=useCheckout?v.checkedOutAt!:v.checkedInAt;
   if(at<start||at>=end)continue;
   const customer=v.customer?.name||v.contactName||"Field prospect";
   const latitude=useCheckout?(v.checkOutLatitude??v.checkInLatitude):v.checkInLatitude;
   const longitude=useCheckout?(v.checkOutLongitude??v.checkInLongitude):v.checkInLongitude;
   const detail=useCheckout
    ?["Completed visit",v.checkoutSentiment,v.checkoutRemarks].filter(Boolean).join(" · ")
    :["Visit check-in",v.checkInAddress||v.visitNotes].filter(Boolean).join(" · ");
   events.push({id:`${v.id}:visit`,type:"VISIT",at,sessionId:s.id,customer,detail:detail||undefined,latitude,longitude});
   markers.push({latitude,longitude,label:`Visit: ${customer}`,icon:"https://maps.google.com/mapfiles/ms/icons/red-dot.png"});
  }

  if(s.endedAt&&s.endedAt>=start&&s.endedAt<end){
   events.push({id:`${s.id}:end`,type:"ATTENDANCE_ENDED",at:s.endedAt,sessionId:s.id,latitude:s.endLatitude??undefined,longitude:s.endLongitude??undefined});
   if(s.endLatitude!=null&&s.endLongitude!=null)markers.push({latitude:s.endLatitude,longitude:s.endLongitude,label:"Attendance Ended",icon:"https://maps.google.com/mapfiles/ms/icons/grey-dot.png"});
  }
 }

 events.sort((a,b)=>a.at.getTime()-b.at.getTime()||a.id.localeCompare(b.id));
 const lastSpottedAt=latestRecordedGpsPoint(recordedRoutes.flat())?.capturedAt??null;
 return{
  actor,employees,date,employeeId,segments,points,markers,events,sessionDistances,routeDistanceMeters,dailyDistanceMeters:routeDistanceMeters,employee,
  lastSpottedAt,visitCount:seenVisits.size,geofence,quality,
  filters:{startText:date,endText:date},
 };
}

/** Reuse the established per-person calculation; never connect different employees' paths. */
export async function gpsReport(raw:SearchParams,providedActor?:ReportActor){
 const actor=providedActor??await reportActor(),selected=selectedEmployeeIds(raw);
 const employees=await reportEmployeeOptions(actor);
 if(!one(raw.date))return singleGpsReport(raw,actor,employees);
 const ids=selected?await resolveEmployeeScope(actor,selected):actor.salesRole==="SALES"?[actor.id]:employees.map(employee=>employee.id);
 if(ids.length===1)return singleGpsReport({...raw,employeeId:actor.salesRole==="SALES"?undefined:ids[0]},actor,employees);
 const reports:Awaited<ReturnType<typeof singleGpsReport>>[]=[];
 // Bound database pressure and reuse the authorized roster without connecting different people's routes.
 for(let offset=0;offset<ids.length;offset+=4)reports.push(...await Promise.all(ids.slice(offset,offset+4).map(id=>singleGpsReport({...raw,employeeId:id},actor,employees))));
 const first=reports[0]??await singleGpsReport({...raw,employeeId:undefined},actor,employees);
 return {...first,employeeId:undefined,employee:{id:"",name:`${ids.length} employees`,salesRole:null},
  employeeReports:reports,
  segments:reports.flatMap(r=>r.segments),points:reports.flatMap(r=>r.points),
  markers:reports.flatMap(r=>r.markers.map(marker=>({...marker,label:`${r.employee?.name}: ${marker.label}`}))),
  events:reports.flatMap(r=>r.events.map(event=>({...event,detail:`${r.employee?.name} · ${event.detail??""}`}))).sort((a,b)=>a.at.getTime()-b.at.getTime()||a.id.localeCompare(b.id)),
  sessionDistances:reports.flatMap(r=>r.sessionDistances),
  routeDistanceMeters:reports.reduce((sum,r)=>sum+r.routeDistanceMeters,0),dailyDistanceMeters:reports.reduce((sum,r)=>sum+r.dailyDistanceMeters,0),
  visitCount:reports.reduce((sum,r)=>sum+r.visitCount,0),
  lastSpottedAt:reports.reduce<Date|null>((latest,r)=>r.lastSpottedAt&&(!latest||r.lastSpottedAt>latest)?r.lastSpottedAt:latest,null),
  quality:reports.reduce((total,r)=>({recordedPoints:total.recordedPoints+r.quality.recordedPoints,measuredPoints:total.measuredPoints+r.quality.measuredPoints,poorAccuracyPoints:total.poorAccuracyPoints+r.quality.poorAccuracyPoints,gapCount:total.gapCount+r.quality.gapCount,gapDurationMs:total.gapDurationMs+r.quality.gapDurationMs}),{recordedPoints:0,measuredPoints:0,poorAccuracyPoints:0,gapCount:0,gapDurationMs:0}),
 };
}
