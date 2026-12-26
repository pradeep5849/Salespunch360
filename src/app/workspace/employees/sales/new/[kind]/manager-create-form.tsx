"use client";
import { CountryPhoneField } from "@/components/country-phone-field";
import { CalendarDatePicker } from "@/components/ui/calendar-date-picker";
import { PasswordConfirmFields } from "@/components/ui/password-field";

import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { manageEmployee } from "@/app/actions/employees";

type Branch = { id: string; name: string; code: string };

export function ManagerCreateForm({ branches }: { branches: Branch[] }) {
  const [state, formAction, pending] = useActionState(manageEmployee, {});
  const [passwordsValid, setPasswordsValid] = useState(false);
  const router = useRouter();
  const fieldError = (name: string) => state.fieldErrors?.[name]?.[0];

  useEffect(() => {
    if (!state.success) return;
    router.replace("/workspace/employees?filter=managers");
    router.refresh();
  }, [router, state.success]);

  return (
    <form action={formAction} className="employee-form">
      <input type="hidden" name="operation" value="create-manager" />

      {state.error ? <p className="form-error" role="alert">{state.error}</p> : null}
      {state.success ? <p className="form-success" role="status">{state.success}</p> : null}

      <label>
        Name
        <input name="name" required />
        {fieldError("name") ? <span className="form-error">{fieldError("name")}</span> : null}
      </label>
      <label>
        Email
        <input name="email" type="email" required />
        {fieldError("email") ? <span className="form-error">{fieldError("email")}</span> : null}
      </label>
      <label>
        Phone
        <CountryPhoneField name="phone" />
        {fieldError("phone") ? <span className="form-error">{fieldError("phone")}</span> : null}
      </label>
      <label>
        Employee code
        <input name="employeeCode" />
        {fieldError("employeeCode") ? <span className="form-error">{fieldError("employeeCode")}</span> : null}
      </label>
      <label>
        Designation
        <input name="designation" />
        {fieldError("designation") ? <span className="form-error">{fieldError("designation")}</span> : null}
      </label>
      <label>
        Date of Joining
        <CalendarDatePicker name="dateOfJoining" ariaLabel="Date of Joining" disabled={pending} />
        {fieldError("dateOfJoining") ? <span className="form-error">{fieldError("dateOfJoining")}</span> : null}
      </label>
      <label data-branch-ui>
        Branch scope
        <select name="branchAccessScope" defaultValue="ALL_BRANCHES">
          <option value="ALL_BRANCHES">All Branches</option>
          <option value="SELECTED_BRANCHES">Selected Branches</option>
        </select>
        {fieldError("branchAccessScope") ? <span className="form-error">{fieldError("branchAccessScope")}</span> : null}
      </label>
      <fieldset data-branch-ui>
        <legend>Selected Branches</legend>
        {branches.length ? branches.map((branch) => (
          <label key={branch.id} data-branch-ui>
            <input type="checkbox" name="branchIds" value={branch.id} />
            {branch.name} ({branch.code})
          </label>
        )) : <p className="muted" data-branch-ui>No branches configured.</p>}
        {fieldError("branchIds") ? <span className="form-error">{fieldError("branchIds")}</span> : null}
      </fieldset>
      <label>
        Manager type
        <select name="managerType" defaultValue="FIELD_MANAGER">
          <option value="FIELD_MANAGER">Field Manager</option>
          <option value="MANAGER_ONLY">Office Manager</option>
        </select>
        {fieldError("managerType") ? <span className="form-error">{fieldError("managerType")}</span> : null}
      </label>
      <PasswordConfirmFields disabled={pending} onValidityChange={setPasswordsValid} />
      {fieldError("password") ? <span className="form-error">{fieldError("password")}</span> : null}
      {fieldError("confirmPassword") ? <span className="form-error">{fieldError("confirmPassword")}</span> : null}

      <div>
        <button type="submit" disabled={pending || !passwordsValid}>{pending ? "Saving..." : "Save"}</button>{" "}
        <Link href="/workspace/employees">Cancel</Link>
      </div>
    </form>
  );
}
