"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

function parseIsoDate(iso?: string | null): { y: number; m: number; d: number } | null {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || m < 1 || m > 12 || d < 1 || d > 31) return null;
  return { y, m: m - 1, d };
}

function formatIsoDate(y: number, m: number, d: number): string {
  return `${String(y).padStart(4, "0")}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

function formatDisplayDate(iso: string): string {
  const p = parseIsoDate(iso);
  if (!p) return "";
  return `${String(p.d).padStart(2, "0")} ${MONTHS[p.m].slice(0, 3)} ${p.y}`;
}

export type CalendarDatePickerProps = {
  name?: string;
  id?: string;
  value?: string;
  defaultValue?: string;
  onChange?: (isoDate: string) => void;
  min?: string;
  max?: string;
  required?: boolean;
  disabled?: boolean;
  readOnly?: boolean;
  placeholder?: string;
  ariaLabel?: string;
  "aria-label"?: string;
  "aria-invalid"?: boolean | "true" | "false";
  "aria-describedby"?: string;
  allowClear?: boolean;
  className?: string;
};

/**
 * Reusable timezone-safe calendar date picker (C07).
 * - Stores and submits ISO date-only strings (YYYY-MM-DD) without timezone shifts.
 * - Calendar icon trigger + easy month/year dropdowns + day grid.
 * - Works in both controlled (value + onChange) and uncontrolled (defaultValue + name) forms.
 */
export function CalendarDatePicker({
  name,
  id,
  value,
  defaultValue = "",
  onChange,
  min,
  max,
  required,
  disabled,
  readOnly,
  placeholder = "Select date",
  ariaLabel,
  "aria-label": ariaLabelProp,
  "aria-invalid": ariaInvalid,
  "aria-describedby": ariaDescribedBy,
  allowClear = true,
  className,
}: CalendarDatePickerProps) {
  const effectiveDisabled = Boolean(disabled || readOnly);
  const resolvedAriaLabel = ariaLabel ?? ariaLabelProp ?? placeholder;
  const autoId = useId();
  const inputId = id ?? autoId;
  const isControlled = value !== undefined;
  const [internal, setInternal] = useState(defaultValue);
  const current = isControlled ? (value ?? "") : internal;
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const today = useMemo(() => {
    const now = new Date();
    return { y: now.getFullYear(), m: now.getMonth(), d: now.getDate() };
  }, []);

  const initialView = parseIsoDate(current) ?? today;
  const [viewYear, setViewYear] = useState(initialView.y);
  const [viewMonth, setViewMonth] = useState(initialView.m);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const commit = (next: string) => {
    if (!isControlled) setInternal(next);
    onChange?.(next);
  };

  const openPicker = () => {
    if (effectiveDisabled) return;
    const base = parseIsoDate(current) ?? today;
    setViewYear(base.y);
    setViewMonth(base.m);
    setOpen((prev) => !prev);
  };

  const firstWeekday = new Date(Date.UTC(viewYear, viewMonth, 1)).getUTCDay();
  const daysInMonth = new Date(Date.UTC(viewYear, viewMonth + 1, 0)).getUTCDate();
  const yearMin = parseIsoDate(min)?.y ?? Math.min(today.y - 80, viewYear - 5);
  const yearMax = parseIsoDate(max)?.y ?? Math.max(today.y + 15, viewYear + 5);
  const years: number[] = [];
  for (let y = yearMax; y >= yearMin; y -= 1) years.push(y);

  const isDisabledDay = (iso: string) => {
    if (min && iso < min) return true;
    if (max && iso > max) return true;
    return false;
  };

  return (
    <div
      ref={containerRef}
      className={className}
      style={{ position: "relative", display: "inline-flex", width: "100%", alignItems: "center" }}
    >
      {name && (
        <input
          type="hidden"
          name={name}
          value={current}
          required={required}
          aria-invalid={ariaInvalid}
        />
      )}
      <button
        id={inputId}
        type="button"
        disabled={effectiveDisabled}
        aria-label={resolvedAriaLabel}
        aria-describedby={ariaDescribedBy}
        aria-expanded={open}
        aria-haspopup="dialog"
        data-invalid={ariaInvalid ? "true" : undefined}
        onClick={openPicker}
        style={{
          width: "100%",
          minHeight: 40,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 8,
          padding: "8px 12px",
          borderRadius: 10,
          border: "1px solid #cbd5e1",
          background: effectiveDisabled ? "#f1f5f9" : "#ffffff",
          color: current ? "#0f172a" : "#64748b",
          fontSize: "0.95rem",
          textAlign: "left",
          cursor: effectiveDisabled ? "not-allowed" : "pointer",
        }}
      >
        <span>{current ? formatDisplayDate(current) : placeholder}</span>
        <span aria-hidden="true" style={{ display: "inline-flex", alignItems: "center", color: "#475569" }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <rect x="3" y="4" width="18" height="18" rx="2" />
            <line x1="16" y1="2" x2="16" y2="6" />
            <line x1="8" y1="2" x2="8" y2="6" />
            <line x1="3" y1="10" x2="21" y2="10" />
          </svg>
        </span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Choose date"
          style={{
            position: "absolute",
            top: "calc(100% + 6px)",
            left: 0,
            zIndex: 60,
            width: 288,
            padding: 12,
            borderRadius: 12,
            background: "#ffffff",
            border: "1px solid #cbd5e1",
            boxShadow: "0 10px 28px rgba(15, 23, 42, 0.14)",
          }}
        >
          <div style={{ display: "flex", gap: 6, alignItems: "center", marginBottom: 10 }}>
            <button
              type="button"
              aria-label="Previous month"
              onClick={() => {
                if (viewMonth === 0) {
                  setViewMonth(11);
                  setViewYear((y) => y - 1);
                } else {
                  setViewMonth((m) => m - 1);
                }
              }}
              style={{ padding: "4px 8px", borderRadius: 6, border: "1px solid #cbd5e1", background: "#f8fafc", cursor: "pointer" }}
            >
              ‹
            </button>
            <select
              aria-label="Select month"
              value={viewMonth}
              onChange={(e) => setViewMonth(Number(e.target.value))}
              style={{ flex: 1, padding: "4px 6px", borderRadius: 6, border: "1px solid #cbd5e1", fontSize: "0.85rem" }}
            >
              {MONTHS.map((label, idx) => (
                <option key={label} value={idx}>{label}</option>
              ))}
            </select>
            <select
              aria-label="Select year"
              value={viewYear}
              onChange={(e) => setViewYear(Number(e.target.value))}
              style={{ width: 78, padding: "4px 6px", borderRadius: 6, border: "1px solid #cbd5e1", fontSize: "0.85rem" }}
            >
              {years.map((y) => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
            <button
              type="button"
              aria-label="Next month"
              onClick={() => {
                if (viewMonth === 11) {
                  setViewMonth(0);
                  setViewYear((y) => y + 1);
                } else {
                  setViewMonth((m) => m + 1);
                }
              }}
              style={{ padding: "4px 8px", borderRadius: 6, border: "1px solid #cbd5e1", background: "#f8fafc", cursor: "pointer" }}
            >
              ›
            </button>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 2, textAlign: "center", fontSize: "0.75rem", color: "#64748b", marginBottom: 4 }}>
            {WEEKDAYS.map((w) => (
              <span key={w} style={{ padding: "2px 0", fontWeight: 600 }}>{w}</span>
            ))}
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 2 }}>
            {Array.from({ length: firstWeekday }).map((_, i) => (
              <span key={`empty-${i}`} />
            ))}
            {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((day) => {
              const iso = formatIsoDate(viewYear, viewMonth, day);
              const selected = iso === current;
              const blocked = isDisabledDay(iso);
              return (
                <button
                  key={iso}
                  type="button"
                  disabled={blocked}
                  onClick={() => {
                    commit(iso);
                    setOpen(false);
                  }}
                  style={{
                    padding: "6px 0",
                    borderRadius: 6,
                    border: "none",
                    background: selected ? "#2563eb" : "transparent",
                    color: blocked ? "#cbd5e1" : selected ? "#ffffff" : "#0f172a",
                    fontWeight: selected ? 700 : 500,
                    fontSize: "0.84rem",
                    cursor: blocked ? "not-allowed" : "pointer",
                  }}
                >
                  {day}
                </button>
              );
            })}
          </div>

          <div style={{ display: "flex", justifyContent: "space-between", marginTop: 10, paddingTop: 8, borderTop: "1px solid #e2e8f0" }}>
            <button
              type="button"
              onClick={() => {
                const iso = formatIsoDate(today.y, today.m, today.d);
                if (!isDisabledDay(iso)) {
                  commit(iso);
                  setOpen(false);
                }
              }}
              style={{ border: "none", background: "transparent", color: "#2563eb", fontWeight: 600, fontSize: "0.82rem", cursor: "pointer" }}
            >
              Today
            </button>
            <div style={{ display: "flex", gap: 10 }}>
              {allowClear && !required && current && (
                <button
                  type="button"
                  onClick={() => {
                    commit("");
                    setOpen(false);
                  }}
                  style={{ border: "none", background: "transparent", color: "#dc2626", fontWeight: 600, fontSize: "0.82rem", cursor: "pointer" }}
                >
                  Clear
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                style={{ border: "none", background: "transparent", color: "#475569", fontWeight: 600, fontSize: "0.82rem", cursor: "pointer" }}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
