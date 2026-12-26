"use client";
import {useActionState,useEffect,useState} from "react";
import {changePassword} from "@/app/actions/auth";
import {PasswordField} from "@/components/ui/password-field";
import {useActionFeedback} from "@/components/ui/action-feedback";

export function PasswordForm(){
  const[state,action,pending]=useActionState(changePassword,{});
  const{showSuccess,showError}=useActionFeedback();
  const[current,setCurrent]=useState("");
  const[nextPwd,setNextPwd]=useState("");
  const[confirm,setConfirm]=useState("");
  const mismatch=confirm.length>0&&nextPwd!==confirm;
  const strong=nextPwd.length>=12&&/[a-z]/.test(nextPwd)&&/[A-Z]/.test(nextPwd)&&/\d/.test(nextPwd);
  const canSubmit=!pending&&current.length>0&&strong&&nextPwd===confirm;

  useEffect(()=>{
    if(state.success)showSuccess(state.success);
    if(state.error)showError(state.error);
  },[state.success,state.error,showSuccess,showError]);

  return (
    <form action={action} className="profile-form password-change-form">
      <label className="field">Current Password<PasswordField name="currentPassword" value={current} onChange={e=>setCurrent(e.target.value)} required autoComplete="current-password" disabled={pending}/></label>
      <label className="field">New Password<PasswordField name="newPassword" value={nextPwd} onChange={e=>setNextPwd(e.target.value)} required minLength={12} autoComplete="new-password" disabled={pending}/></label>
      <label className="field">Confirm New Password<PasswordField name="confirmPassword" value={confirm} onChange={e=>setConfirm(e.target.value)} required minLength={12} autoComplete="new-password" disabled={pending} errorMessage={mismatch?"Passwords do not match.":null}/></label>
      {state.error&&<p className="form-error" role="alert">{state.error}</p>}
      {state.success&&<p className="form-success" role="status">{state.success}</p>}
      <button className="primary-button" disabled={!canSubmit}>{pending?"Changing…":"Change Password"}</button>
    </form>
  );
}
