"use client";
import { usePathname, useSearchParams } from "next/navigation";
import { ReportEmployeeSelect, ReportForm } from "./report-session";
export function Filters({
  filters,
  children,
  showEmployee = true,
}: {
  filters: {
    startText: string;
    endText: string;
    employeeId?: string;
    q?: string;
  };
  employees?: unknown[];
  children?: React.ReactNode;
  showEmployee?: boolean;
}) {
  const path = usePathname(),
    params = useSearchParams(),
    type = path.endsWith("/check-ins/advanced")
      ? "advanced-check-ins"
      : path.split("/").at(-1)!;
  const selected = (
    params.getAll("employeeIds").length
      ? params.getAll("employeeIds")
      : params.getAll("employeeId")
  )
    .flatMap((value) => value.split(","))
    .filter(Boolean);
  return (
    <ReportForm className="report-filters">
      <label>
        From Date
        <input
          type="date"
          name="start"
          required
          defaultValue={filters.startText}
        />
      </label>
      <label>
        To Date
        <input type="date" name="end" required defaultValue={filters.endText} />
      </label>
      {showEmployee && <ReportEmployeeSelect type={type} selected={selected} />}{" "}
      {children}
    </ReportForm>
  );
}
