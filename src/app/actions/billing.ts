"use server";
import { cancellationMessages } from "@/lib/billing/cancellation-feedback";
import { cashfreeAvailable } from "@/lib/billing/cashfree-config";
import {requirePermissionForMutation} from "@/lib/auth/authorization";
import {readBillingCart,cartSelectionSchema} from "@/lib/billing/cart";
import {PendingOrderConflict} from '@/lib/billing/pending-order-intent';import {cancelCurrentCompanyPendingOrder} from '@/lib/billing/service';import {revalidatePath} from 'next/cache';import {redirect} from 'next/navigation';import {changePrice,createAccountPackageOrder,manualOverride} from '@/lib/billing/service';import {createUnifiedSalesTeamOrder} from '@/lib/billing/unified-sales-team';import {logBillingFailure} from '@/lib/billing/diagnostics';import {mutationGuard} from '@/lib/security/request';
const knownOrderErrors=new Set(['SEATS_BELOW_USAGE','TELECALLER_SEATS_BELOW_USAGE','INVALID_SEAT_SELECTION','SEAT_SELECTION_REQUIRED','SEAT_REDUCTION_SELECTION_REQUIRED','PRICING_UNAVAILABLE','MANAGERS_DISABLED','PLUS_ACCOUNT_PACKAGE_REQUIRED','ACCOUNT_PACKAGE_NOT_ALLOWED','RATE_LIMITED','UNTRUSTED_ORIGIN','INVALID_INPUT','INVALID_ACCOUNT_PACKAGE_QUANTITY','INVALID_BILLING_PERIOD','ADDITION_REQUIRES_ACTIVE_TERM','INVALID_ADDITION_SELECTION']);
const orderErrorCode=(error:unknown)=>{const code=error instanceof Error?error.message:'ORDER_CREATE_FAILED';return knownOrderErrors.has(code)?code:'ORDER_CREATE_FAILED'};

async function checkedCart(form:FormData,account:boolean){const actor=await requirePermissionForMutation("SALES_BILLING");if(!actor.companyId)throw new Error("FORBIDDEN");const cart=await readBillingCart(actor.companyId);const parsed=cartSelectionSchema.safeParse(cart?.selection);if(!cart||!parsed.success||String(cart.revision)!==form.get("cartRevision")||(parsed.data.kind==="ACCOUNT_PACKAGE")!==account)throw new Error("CART_REVISION_CONFLICT");const saved=new FormData();for(const [key,value] of Object.entries(parsed.data)){if(value===undefined)continue;if(Array.isArray(value)){for(const item of value)saved.append(key,String(item));}else saved.set(key,String(value));}saved.set("cartRevision",String(cart.revision));saved.set("cartCompanyId",actor.companyId);return saved;}
export async function createOrderAction(form:FormData){let orderId='';try{await mutationGuard('billing-order',10);form=await checkedCart(form,false);if(!(cashfreeAvailable()))throw new Error('CASHFREE_UNAVAILABLE');const order=await createUnifiedSalesTeamOrder({purchaseMode:form.get("purchaseMode")??undefined,billingPeriod:form.get('billingPeriod'),adminSeats:form.get('adminSeats'),managerSeats:form.get('managerSeats'),salesSeats:form.get('salesSeats'),telecallerSeats:form.get('telecallerSeats'),accountPackages:form.get('accountPackages'),retainAdminUserIds:form.getAll('retainAdminUserIds').map(String),retainManagerUserIds:form.getAll('retainManagerUserIds').map(String),retainSalesUserIds:form.getAll('retainSalesUserIds').map(String),idempotencyKey:crypto.randomUUID().replaceAll('-','')},Number(form.get('cartRevision')));orderId=order.id;}catch(error){if(error instanceof Error&&error.message==='CART_REVISION_CONFLICT')redirect('/workspace/billing/cart');if(error instanceof PendingOrderConflict)redirect(`/workspace/billing/cart?conflict=1`);logBillingFailure('CREATE_ONLINE_ORDER','createUnifiedSalesTeamOrder',error);redirect(`/workspace/billing?orderError=${encodeURIComponent(orderErrorCode(error))}`)}revalidatePath('/workspace/billing');redirect(`/workspace/billing/pending?order=${orderId}&online=1&launch=1`)}
export async function createAccountPackageOrderAction(form:FormData){let orderId='';try{await mutationGuard('account-package-order',10);form=await checkedCart(form,true);if(!(cashfreeAvailable()))throw new Error('CASHFREE_UNAVAILABLE');const quantity=Number(form.get('quantity')??1),period=String(form.get('billingPeriod')??'YEARLY');if(period!=='SIX_MONTH'&&period!=='YEARLY')throw new Error('INVALID_BILLING_PERIOD');const order=await createAccountPackageOrder(quantity,period,Number(form.get("cartRevision")));orderId=order.id;}catch(error){if(error instanceof Error&&error.message==='CART_REVISION_CONFLICT')redirect('/workspace/billing/cart');if(error instanceof PendingOrderConflict)redirect(`/workspace/billing/cart?conflict=1`);logBillingFailure('CREATE_ACCOUNT_PACKAGE_ORDER','createAccountPackageOrder',error);redirect(`/workspace/billing?orderError=${encodeURIComponent(orderErrorCode(error))}`)}revalidatePath('/workspace/billing');redirect(`/workspace/billing/pending?order=${orderId}&online=1&launch=1`)}
export async function changePriceAction(form:FormData){await mutationGuard('pricing-change',10);await changePrice({role:form.get('role'),period:form.get('period'),amount:form.get('amount'),currency:'INR'});revalidatePath('/admin/pricing');revalidatePath('/pricing');revalidatePath('/workspace/billing','layout')}
export async function overrideSubscriptionAction(form:FormData){await mutationGuard('billing-override',10);await manualOverride({companyId:form.get('companyId'),status:form.get('status'),billingPeriod:form.get('billingPeriod'),adminSeats:form.get('adminSeats'),managerSeats:form.get('managerSeats'),salesSeats:form.get('salesSeats'),endsAt:new Date(String(form.get('endsAt'))).toISOString(),reason:form.get('reason')});revalidatePath('/admin/billing')}


export async function cancelPendingOrderAction(form:FormData){
 const orderId=String(form.get('orderId')??'');
 let failure:string|null=null;
 try {
  await mutationGuard('billing-order-cancel',10);
  if(form.get('confirmCancellation')!=='yes')throw new Error('CONFIRMATION_REQUIRED');
  await cancelCurrentCompanyPendingOrder(orderId);
 } catch(error) {
  const code=error instanceof Error?error.message:'';
  failure=Object.hasOwn(cancellationMessages,code)?code:'CANCELLATION_UNAVAILABLE';
  logBillingFailure('CANCEL_PENDING_ORDER','reconcile',error);
 }
 revalidatePath('/workspace/billing');
 revalidatePath('/workspace/billing/history');
 revalidatePath('/workspace/billing/cart');
 if(failure)redirect(`/workspace/billing/cancel?order=${encodeURIComponent(orderId)}&error=${encodeURIComponent(failure)}`);
 redirect('/workspace/billing/history');
}
