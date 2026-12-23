/* eslint-disable @next/next/no-img-element */
"use client";

import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import { register, type RegistrationState } from "@/app/actions/register";
import { sendFirebasePhoneCode, confirmFirebasePhoneCode } from "@/lib/auth/firebase-web-client";
import type { ConfirmationResult } from "firebase/auth";
import { CountryPhoneField } from "@/components/country-phone-field";
import { EDITION_OPTIONS, EDITION_SUMMARIES } from "@/lib/product/edition-summary";

const initialState: RegistrationState = {};
function FieldError({ errors, name }: { errors?: string[]; name: string }) {
  return errors?.length ? (
    <span id={`${name}-error`} className="field-error" role="alert">
      {errors[0]}
    </span>
  ) : null;
}
function PasswordIcon({ visible }: { visible: boolean }) {
  return visible ? (
    <svg aria-hidden="true" viewBox="0 0 24 24">
      <path d="M3 3l18 18M10.6 10.7a2 2 0 002.7 2.7M9.9 4.2A10.8 10.8 0 0112 4c5.5 0 9 5 9 5a16.8 16.8 0 01-2.1 2.5M6.2 6.2C4.2 7.5 3 9 3 9s3.5 5 9 5c1 0 2-.2 2.8-.5" />
    </svg>
  ) : (
    <svg aria-hidden="true" viewBox="0 0 24 24">
      <path d="M3 12s3.5-5 9-5 9 5 9 5-3.5 5-9 5-9-5-9-5z" />
      <circle cx="12" cy="12" r="2.5" />
    </svg>
  );
}

