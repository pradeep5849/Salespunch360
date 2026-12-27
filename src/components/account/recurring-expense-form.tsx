"use client";
import { useId, useState, type ReactNode } from "react";
import { CalendarDatePicker } from "@/components/ui/calendar-date-picker";
import {
  ActionFeedbackForm,
  AccountFieldError,
  useAccountFieldError,
} from "./action-feedback-form";
import { SavePendingFields, SaveSubmitButton } from "./save-feedback";
import type { AccountActionResult } from "@/lib/account/action-feedback";
type Option = { id: string; name: string };

function ScheduleField({
  name,
  label,
  branchField = false,
  children,
}: {
  name: string;
  label: string;
  branchField?: boolean;
  children: (props: {
    name: string;
    "aria-label": string;
    "aria-invalid": boolean | undefined;
    "aria-describedby": string | undefined;
  }) => ReactNode;
}) {
  const error = useAccountFieldError(name);
  const errorId = useId();
  return (
    <label data-branch-ui={branchField || undefined}>
      {label}
      {children({
        name,
        "aria-label": label,
        "aria-invalid": error ? true : undefined,
        "aria-describedby": error ? errorId : undefined,
      })}
      <AccountFieldError name={name} id={errorId} />
    </label>
  );
}
export function RecurringExpenseForm({
  branches,
  categories,
  projects,
  requestKey,
  action,
}: {
  branches: Option[];
  categories: Option[];
  projects: (Option & { branchId: string })[];
  requestKey: string;
  action: (form: FormData) => Promise<AccountActionResult>;
}) {
  const [branch, setBranch] = useState(branches[0]?.id ?? ""),
    [project, setProject] = useState("");
  return (
    <ActionFeedbackForm action={action} className="account-form">
      <SavePendingFields>
        <input type="hidden" name="creationRequestKey" value={requestKey} />
        <ScheduleField name="branchId" label="Branch" branchField>
          {(field) => (
            <select
              {...field}
              required
              value={branch}
              onChange={(event) => {
                setBranch(event.target.value);
                setProject("");
              }}
            >
              {branches.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.name}
                </option>
              ))}
            </select>
          )}
        </ScheduleField>
        <ScheduleField name="categoryId" label="Expense category">
          {(field) => (
            <select {...field} required>
              {categories.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.name}
                </option>
              ))}
            </select>
          )}
        </ScheduleField>
        <ScheduleField name="projectId" label="Project">
          {(field) => (
            <select
              {...field}
              value={project}
              onChange={(event) => setProject(event.target.value)}
            >
              <option value="">Office expense</option>
              {projects
                .filter((row) => row.branchId === branch)
                .map((row) => (
                  <option key={row.id} value={row.id}>
                    {row.name}
                  </option>
                ))}
            </select>
          )}
        </ScheduleField>
        <ScheduleField name="frequency" label="Frequency">
          {(field) => (
            <select {...field} defaultValue="MONTHLY">
              {["WEEKLY", "MONTHLY", "QUARTERLY", "YEARLY"].map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          )}
        </ScheduleField>
        <ScheduleField name="nextDueDate" label="First due date">
          {(field) => <CalendarDatePicker {...field} required />}
        </ScheduleField>
        <ScheduleField name="amount" label="Amount">
          {(field) => (
            <input {...field} type="number" min="0.01" step="0.01" required />
          )}
        </ScheduleField>
      </SavePendingFields>
      <SaveSubmitButton>Create schedule</SaveSubmitButton>
    </ActionFeedbackForm>
  );
}
