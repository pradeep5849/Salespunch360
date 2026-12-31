import {beforeAll,afterAll,it,expect,vi} from "vitest";
import {PrismaClient,Prisma} from "@prisma/client";
import {randomUUID} from "node:crypto";
vi.useFakeTimers({toFake:["Date"]});
vi.setSystemTime(new Date("2026-11-21T10:02:00Z"));
const address=process.env.TRAVEL_REGRESSION_DATABASE_URL;
const url=new URL(address??"postgresql://unused:unused@127.0.0.1:55433/unused_ci");
if(!["localhost","127.0.0.1"].includes(url.hostname)||!url.pathname.endsWith("_ci"))throw new Error("Disposable local *_ci required");
const client=new PrismaClient({datasources:{db:{url:url.href}}});
vi.mock("@/lib/db",()=>({db:new Proxy({},{get:(_,key)=>client[key as keyof PrismaClient]})}));
vi.mock("@/lib/field-jobs/service",()=>({withAttendanceEvent:async(_tx:unknown,_c:string,_u:string,_e:string,p:Promise<unknown>)=>p,scheduleFieldJobs:vi.fn()}));
import {refreshStoppedTravelDay} from "./daily-snapshot";
import {expenseReport} from "@/lib/reports/expenses";
import {mobileAttendanceAction,mobileUploadPoint} from "@/lib/mobile/attendance";
const company=randomUUID(),branch=randomUUID(),employee=randomUUID();
const actor={id:employee,name:"Travel fixture",email:`${employee}@example.invalid`,companyId:company,salesRole:"SALES" as const,managerType:null,branchAccessScope:"ALL_BRANCHES" as const,branchIds:[branch]};
let morning:string,evening:string;
beforeAll(async()=>{if(!address)return;await client.company.create({data:{id:company,name:"Travel regression",slug:`travel-${company}`,travelRatePerKm:5,attendanceEnabled:true,gpsTrackingEnabled:false}});await client.branch.create({data:{id:branch,companyId:company,name:"Fixture",code:"F"}});await client.user.create({data:{id:employee,companyId:company,name:actor.name,email:actor.email,passwordHash:"fixture-only",role:"SALES",salesRole:"SALES",salesAccessActive:true,travelAllowanceEnabled:true,travelApprovalMode:"AUTO"}});morning=(await client.attendance.create({data:{companyId:company,branchId:branch,userId:employee,startedAt:new Date("2026-11-21T06:00Z"),endedAt:new Date("2026-11-21T07:00Z")}})).id;evening=(await client.attendance.create({data:{companyId:company,branchId:branch,userId:employee,startedAt:new Date("2026-11-21T09:00Z")}})).id;for(const[id,hour]of[[morning,6],[evening,9]]as const)await client.locationPoint.createMany({data:Array.from({length:61},(_,n)=>({companyId:company,branchId:branch,userId:employee,attendanceId:id,latitude:0,longitude:n/60*(10000/6371000*180/Math.PI),accuracyMeters:5,capturedAt:new Date(Date.UTC(2026,10,21,hour,n)),sequenceNumber:n+1}))})},30000);
afterAll(async()=>{await client.$disconnect();vi.useRealTimers()});
it.skipIf(!address)("morning stop saves 10km; evening stop updates the same row to 20km",async()=>{await client.$transaction(tx=>refreshStoppedTravelDay(tx,company,branch,employee,"2026-11-21"));let rows=await client.dailyTravelApproval.findMany({where:{companyId:company}});expect(rows).toHaveLength(1);expect(Math.abs(rows[0].distanceMeters-10000)).toBeLessThanOrEqual(2);await mobileAttendanceAction(actor,"END");rows=await client.dailyTravelApproval.findMany({where:{companyId:company}});expect(rows).toHaveLength(1);expect(Math.abs(rows[0].distanceMeters-20000)).toBeLessThanOrEqual(2);expect(rows[0].amount.toString()).toBe("100")});
it.skipIf(!address)("repeated recalculation and report reads do not double count or mutate the snapshot",async()=>{await client.$transaction(tx=>refreshStoppedTravelDay(tx,company,branch,employee,"2026-11-21"));const before=await client.dailyTravelApproval.findFirstOrThrow({where:{companyId:company}});const r=await expenseReport({start:"2026-11-21",end:"2026-11-21"},actor);expect(r.rows).toHaveLength(1);expect(r.rows[0].distanceMeters).toBe(before.distanceMeters);const after=await client.dailyTravelApproval.findFirstOrThrow({where:{companyId:company}});expect(after.updatedAt).toEqual(before.updatedAt);expect(after.amount.equals(new Prisma.Decimal(100))).toBe(true)});
it.skipIf(!address)("late GPS after stop refreshes the day and duplicate upload does not write twice",async()=>{await client.company.update({where:{id:company},data:{gpsTrackingEnabled:true}});const point={clientPointId:randomUUID(),latitude:0,longitude:10000/6371000*180/Math.PI,accuracyMeters:5,capturedAt:new Date("2026-11-21T10:01Z")};expect(await mobileUploadPoint(actor,point)).toEqual({acknowledged:true,duplicate:false});const before=await client.dailyTravelApproval.findFirstOrThrow({where:{companyId:company}});expect(before.distanceMeters).toBe(20000);expect(await mobileUploadPoint(actor,point)).toEqual({acknowledged:true,duplicate:true});expect((await client.dailyTravelApproval.findFirstOrThrow({where:{companyId:company}})).updatedAt).toEqual(before.updatedAt)});
it.skipIf(!address)("saved daily expense survives absent GPS and disabled travel eligibility",async()=>{await client.locationPoint.deleteMany({where:{companyId:company}});await client.user.update({where:{id:employee},data:{travelAllowanceEnabled:false}});const r=await expenseReport({start:"2026-11-21",end:"2026-11-21"},actor);expect(r.rows).toHaveLength(1);expect(r.rows[0].distanceMeters).toBe(20000);expect(r.rows[0].amount.toString()).toBe("100")});

it.skipIf(!address)("serializes competing checkout requests for an existing attendance", async () => {
  const session = await client.attendance.create({data:{
    companyId:company, branchId:branch, userId:employee, startedAt:new Date("2026-11-21T10:01Z"),
  }});
  const results = await Promise.allSettled([1,2].map(() => mobileAttendanceAction(actor,"END",undefined,branch)));
  expect(results.filter(r=>r.status==="fulfilled")).toHaveLength(1);
  expect(results.find(r=>r.status==="rejected")?.reason.message).toBe("NO_OPEN_ATTENDANCE");
  const stored = await client.attendance.findUniqueOrThrow({where:{id:session.id}});
  expect(stored.endedAt).toEqual(new Date());
});
