"use client";

import { useEffect, useRef, useState } from "react";
import {
  filterCountries,
  findCountryByIso,
  normalizePhoneToE164,
  splitPhoneByCountry,
  validatePhoneForCountry,
} from "@/lib/phone/countries";

export function CountryPhoneField({
  name = "phone",
  id,
  value,
  defaultValue = "",
  onChange,
  required = false,
  disabled = false,
  placeholder,
}: {
  name?: string;
  id?: string;
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  required?: boolean;
  disabled?: boolean;
  placeholder?: string;
}) {
  const initial = splitPhoneByCountry(value ?? defaultValue);
  const [countryCode, setCountryCode] = useState(initial.code);
  const [local, setLocal] = useState(initial.local);
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [touched, setTouched] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const controlledLocked = disabled && value !== undefined;
  const lockedParsed = controlledLocked ? splitPhoneByCountry(value) : null;
  const activeCountryCode = lockedParsed ? lockedParsed.code : countryCode;
  const activeLocal = lockedParsed ? lockedParsed.local : local;

  const country = findCountryByIso(activeCountryCode);
  const filtered = filterCountries(search);
  const e164 = normalizePhoneToE164(activeCountryCode, activeLocal);
  const validation = validatePhoneForCountry(activeCountryCode, activeLocal);
  const showError = !disabled && touched && activeLocal.length > 0 && !validation.valid;

  useEffect(() => {
    if (!open) return;
    function handleOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
        setSearch("");
      }
    }
    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        setSearch("");
      }
    }
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  function update(nextCountry: string, nextLocal: string) {
    const cleanDigits = nextLocal.replace(/\D/g, "").slice(0, 15);
    setCountryCode(nextCountry);
    setLocal(cleanDigits);
    const normalized = normalizePhoneToE164(nextCountry, cleanDigits);
    onChange?.(normalized);
  }

  return (
    <div ref={containerRef} style={{ position: "relative", width: "100%", minWidth: 0 }}>
      <div style={{ display: "flex", gap: 6, alignItems: "stretch", minWidth: 0 }}>
        <button
          type="button"
          disabled={disabled}
          aria-label={`Country calling code ${country.name} ${country.dial}`}
          aria-haspopup="listbox"
          aria-expanded={open}
          onClick={() => setOpen((prev) => !prev)}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 4,
            padding: "0 10px",
            minHeight: 42,
            borderRadius: 8,
            border: "1px solid #cbd5e1",
            background: disabled ? "#f8fafc" : "#fff",
            color: disabled ? "#475569" : "#0f172a",
            fontWeight: 600,
            fontSize: 14,
            whiteSpace: "nowrap",
            cursor: disabled ? "not-allowed" : "pointer",
            flex: "0 0 auto",
          }}
        >
          <span aria-hidden="true">{country.flag}</span>
          <span>{country.dial}</span>
          {!disabled && <span aria-hidden="true" style={{ fontSize: 10, color: "#64748b" }}>▼</span>}
        </button>
        <input
          id={id}
          type="tel"
          inputMode="numeric"
          autoComplete="tel-national"
          aria-label="Mobile number"
          aria-invalid={showError || undefined}
          disabled={disabled}
          value={activeLocal}
          onBlur={() => setTouched(true)}
          onChange={(event) => update(activeCountryCode, event.target.value)}
          placeholder={placeholder ?? "Enter mobile number"}
          required={required}
          style={{ minWidth: 0, flex: 1, background: disabled ? "#f8fafc" : undefined }}
        />
        <input type="hidden" name={name} value={value === undefined ? e164 : value} />
      </div>
      {open && (
        <div
          role="dialog"
          aria-label="Select country calling code"
          style={{
            position: "absolute",
            top: "calc(100% + 4px)",
            left: 0,
            zIndex: 1200,
            width: "min(320px, 100%)",
            maxHeight: 280,
            display: "flex",
            flexDirection: "column",
            background: "#fff",
            border: "1px solid #cbd5e1",
            borderRadius: 10,
            boxShadow: "0 12px 28px rgba(15, 23, 42, 0.16)",
            overflow: "hidden",
          }}
        >
          <div style={{ padding: 8, borderBottom: "1px solid #e2e8f0" }}>
            <input
              type="search"
              autoFocus
              aria-label="Search country or dialing code"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search country or code..."
              style={{
                width: "100%",
                padding: "8px 10px",
                borderRadius: 6,
                border: "1px solid #cbd5e1",
                fontSize: 13,
              }}
            />
          </div>
          <ul role="listbox" style={{ listStyle: "none", margin: 0, padding: 4, overflowY: "auto" }}>
            {filtered.length === 0 ? (
              <li style={{ padding: 10, color: "#64748b", fontSize: 13 }}>No matching countries</li>
            ) : (
              filtered.map((item) => {
                const selected = item.code === countryCode;
                return (
                  <li key={item.code}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={selected}
                      onClick={() => {
                        update(item.code, local);
                        setOpen(false);
                        setSearch("");
                      }}
                      style={{
                        width: "100%",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 8,
                        padding: "8px 10px",
                        border: 0,
                        borderRadius: 6,
                        background: selected ? "#eff6ff" : "transparent",
                        color: "#0f172a",
                        fontSize: 13,
                        fontWeight: selected ? 700 : 400,
                        textAlign: "left",
                        cursor: "pointer",
                      }}
                    >
                      <span style={{ display: "inline-flex", alignItems: "center", gap: 8, minWidth: 0 }}>
                        <span aria-hidden="true">{item.flag}</span>
                        <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{item.name}</span>
                      </span>
                      <span style={{ color: "#475569", flex: "0 0 auto" }}>{item.dial}</span>
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        </div>
      )}
      {showError && (
        <span role="alert" style={{ display: "block", marginTop: 4, color: "#dc2626", fontSize: 12 }}>
          {validation.error}
        </span>
      )}
    </div>
  );
}
