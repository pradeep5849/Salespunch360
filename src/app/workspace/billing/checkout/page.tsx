import { cashfreeAvailable } from "@/lib/billing/cashfree-config";
import CartControls from "@/app/workspace/billing/cart/cart-controls";
import Link from 'next/link';
import {redirect, unstable_rethrow} from 'next/navigation';
import {AuthorizationError} from '@/lib/auth/authorization';
import {orderErrors} from '../billing-page-data';
import {billingDashboard} from '@/lib/billing/service';
import {getTelecallerBillingOverview} from '@/lib/billing/telecaller';
import {quoteUnifiedSalesTeam} from '@/lib/billing/unified-sales-team';
import {createOrderAction} from '@/app/actions/billing';

type Search=Promise<Record<string,string|string[]|undefined>>;
const one=(v:string|string[]|undefined)=>Array.isArray(v)?v[0]:v;
const count=(v:string|string[]|undefined)=>Number(one(v)??0);
const money=(n:number)=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:2}).format(n);

export default async function Page({searchParams}:{searchParams:Search}){
 const query = await searchParams;
 try {
  return await reviewCheckout(query);
 } catch (error) {
  unstable_rethrow(error);
  if (error instanceof AuthorizationError) throw error;

  const code = error instanceof Error ? error.message : "";
  const message = Object.hasOwn(orderErrors, code)
   ? orderErrors[code]
   : "Unable to load the subscription quote. Please try again shortly.";
  const retry = new URLSearchParams();
  for (const key of [
   "purchaseMode", "billingPeriod", "adminSeats", "managerSeats", "salesSeats",
   "telecallerSeats", "accountPackages", "retainAdminUserIds",
   "retainManagerUserIds", "retainSalesUserIds", "cartRevision",
  ]) {
   const value = query[key];
   if (typeof value === "string") retry.set(key, value);
   else for (const selected of value ?? []) retry.append(key, selected);
  }

  return (
   <main className="billing-content">
    <section className="billing-card">
     <h1>Review subscription</h1>
     <p role="alert" className="form-error">{message}</p>
     <Link href={`/workspace/billing/checkout?${retry}`}>Retry quote</Link>
     <p><Link href="/workspace/billing">Return to Billing</Link></p>
    </section>
   </main>
  );
 }
}

