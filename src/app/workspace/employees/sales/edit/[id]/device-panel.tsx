"use client";
import {useActionState} from "react";
import {resetEmployeeDeviceAction} from "@/app/actions/employee-device";
export function DevicePanel({employeeId,device}:{employeeId:string;device:{name:string|null;registeredAt:string}|null}){
 const [state,action,pending]=useActionState(resetEmployeeDeviceAction,{});
 return <form action={action} className="employee-form" onSubmit={event=>{if(!window.confirm("Reset registered device? The current phone will be signed out."))event.preventDefault()}}>
 <h2>Mobile Device</h2><p>Status: {device?"Registered":"Not Registered"}</p>
 {device&&<><p>Device: {device.name||"Unknown"}</p><p>Registered: {device.registeredAt}</p></>}
 <input type="hidden" name="employeeId" value={employeeId}/>
 {state.error&&<p role="alert">{state.error}</p>}{state.success&&<p role="status">{state.success}</p>}
 <button disabled={pending||!device}>{pending?"Resetting…":"Reset Registered Device"}</button>
 </form>;
}
