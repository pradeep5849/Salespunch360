import {platformBilling} from '@/lib/billing/service';
import PriceEditor from './price-editor';
export default async function Page(){
 const {prices}=await platformBilling();
 return <main className="billing-content admin-content"><p className="eyebrow">Platform administration</p><h1>Pricing</h1><p className="muted">Historical orders retain their original price snapshots.</p><PriceEditor prices={prices.filter(p=>p.period!=='MONTHLY').map(p=>({id:p.id,role:p.role,period:p.period,amount:p.amount.toFixed(2)}))}/></main>;
}
