"use client";

import { createContext, useCallback, useContext, useState, type ReactNode } from "react";

type ToastKind = "success" | "error";
type ToastItem = { id: number; kind: ToastKind; message: string };

type ActionFeedbackContextValue = {
  showSuccess: (message: string) => void;
  showError: (message: string) => void;
};

const ActionFeedbackContext = createContext<ActionFeedbackContextValue>({
  showSuccess: () => {},
  showError: () => {},
});

/**
 * Global Web action feedback toast host (C09).
 * Ensures save/create/update/delete confirmations remain visible even after dialogs close.
 */
export function ActionFeedbackProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const push = useCallback((kind: ToastKind, message: string) => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev.slice(-2), { id, kind, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4500);
  }, []);

  const showSuccess = useCallback((message: string) => push("success", message), [push]);
  const showError = useCallback((message: string) => push("error", message), [push]);

  return (
    <ActionFeedbackContext.Provider value={{ showSuccess, showError }}>
      {children}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          style={{
            position: "fixed",
            right: 16,
            bottom: 16,
            zIndex: 90,
            display: "grid",
            gap: 8,
            maxWidth: 380,
            width: "calc(100vw - 32px)",
          }}
        >
          {toasts.map((toast) => {
            const ok = toast.kind === "success";
            return (
              <div
                key={toast.id}
                role={ok ? "status" : "alert"}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 10,
                  padding: "12px 14px",
                  borderRadius: 12,
                  background: ok ? "#065f46" : "#991b1b",
                  color: "#ffffff",
                  fontSize: "0.9rem",
                  fontWeight: 500,
                  boxShadow: "0 10px 25px rgba(15, 23, 42, 0.2)",
                }}
              >
                <span>{toast.message}</span>
                <button
                  type="button"
                  aria-label="Dismiss notification"
                  onClick={() => setToasts((prev) => prev.filter((t) => t.id !== toast.id))}
                  style={{
                    border: "none",
                    background: "transparent",
                    color: "#ffffff",
                    fontSize: "1rem",
                    cursor: "pointer",
                    padding: "0 4px",
                  }}
                >
                  ×
                </button>
              </div>
            );
          })}
        </div>
      )}
    </ActionFeedbackContext.Provider>
  );
}

export function useActionFeedback() {
  return useContext(ActionFeedbackContext);
}
