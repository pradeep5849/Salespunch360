"use client";
import { useState } from "react";
import { CalendarDatePicker } from "@/components/ui/calendar-date-picker";
import {
  reportPeriodBounds,
  type ReportPeriod,
} from "@/lib/account/reports/dates";
export function ReportDateRange({
  initialFrom,
  initialTo,
  today,
}: {
  initialFrom: string;
  initialTo: string;
  today: string;
}) {
  const [from, setFrom] = useState(initialFrom),
    [to, setTo] = useState(initialTo),
    [period, setPeriod] = useState("CUSTOM");
  return (
    <>
      <label>
        Period
        <select
          aria-label="Report period"
          value={period}
          onChange={(event) => {
            const value = event.target.value;
            setPeriod(value);
            if (value !== "CUSTOM") {
              const range = reportPeriodBounds(value as ReportPeriod, today);
              setFrom(range.from);
              setTo(range.to);
            }
          }}
        >
          <option value="CUSTOM">Custom</option>
          <option value="TODAY">Today</option>
          <option value="THIS_MONTH">This month</option>
          <option value="LAST_MONTH">Last month</option>
          <option value="FINANCIAL_YEAR">Financial year</option>
        </select>
      </label>
      <label>
        From
        <CalendarDatePicker
          name="from"
          value={from}
          max={to || undefined}
          required
          allowClear={false}
          ariaLabel="From date"
          onChange={(next) => {
            setPeriod("CUSTOM");
            setFrom(next);
          }}
        />
      </label>
      <label>
        To / As of
        <CalendarDatePicker
          name="to"
          value={to}
          min={from || undefined}
          required
          allowClear={false}
          ariaLabel="To date"
          onChange={(next) => {
            setPeriod("CUSTOM");
            setTo(next);
          }}
        />
      </label>
    </>
  );
}
