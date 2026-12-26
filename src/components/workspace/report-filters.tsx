"use client";
import { usePathname, useSearchParams } from "next/navigation";
import { CalendarDatePicker } from "@/components/ui/calendar-date-picker";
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
        <CalendarDatePicker
          name="start"
          required
          allowClear={false}
          defaultValue={filters.startText}
          ariaLabel="From Date"
        />
      </label>
      <label>
        To Date
        <CalendarDatePicker
          name="end"
          required
          allowClear={false}
          defaultValue={filters.endText}
          ariaLabel="To Date"
        />
      </label>
      {showEmployee && <ReportEmployeeSelect type={type} selected={selected} />}{" "}
      {children}
    </ReportForm>
  );
}
