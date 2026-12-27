import { ConfirmedActionForm } from "@/components/ui/confirmed-action-form";
import { SaveSubmitButton } from "@/components/account/save-feedback";
import {isTelecaller} from "@/lib/telecalling/policy";
import Link from "next/link";
import {WorkspacePageHeader} from "@/components/workspace/workspace-page-header";
import {requirePermission} from "@/lib/auth/authorization";
import {listSalesActions,listTelecallingLeads,splitCallbackQueue} from "@/lib/telecalling/service";
import {callbackPageForActor} from "@/lib/telecalling/callback-page";
import {CallResultForm} from "@/components/telecalling/call-result-form";
import {changeSalesAction} from "@/app/actions/telecalling";

const fmt=(d:Date|null)=>d?d.toLocaleString("en-IN",{dateStyle:"medium",timeStyle:"short",timeZone:"Asia/Kolkata"}):"—";
const label=(value:string)=>value.toLowerCase().split("_").map(x=>x[0]?.toUpperCase()+x.slice(1)).join(" ");

export default async function TelecallingPage({searchParams}:{searchParams:Promise<{q?:string;page?:string}>}){
 const actor=await requirePermission("SALES_TELECALLING");
 if(!actor.companyId||!actor.salesRole)throw new Error("Company Sales access required");
 if(!isTelecaller(actor)&&!["PRIMARY_ADMIN","ADMIN","MANAGER"].includes(actor.salesRole))throw new Error("NOT_AUTHORIZED");
 const {q,page}=await searchParams,search=q?.trim()||"";
 const [leads,callbackPage,actions]=await Promise.all([search?listTelecallingLeads(search):Promise.resolve([]),callbackPageForActor({...actor,companyId:actor.companyId,salesRole:actor.salesRole},Number(page)),listSalesActions()]);
 const queues=splitCallbackQueue(callbackPage.items);
 const assignedById=new Map(callbackPage.items.filter(item=>item.followUpTaskId).map(item=>[item.id,item]));
 const pageHref=(next:number)=>`/workspace/telecalling?${new URLSearchParams({...(search?{q:search}:{}),page:String(next)})}`;
 return <main className="leads-shell"><section className="leads-content">
  <WorkspacePageHeader title="Telecalling" backHref="/workspace"/>
  <p className="follow-up-help">Call scheduled leads, save the result, and search any authorized company lead when required.</p>
  <p className="follow-up-help">Scheduled calls · Page {callbackPage.page}. Counts below are for this page.</p><nav aria-label="Scheduled call pages">{callbackPage.page>1&&<Link href={pageHref(callbackPage.page-1)}>Previous</Link>} {callbackPage.hasMore&&<Link href={pageHref(callbackPage.page+1)}>Next</Link>}</nav><nav className="task-tabs">{queues.map(([title,items])=><a href={`#tele-${title.toLowerCase()}`} key={title}>{title} · {items.length}</a>)}</nav>
  {queues.map(([title,items])=><section className="telecalling-section" id={`tele-${title.toLowerCase()}`} key={title}><h2>{title}<span>{items.length}</span></h2>{items.length===0?<p className="telecalling-empty">No calls.</p>:items.map(item=>{const assigned=assignedById.get(item.id),taskId=assigned?.followUpTaskId,assignedTo=assigned?.assigneeName??item.callerName;return <article className="telecalling-card" key={`${taskId?"task":"callback"}-${item.id}`}><div className="telecalling-card-title"><strong>{item.leadTitle}</strong><span className="lead-stage-badge">{fmt(item.nextCallbackAt)}</span></div><div className="telecalling-meta"><span>Owner: {item.ownerName}</span><span>Assigned: {assignedTo}</span><span>{item.phone||"No mobile"}</span></div>{item.notes&&<p>{item.notes}</p>}<details className="telecalling-save"><summary>Call / Save Result</summary><CallResultForm leadId={item.leadId} phone={item.phone} compact followUpTaskId={taskId&&item.callbackAssigneeUserId===actor.id?taskId:undefined}/></details></article>})}</section>)}
  <section className="telecalling-section"><h2>Find a Lead</h2><form className="telecalling-search"><input name="q" defaultValue={search} placeholder="Search lead, contact or mobile"/><button>Search</button></form>{!search&&<p className="telecalling-empty">Search when you need to call a company lead. The full company lead list is not shown by default.</p>}{search&&<><h3 className="telecalling-result-heading">Search Results · {leads.length}</h3>{leads.length===0?<p className="telecalling-empty">No matching leads.</p>:leads.map(lead=><article className="telecalling-card" key={lead.id}><div className="telecalling-card-title"><strong>{lead.title}</strong><span className="lead-stage-badge">{label(lead.stage)}</span></div><div className="telecalling-meta"><span>Owner: {lead.ownerName}</span><span>Calls: {lead.calls}</span><span>{lead.phone||"No mobile"}</span></div><details className="telecalling-save"><summary>Call / Save Result</summary><CallResultForm leadId={lead.id} phone={lead.phone} compact/></details></article>)}</>}</section>
  {actions.length?<section className="telecalling-section"><h2>Sales Handoffs <span>{actions.length}</span></h2><p className="follow-up-help">Interested, Wants Visit and Wants Quotation stay with the existing lead owner.</p>{actions.map(a=><article className="telecalling-card" key={a.id}><div className="telecalling-card-title"><strong>{a.leadTitle} · {label(a.trigger)}</strong><span className="lead-stage-badge">{a.status.replaceAll("_"," ")}</span></div><div className="telecalling-meta"><span>Caller: {a.callerName}</span><span>Sales: {a.ownerName}</span><span>{fmt(a.calledAt)}</span></div>{a.notes&&<p>{a.notes}</p>}<div className="telecalling-actions"><Link className="secondary" href={`/workspace/leads/${a.leadId}`}>Open Lead</Link>{a.status==="PENDING"?<ConfirmedActionForm action={changeSalesAction} successMessage="Sales action updated"><input type="hidden" name="actionId" value={a.id}/><input type="hidden" name="status" value="ACKNOWLEDGED"/><SaveSubmitButton pendingLabel="Working…" className="secondary">Acknowledge</SaveSubmitButton></ConfirmedActionForm>:null}{a.status!=="ACTION_TAKEN"?<ConfirmedActionForm action={changeSalesAction} successMessage="Sales action updated"><input type="hidden" name="actionId" value={a.id}/><input type="hidden" name="status" value="ACTION_TAKEN"/><SaveSubmitButton pendingLabel="Working…" className="primary">Action Taken</SaveSubmitButton></ConfirmedActionForm>:null}</div></article>)}</section>:null}
 </section></main>;
}
