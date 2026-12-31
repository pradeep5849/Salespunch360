import {beforeEach,describe,expect,it,vi} from "vitest";
const mocks=vi.hoisted(()=>({auth:vi.fn(),attendance:vi.fn()}));
vi.mock("@/lib/mobile/auth",()=>({authenticateMobileSalesToken:mocks.auth}));
vi.mock("@/lib/mobile/attendance",()=>({mobileAttendanceAction:mocks.attendance}));
import {POST as attendancePost} from "./route";
const post=(body:unknown)=>new Request("http://localhost/api/v1/mobile/attendance",{method:"POST",body:JSON.stringify(body)});

describe("Play 0.9.62 attendance payload", () => {
  const branchId = crypto.randomUUID();
  const location = {latitude: 19, longitude: 73, accuracyMeters: 8, capturedAt: new Date().toISOString(), clientPointId: null};
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.auth.mockResolvedValue({salesRole:"SALES"});
    mocks.attendance.mockResolvedValue({id:"existing"});
  });

  it.each(["START","END"])("accepts %s without passing batch metadata to attendance", async action => {
    const response = await attendancePost(post({action, branchId, location}));
    expect(response.status).toBe(200);
    expect(mocks.attendance).toHaveBeenCalledWith({salesRole:"SALES"}, action,
      {latitude:19, longitude:73, accuracyMeters:8, capturedAt:new Date(location.capturedAt)}, branchId);
  });

  it("treats null optional values as absent and preserves geofence enforcement", async () => {
    mocks.attendance.mockRejectedValueOnce(new Error("GEOFENCE_REQUIRED"));
    const response = await attendancePost(post({action:"END",branchId:null,location:null}));
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({error:"GEOFENCE_REQUIRED"});
    expect(mocks.attendance).toHaveBeenCalledWith(expect.anything(),"END",undefined,undefined);
  });

  it.each([{latitude:91},{capturedAt:"bad"},{accuracyMeters:-1},{clientPointId:crypto.randomUUID()},{extra:true}])("rejects invalid measurements %j",async change=>{
    const response=await attendancePost(post({action:"END",branchId,location:{...location,...change}}));
    expect(response.status).toBe(400);
    expect((await response.json()).error).toMatch(/LOCATION|CAPTURE|ACCURACY/);
    expect(mocks.attendance).not.toHaveBeenCalled();
  });
});
