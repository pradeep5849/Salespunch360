"use client";

import { useState, type InputHTMLAttributes } from "react";

export type PasswordFieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & {
  errorMessage?: string | null;
};

/**
 * Reusable password input with independent show/hide eye toggle (C08).
 * Hidden by default; never logs or exposes password values.
 */
export function PasswordField({ errorMessage, style, ...rest }: PasswordFieldProps) {
  const [visible, setVisible] = useState(false);

  return (
    <div style={{ display: "grid", gap: 4, width: "100%" }}>
      <div style={{ position: "relative", display: "flex", alignItems: "center", width: "100%" }}>
        <input
          {...rest}
          type={visible ? "text" : "password"}
          style={{
            width: "100%",
            paddingRight: 42,
            ...style,
          }}
        />
        <button
          type="button"
          onClick={() => setVisible((prev) => !prev)}
          disabled={rest.disabled}
          aria-label={visible ? "Hide password" : "Show password"}
          aria-pressed={visible}
          title={visible ? "Hide password" : "Show password"}
          style={{
            position: "absolute",
            right: 8,
            top: "50%",
            transform: "translateY(-50%)",
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            width: 30,
            height: 30,
            padding: 0,
            border: "none",
            background: "transparent",
            color: "#475569",
            cursor: rest.disabled ? "not-allowed" : "pointer",
          }}
        >
          {visible ? (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
              <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
              <line x1="1" y1="1" x2="23" y2="23" />
            </svg>
          ) : (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
              <circle cx="12" cy="12" r="3" />
            </svg>
          )}
        </button>
      </div>
      {errorMessage ? (
        <span role="alert" style={{ color: "#b91c1c", fontSize: "0.82rem", fontWeight: 500 }}>
          {errorMessage}
        </span>
      ) : null}
    </div>
  );
}

/**
 * Reusable Password + Confirm Password pair with independent eye toggles
 * and immediate mismatch indication (C08).
 */
export function PasswordConfirmFields({
  passwordName = "password",
  confirmName = "confirmPassword",
  passwordLabel = "Password",
  confirmLabel = "Confirm password",
  minLength = 12,
  maxLength = 200,
  autoComplete = "new-password",
  required = true,
  disabled = false,
  onValidityChange,
}: {
  passwordName?: string;
  confirmName?: string;
  passwordLabel?: string;
  confirmLabel?: string;
  minLength?: number;
  maxLength?: number;
  autoComplete?: string;
  required?: boolean;
  disabled?: boolean;
  onValidityChange?: (valid: boolean) => void;
}) {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const mismatch = confirm.length > 0 && password !== confirm;

  const update = (nextPwd: string, nextConfirm: string) => {
    setPassword(nextPwd);
    setConfirm(nextConfirm);
    if (onValidityChange) {
      const strong =
        nextPwd.length >= minLength &&
        nextPwd.length <= maxLength &&
        /[a-z]/.test(nextPwd) &&
        /[A-Z]/.test(nextPwd) &&
        /\d/.test(nextPwd);
      onValidityChange(strong && nextPwd === nextConfirm);
    }
  };

  return (
    <>
      <label>
        {passwordLabel}
        <PasswordField
          name={passwordName}
          value={password}
          onChange={(e) => update(e.target.value, confirm)}
          minLength={minLength}
          maxLength={maxLength}
          autoComplete={autoComplete}
          required={required}
          disabled={disabled}
        />
      </label>
      <label>
        {confirmLabel}
        <PasswordField
          name={confirmName}
          value={confirm}
          onChange={(e) => update(password, e.target.value)}
          minLength={minLength}
          maxLength={maxLength}
          autoComplete={autoComplete}
          required={required}
          disabled={disabled}
          errorMessage={mismatch ? "Passwords do not match." : null}
        />
      </label>
    </>
  );
}
