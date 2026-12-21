import {describe,expect,it,vi} from "vitest";
vi.mock("@/lib/auth/permissions",()=>({
 canUsePermission:(actor:{permissions?:string[]},_product:string,permission:string)=>Boolean(actor.permissions?.includes(permission)),
}));
import {submitSaleForActor} from "./sale-submit";

const BRANCH_ID="11111111-1111-4111-8111-111111111111";
const PARTY_ID="22222222-2222-4222-8222-222222222222";
const REQ_KEY="33333333-3333-4333-8333-333333333333";

const baseActor={
 id:"user-1",
 companyId:"company-1",
 role:"ACCOUNT_ADMIN",
 branchAccessScope:"ALL_BRANCHES",
 branchIds:[BRANCH_ID],
 permissions:["ACCOUNT_JOURNAL_POST","ACCOUNT_SETTLEMENT_ENTRY","ACCOUNT_MASTER_WRITE"],
} as unknown as Parameters<typeof submitSaleForActor>[0];

describe("submitSaleForActor inline newParty guards",()=>{
 it("rejects when both partyId and newParty are provided",async()=>{
  await expect(submitSaleForActor(baseActor,{
   type:"SALES_INVOICE",
   branchId:BRANCH_ID,
   partyId:PARTY_ID,
   newParty:{name:"New Co"},
   idempotencyKey:REQ_KEY,
   lines:[],
  })).rejects.toThrow("INVALID_INPUT");
 });

 it("rejects inline newParty without ACCOUNT_MASTER_WRITE permission",async()=>{
  const actor={...baseActor,permissions:["ACCOUNT_JOURNAL_POST"]} as unknown as Parameters<typeof submitSaleForActor>[0];
  await expect(submitSaleForActor(actor,{
   type:"SALES_INVOICE",
   branchId:BRANCH_ID,
   newParty:{name:"New Co"},
   idempotencyKey:REQ_KEY,
   lines:[],
  })).rejects.toThrow();
 });

 it("rejects inline newParty without idempotencyKey",async()=>{
  await expect(submitSaleForActor(baseActor,{
   type:"SALES_INVOICE",
   branchId:BRANCH_ID,
   newParty:{name:"New Co"},
   lines:[],
  })).rejects.toThrow("INVALID_INPUT");
 });

 it("rejects inline newParty for unauthorized branch in SELECTED_BRANCHES scope",async()=>{
  const actor={...baseActor,branchAccessScope:"SELECTED_BRANCHES",branchIds:["99999999-9999-4999-8999-999999999999"]} as unknown as Parameters<typeof submitSaleForActor>[0];
  await expect(submitSaleForActor(actor,{
   type:"SALES_INVOICE",
   branchId:BRANCH_ID,
   newParty:{name:"New Co"},
   idempotencyKey:REQ_KEY,
   lines:[],
  })).rejects.toThrow();
 });
});
