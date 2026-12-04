import {selectedEmployeeIds} from "@/lib/reports/selection";
import {resolveEmployeeScope} from "@/lib/reports/scope";
import {monthlyRevision} from "./monthly-revision";
import {monthlyTargetCount} from "./monthly-count";
import { operationalBranchContext, resolveOperationalWriteBranch } from "@/lib/branches/operational-scope";
import {Prisma} from "@prisma/client";import {db} from "@/lib/db";import {AuthorizationError,requirePermission,requirePermissionForMutation} from "@/lib/auth/authorization";import {indiaDateBoundary} from "@/lib/reports/validation";import {visibleUserWhere} from "@/lib/reports/policy";import type {ReportActor} from "@/lib/reports/scope";import {canonicalPeriod,createTargetSchema,editTargetSchema,targetListFilterSchema} from "./validation";import {targetProgress} from "./metrics";import {assertOperationalWrite} from "@/lib/billing/entitlement";
async function actor(mutation=false):Promise<ReportActor>{const u=await (mutation?requirePermissionForMutation("SALES_TARGETS"):requirePermission("SALES_TARGETS"));if(!u.companyId||!u.salesRole)throw new AuthorizationError();return{id:u.id,name:u.name,salesRole:u.salesRole,managerType:u.managerType,companyId:u.companyId,branchAccessScope:u.branchAccessScope,branchIds:u.branchIds}}
async function assertAssignee(a:ReportActor,id:string){if(a.salesRole==="SALES")throw new AuthorizationError();const u=await db.user.findFirst({where:{id,isActive:true,salesAccessActive:true,...visibleUserWhere(a),NOT:{salesRole:"MANAGER",managerType:"MANAGER_ONLY"}},select:{id:true}});if(!u)throw new AuthorizationError();return u}
export async function targetOptionsForActor(a:ReportActor){return db.user.findMany({where:{...visibleUserWhere(a),isActive:true,salesAccessActive:true,NOT:{salesRole:"MANAGER",managerType:"MANAGER_ONLY"}},select:{id:true,name:true,salesRole:true},orderBy:{name:"asc"}})}
async function monthlyTargetAnchor(companyId:string){const branch=await db.branch.findFirst({where:{companyId,isPrimary:true,isActive:true},select:{id:true}});if(!branch)throw new Error("TARGET_BRANCH_UNAVAILABLE");return branch.id;}
export async function createTarget(raw:unknown){return createTargetForActor(await actor(true),raw)}
export async function createTargetForActor(a:ReportActor,raw:unknown){await assertOperationalWrite(a.companyId);const d=createTargetSchema.parse(raw);await assertAssignee(a,d.assignedUserId);const branchId=d.periodType==="MONTHLY"?await monthlyTargetAnchor(a.companyId):await resolveOperationalWriteBranch(a,d.branchId);if(d.periodType!=="MONTHLY"||d.branchId){const requested=d.branchId??branchId;await resolveOperationalWriteBranch(a,requested);await resolveOperationalWriteBranch({id:d.assignedUserId,companyId:a.companyId},requested);}const dates=canonicalPeriod(d.periodType,d.startDate,d.endDate);return db.salesTarget.create({data:{companyId:a.companyId,branchId,createdByUserId:a.id,assignedUserId:d.assignedUserId,metric:d.metric,periodType:d.periodType,...dates,targetValue:new Prisma.Decimal(d.targetValue),currencyCode:d.currencyCode}})}
export async function editTarget(raw:unknown){return editTargetForActor(await actor(true),raw)}
export async function editTargetForActor(a:ReportActor,raw:unknown){await assertOperationalWrite(a.companyId);const d=editTargetSchema.parse(raw);await assertAssignee(a,d.assignedUserId);const branches=await operationalBranchContext(a,d.branchId);const current=await db.salesTarget.findFirst({where:{id:d.targetId,companyId:a.companyId,OR:[{periodType:"MONTHLY"},{periodType:{not:"MONTHLY"},branchId:branches.branchId}],assignedUser:visibleUserWhere(a)},select:{id:true,version:true,branchId:true,periodType:true}});if(!current)throw new AuthorizationError();if(current.version!==d.version)throw new Error("STALE");if(d.periodType!=="MONTHLY"&&!branches.branchIds.includes(current.branchId))throw new AuthorizationError();const dates=canonicalPeriod(d.periodType,d.startDate,d.endDate);const changed=await db.salesTarget.updateMany({where:{id:d.targetId,companyId:a.companyId,version:d.version},data:{assignedUserId:d.assignedUserId,metric:d.metric,periodType:d.periodType,...dates,targetValue:new Prisma.Decimal(d.targetValue),currencyCode:d.currencyCode,version:{increment:1}}});if(changed.count!==1)throw new Error("STALE")}
export async function listTargets(raw:Record<string,string|undefined>={},exportMode=false){return listTargetsForActor(await actor(),raw,exportMode)}
export async function listTargetsForActor(a:ReportActor,raw:Record<string,string|undefined>={},exportMode=false){
 const selected=selectedEmployeeIds(raw);const selectedIds=selected?await resolveEmployeeScope(a,selected):undefined;
 const input=targetListFilterSchema.parse(raw),branches=await operationalBranchContext(a,input.branchId),metric=input.metric==="LEADS_CREATED_COUNT"||input.metric==="WON_LEADS_COUNT"||input.metric==="WON_LEADS_VALUE"?input.metric:undefined;
 const where:Prisma.SalesTargetWhereInput={companyId:a.companyId,OR:[{periodType:"MONTHLY"},{periodType:{not:"MONTHLY"},branchId:branches.branchId}],assignedUser:visibleUserWhere(a),metric,assignedUserId:selectedIds?{in:selectedIds}:input.employeeId,...(input.start&&input.end?{startDate:{lte:new Date(`${input.end}T00:00:00Z`)},endDate:{gte:new Date(`${input.start}T00:00:00Z`)}}:{})};
 if(exportMode&&await db.salesTarget.count({where})>10000)throw new Error("ROW_LIMIT");
 const targets=await db.salesTarget.findMany({where,include:{assignedUser:{select:{name:true,salesRole:true,isActive:true}}},orderBy:[{startDate:"desc"},{id:"desc"}],take:exportMode?10000:100});
 if(!targets.length)return{actor:a,targets:[],options:await targetOptionsForActor(a)};
 const periods=targets.map(t=>({target:t,start:indiaDateBoundary(t.startDate.toISOString().slice(0,10)),endExclusive:indiaDateBoundary(t.endDate.toISOString().slice(0,10),true)})),values=Prisma.join(periods.map(({target,start,endExclusive})=>Prisma.sql`(${target.id}::uuid,${target.branchId}::uuid,${target.assignedUserId}::uuid,${target.metric}::text,${start},${endExclusive},${target.periodType==="MONTHLY"})`));
 const allowedBranches=Prisma.join(branches.branchIds.map(id=>Prisma.sql`${id}::uuid`));
 const actualRows=await db.$queryRaw<{id:string;count:bigint;value:Prisma.Decimal;branchActuals?:{branchId:string;branchName:string;count:number;value:string}[]}[]>(Prisma.sql`
 WITH target_scope(id,"branchId","assignedUserId",metric,"startAt","endAt","companyTarget") AS (VALUES ${values}), per_branch AS (
 SELECT t.id,l."branchId",COUNT(l.id)::bigint AS count,COALESCE(SUM(l."estimatedValue") FILTER (WHERE t.metric='WON_LEADS_VALUE'),0) AS value
 FROM target_scope t LEFT JOIN leads l ON l."companyId"=${a.companyId}::uuid AND l."assignedUserId"=t."assignedUserId"
 AND ((t."companyTarget" AND l."branchId" IN (${allowedBranches})) OR (NOT t."companyTarget" AND l."branchId"=t."branchId"))
 AND ((t.metric='LEADS_CREATED_COUNT' AND l."createdAt">=t."startAt" AND l."createdAt"<t."endAt") OR (t.metric<>'LEADS_CREATED_COUNT' AND l.stage='WON' AND l."wonAt">=t."startAt" AND l."wonAt"<t."endAt")) GROUP BY t.id,l."branchId")
 SELECT p.id,SUM(p.count)::bigint AS count,SUM(p.value) AS value,
 COALESCE(jsonb_agg(jsonb_build_object('branchId',p."branchId",'branchName',COALESCE(b.name,p."branchId"::text),'count',p.count,'value',p.value::text) ORDER BY p."branchId") FILTER (WHERE p."branchId" IS NOT NULL),'[]'::jsonb) AS "branchActuals"
 FROM per_branch p LEFT JOIN branches b ON b.id=p."branchId" AND b."companyId"=${a.companyId}::uuid GROUP BY p.id`);
 const actuals=new Map(actualRows.map(row=>[row.id,{count:Number(row.count),value:new Prisma.Decimal(row.value),branches:row.branchActuals??[]}]));
 const enriched=periods.map(({target,start,endExclusive})=>{
  const aggregate=actuals.get(target.id)??{count:0,value:new Prisma.Decimal(0),branches:[]},actual=target.metric==="WON_LEADS_VALUE"?aggregate.value:new Prisma.Decimal(aggregate.count),companyTarget=target.periodType==="MONTHLY",comparisonAvailable=!companyTarget||a.branchAccessScope!=="SELECTED_BRANCHES",progress=targetProgress(target.targetValue,actual,start,endExclusive);
  return {...target,...progress,percentage:comparisonAvailable?progress.percentage:null,remaining:comparisonAvailable?progress.remaining:null,status:comparisonAvailable?progress.status:"SCOPE_LIMITED",targetScope:companyTarget?"COMPANY":"BRANCH",actualScope:companyTarget?(comparisonAvailable?"COMPANY":"AUTHORIZED_BRANCHES"):"BRANCH",comparisonAvailable,branchActuals:aggregate.branches.filter(row=>!input.branchId||row.branchId===input.branchId).map(row=>({branchId:row.branchId,branchName:row.branchName,actual:(target.metric==="WON_LEADS_VALUE"?new Prisma.Decimal(row.value):new Prisma.Decimal(row.count)).toString()})),leads:[]};
 });
 return {actor:a,targets:input.status?enriched.filter(t=>t.status===input.status):enriched,options:await targetOptionsForActor(a)};
}

