import {beforeAll,afterAll,beforeEach,it,expect,vi} from 'vitest';
import {randomUUID} from 'node:crypto';
import {PrismaClient} from '@prisma/client';
vi.mock('@/lib/db',()=>({db:new Proxy({},{get:(_,key)=>client[key as keyof PrismaClient]})}));
const auth=vi.hoisted(()=>({read:vi.fn(),write:vi.fn()}));
vi.mock('@/lib/auth/authorization',()=>({AuthorizationError:class extends Error{},requirePermission:auth.read,requirePermissionForMutation:auth.write}));
import {db} from '@/lib/db';
import {checkInReport} from './check-ins';
import {mobileReport} from '@/lib/mobile/reports';
const databaseUrl=process.env.CHECKIN_REGRESSION_DATABASE_URL;
const url=new URL(databaseUrl??'postgresql://unused:unused@127.0.0.1:55433/unused_ci');
if(!['127.0.0.1','localhost'].includes(url.hostname)||!url.pathname.endsWith('_ci'))throw new Error('Isolated local audit fixture required: '+url.hostname+url.pathname);
const client=new PrismaClient({datasources:{db:{url:url.href}}});
const company=randomUUID(),foreignCompany=randomUUID(),branch=randomUUID(),foreignBranch=randomUUID(),employee=randomUUID(),admin=randomUUID(),attendance=randomUUID();
const actor={id:employee,name:'Audit employee',salesRole:'SALES' as const,companyId:company,branchAccessScope:'SELECTED_BRANCHES' as const,branchIds:[branch]};
const principal={id:admin,name:'Audit admin',role:'COMPANY_ADMIN',salesRole:'PRIMARY_ADMIN',accountRole:'ACCOUNT_ADMIN',companyId:company,branchAccessScope:'ALL_BRANCHES',branchIds:[branch],isActive:true,salesAccessActive:true,accountAccessActive:true};
const raw={start:'2026-11-19',end:'2026-11-19'};
beforeAll(async()=>{if(!databaseUrl)return;
 for(const id of [company,foreignCompany])await db.company.create({data:{id,name:'Audit disposable',slug:`audit-${id}`,productEdition:'SALESPUNCH360_PLUS',travelRatePerKm:10}});
 for(const [id,c]of[[branch,company],[foreignBranch,foreignCompany]])await db.branch.create({data:{id,companyId:c,name:'Fixture branch',code:'FIXTURE',isPrimary:true}});
 for(const [id,role,salesRole]of[[employee,'SALES','SALES'],[admin,'COMPANY_ADMIN','PRIMARY_ADMIN']]as const)await db.user.create({data:{id,companyId:company,name:'Audit fixture',email:`${id}@example.invalid`,passwordHash:'fixture-only',role,salesRole,accountRole:id===admin?'ACCOUNT_ADMIN':null,accountAccessActive:id===admin,salesAccessActive:true,travelAllowanceEnabled:true,travelApprovalMode:'AUTO'}});
 await db.attendance.create({data:{id:attendance,companyId:company,branchId:branch,userId:employee,startedAt:new Date('2026-11-19T06:00:00Z')}});
 auth.read.mockResolvedValue(principal);auth.write.mockResolvedValue(principal);
},30000);
beforeEach(async()=>{if(!databaseUrl)return;vi.restoreAllMocks();await db.customerVisit.deleteMany({where:{companyId:company}});await db.leadActivity.deleteMany({where:{companyId:company}});await db.lead.deleteMany({where:{companyId:company}});await db.dailyTravelApproval.deleteMany({where:{companyId:company}});await db.locationPoint.deleteMany({where:{companyId:company}});await db.user.update({where:{id:employee},data:{travelAllowanceEnabled:true,travelApprovalMode:'AUTO'}})});
afterAll(async()=>{await db.$disconnect()});
const visit=(customerId:string|null,completed=false)=>db.customerVisit.create({data:{companyId:company,branchId:branch,userId:employee,customerId,visitType:customerId?'CUSTOMER':'NEW',contactName:customerId?null:'Prospect fixture',checkInLatitude:0,checkInLongitude:0,checkInAccuracyMeters:5,checkedInAt:new Date('2026-11-19T06:00:00Z'),...(completed?{checkedOutAt:new Date('2026-11-19T06:01:00Z'),checkOutLatitude:0,checkOutLongitude:0,checkOutAccuracyMeters:5,checkoutSentiment:'NEUTRAL'}:{})}});

it.skipIf(!databaseUrl)('advanced report executes UUID-scoped SQL and includes customerless first visits',async()=>{await visit(null,true);const r=await checkInReport(raw,true,actor);expect(r.summary.total).toBe(1);expect(r.summary.firstVisits).toBe(1);expect(r.summary.repeatVisits).toBe(0)});
it.skipIf(!databaseUrl)('status summaries remain inside the selected active scope',async()=>{await visit(null,true);await visit(null,false);const r=await checkInReport({...raw,status:'ACTIVE'},true,actor);expect(r.summary.total).toBe(1);expect(r.summary.completed).toBe(0);expect(r.summary.pending).toBe(1)});
it.skipIf(!databaseUrl)('kind summaries honor selected customer',async()=>{const c=await db.customer.create({data:{companyId:company,branchId:branch,name:'Selected customer'}});await visit(c.id,true);await visit(null,true);const r=await checkInReport({...raw,customerId:c.id},true,actor);expect(r.summary.total).toBe(1);expect(r.summary.firstVisits+r.summary.repeatVisits).toBe(1)});
it.skipIf(!databaseUrl)('native advanced report executes without UUID text mismatch',async()=>{await visit(null,true);const r=await mobileReport({...actor,managerType:null,role:'SALES',email:'fixture@example.invalid'}as Parameters<typeof mobileReport>[0],'advanced-check-ins',raw);expect("rows" in r ? r.rows : []).toHaveLength(1)});

it.skipIf(!databaseUrl)("classifies a customer's first and repeat visits consistently within the selected branch and export", async () => {
  const other = await db.branch.create({
    data: { companyId: company, name: "Previous branch", code: "PRIOR" },
  });
  const customer = await db.customer.create({
    data: { companyId: company, branchId: branch, name: "Customer with historical visits" },
  });
  const history = await visit(customer.id, true);
  await db.customerVisit.update({
    where: { id: history.id },
    data: {
      branchId: other.id,
      checkedInAt: new Date("2026-11-18T06:00:00Z"),
      checkedOutAt: new Date("2026-11-18T06:01:00Z"),
    },
  });
  const first = await visit(customer.id, true);
  const repeat = await visit(customer.id);
  await db.customerVisit.update({
    where: { id: repeat.id },
    data: { checkedInAt: new Date("2026-11-19T08:00:00Z") },
  });

  for (const exportMode of [false, true]) {
    const report = await checkInReport({ ...raw, branchId: branch }, true, actor, exportMode);
    expect(report.rows.map(({ id, visitKind }) => ({ id, visitKind }))).toEqual([
      { id: repeat.id, visitKind: "REPEAT VISIT" },
      { id: first.id, visitKind: "FIRST VISIT" },
    ]);
    expect(report.summary).toMatchObject({ total: 2, firstVisits: 1, repeatVisits: 1 });
  }
});
