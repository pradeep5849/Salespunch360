"use client";

import { useEffect, useState } from "react";
import type { ConfirmationResult } from "firebase/auth";
import { CountryPhoneField } from "@/components/country-phone-field";
import {
  clearFirebasePhoneVerifier,
  confirmFirebasePhoneCode,
  sendFirebasePhoneCode,
} from "@/lib/auth/firebase-web-client";
import { splitPhoneByCountry, validatePhoneForCountry } from "@/lib/phone/countries";

function changeMobileErrorMessage(code?: string): string {
  switch (code) {
    case "PHONE_IN_USE":
      return "This mobile number is already registered with another account.";
    case "SAME_PHONE_NUMBER":
      return "Enter a different mobile number from your current number.";
    case "EMAIL_VERIFICATION_REQUIRED":
      return "Verify your email address before changing your mobile number.";
    case "INVALID_PHONE_NUMBER":
      return "Enter a valid mobile number with country code.";
    case "INVALID_PHONE_PROOF":
    case "PHONE_PROOF_REPLAYED":
      return "OTP verification expired or invalid. Please request a new OTP.";
    case "FORBIDDEN":
    case "UNAUTHORIZED":
      return "You are not authorized to change this mobile number.";
    default:
      return "Unable to change mobile number right now. Please try again.";
  }
}

export function ChangeMobileModal({
  currentPhone,
  open,
  onClose,
  onChanged,
}: {
  currentPhone: string;
  open: boolean;
  onClose: () => void;
  onChanged: (newPhone: string) => void;
}) {
  const [newPhone, setNewPhone] = useState("");
  const [confirmation, setConfirmation] = useState<ConfirmationResult | null>(null);
  const [otp, setOtp] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  useEffect(() => {
    if (!open) clearFirebasePhoneVerifier();
    return () => clearFirebasePhoneVerifier();
  }, [open]);

  if (!open) return null;

  const parsed = splitPhoneByCountry(newPhone);
  const validation = validatePhoneForCountry(parsed.code, parsed.local);
  const isDifferent = Boolean(validation.valid && validation.e164 !== currentPhone.trim());

  async function handleSendOtp() {
    if (!validation.valid) {
      setError(validation.error ?? "Enter a valid mobile number.");
      return;
    }
    if (validation.e164 === currentPhone.trim()) {
      setError("Enter a different mobile number from your current number.");
      return;
    }
    setBusy(true);
    setError("");
    setInfo("");
    try {
      const result = await sendFirebasePhoneCode(validation.e164, "change-mobile-recaptcha");
      setConfirmation(result);
      setOtp("");
      setInfo(`OTP sent to ${validation.e164}.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to send OTP. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function handleVerifyOtp() {
    if (!confirmation || otp.length !== 6) return;
    setBusy(true);
    setError("");
    try {
      const idToken = await confirmFirebasePhoneCode(confirmation, otp);
      const response = await fetch("/api/account/change-mobile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: validation.e164, idToken }),
      });
      const body: { error?: string; primaryPhone?: string } = await response.json().catch(() => ({}));
      if (!response.ok || !body.primaryPhone) {
        throw new Error(changeMobileErrorMessage(body.error));
      }
      clearFirebasePhoneVerifier();
      onChanged(body.primaryPhone);
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Invalid or expired OTP. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="change-mobile-title"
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
          <h3 id="change-mobile-title" style={{ margin: 0, fontSize: 18 }}>
            Change Mobile Number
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
          Current registered mobile number: <strong>{currentPhone || "Not set"}</strong>
        </p>
        <p style={{ margin: 0, fontSize: 12, color: "#64748b" }}>
          An OTP will be sent to your new mobile number only. Your email and password login will not change.
        </p>

        <label className="field" style={{ margin: 0 }}>
          <span>New mobile number</span>
          <CountryPhoneField
            name="newMobilePhone"
            value={newPhone}
            onChange={(val) => {
              setNewPhone(val);
              if (confirmation) {
                clearFirebasePhoneVerifier();
                setConfirmation(null);
                setOtp("");
                setInfo("");
              }
              setError("");
            }}
            disabled={busy}
            placeholder="Enter new mobile number"
          />
        </label>

        <div id="change-mobile-recaptcha" />

        {!confirmation ? (
          <button
            type="button"
            className="primary-button"
            disabled={busy || !isDifferent}
            onClick={handleSendOtp}
          >
            {busy ? "Sending OTP…" : "Send OTP"}
          </button>
        ) : (
          <div style={{ display: "grid", gap: 10 }}>
            <label className="field" style={{ margin: 0 }}>
              <span>6-digit OTP</span>
              <input
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                disabled={busy}
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                placeholder="Enter 6-digit OTP"
              />
            </label>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button
                type="button"
                className="primary-button"
                disabled={busy || otp.length !== 6}
                onClick={handleVerifyOtp}
                style={{ flex: 1 }}
              >
                {busy ? "Verifying…" : "Verify OTP & Update"}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  clearFirebasePhoneVerifier();
                  setConfirmation(null);
                  setOtp("");
                  setInfo("");
                  setError("");
                }}
                style={{
                  padding: "8px 12px",
                  borderRadius: 8,
                  border: "1px solid #cbd5e1",
                  background: "#fff",
                  color: "#0f172a",
                  cursor: "pointer",
                }}
              >
                Resend OTP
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
