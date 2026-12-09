import{beforeEach,describe,expect,it,vi}from"vitest";
const m=vi.hoisted(()=>({query:vi.fn(),leadFind:vi.fn(),userFind:vi.fn(),customerFind:vi.fn(),visitFind:vi.fn(),taskFind:vi.fn(),taskUpdate:vi.fn(),leadUpdate:vi.fn(),activity:vi.fn(),tasks:vi.fn(),notify:vi.fn()}));
vi.mock("@/lib/db",()=>({db:{$transaction:async(fn:(tx:unknown)=>unknown)=>fn({$queryRaw:m.query,lead:{findFirst:m.leadFind,update:m.leadUpdate},user:{findFirst:m.userFind},customer:{findFirst:m.customerFind},customerVisit:{findFirst:m.visitFind},followUpTask:{findMany:m.tasks,findFirst:m.taskFind,updateMany:m.taskUpdate},leadActivity:{create:m.activity}})}}));
vi.mock("@/lib/sales-notifications/service",()=>({createSalesNotification:m.notify}));
vi.mock("@/lib/billing/entitlement",()=>({assertOperationalWrite:vi.fn()}));vi.mock("@/lib/auth/authorization",()=>({requireRole:vi.fn()}));
import{editLeadForActor}from"./service";
const actor={name:"Admin",email:"admin@example.com",id:"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",companyId:"cccccccc-cccc-4ccc-8ccc-cccccccccccc",salesRole:"PRIMARY_ADMIN" as const,managerType:null},oldUser="11111111-1111-4111-8111-111111111111",newUser="22222222-2222-4222-8222-222222222222";
const input={leadId:"33333333-3333-4333-8333-333333333333",version:1,title:"Lead",customerId:"",contactName:"",phone:"",email:"",companyName:"",source:"MANUAL",estimatedValue:"",currencyCode:"INR",followUpAt:"",notes:"",assignedUserId:newUser};
describe("Lead follow-up reassignment",()=>{beforeEach(()=>{vi.clearAllMocks();m.taskFind.mockReset();m.query.mockReset().mockResolvedValue([]);m.tasks.mockResolvedValue([]);m.leadFind.mockResolvedValue({id:input.leadId,version:1,companyId:actor.companyId,assignedUserId:oldUser,sourceVisitId:null});m.userFind.mockResolvedValue({id:newUser,salesRole:"SALES",isActive:true,salesAccessActive:true,managerId:null});m.customerFind.mockResolvedValue(null);m.visitFind.mockResolvedValue(null);m.taskFind.mockResolvedValueOnce(null).mockResolvedValueOnce({dueDate:new Date("2026-09-02T00:00:00Z")});m.leadUpdate.mockResolvedValue({id:input.leadId,assignedUserId:newUser})});it("moves unstarted pending tasks to the new employee so old Sales cannot act and new Sales can",async()=>{await editLeadForActor(actor,input);expect(m.taskUpdate).toHaveBeenCalledWith({where:{companyId:actor.companyId,leadId:input.leadId,status:"PENDING",completedVisitId:null},data:{assignedUserId:newUser}});expect(m.leadUpdate).toHaveBeenLastCalledWith({where:{id:input.leadId},data:{followUpAt:new Date("2026-09-02T00:00:00Z")}});const where=m.taskUpdate.mock.calls[0][0].where;expect(where.status).not.toBe("COMPLETED");expect(where.status).not.toBe("CANCELLED");expect(where.completedVisitId).toBeNull();expect(m.taskUpdate.mock.calls[0][0].data.assignedUserId).not.toBe(oldUser);expect(m.taskUpdate.mock.calls[0][0].data.assignedUserId).toBe(newUser)});it("keeps COMPLETED task ownership historical",async()=>{await editLeadForActor(actor,input);expect(m.taskUpdate.mock.calls[0][0].where).toMatchObject({status:"PENDING",completedVisitId:null});expect(m.taskUpdate.mock.calls[0][0].where.status).not.toBe("COMPLETED")});it("keeps CANCELLED task ownership historical",async()=>{await editLeadForActor(actor,input);expect(m.taskUpdate.mock.calls[0][0].where.status).toBe("PENDING");expect(m.taskUpdate.mock.calls[0][0].where.status).not.toBe("CANCELLED")});it("rejects reassignment while a FOLLOW_UP visit is open",async()=>{m.visitFind.mockResolvedValue({id:"visit"});await expect(editLeadForActor(actor,input)).rejects.toMatchObject({code:"ACTIVE_FOLLOW_UP"});expect(m.taskUpdate).not.toHaveBeenCalled()});it("rejects reassignment while a pending task has a started visit",async()=>{m.taskFind.mockReset().mockResolvedValue({id:"task"});await expect(editLeadForActor(actor,input)).rejects.toMatchObject({code:"ACTIVE_FOLLOW_UP"});expect(m.taskUpdate).not.toHaveBeenCalled()});
it("clears explicitly blank saved contact fields in the shared update",async()=>{
 m.leadFind.mockResolvedValue({id:input.leadId,version:1,companyId:actor.companyId,assignedUserId:newUser,sourceVisitId:null,phone:"old",notes:"old"});
 await editLeadForActor(actor,input);
 expect(m.leadUpdate).toHaveBeenCalledWith({where:{id:input.leadId},data:expect.objectContaining({phone:null,notes:null,email:null,companyName:null,contactName:null,customerId:null,estimatedValue:null})});
});

it("notifies both the new and former owners for transferred pending tasks",async()=>{
 m.tasks.mockResolvedValue([{id:"pending-task",assignedUserId:oldUser}]);
 await editLeadForActor(actor,input);
 expect(m.notify).toHaveBeenCalledWith(expect.anything(),expect.objectContaining({companyId:actor.companyId,recipientUserId:newUser,eventType:"FOLLOW_UP_ASSIGNED",relatedEntityId:"pending-task"}));
 expect(m.notify).toHaveBeenCalledWith(expect.anything(),expect.objectContaining({recipientUserId:oldUser,eventType:"FOLLOW_UP_REASSIGNED_AWAY",navigationTarget:"/workspace/follow-up-tasks?status=PENDING"}));
});
});

it("transfers active telecaller handoffs and notifies the new lead owner", async () => {
  m.query.mockResolvedValueOnce([]).mockResolvedValueOnce([{ id: "handoff" }]);
  await editLeadForActor(actor, input);
  const [sql] = m.query.mock.calls[1];
  expect(sql.strings.join("?")).toContain("status IN ('PENDING', 'ACKNOWLEDGED')");
  expect(sql.values).toEqual([newUser, actor.companyId, input.leadId, newUser]);
  expect(m.notify).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({
    recipientUserId: newUser,
    relatedEntityId: "handoff",
    eventType: "SALES_HANDOFF_ASSIGNED",
  }));
});
