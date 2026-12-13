"use client";
import { useId, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import {
  ACCOUNT_NOTIFICATION_TABS,
  type AccountNotificationTab,
} from "@/lib/account/notification-tabs";
export function NotificationTabs({
  appContent,
  transactionContent,
  hasTransactions,
  initialTab = "APP",
}: {
  appContent: ReactNode;
  transactionContent: ReactNode;
  hasTransactions: boolean;
  initialTab?: AccountNotificationTab;
}) {
  const params = useSearchParams();
  const selected = params
    ? params.get("tab") === "TRANSACTIONS"
      ? "TRANSACTIONS"
      : "APP"
    : initialTab;
  const id = useId();
  const setSelected = (tab: AccountNotificationTab) => {
    const url = new URL(window.location.href);
    if (tab === "TRANSACTIONS") url.searchParams.set("tab", tab);
    else url.searchParams.delete("tab");
    window.history.replaceState(null, "", url);
  };
  return (
    <section className="account-card" aria-label="Account notifications">
      <div
        role="tablist"
        aria-label="Notification categories"
        style={{ display: "flex", borderBottom: "1px solid #cbd5e1" }}
      >
        {ACCOUNT_NOTIFICATION_TABS.map((tab, index) => (
          <button
            key={tab.id}
            id={`${id}-${tab.id}`}
            role="tab"
            type="button"
            aria-selected={selected === tab.id}
            aria-controls={`${id}-panel`}
            tabIndex={selected === tab.id ? 0 : -1}
            onClick={() => setSelected(tab.id)}
            onKeyDown={(event) => {
              const keys = ["ArrowLeft", "ArrowRight", "Home", "End"];
              if (!keys.includes(event.key)) return;
              event.preventDefault();
              const next =
                event.key === "Home"
                  ? 0
                  : event.key === "End"
                    ? 1
                    : (index + 1) % 2;
              setSelected(ACCOUNT_NOTIFICATION_TABS[next].id);
              document
                .getElementById(`${id}-${ACCOUNT_NOTIFICATION_TABS[next].id}`)
                ?.focus();
            }}
            style={{
              flex: 1,
              minHeight: 48,
              padding: 12,
              background: "white",
              color: selected === tab.id ? "#075985" : "#334155",
              fontWeight: selected === tab.id ? 700 : 400,
              border: 0,
              borderBottom:
                selected === tab.id
                  ? "3px solid #075985"
                  : "3px solid transparent",
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>
      <div
        role="tabpanel"
        id={`${id}-panel`}
        aria-labelledby={`${id}-${selected}`}
        tabIndex={0}
        style={{ paddingBlock: 16 }}
      >
        {selected === "APP" ? (
          appContent || <NotificationEmpty />
        ) : hasTransactions ? (
          transactionContent
        ) : (
          <NotificationEmpty />
        )}
      </div>
    </section>
  );
}
function NotificationEmpty() {
  return (
    <div
      style={{ textAlign: "center", padding: "64px 16px", color: "#334155" }}
    >
      <svg
        aria-hidden="true"
        width="64"
        height="64"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
      >
        <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M9 21h6" />
      </svg>
      <h2>No notifications</h2>
      <p>You’re all caught up.</p>
    </div>
  );
}
