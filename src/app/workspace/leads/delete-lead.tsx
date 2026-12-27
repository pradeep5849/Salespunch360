"use client";
import { ConfirmedActionForm } from "@/components/ui/confirmed-action-form";
import { SaveSubmitButton } from "@/components/account/save-feedback";
import{useState}from"react";
import{deleteLeadAction}from"@/app/actions/leads";
export function DeleteLead({leadId,buttonClassName}:{leadId:string;buttonClassName?:string}){const[open,setOpen]=useState(false);return <><button type="button" className={buttonClassName||"danger-button"} onClick={()=>setOpen(true)}>Delete Lead</button>{open&&<div className="confirm-backdrop" role="presentation"><div role="alertdialog" aria-modal="true" aria-labelledby={`delete-${leadId}`}><h2 id={`delete-${leadId}`}>Delete this Lead?</h2><p>This will permanently delete this Lead and all check-ins, visit history and stored photos related to this Lead.</p><strong>This action cannot be undone.</strong><ConfirmedActionForm action={deleteLeadAction} successMessage="Lead deleted"><input type="hidden" name="leadId" value={leadId}/><button autoFocus type="button" onClick={()=>setOpen(false)}>Cancel</button><SaveSubmitButton pendingLabel="Working…" className="danger-button">Delete Permanently</SaveSubmitButton></ConfirmedActionForm></div></div>}</>}