function indiaMonth(now=new Date()){const parts=new Intl.DateTimeFormat("en-US",{timeZone:"Asia/Kolkata",year:"numeric",month:"2-digit"}).formatToParts(now),y=Number(parts.find(p=>p.type==="year")?.value),m=Number(parts.find(p=>p.type==="month")?.value);const startText=`${y}-${String(m).padStart(2,"0")}-01`,last=new Date(Date.UTC(y,m,0)).getUTCDate(),endText=`${y}-${String(m).padStart(2,"0")}-${String(last).padStart(2,"0")}`;return{startText,endText,start:indiaDateBoundary(startText),endExclusive:indiaDateBoundary(endText,true),startDate:new Date(`${startText}T00:00:00Z`),endDate:new Date(`${endText}T00:00:00Z`)}};

export async function monthlyTargetRows(){return monthlyTargetRowsForActor(await actor())}
export async function monthlyTargetRowsForActor(a:ReportActor,selectedIds?:string[]){
 const branches=await operationalBranchContext(a),month=indiaMonth(),users=await db.user.findMany({where:{...visibleUserWhere(a),isActive:true,salesAccessActive:true,NOT:{salesRole:"MANAGER",managerType:"MANAGER_ONLY"}},select:{id:true,name:true,salesRole:true,managerType:true},orderBy:[{name:"asc"},{id:"asc"}]});
 users.sort((x,y)=>x.id===a.id?-1:y.id===a.id?1:x.name.localeCompare(y.name));
 const userIds=users.filter(user=>!selectedIds||selectedIds.includes(user.id)).map(user=>user.id);
 const [targets,leadCreatedGroups,wonGroups,branchNames]=userIds.length?await Promise.all([
  db.salesTarget.findMany({where:{companyId:a.companyId,assignedUserId:{in:userIds},metric:{in:["LEADS_CREATED_COUNT","WON_LEADS_COUNT"]},periodType:"MONTHLY",startDate:{lte:month.startDate}},orderBy:[{startDate:"desc"},{id:"desc"}]}),
  db.lead.groupBy({by:["assignedUserId","branchId"],where:{companyId:a.companyId,branchId:branches.branchId,assignedUserId:{in:userIds},createdAt:{gte:month.start,lt:month.endExclusive}},_count:{_all:true}}),
  db.lead.groupBy({by:["assignedUserId","branchId"],where:{companyId:a.companyId,branchId:branches.branchId,assignedUserId:{in:userIds},stage:"WON",wonAt:{gte:month.start,lt:month.endExclusive}},_count:{_all:true}}),
  db.branch.findMany({where:{companyId:a.companyId,id:{in:branches.branchIds},isActive:true},select:{id:true,name:true},orderBy:[{isPrimary:"desc"},{id:"asc"}]}),
 ]):[[],[],[],[]];
 const targetMap=new Map<string,typeof targets[number]>();
 // Monthly targets are company-wide. Historical branch IDs are retained anchors,
 // not separate targets to add together; use one latest qualifying row per metric.
 for(const target of targets){const key=`${target.assignedUserId}:${target.metric}`;if(!targetMap.has(key))targetMap.set(key,target)}
 const grouped=(groups:typeof leadCreatedGroups)=>{const values=new Map<string,number>();for(const group of groups){const key=`${group.assignedUserId}:${group.branchId}`;values.set(key,(values.get(key)??0)+group._count._all)}return values};
 const created=grouped(leadCreatedGroups),won=grouped(wonGroups);
 const actualScope=a.branchAccessScope==="SELECTED_BRANCHES"?"AUTHORIZED_BRANCHES" as const:"COMPANY" as const;
 const rows=users.filter(user=>!selectedIds||selectedIds.includes(user.id)).map(u=>{
  const leadTarget=targetMap.get(`${u.id}:LEADS_CREATED_COUNT`),wonTarget=targetMap.get(`${u.id}:WON_LEADS_COUNT`);
  const branchActuals=branchNames.map(branch=>({branchId:branch.id,branchName:branch.name,created:created.get(`${u.id}:${branch.id}`)??0,won:won.get(`${u.id}:${branch.id}`)??0}));
  return {...u,leadTarget:Number(leadTarget?.targetValue??0),wonTarget:Number(wonTarget?.targetValue??0),created:branchActuals.reduce((sum,row)=>sum+row.created,0),won:branchActuals.reduce((sum,row)=>sum+row.won,0),branchActuals,targetScope:"COMPANY" as const,actualScope,hasTarget:Boolean(leadTarget||wonTarget),revision:monthlyRevision(month.startText,targets.filter(t=>t.assignedUserId===u.id))};
 });
 return{actor:a,month,rows,targetScope:"COMPANY" as const,actualScope};
}
export async function saveMonthlyTargets(raw:{assignedUserId:string;leadTarget:number;wonTarget:number;branchId?:string;revision?:string}){return saveMonthlyTargetsForActor(await actor(true),raw)}
export async function saveMonthlyTargetsForActor(a:ReportActor,raw:{assignedUserId:string;leadTarget:number;wonTarget:number;branchId?:string;revision?:string}){
 if(a.salesRole==="SALES")throw new AuthorizationError();await assertOperationalWrite(a.companyId);await assertAssignee(a,raw.assignedUserId);if(raw.branchId){await resolveOperationalWriteBranch(a,raw.branchId);await resolveOperationalWriteBranch({id:raw.assignedUserId,companyId:a.companyId},raw.branchId);}
 const leadTarget=monthlyTargetCount(raw.leadTarget),wonTarget=monthlyTargetCount(raw.wonTarget);
 const month=indiaMonth(),key=(metric:"LEADS_CREATED_COUNT"|"WON_LEADS_COUNT")=>({companyId_assignedUserId_metric_startDate_endDate:{companyId:a.companyId,assignedUserId:raw.assignedUserId,metric,startDate:month.startDate,endDate:month.endDate}});
 await db.$transaction(async tx=>{
  await tx.$queryRaw`SELECT id FROM users WHERE id=${raw.assignedUserId}::uuid AND "companyId"=${a.companyId}::uuid FOR UPDATE`;
  const current=await tx.salesTarget.findMany({where:{companyId:a.companyId,assignedUserId:raw.assignedUserId,metric:{in:["LEADS_CREATED_COUNT","WON_LEADS_COUNT"]},periodType:"MONTHLY",startDate:{lte:month.startDate}}});
  if(raw.revision!==monthlyRevision(month.startText,current))throw new Error("STALE");
  // The required legacy branch column is a tenant-safe storage anchor only for monthly targets.
  const primary=await tx.branch.findFirst({where:{companyId:a.companyId,isPrimary:true,isActive:true},select:{id:true}});
  if(!primary)throw new Error("TARGET_BRANCH_UNAVAILABLE");
  const branchId=primary.id;
  await tx.salesTarget.upsert({where:key("LEADS_CREATED_COUNT"),update:{targetValue:new Prisma.Decimal(leadTarget),createdByUserId:a.id,version:{increment:1}},create:{companyId:a.companyId,branchId,createdByUserId:a.id,assignedUserId:raw.assignedUserId,metric:"LEADS_CREATED_COUNT",periodType:"MONTHLY",startDate:month.startDate,endDate:month.endDate,targetValue:new Prisma.Decimal(leadTarget),currencyCode:"INR"}});
  await tx.salesTarget.upsert({where:key("WON_LEADS_COUNT"),update:{targetValue:new Prisma.Decimal(wonTarget),createdByUserId:a.id,version:{increment:1}},create:{companyId:a.companyId,branchId,createdByUserId:a.id,assignedUserId:raw.assignedUserId,metric:"WON_LEADS_COUNT",periodType:"MONTHLY",startDate:month.startDate,endDate:month.endDate,targetValue:new Prisma.Decimal(wonTarget),currencyCode:"INR"}});
 },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable}).catch(error=>{if(error?.code==="P2034"||error?.code==="P2002")throw new Error("STALE");throw error});
}
