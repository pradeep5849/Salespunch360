"use client";
import { CountryPhoneField } from "@/components/country-phone-field";
import { CalendarDatePicker } from "@/components/ui/calendar-date-picker";
import { PasswordConfirmFields } from "@/components/ui/password-field";

import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { manageEmployee } from "@/app/actions/employees";

type Branch = { id: string; name: string; code: string };
type Manager = { id: string; name: string };

export function SalesCreateForm({ branches, managers, managersEnabled }: { branches: Branch[]; managers: Manager[]; managersEnabled: boolean }) {
  const [state, formAction, pending] = useActionState(manageEmployee, {});
  const [passwordsValid, setPasswordsValid] = useState(false);
  const router = useRouter();
  const fieldError = (name: string) => state.fieldErrors?.[name]?.[0];

  useEffect(() => {
    if (!state.success||state.warning) return;
    router.replace("/workspace/employees?filter=sales");
    router.refresh();
  }, [router, state.success,state.warning]);

  return <form action={formAction} className="employee-form">
    <input type="hidden" name="operation" value="create-sales"/>
    <input type="hidden" name="configureTravel" value="yes"/>
    {state.error ? <p className="form-error" role="alert">{state.error}</p> : null}
    {state.success ? <p className="form-success" role="status">{state.success}</p> : null}{state.warning&&<div className="form-error" role="alert"><p>{state.warning}</p>{state.createdEmployeeId&&<Link href={`/workspace/employees/sales/edit/${state.createdEmployeeId}`}>Review saved employee and travel settings</Link>}</div>}
    <label>Name<input name="name" required/>{fieldError("name")&&<span className="form-error">{fieldError("name")}</span>}</label>
    <label>Email<input name="email" type="email" required/>{fieldError("email")&&<span className="form-error">{fieldError("email")}</span>}</label>
    <label>Phone<CountryPhoneField name="phone"/>{fieldError("phone")&&<span className="form-error">{fieldError("phone")}</span>}</label>
    <label>Employee code<input name="employeeCode"/>{fieldError("employeeCode")&&<span className="form-error">{fieldError("employeeCode")}</span>}</label>
    <label>Designation<input name="designation"/>{fieldError("designation")&&<span className="form-error">{fieldError("designation")}</span>}</label>
    <label>Date of Joining<CalendarDatePicker name="dateOfJoining" ariaLabel="Date of Joining" disabled={pending}/>{fieldError("dateOfJoining")&&<span className="form-error">{fieldError("dateOfJoining")}</span>}</label>
    <label data-branch-ui>Branch scope<select name="branchAccessScope" defaultValue="ALL_BRANCHES"><option value="ALL_BRANCHES">All Branches</option><option value="SELECTED_BRANCHES">Selected Branches</option></select>{fieldError("branchAccessScope")&&<span className="form-error">{fieldError("branchAccessScope")}</span>}</label>
    <fieldset data-branch-ui><legend>Selected Branches</legend>{branches.length?branches.map(branch=><label key={branch.id} data-branch-ui><input type="checkbox" name="branchIds" value={branch.id}/>{branch.name} ({branch.code})</label>):<p className="muted" data-branch-ui>No branches configured.</p>}{fieldError("branchIds")&&<span className="form-error">{fieldError("branchIds")}</span>}</fieldset>
    {managersEnabled&&<label>Assigned Manager<select name="managerId" defaultValue=""><option value="">No manager</option>{managers.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select>{fieldError("managerId")&&<span className="form-error">{fieldError("managerId")}</span>}</label>}
    <fieldset><legend>Travel Expense</legend>
      <label><input name="travelAllowanceEnabled" type="checkbox"/>Enable daily travel expense for this user</label>
      <label>₹ per km for this user<input name="travelRatePerKm" type="number" min="0" step="0.01" placeholder="Use company default if blank"/></label>
      <label>Expense approval<select name="travelApprovalMode" defaultValue="MANUAL"><option value="MANUAL">Manual — Admin approves each day</option><option value="AUTO">Auto — approve calculated daily expense automatically</option></select></label>
      <p className="muted">Distance uses validated GPS movement while attendance is active. Each attendance session is calculated separately.</p>
    </fieldset>
    <PasswordConfirmFields disabled={pending} onValidityChange={setPasswordsValid} />
    {fieldError("password")&&<span className="form-error">{fieldError("password")}</span>}
    {fieldError("confirmPassword")&&<span className="form-error">{fieldError("confirmPassword")}</span>}
    <div><button type="submit" disabled={pending||!passwordsValid||Boolean(state.createdEmployeeId)}>{pending?"Saving...":"Save"}</button>{" "}<Link href="/workspace/employees">Cancel</Link></div>
  </form>;
}