async function reviewCheckout(q: Awaited<Search>) {
 const r=await billingDashboard();if(!r.hasSales)redirect('/workspace/billing');
 const period=one(q.billingPeriod);if(period!=='SIX_MONTH'&&period!=='YEARLY')redirect('/workspace/billing');
 const admin=count(q.adminSeats),manager=count(q.managerSeats),sales=count(q.salesSeats),telecallerSeats=count(q.telecallerSeats);if([admin,manager,sales,telecallerSeats].some(value=>!Number.isInteger(value)||value<0||value>10000)||manager+sales===0)redirect('/workspace/billing');
 const isPlus=r.company?.productEdition==='SALESPUNCH360_PLUS',accountPackages=isPlus?count(q.accountPackages??'1'):0,purchaseMode=one(q.purchaseMode),isAddTeam=purchaseMode==='ADD_TEAM',isAddAccount=purchaseMode==='ADD_ACCOUNT',e=r.entitlement,currentAccountPackages=Math.max(1,r.account.packageCount),telecaller=await getTelecallerBillingOverview();
 if(isPlus&&(!Number.isInteger(accountPackages)||accountPackages<1||accountPackages>100))redirect('/workspace/billing');
 if(isAddTeam){if(!e?.paidActive||!e.subscription||period!==e.subscription.billingPeriod||admin<e.adminLimit||manager<e.managerLimit||sales<e.salesLimit||telecallerSeats<telecaller.limit||(admin===e.adminLimit&&manager===e.managerLimit&&sales===e.salesLimit&&telecallerSeats===telecaller.limit)||(isPlus&&accountPackages!==currentAccountPackages))redirect('/workspace/billing');}
 if(isAddAccount){if(!isPlus||!e?.paidActive||!e.subscription||period!==e.subscription.billingPeriod||admin!==e.adminLimit||manager!==e.managerLimit||sales!==e.salesLimit||telecallerSeats!==telecaller.limit||accountPackages<=currentAccountPackages)redirect('/workspace/billing');}
 const retainAdmin=(Array.isArray(q.retainAdminUserIds)?q.retainAdminUserIds:q.retainAdminUserIds?[q.retainAdminUserIds]:[]),retainManager=(Array.isArray(q.retainManagerUserIds)?q.retainManagerUserIds:q.retainManagerUserIds?[q.retainManagerUserIds]:[]),retainSales=(Array.isArray(q.retainSalesUserIds)?q.retainSalesUserIds:q.retainSalesUserIds?[q.retainSalesUserIds]:[]);
 if(purchaseMode&&!['RENEW','ADD_TEAM','ADD_ACCOUNT'].includes(purchaseMode))redirect("/workspace/billing");
 const quote=await quoteUnifiedSalesTeam({purchaseMode:isAddTeam?"ADD_TEAM":isAddAccount?"ADD_ACCOUNT":"RENEW",billingPeriod:period,adminSeats:admin,managerSeats:manager,salesSeats:sales,telecallerSeats,accountPackages,retainAdminUserIds:retainAdmin,retainManagerUserIds:retainManager,retainSalesUserIds:retainSales,idempotencyKey:'checkout_quote_preview'}),salesPayable=Number(quote.salesSubtotal),telecallerPayable=Number(quote.telecallerSubtotal),accountPayable=Number(quote.accountSubtotal),total=Number(quote.subtotal);
 const addAdmin=isAddTeam&&e?admin-e.adminLimit:0,addManager=isAddTeam&&e?manager-e.managerLimit:0,addSales=isAddTeam&&e?sales-e.salesLimit:0,addTelecaller=isAddTeam?telecallerSeats-telecaller.limit:0,addAccounts=isAddAccount?accountPackages-currentAccountPackages:0;
 const firstPurchase=r.company?.subscriptionStatus==='TRIAL'&&!e?.paidActive;
 const heading=isAddTeam?'Review team expansion':isAddAccount?'Review Account expansion':firstPurchase?'Review new subscription':'Review renewal';
 return <main className="billing-content"><div className="billing-card"><p className="eyebrow">Checkout</p><h1>{heading}</h1>{isAddTeam?<><p className="muted">Only the additional Sales-team seats below are being purchased. Admin, Manager, Sales and Telecaller seats all co-term to the current Sales expiry.</p><div className="billing-summary"><article><strong>+{addAdmin}</strong><span>Additional Admin</span></article><article><strong>+{addManager}</strong><span>Manager</span></article><article><strong>+{addSales}</strong><span>Sales</span></article><article><strong>+{addTelecaller}</strong><span>Telecaller</span></article><article><strong>{period.replace('_',' ')}</strong><span>Current billing period</span></article></div></>:isAddAccount?<><p className="muted">Only the additional Account packages below are being added. Sales-team seat limits stay unchanged and the new Account capacity keeps the existing Plus expiry date.</p><div className="billing-summary"><article><strong>+{addAccounts}</strong><span>Account packages</span></article><article><strong>{accountPackages}</strong><span>New Account package total</span></article><article><strong>{period.replace('_',' ')}</strong><span>Current billing period</span></article></div></>:<div className="billing-summary"><article><strong>{period.replace('_',' ')}</strong><span>Billing period</span></article><article><strong>{admin}</strong><span>Additional Admin</span></article><article><strong>{manager}</strong><span>Manager</span></article><article><strong>{sales}</strong><span>Sales</span></article><article><strong>{telecallerSeats}</strong><span>Telecaller</span></article>{isPlus&&<article><strong>{accountPackages}</strong><span>Account package{accountPackages===1?'':'s'} (required for Plus)</span></article>}</div>}{!isAddAccount&&<div className="billing-total"><span>Sales subtotal</span><strong>{money(salesPayable)}</strong></div>}{telecallerPayable>0&&<div className="billing-total"><span>Telecaller subtotal</span><strong>{money(telecallerPayable)}</strong></div>}{isPlus&&accountPayable>0&&<div className="billing-total"><span>Account subtotal</span><strong>{money(accountPayable)}</strong></div>}{quote.prorated&&<p className="muted">Mid-cycle additions are prorated only for the remaining time in the current Sales subscription. The common expiry date does not change.</p>}<div className="billing-total"><span>Grand Total</span><strong>{money(total)}</strong></div></div><section className="billing-card">{one(q.cartRevision)&&cashfreeAvailable()?<form action={createOrderAction}>{[...retainAdmin.map(v=>['retainAdminUserIds',v]),...retainManager.map(v=>['retainManagerUserIds',v]),...retainSales.map(v=>['retainSalesUserIds',v])].map(([name,value],i)=><input key={i} type="hidden" name={name} value={value}/>)}<input type="hidden" name="purchaseMode" value={purchaseMode??'RENEW'}/><input type="hidden" name="billingPeriod" value={period}/><input type="hidden" name="adminSeats" value={admin}/><input type="hidden" name="managerSeats" value={manager}/><input type="hidden" name="salesSeats" value={sales}/><input type="hidden" name="telecallerSeats" value={telecallerSeats}/>{isPlus&&<input type="hidden" name="accountPackages" value={accountPackages}/>}<input type="hidden" name="cartRevision" value={one(q.cartRevision)??""}/><button className="button-link">Pay Now – Cashfree</button></form>:one(q.cartRevision)?<p role="status">Online payment is temporarily unavailable.</p>:<><CartControls selection={{kind:isPlus?"PLUS":"SALES",billingPeriod:period,purchaseMode:purchaseMode??"RENEW",adminSeats:admin,managerSeats:manager,salesSeats:sales,telecallerSeats,accountPackages,retainAdminUserIds:retainAdmin,retainManagerUserIds:retainManager,retainSalesUserIds:retainSales}}/><p className="muted">Go to your cart to complete your order.</p></>}<Link href="/workspace/billing">← {isAddTeam?'Change added seats':isAddAccount?'Change added Account packages' :firstPurchase?'Change subscription':'Change renewal'}</Link></section></main>
}
