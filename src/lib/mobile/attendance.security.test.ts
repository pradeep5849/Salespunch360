import{beforeEach,describe,expect,it,vi}from"vitest";
vi.mock("@/lib/field-jobs/service",()=>({withAttendanceEvent:async(_tx:unknown,_companyId:string,_userId:string,_event:string,operation:Promise<unknown>)=>operation,scheduleFieldJobs:vi.fn()}));
const mocks=vi.hoisted(()=>({company:vi.fn(),findAttendance:vi.fn(),createAttendance:vi.fn(),query:vi.fn(),entitlement:vi.fn()}));
vi.mock("@/lib/db",()=>({db:{$transaction:vi.fn(async(fn)=>fn({$queryRaw:mocks.query,company:{findUnique:mocks.company},attendance:{findFirst:mocks.findAttendance,create:mocks.createAttendance}}))}}));
vi.mock("@/lib/billing/entitlement",()=>({assertOperationalWrite:mocks.entitlement}));
import{mobileAttendanceAction}from"./attendance";import{mobileAttendanceSchema}from"./validation";import type{MobilePrincipal}from"./auth";
const user:MobilePrincipal={id:"sales",name:"Sales",email:"s@example.com",salesRole:"SALES",managerType:null,companyId:"company"};
const fresh=()=>({latitude:0,longitude:0,accuracyMeters:5,capturedAt:new Date()});
beforeEach(()=>{vi.clearAllMocks();mocks.findAttendance.mockResolvedValue(null);mocks.createAttendance.mockResolvedValue({id:"attendance",startedAt:new Date(),endedAt:null});mocks.company.mockResolvedValue({attendanceEnabled:true,gpsTrackingEnabled:true,attendanceGeofenceEnabled:false,attendanceReferenceLatitude:null,attendanceReferenceLongitude:null,attendanceGeofenceRadiusMeters:null})});
describe("mobile attendance start policy",()=>{
 it("rejects GPS-enabled start without location",async()=>await expect(mobileAttendanceAction(user,"START")).rejects.toThrow("GPS_REQUIRED"));
 it("allows GPS-enabled start with a fresh valid location",async()=>{await expect(mobileAttendanceAction(user,"START",fresh())).resolves.toMatchObject({id:"attendance"});expect(mocks.createAttendance).toHaveBeenCalled()});
 it("allows no location only when GPS and geofence are disabled",async()=>{mocks.company.mockResolvedValue({attendanceEnabled:true,gpsTrackingEnabled:false,attendanceGeofenceEnabled:false});await expect(mobileAttendanceAction(user,"START")).resolves.toMatchObject({id:"attendance"})});
 it("rejects geofenced start without location",async()=>{mocks.company.mockResolvedValue({attendanceEnabled:true,gpsTrackingEnabled:false,attendanceGeofenceEnabled:true,attendanceReferenceLatitude:1,attendanceReferenceLongitude:2,attendanceGeofenceRadiusMeters:100});await expect(mobileAttendanceAction({...user,salesRole:"MANAGER",managerType:"MANAGER_ONLY"},"START")).rejects.toThrow("GPS_REQUIRED")});
 it("rejects invalid coordinates at the API boundary",()=>expect(mobileAttendanceSchema.safeParse({action:"START",location:{latitude:91,longitude:0,accuracyMeters:5,capturedAt:new Date().toISOString()}}).success).toBe(false));
 it("rejects stale and future start locations",async()=>{await expect(mobileAttendanceAction(user,"START",{...fresh(),capturedAt:new Date(Date.now()-121_000)})).rejects.toThrow("CAPTURE_TIME_INVALID");await expect(mobileAttendanceAction(user,"START",{...fresh(),capturedAt:new Date(Date.now()+31_000)})).rejects.toThrow("CAPTURE_TIME_INVALID")});
});
const branchA='11111111-1111-4111-8111-111111111111',branchB='22222222-2222-4222-8222-222222222222';
const multi={...user,branchAccessScope:'SELECTED_BRANCHES' as const,branchIds:[branchA,branchB]};
it('persists an explicit authorized branch and checks open attendance across the user',async()=>{await mobileAttendanceAction(multi,'START',fresh(),branchB);expect(mocks.createAttendance).toHaveBeenCalledWith(expect.objectContaining({data:expect.objectContaining({companyId:user.companyId,userId:user.id,branchId:branchB})}));expect(mocks.findAttendance.mock.calls[0][0].where).toEqual({companyId:user.companyId,userId:user.id,endedAt:null})});
it('requires a branch for multi-branch starts and rejects foreign choices before writing',async()=>{await expect(mobileAttendanceAction(multi,'START',fresh())).rejects.toThrow('BRANCH_REQUIRED');await expect(mobileAttendanceAction(multi,'START',fresh(),'33333333-3333-4333-8333-333333333333')).rejects.toThrow('BRANCH_FORBIDDEN');expect(mocks.createAttendance).not.toHaveBeenCalled()});
it('does not start a second attendance in another authorized branch',async()=>{mocks.findAttendance.mockResolvedValue({id:'open',branchId:branchA,startedAt:new Date()});await expect(mobileAttendanceAction(multi,'START',fresh(),branchB)).rejects.toThrow('ALREADY_OPEN');expect(mocks.createAttendance).not.toHaveBeenCalled()});
it('end lookup remains bound to the selected persisted branch',async()=>{await expect(mobileAttendanceAction(multi,'END',undefined,branchB)).rejects.toThrow('NO_OPEN_ATTENDANCE');expect(mocks.findAttendance.mock.calls[0][0].where).toEqual({companyId:user.companyId,branchId:branchB,userId:user.id,endedAt:null})});

it("keeps geofence checks for office checkout with Android nullable fields",async()=>{
  mocks.company.mockResolvedValue({attendanceEnabled:true,gpsTrackingEnabled:false,attendanceGeofenceEnabled:true,
    attendanceReferenceLatitude:0,attendanceReferenceLongitude:0,attendanceGeofenceRadiusMeters:50});
  const employee={...user,designation:"Telecaller"};
  const checkout=(location:unknown)=>{
    const parsed=mobileAttendanceSchema.parse({action:"END",location,branchId:null});
    return mobileAttendanceAction(employee,parsed.action,parsed.location,parsed.branchId);
  };
  const fix={...fresh(),capturedAt:new Date().toISOString(),clientPointId:null};
  await expect(checkout(null)).rejects.toThrow("GEOFENCE_REQUIRED");
  await expect(checkout({...fix,accuracyMeters:null})).rejects.toThrow("INSUFFICIENT_ACCURACY");
  await expect(checkout({...fix,latitude:1})).rejects.toThrow("OUTSIDE_RADIUS");
});
