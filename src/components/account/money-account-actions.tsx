"use client";

import { useState } from "react";
import Link from "next/link";
import { ClientMoney } from "./display-preferences";

export type MoneyDirectoryRow = {
  id: string;
  name: string;
  balance: string;
  isActive: boolean;
};

export function MoneyAccountListClient({
  type,
  title,
  rows,
  scopeQuery,
  canEntry,
}: {
  type: "BANK" | "CASH";
  title: string;
  rows: MoneyDirectoryRow[];
  scopeQuery: string;
  canEntry: boolean;
}) {
  const [query, setQuery] = useState("");
  const [popupOpen, setPopupOpen] = useState(false);

  const filtered = rows.filter((row) =>
    row.name.toLowerCase().includes(query.trim().toLowerCase()),
  );

  const actions =
    type === "BANK"
      ? [
          {
            label: "Bank to Cash",
            symbol: "⇄",
            href: `/workspace/account/money/transfers?mode=BANK_TO_CASH&${scopeQuery}`,
          },
          {
            label: "Cash to Bank",
            symbol: "⇆",
            href: `/workspace/account/money/transfers?mode=CASH_TO_BANK&${scopeQuery}`,
          },
          {
            label: "Bank to Bank",
            symbol: "↔",
            href: `/workspace/account/money/transfers?mode=BANK_TO_BANK&${scopeQuery}`,
          },
          {
            label: "Adjust Bank Balance",
            symbol: "±",
            href: `/workspace/account/money/accounts?type=BANK&${scopeQuery}`,
          },
        ]
      : [
          {
            label: "Cash to Bank",
            symbol: "⇄",
            href: `/workspace/account/money/transfers?mode=CASH_TO_BANK&${scopeQuery}`,
          },
          {
            label: "Bank to Cash",
            symbol: "⇆",
            href: `/workspace/account/money/transfers?mode=BANK_TO_CASH&${scopeQuery}`,
          },
          {
            label: "Cash to Cash",
            symbol: "↔",
            href: `/workspace/account/money/transfers?mode=CASH_TO_CASH&${scopeQuery}`,
          },
          {
            label: "Adjust Cash Balance",
            symbol: "±",
            href: `/workspace/account/money/accounts?type=CASH&${scopeQuery}`,
          },
        ];

  return (
    <>
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: 10,
          alignItems: "center",
          margin: "12px 0",
        }}
      >
        <input
          type="search"
          aria-label={`Search ${title.toLowerCase()}`}
          placeholder={`Search ${type === "BANK" ? "bank" : "cash"} accounts`}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          style={{
            flex: "1 1 220px",
            minHeight: 40,
            padding: "8px 12px",
            border: "1px solid #cbd5e1",
            borderRadius: 8,
            background: "#fff",
          }}
        />
        {canEntry && (
          <button
            type="button"
            onClick={() => setPopupOpen(true)}
            style={{
              minHeight: 40,
              padding: "8px 14px",
              borderRadius: 8,
              border: "1px solid #2563eb",
              background: "#2563eb",
              color: "#fff",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Deposit / Withdraw
          </button>
        )}
      </div>

      {filtered.length === 0 ? (
        <p>
          {rows.length === 0
            ? `No ${type === "BANK" ? "bank" : "cash"} accounts have been added.`
            : "No matching accounts found."}
        </p>
      ) : (
        <ul aria-label={`${title} list`}>
          {filtered.map((row) => (
            <li key={row.id}>
              <Link
                href={`/workspace/account/money/accounts/${row.id}?${scopeQuery}`}
              >
                <strong>{row.name}</strong>
              </Link>
              {" · "}
              <ClientMoney value={row.balance} />
              {!row.isActive && <span> · Inactive</span>}
            </li>
          ))}
        </ul>
      )}

      {popupOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${type === "BANK" ? "Bank" : "Cash"} Deposit or Withdraw actions`}
          onClick={() => setPopupOpen(false)}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(15, 23, 42, 0.45)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 16,
            zIndex: 60,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "100%",
              maxWidth: 420,
              background: "#fff",
              borderRadius: 14,
              padding: 18,
              boxShadow: "0 20px 45px rgba(15,23,42,0.22)",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: 14,
              }}
            >
              <strong style={{ fontSize: 16 }}>
                {type === "BANK" ? "Bank" : "Cash"} Deposit / Withdraw
              </strong>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setPopupOpen(false)}
                style={{
                  border: "none",
                  background: "transparent",
                  fontSize: 20,
                  cursor: "pointer",
                  padding: "2px 8px",
                }}
              >
                ×
              </button>
            </div>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: 10,
              }}
            >
              {actions.map((action) => (
                <Link
                  key={action.label}
                  href={action.href}
                  onClick={() => setPopupOpen(false)}
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 6,
                    padding: "16px 10px",
                    border: "1px solid #dce2eb",
                    borderRadius: 10,
                    textDecoration: "none",
                    color: "#172033",
                    textAlign: "center",
                    fontSize: 13,
                    fontWeight: 600,
                    background: "#f8fafc",
                  }}
                >
                  <span style={{ fontSize: 24, color: "#2563eb" }} aria-hidden>
                    {action.symbol}
                  </span>
                  <span>{action.label}</span>
                </Link>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