export function RegistrationForm({
  phoneVerificationEnabled,
  initialProduct = "SALESPUNCH360",
}: {
  phoneVerificationEnabled: boolean;
  initialProduct?:
    "SALESPUNCH360" | "SALESPUNCH360_ACCOUNT" | "SALESPUNCH360_PLUS";
}) {
  const [state, formAction, pending] = useActionState(register, initialState);
  const [password, setPassword] = useState("");
  const [adminPhone, setAdminPhone] = useState("");
  const [verifiedPhone, setVerifiedPhone] = useState("");
  const [firebasePhoneToken, setFirebasePhoneToken] = useState("");
  const [phoneConfirmation, setPhoneConfirmation] = useState<ConfirmationResult | null>(null);
  const [smsCode, setSmsCode] = useState("");
  const [phoneBusy, setPhoneBusy] = useState(false);
  const [phoneError, setPhoneError] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [logoPreview, setLogoPreview] = useState<string>();
  useEffect(
    () => () => {
      if (logoPreview) URL.revokeObjectURL(logoPreview);
    },
    [logoPreview],
  );
  const [productEdition, setProductEdition] = useState<
    "SALESPUNCH360" | "SALESPUNCH360_ACCOUNT" | "SALESPUNCH360_PLUS"
  >(initialProduct ?? "SALESPUNCH360");
  const confirmationEntered = confirmation.length > 0;
  const passwordsMatch = confirmationEntered && password === confirmation;
  const attrs = (name: string) => ({
    "aria-invalid": Boolean(state.fieldErrors?.[name]?.length),
    "aria-describedby": state.fieldErrors?.[name]?.length
      ? `${name}-error`
      : undefined,
  });
  return (
    <form
      onReset={(event) => event.preventDefault()}
      action={formAction}
      className="registration-form"
    >
      <input type="hidden" name="productEdition" value={productEdition} />
      {phoneVerificationEnabled && (
        <input type="hidden" name="firebasePhoneToken" value={verifiedPhone === adminPhone ? firebasePhoneToken : ""} />
      )}
      <div className="form-section">
        <div className="section-heading">
          <span>1</span>
          <div>
            <h2>Choose product</h2>
            <p>Select the workspace edition for your business.</p>
          </div>
        </div>
        <div
          className="product-grid"
          role="radiogroup"
          aria-label="Product edition"
          aria-required="true"
          {...attrs("productEdition")}
        >
          {EDITION_OPTIONS.map((option) => {
            const selected = productEdition === option.value;
            return (
              <button
                key={option.value}
                className={selected ? "product-card selected" : "product-card"}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => setProductEdition(option.value)}
              >
                <strong>{option.title}</strong>
                <span>{option.subtitle}</span>
              </button>
            );
          })}
        </div>
        {(() => {
          const active = EDITION_SUMMARIES[productEdition];
          return (
            <div
              className="edition-explanation"
              aria-live="polite"
              style={{
                marginTop: 12,
                padding: "12px 14px",
                borderRadius: 10,
                border: "1px solid #bfdbfe",
                background: "#f8fafc",
                fontSize: 13,
                lineHeight: 1.45,
                color: "#1e293b",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 4 }}>
                <strong>{active.title} — {active.subtitle}</strong>
                <span style={{ fontSize: 11, fontWeight: 600, color: "#1d4ed8", background: "#dbeafe", padding: "2px 8px", borderRadius: 999 }}>
                  {active.badge}
                </span>
              </div>
              <p style={{ margin: "0 0 6px", color: "#475569" }}>{active.summary}</p>
              <ul style={{ margin: 0, paddingLeft: 18, display: "grid", gap: 2 }}>
                {active.features.map((feature) => (
                  <li key={feature}>{feature}</li>
                ))}
              </ul>
            </div>
          );
        })()}
        <FieldError
          name="productEdition"
          errors={state.fieldErrors?.productEdition}
        />
      </div>
      <div className="form-section">
        <div className="section-heading">
          <span>2</span>
          <div>
            <h2>Company information</h2>
            <p>Identify your team workspace.</p>
          </div>
        </div>
        <div className="field-grid">
          <div className="field full">
            <label htmlFor="companyName">Company name</label>
            <input
              id="companyName"
              name="companyName"
              {...attrs("companyName")}
              required
              maxLength={120}
              autoComplete="organization"
              placeholder="Acme Sales"
            />
            <FieldError
              name="companyName"
              {...attrs("companyName")}
              errors={state.fieldErrors?.companyName}
            />
          </div>
        </div>
      </div>
      <div className="form-section">
        <div className="section-heading">
          <span>3</span>
          <div>
            <h2>Administrator information</h2>
            <p>
              This account will manage your company. Business, branch, and
              module details are completed after email verification.
            </p>
          </div>
        </div>
        <div className="field-grid">
          <div className="field full">
            <label htmlFor="companyLogo">Company Logo (optional)</label>
            <input
              id="companyLogo"
              name="companyLogo"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(event) => {
                const file = event.target.files?.[0];
                setLogoPreview(file ? URL.createObjectURL(file) : undefined);
              }}
            />
            <small>JPEG, PNG, or WebP. Maximum 5 MB.</small>
            {logoPreview && (
              <img
                className="company-logo-preview"
                src={logoPreview}
                alt="Company logo preview"
              />
            )}
          </div>
          <div className="field full">
            <label htmlFor="adminName">Full name</label>
            <input
              id="adminName"
              name="adminName"
              {...attrs("adminName")}
              required
              maxLength={120}
              autoComplete="name"
              placeholder="Alex Morgan"
            />
            <FieldError
              name="adminName"
              {...attrs("adminName")}
              errors={state.fieldErrors?.adminName}
            />
          </div>
          <div className="field full">
            <label htmlFor="adminEmail">Email address</label>
            <input
              id="adminEmail"
              name="adminEmail"
              {...attrs("adminEmail")}
              type="email"
              required
              autoComplete="email"
              placeholder="alex@company.com"
            />
            <FieldError
              name="adminEmail"
              {...attrs("adminEmail")}
              errors={state.fieldErrors?.adminEmail}
            />
          </div>
          {phoneVerificationEnabled && (
            <div className="field full">
              <label htmlFor="adminPhone">Mobile number</label>
              <div className="password-field">
                <CountryPhoneField id="adminPhone" name="adminPhone" value={adminPhone} required onChange={(phone) => {
                  setAdminPhone(phone);
                  setVerifiedPhone("");
                  setFirebasePhoneToken("");
                  setPhoneConfirmation(null);
                  setSmsCode("");
                  setPhoneError("");
                }} />
                <button type="button" disabled={phoneBusy || !/^\+[1-9]\d{1,14}$/.test(adminPhone) || verifiedPhone === adminPhone} onClick={async () => {
                  setPhoneBusy(true);
                  setPhoneError("");
                  try {
                    const response = await fetch("/api/auth/phone-otp/reserve", {
                      method: "POST",
                      headers: { "content-type": "application/json" },
                      body: JSON.stringify({ phone: adminPhone }),
                    });
                    if (!response.ok) {
                      const body: { error?: string; retryAfterSeconds?: number } = await response.json().catch(() => ({}));
                      throw new Error(
                        response.status === 429
                          ? (body.retryAfterSeconds ? `Please wait ${body.retryAfterSeconds}s before requesting another OTP.` : "Too many OTP requests. Please try again later.")
                          : "Unable to send OTP. Please try again.",
                      );
                    }
                    setPhoneConfirmation(await sendFirebasePhoneCode(adminPhone, "registration-recaptcha"));
                  } catch (error) {
                    setPhoneError(error instanceof Error ? error.message : "SMS could not be sent.");
                  } finally {
                    setPhoneBusy(false);
                  }
                }}>
                  {phoneBusy ? "Please wait…" : "Send OTP"}
                </button>
              </div>
              <small id="adminPhone-help">Select your country code (India +91 by default), then enter your mobile number. SMS availability depends on supported destinations.</small>
              <div id="registration-recaptcha" />
              {phoneConfirmation && verifiedPhone !== adminPhone && (
                <div className="password-field">
                  <input aria-label="SMS verification code" inputMode="numeric" autoComplete="one-time-code" value={smsCode} onChange={(event) => setSmsCode(event.target.value.replace(/\D/g, "").slice(0, 6))} maxLength={6} placeholder="6-digit OTP" />
                  <button type="button" disabled={phoneBusy || smsCode.length !== 6} onClick={async () => {
                    setPhoneBusy(true);
                    setPhoneError("");
                    try {
                      const token = await confirmFirebasePhoneCode(phoneConfirmation, smsCode);
                      setFirebasePhoneToken(token);
                      setVerifiedPhone(adminPhone);
                      setPhoneConfirmation(null);
                    } catch {
                      setPhoneError("Invalid or expired OTP. Please check the code.");
                    } finally {
                      setPhoneBusy(false);
                    }
                  }}>Verify OTP</button>
                </div>
              )}
              {verifiedPhone === adminPhone && firebasePhoneToken && <small role="status">Mobile number verified.</small>}
              {phoneError && <span className="field-error" role="alert">{phoneError}</span>}
            </div>
          )}
          <div className="field">
            <label htmlFor="adminPassword">Password</label>
            <div className="password-field">
              <input
                id="adminPassword"
                name="adminPassword"
                {...attrs("adminPassword")}
                type={showPassword ? "text" : "password"}
                required
                minLength={12}
                maxLength={200}
                autoComplete="new-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
              <button
                type="button"
                aria-label={showPassword ? "Hide password" : "Show password"}
                aria-pressed={showPassword}
                onClick={() => setShowPassword((value) => !value)}
              >
                <PasswordIcon visible={showPassword} />
              </button>
            </div>
            <FieldError
              name="adminPassword"
              {...attrs("adminPassword")}
              errors={state.fieldErrors?.adminPassword}
            />
          </div>
          <div className="field">
            <label htmlFor="confirmPassword">Confirm password</label>
            <div className="password-field">
              <input
                id="confirmPassword"
                name="confirmPassword"
                {...attrs("confirmPassword")}
                type={showConfirmation ? "text" : "password"}
                required
                minLength={12}
                maxLength={200}
                autoComplete="new-password"
                value={confirmation}
                onChange={(event) => setConfirmation(event.target.value)}
              />
              <button
                type="button"
                aria-label={
                  showConfirmation
                    ? "Hide confirmed password"
                    : "Show confirmed password"
                }
                aria-pressed={showConfirmation}
                onClick={() => setShowConfirmation((value) => !value)}
              >
                <PasswordIcon visible={showConfirmation} />
              </button>
            </div>
            {confirmationEntered && (
              <span
                className={passwordsMatch ? "password-match" : "field-error"}
                role="status"
              >
                {passwordsMatch
                  ? "✓ Passwords match"
                  : "Passwords do not match"}
              </span>
            )}
            <FieldError
              name="confirmPassword"
              {...attrs("confirmPassword")}
              errors={state.fieldErrors?.confirmPassword}
            />
          </div>
        </div>
      </div>
      <div className="form-section consent-section">
        <label className="terms-consent">
          <input
            type="checkbox"
            name="legalConsent"
            {...attrs("legalConsent")}
            value="accepted"
            required
          />{" "}
          <span>
            I agree to the{" "}
            <Link href="/terms" target="_blank">
              Terms of Service
            </Link>{" "}
            and acknowledge the{" "}
            <Link href="/privacy" target="_blank">
              Privacy Policy
            </Link>
            .
          </span>
        </label>
        <FieldError
          name="legalConsent"
          {...attrs("legalConsent")}
          errors={state.fieldErrors?.legalConsent}
        />
      </div>
      <div className="honeypot" aria-hidden="true">
        <label htmlFor="website">Website</label>
        <input id="website" name="website" tabIndex={-1} autoComplete="off" />
      </div>
      {state.error && (
        <p className="form-error" role="alert">
          {state.error}
        </p>
      )}
      <button className="register-button" type="submit" disabled={pending || (phoneVerificationEnabled && (!firebasePhoneToken || verifiedPhone !== adminPhone))}>
        {pending ? "Creating workspace…" : "Start my free trial"}
      </button>
      <p className="terms">Your acceptance is required before registration.</p>
      <section className="form-section" aria-label="Upcoming products">
        <h2>Coming Soon</h2>
        <div className="product-grid">
          <div className="product-card" aria-disabled="true"><strong>SalesPunch360 Account</strong><span>Accounts & Business Management — Coming Soon</span></div>
          <div className="product-card" aria-disabled="true"><strong>SalesPunch360 Plus</strong><span>Sales + Accounts — Coming Soon</span></div>
        </div>
      </section>
    </form>
  );
}
