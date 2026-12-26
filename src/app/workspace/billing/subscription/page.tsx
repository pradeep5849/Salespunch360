import {WorkspacePageHeader} from '@/components/workspace/workspace-page-header';
import {dateText,loadBillingPageData} from '../billing-page-data';

const summaryStyle={display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(118px,1fr))',gap:8} as const;
const tileStyle={padding:'10px 12px',border:'1px solid var(--line)',borderRadius:10,display:'grid',gap:3,minHeight:62} as const;
const Tile=({value,label}:{value:string;label:string})=><article style={tileStyle}><strong>{value}</strong><span style={{fontSize:12,color:'var(--muted)'}}>{label}</span></article>;

export default async function Page(){
 const {accountExpiry,r,e,telecaller,managersEnabled,salesStatus,accountStatus}=await loadBillingPageData();
 const additionalAccountAdminUsed=Math.max(0,(r.account.usage.ACCOUNT_ADMIN??0)-1);
 const additionalAccountAdminLimit=Math.max(0,(r.account.limits.ACCOUNT_ADMIN??0)-1);
 return <main className="billing-content"><WorkspacePageHeader title="Subscription" backHref="/workspace/billing"/>
  {r.hasSales&&e&&<section className="billing-card"><h2>Sales Subscription</h2><div style={summaryStyle}><Tile value={salesStatus} label="Status"/><Tile value={dateText(e.subscription?.endsAt??r.company?.trialEndsAt)} label="Common renewal / expiry"/><Tile value="Included" label="Primary Admin"/><Tile value={`${e.adminUsage} / ${e.adminLimit}`} label="Additional Admin"/>{managersEnabled&&<Tile value={`${e.managerUsage} / ${e.managerLimit}`} label="Manager"/>}<Tile value={`${e.salesUsage} / ${e.salesLimit}`} label="Sales Employee"/>{telecaller&&<Tile value={`${telecaller.used} / ${telecaller.limit}`} label="Telecaller"/>}</div><p className="muted">Primary Admin is included. Additional Admin, Manager, Sales Employee and Telecaller seats share one Sales subscription expiry.</p></section>}
  {r.hasAccount&&<section className="billing-card"><h2>Account Subscription</h2><div style={summaryStyle}><Tile value={accountStatus} label="Status"/><Tile value={dateText(accountExpiry.nextPackageExpiry??(accountStatus==='TRIAL'?r.company?.trialEndsAt:null))} label={accountStatus==='TRIAL'?'Trial ends':'Next package expiry'}/><Tile value={String(accountExpiry.expiringPackageCount)} label="Packages expiring then"/><Tile value={`${r.account.packageCount}`} label="Account packages"/><Tile value="Included" label="Primary Account Admin"/><Tile value={`${additionalAccountAdminUsed} / ${additionalAccountAdminLimit}`} label="Additional Account Admin"/><Tile value={`${r.account.usage.ACCOUNTANT} / ${r.account.limits.ACCOUNTANT}`} label="Accountant"/><Tile value={`${r.account.usage.PROJECT_MANAGER} / ${r.account.limits.PROJECT_MANAGER}`} label="Project Manager"/><Tile value={`${r.account.usage.DATA_ENTRY} / ${r.account.limits.DATA_ENTRY}`} label="Data Entry"/></div></section>}
 </main>;
}
