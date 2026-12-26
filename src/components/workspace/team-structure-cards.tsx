"use client";

import { useState } from "react";

type TeamStructureValue = "MANAGERS_AND_SALES" | "SALES_ONLY";

const OPTIONS: {
  value: TeamStructureValue;
  title: string;
  levels: string[];
  description: string;
}[] = [
  {
    value: "MANAGERS_AND_SALES",
    title: "Option A: With Managers",
    levels: ["Admin", "Managers", "Sales Employees"],
    description: "Managers supervise Sales Employees, review reports, and manage assigned territories.",
  },
  {
    value: "SALES_ONLY",
    title: "Option B: Without Managers",
    levels: ["Admin", "Sales Employees"],
    description: "Sales Employees report directly to Admin with a flat team structure.",
  },
];

export function TeamStructureCards({
  name = "teamStructure",
  defaultValue = "MANAGERS_AND_SALES",
  disabled = false,
}: {
  name?: string;
  defaultValue?: TeamStructureValue;
  disabled?: boolean;
}) {
  const [selected, setSelected] = useState<TeamStructureValue>(defaultValue);

  return (
    <div className="field full" role="radiogroup" aria-label="Sales Team Structure">
      <span style={{ fontWeight: 600 }}>Sales Team Structure</span>
      <input type="hidden" name={name} value={selected} />
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
          gap: 12,
          marginTop: 6,
        }}
      >
        {OPTIONS.map((opt) => {
          const isSelected = selected === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              role="radio"
              aria-checked={isSelected}
              disabled={disabled}
              onClick={() => setSelected(opt.value)}
              style={{
                textAlign: "left",
                padding: 14,
                borderRadius: 10,
                border: isSelected ? "2px solid #2563eb" : "1px solid #cbd5e1",
                background: isSelected ? "#eff6ff" : "#fff",
                cursor: disabled ? "not-allowed" : "pointer",
                display: "grid",
                gap: 10,
                alignContent: "start",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                <strong style={{ fontSize: 14, color: "#0f172a" }}>{opt.title}</strong>
                {isSelected && (
                  <span
                    style={{
                      fontSize: 11,
                      fontWeight: 700,
                      color: "#1d4ed8",
                      background: "#dbeafe",
                      padding: "2px 8px",
                      borderRadius: 999,
                      whiteSpace: "nowrap",
                    }}
                  >
                    ✓ Selected
                  </span>
                )}
              </div>

              <div
                aria-label={opt.levels.join(" to ")}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: 2,
                  padding: "8px 10px",
                  borderRadius: 8,
                  background: isSelected ? "#ffffff" : "#f8fafc",
                  border: "1px solid #e2e8f0",
                }}
              >
                {opt.levels.map((level, idx) => (
                  <div key={level} style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
                    <span
                      style={{
                        fontSize: 12,
                        fontWeight: 600,
                        color: "#0f172a",
                        padding: "3px 10px",
                        borderRadius: 6,
                        background: idx === 0 ? "#e0e7ff" : "#f1f5f9",
                      }}
                    >
                      {level}
                    </span>
                    {idx < opt.levels.length - 1 && (
                      <span aria-hidden="true" style={{ fontSize: 12, color: "#64748b", lineHeight: 1.1 }}>
                        │
                      </span>
                    )}
                  </div>
                ))}
              </div>

              <span style={{ fontSize: 12, color: "#475569", lineHeight: 1.4 }}>{opt.description}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
