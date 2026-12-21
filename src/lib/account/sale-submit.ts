import {Prisma} from "@prisma/client";
import {z} from "zod";
import {AuthorizationError} from "@/lib/auth/authorization";
import {canUsePermission} from "@/lib/auth/permissions";
import {createCommercialDocumentForActor,postCommercialDocumentForActor,createSettlementForActor,saleReceiptBalanceForActor} from "./commercial";
import {ensureOpenFinancialYearForDate} from "./financial-year";
import {inAccountTransaction} from "./transaction-scope";
import {chequePaymentDetails} from "./cheque-payment-input";
import {prepareSaleAttachments,saleAttachmentManifest,storeSaleAttachmentsInTx,cleanSaleAttachmentAttempts} from "./sale-attachments";
import {commercialCreationHash} from "./commercial-request-identity";
import {partySchema} from "./validation";
type Actor=Parameters<typeof createCommercialDocumentForActor>[0];
const paymentInput=z.object({receivedAmount:z.union([z.number(),z.string()]).prefault("0").refine(value=>/^-?\d+(?:\.\d+)?$/.test(String(value)),"Invalid received amount"),receivedInFull:z.boolean().prefault(false),paymentType:z.enum(["CASH","BANK","CHEQUE","UPI","CARD"]).prefault("CASH"),chequeNumber:z.string().optional(),chequeDate:z.string().optional(),moneyAccountId:z.string().guid().optional(),reference:z.string().max(160).optional().transform(value=>value===""?undefined:value)});
/** Sale Save is one commit: optional new party, invoice, posting and any receipt. No independent draft or orphan party survives failure. */
export async function submitSaleForActor(actor:Actor,raw:unknown,payment:unknown={},receiptPrefix:"sale-save-receipt"|"mobile-sale-receipt"="sale-save-receipt",files:File[]=[]){
 if(!raw||typeof raw!=="object"||Array.isArray(raw)||(raw as {type?:unknown}).type!=="SALES_INVOICE")throw new Error("INVALID_INPUT");
 if(!canUsePermission(actor,"SALESPUNCH360_ACCOUNT","ACCOUNT_JOURNAL_POST"))throw new AuthorizationError();
 const rawObj=raw as Record<string,unknown>;
 const hasInlineNewParty=rawObj.newParty!==undefined&&rawObj.newParty!==null;
 const hasExistingPartyId=typeof rawObj.partyId==="string"&&rawObj.partyId.trim().length>0;
 if(hasInlineNewParty&&hasExistingPartyId)throw new Error("INVALID_INPUT");
 const parsedNewParty=hasInlineNewParty?partySchema.parse(rawObj.newParty):null;
 const inlineBranchId=hasInlineNewParty?z.string().guid().parse(rawObj.branchId):null;
 if(hasInlineNewParty){
  if(!canUsePermission(actor,"SALESPUNCH360_ACCOUNT","ACCOUNT_ACCOUNTS"))throw new AuthorizationError();
  if(actor.branchAccessScope==="SELECTED_BRANCHES"&&!actor.branchIds?.includes(inlineBranchId!))throw new AuthorizationError();
  if(!z.string().guid().safeParse(rawObj.idempotencyKey).success)throw new Error("INVALID_INPUT");
 }
 const p=paymentInput.parse(payment),received=new Prisma.Decimal(p.receivedAmount);
 if(!received.isFinite()||received.isNegative())throw new Error("INVALID_AMOUNT");
 const hasPayment=p.receivedInFull||received.gt(0);
 if(hasPayment&&!canUsePermission(actor,"SALESPUNCH360_ACCOUNT","ACCOUNT_SETTLEMENT_ENTRY"))throw new AuthorizationError();
 if(hasPayment&&p.paymentType==="CHEQUE")chequePaymentDetails.parse(p);
 const prepared=await prepareSaleAttachments(actor,files),attemptedKeys=new Set<string>();
 if(prepared.length&&!z.string().guid().safeParse(rawObj.idempotencyKey).success)throw new Error("SALE_ATTACHMENT_REQUEST_KEY_REQUIRED");
 const baseDocPayload={...rawObj};delete baseDocPayload.newParty;
 const attachmentSaveIntent=(prepared.length||parsedNewParty)?commercialCreationHash({files:prepared.length?saleAttachmentManifest(prepared):[],payment:{...p,receivedAmount:received.toString()},...(parsedNewParty?{newParty:parsedNewParty}:{})}):undefined;
 try{return await inAccountTransaction(undefined,async tx=>{
  let docPayload:Record<string,unknown>=baseDocPayload;
  if(parsedNewParty&&inlineBranchId){
   const existing=await tx.commercialDocument.findFirst({where:{companyId:actor.companyId,creationRequestKey:String(rawObj.idempotencyKey)},select:{partyId:true}});
   if(existing){
    docPayload={...baseDocPayload,partyId:existing.partyId};
   }else{
    const branch=await tx.branch.findFirst({where:{id:inlineBranchId,companyId:actor.companyId,isActive:true},select:{id:true}});
    if(!branch)throw new AuthorizationError();
    const createdParty=await tx.customer.create({data:{companyId:actor.companyId,branchId:branch.id,isAccountCustomer:true,name:parsedNewParty.name,contactPerson:parsedNewParty.contactPerson,phone:parsedNewParty.phone,email:parsedNewParty.email,address:parsedNewParty.address,billingAddress:parsedNewParty.address,shippingAddress:parsedNewParty.shippingAddress,gstin:parsedNewParty.gstin,stateCode:parsedNewParty.stateCode,gstRegistrationType:parsedNewParty.gstRegistrationType,pan:parsedNewParty.pan,notes:parsedNewParty.notes},select:{id:true}});
    docPayload={...baseDocPayload,partyId:createdParty.id};
   }
  }
  const row=attachmentSaveIntent?await createCommercialDocumentForActor(actor,docPayload,tx,undefined,attachmentSaveIntent):await createCommercialDocumentForActor(actor,docPayload,tx);
  await storeSaleAttachmentsInTx(tx,actor,row.id,prepared,attemptedKeys);
  await ensureOpenFinancialYearForDate(actor.companyId,row.issueDate,tx);
  await postCommercialDocumentForActor(actor,{documentId:row.id},tx);
  const key=`${receiptPrefix}:${row.id}`;
  const amount=p.receivedInFull?new Prisma.Decimal(await saleReceiptBalanceForActor(actor,row.id,key,tx)):received;
  if(amount.gt(0))await createSettlementForActor(actor,{
   idempotencyKey:key,type:"CUSTOMER_RECEIPT",branchId:row.branchId,partyId:row.partyId,
   paymentMode:p.paymentType==="CHEQUE"?"CHEQUE":p.paymentType==="CASH"?"CASH":"BANK",
   ...(p.moneyAccountId?{moneyAccountId:p.moneyAccountId}:{}),...(p.paymentType==="CHEQUE"?{chequeNumber:p.chequeNumber,chequeDate:p.chequeDate}:{}),...(p.reference?{reference:p.reference}:{}),
   amount:amount.toFixed(2),transactionDate:row.issueDate,allocations:[{documentId:row.id,amount:amount.toFixed(2)}],
  },tx);
  return {id:row.id,documentNumber:row.documentNumber,companyId:row.companyId,branchId:row.branchId,partyId:row.partyId,issueDate:row.issueDate,status:"POSTED" as const};
 },prepared.length?{timeout:30000}:undefined);}finally{if(attemptedKeys.size)await cleanSaleAttachmentAttempts(actor.companyId,attemptedKeys)}
}
