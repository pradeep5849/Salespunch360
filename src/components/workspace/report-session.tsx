"use client";

import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type FormEvent,
} from "react";
import { usePathname, useSearchParams } from "next/navigation";

const Session = createContext({ dirty: false, invalidate: () => {} });
export function ReportSession({ children }: { children: ReactNode }) {
  const pathname = usePathname(),
    query = useSearchParams().toString();
  return <SessionScope key={`${pathname}?${query}`}>{children}</SessionScope>;
}
function SessionScope({ children }: { children: ReactNode }) {
  const [dirty, setDirty] = useState(false);
  return (
    <Session.Provider value={{ dirty, invalidate: () => setDirty(true) }}>
      {children}
    </Session.Provider>
  );
}
export function ReportResults({
  children,
  notice = true,
}: {
  children: ReactNode;
  notice?: boolean;
}) {
  const { dirty } = useContext(Session);
  return dirty ? (
    notice ? (
      <p role="status">
        Filters changed. Generate Report to see updated results.
      </p>
    ) : null
  ) : (
    <>{children}</>
  );
}
export function ReportForm({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const { invalidate } = useContext(Session),
    pathname = usePathname(),
    params = useSearchParams();
  const [pending, setPending] = useState(false),
    submitted = useRef(false);
  function submit(event: FormEvent<HTMLFormElement>) {
    if (submitted.current) {
      event.preventDefault();
      return;
    }
    const form = event.currentTarget;
    if (form.querySelector("[data-report-options-unavailable]")) {
      event.preventDefault();
      return;
    }
    const from =
        form.elements.namedItem("start") ?? form.elements.namedItem("from"),
      to = form.elements.namedItem("end") ?? form.elements.namedItem("to");
    if (
      from instanceof HTMLInputElement &&
      to instanceof HTMLInputElement &&
      from.value &&
      to.value &&
      from.value > to.value
    ) {
      event.preventDefault();
      to.setCustomValidity("To Date must be on or after From Date.");
      to.reportValidity();
      return;
    }
    submitted.current = true;
    setPending(true);
  }
  return (
    <form
      method="get"
      className={className}
      onSubmit={submit}
      onChangeCapture={(event) => {
        event.currentTarget
          .querySelectorAll("input")
          .forEach((input) => input.setCustomValidity(""));
        invalidate();
      }}
    >
      <input type="hidden" name="generate" value="1" />
      {children}
      <button type="submit" disabled={pending}>
        {pending ? "Generating…" : "Generate Report"}
      </button>
      <button
        type="button"
        onClick={() => {
          invalidate();
          window.location.assign(
            pathname + (params.get("scope") === "all" ? "?scope=all" : ""),
          );
        }}
      >
        Reset
      </button>
    </form>
  );
}

type Option = { id: string; name: string };
function ReportEmployeeOptions({
  type,
  selected = [],
}: {
  type: string;
  selected?: string[];
}) {
  const [picked, setPicked] = useState(selected);
  const [options, setOptions] = useState<Option[]>([]),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(true);
  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/reports/employees?type=${encodeURIComponent(type)}`, {
      signal: controller.signal,
      cache: "no-store",
    })
      .then(async (response) => {
        if (!response.ok)
          throw new Error(
            "Employee options could not be loaded. Reopen the report to retry.",
          );
        return response.json();
      })
      .then((data) => setOptions(data.employees))
      .catch((error) => {
        if (!controller.signal.aborted) setError(error.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [type]);
  return (
    <label>
      Employees
      <select
        name="employeeIds"
        multiple
        value={picked.length ? picked : [""]}
        onChange={(event) => {
          const values = Array.from(
            event.currentTarget.selectedOptions,
            (option) => option.value,
          );
          setPicked(
            values.includes("") && picked.length ? [] : values.filter(Boolean),
          );
        }}
        aria-label="Employees (select one, several, or All Employees)"
        disabled={loading || !!error}
      >
        <option value="">All Employees</option>
        {!loading &&
          picked
            .filter((id) => !options.some((option) => option.id === id))
            .map((id) => (
              <option value={id} key={id}>
                Unavailable employee — change selection
              </option>
            ))}
        {options.map((employee) => (
          <option key={employee.id} value={employee.id}>
            {employee.name}
          </option>
        ))}
      </select>
      <small
        data-report-options-unavailable={loading || !!error ? true : undefined}
      >
        {loading
          ? "Loading employees…"
          : error ||
            "Select one or more employees. Clear selections for All Employees."}
      </small>
      {error && (
        <input
          required
          aria-label="Employee options unavailable"
          value=""
          readOnly
        />
      )}
    </label>
  );
}

export function ReportEmployeeSelect(props: {
  type: string;
  selected?: string[];
}) {
  return <ReportEmployeeOptions key={props.type} {...props} />;
}
