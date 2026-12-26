"use client";

import { useState } from "react";

function changeEmailErrorMessage(code?: string): string {
  switch (code) {
    case "EMAIL_IN_USE":
      return "This email address is already registered with another account.";
    case "SAME_EMAIL":
      return "Enter a different email address from your current email.";
    case "INVALID_EMAIL":
      return "Enter a valid email address.";
    case "INVALID_OR_EXPIRED_CODE":
      return "Verification code is invalid or expired. Please check or request a new code.";
    case "EMAIL_VERIFICATION_REQUIRED":
      return "Verify your current email address before changing your email.";
    case "RATE_LIMITED":
      return "Too many attempts. Please wait a few minutes and try again.";
    case "EMAIL_DELIVERY_UNAVAILABLE":
      return "Unable to send verification email right now. Please try again shortly.";
    case "FORBIDDEN":
    case "UNAUTHORIZED":
      return "You are not authorized to change this email address.";
    default:
      return "Unable to change email address right now. Please try again.";
  }
}

export function ChangeEmailModal({
  currentEmail,
  open,
  onClose,
  onChanged,
}: {
  currentEmail: string;
  open: boolean;
  onClose: () => void;
  onChanged: (newEmail: string) => void;
}) {
  const [newEmail, setNewEmail] = useState("");
  const [codeSent, setCodeSent] = useState(false);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  if (!open) return null;

  const trimmed = newEmail.trim().toLowerCase();
  const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
  const isDifferent = emailValid && trimmed !== currentEmail.trim().toLowerCase();

  async function handleSendCode() {
    if (!emailValid) {
      setError("Enter a valid email address.");
      return;
    }
    if (trimmed === currentEmail.trim().toLowerCase()) {
      setError("Enter a different email address from your current email.");
      return;
    }
    setBusy(true);
    setError("");
    setInfo("");
    try {
      const response = await fetch("/api/account/change-email/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: trimmed }),
      });
      const body: { error?: string; expiresInMinutes?: number } = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(changeEmailErrorMessage(body.error));
      }
      setCodeSent(true);
      setCode("");
      setInfo(`Verification code sent to ${trimmed}. Valid for ${body.expiresInMinutes ?? 15} minutes.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to send verification code.");
    } finally {
      setBusy(false);
    }
  }

  async function handleVerifyCode() {
    if (!codeSent || code.length !== 6) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/account/change-email/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: trimmed, code }),
      });
      const body: { error?: string; contactEmail?: string } = await response.json().catch(() => ({}));
      if (!response.ok || !body.contactEmail) {
        throw new Error(changeEmailErrorMessage(body.error));
      }
      onChanged(body.contactEmail);
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Invalid or expired verification code.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="change-email-title"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 1300,
        background: "rgba(15, 23, 42, 0.55)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 16,
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: 440,
          maxHeight: "90vh",
          overflowY: "auto",
          background: "#fff",
          borderRadius: 12,
          padding: 20,
          boxShadow: "0 20px 44px rgba(15, 23, 42, 0.25)",
          display: "grid",
          gap: 12,
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
          <h3 id="change-email-title" style={{ margin: 0, fontSize: 18 }}>
            Change Email Address
          </h3>
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            aria-label="Close"
            style={{
              background: "transparent",
              border: 0,
              fontSize: 18,
              cursor: "pointer",
              color: "#475569",
              padding: "2px 6px",
            }}
          >
            ×
          </button>
        </div>

        <p style={{ margin: 0, fontSize: 13, color: "#475569" }}>
          Current verified email: <strong>{currentEmail || "Not set"}</strong>
        </p>
        <p style={{ margin: 0, fontSize: 12, color: "#64748b" }}>
          A 6-digit verification code will be sent to your new email address. Once verified, both your login email and company contact email will update together. Your password remains unchanged.
        </p>

        <label className="field" style={{ margin: 0 }}>
          <span>New email address</span>
          <input
            type="email"
            autoComplete="email"
            disabled={busy}
            value={newEmail}
            onChange={(e) => {
              setNewEmail(e.target.value);
              if (codeSent) {
                setCodeSent(false);
                setCode("");
                setInfo("");
              }
              setError("");
            }}
            placeholder="name@company.com"
          />
        </label>

        {!codeSent ? (
          <button
            type="button"
            className="primary-button"
            disabled={busy || !isDifferent}
            onClick={handleSendCode}
          >
            {busy ? "Sending code…" : "Send Verification Code"}
          </button>
        ) : (
          <div style={{ display: "grid", gap: 10 }}>
            <label className="field" style={{ margin: 0 }}>
              <span>6-digit verification code</span>
              <input
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                disabled={busy}
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                placeholder="Enter 6-digit code"
              />
            </label>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button
                type="button"
                className="primary-button"
                disabled={busy || code.length !== 6}
                onClick={handleVerifyCode}
                style={{ flex: 1 }}
              >
                {busy ? "Verifying…" : "Verify & Update Email"}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleSendCode}
                style={{
                  padding: "8px 12px",
                  borderRadius: 8,
                  border: "1px solid #cbd5e1",
                  background: "#fff",
                  color: "#0f172a",
                  cursor: "pointer",
                }}
              >
                Resend Code
              </button>
            </div>
          </div>
        )}

        {info && (
          <p role="status" style={{ margin: 0, fontSize: 13, color: "#15803d" }}>
            {info}
          </p>
        )}
        {error && (
          <p role="alert" style={{ margin: 0, fontSize: 13, color: "#dc2626" }}>
            {error}
          </p>
        )}

        <div style={{ display: "flex", justifyContent: "flex-end" }}>
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            style={{
              padding: "6px 12px",
              borderRadius: 8,
              border: "1px solid #cbd5e1",
              background: "#f8fafc",
              color: "#334155",
              cursor: "pointer",
            }}
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
