"use client";
import { useActionState, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { replaceCompanyLogo, saveCompanyProfile } from "@/app/actions/company-profile";
import { CountryPhoneField } from "@/components/country-phone-field";
import { ChangeEmailModal } from "@/components/workspace/change-email-modal";
import { ChangeMobileModal } from "@/components/workspace/change-mobile-modal";
import { CompanyIdentityLogo } from "@/components/workspace/company-identity-logo";
import { TeamStructureCards } from "@/components/workspace/team-structure-cards";
import type { CompanyProfileDto } from "@/lib/company/profile";
import type { ProductEdition } from "@prisma/client";

type TextProfileField = Exclude<
  keyof CompanyProfileDto,
  "hasLogo" | "logoVersion" | "teamStructure" | "description" | "enabledModules" | "primaryBranch" | "primaryPhone" | "primaryPhoneVerified" | "contactEmail" | "contactEmailVerified" | "alternatePhone"
>;

const beforePhoneFields: [TextProfileField, string, boolean][] = [
  ["name", "Company / business name", true],
  ["addressLine1", "Address line 1", true],
  ["addressLine2", "Address line 2", false],
  ["locality", "Locality", false],
  ["city", "City", true],
  ["state", "State", true],
  ["postalCode", "PIN / postal code", true],
  ["country", "Country", true],
  ["primaryContactName", "Primary contact name", true],
];

const afterPhoneFields: [TextProfileField, string, boolean][] = [
  ["website", "Website", false],
  ["gstin", "GSTIN", false],
  ["pan", "PAN", false],
  ["registrationNumber", "Registration number", false],
];

export function ProfileForm({ profile, edition, editable }: { profile: CompanyProfileDto; edition: ProductEdition; editable: boolean }) {
  const [state, action, pending] = useActionState(saveCompanyProfile, {});
  const [logoState, logoAction, logoPending] = useActionState(replaceCompanyLogo, {});
  const [overriddenPhone, setOverriddenPhone] = useState<string | null>(null);
  const [overriddenEmail, setOverriddenEmail] = useState<string | null>(null);
  const [changeModalOpen, setChangeModalOpen] = useState(false);
  const [changeEmailOpen, setChangeEmailOpen] = useState(false);
  const [phoneNotice, setPhoneNotice] = useState("");
  const [emailNotice, setEmailNotice] = useState("");
  const router = useRouter();
  const returnHref = edition === "SALESPUNCH360_ACCOUNT" ? "/workspace/account" : "/workspace";
  const primaryPhone = overriddenPhone ?? profile.primaryPhone ?? "";
  const primaryPhoneVerified = Boolean(overriddenPhone) || profile.primaryPhoneVerified;
  const contactEmail = overriddenEmail ?? profile.contactEmail ?? "";
  const contactEmailVerified = Boolean(overriddenEmail) || profile.contactEmailVerified;

  useEffect(() => {
    if (!state.success) return;
    const timer = window.setTimeout(() => router.push(returnHref), 700);
    return () => window.clearTimeout(timer);
  }, [state.success, returnHref, router]);

  return (
    <>
      <section className="profile-form">
        <h2 data-branch-ui>Primary Branch</h2>
        <p data-branch-ui>
          <strong>{profile.primaryBranch?.name ?? "Head Office"}</strong> ({profile.primaryBranch?.code ?? "HO"})
        </p>
        {editable && <Link className="primary-button" href="/workspace/branches">Add Branch</Link>}
      </section>

      <section className="profile-form company-logo-settings">
        <h2>Company Logo</h2>
        <div className="company-logo-current">
          <CompanyIdentityLogo name={profile.name || "Company"} hasLogo={profile.hasLogo} version={profile.logoVersion} />
        </div>
        {editable ? (
          <form action={logoAction}>
            <label className="field">
              Replace logo (optional)
              <input name="companyLogo" type="file" accept="image/jpeg,image/png,image/webp" required />
              <small>JPEG, PNG, or WebP. Maximum 5 MB.</small>
            </label>
            {logoState.error && <p className="form-error">{logoState.error}</p>}
            {logoState.success && <p className="form-success">{logoState.success}</p>}
            <button className="primary-button" disabled={logoPending}>
              {logoPending ? "Uploading…" : "Replace Company Logo"}
            </button>
          </form>
        ) : (
          <p className="muted">Only the Primary Admin can replace this logo.</p>
        )}
      </section>

      <form action={action} className="profile-form">
        <fieldset disabled={!editable}>
          <div className="field-grid">
            {beforePhoneFields.map(([name, label, required]) => (
              <label className="field" key={name}>
                {label}
                <input name={name} defaultValue={profile[name] ?? ""} required={required} type="text" />
                {state.fieldErrors?.[name] && <span className="field-error">{state.fieldErrors[name][0]}</span>}
              </label>
            ))}

            <div className="field">
              <span>Primary mobile number</span>
              <CountryPhoneField
                name="primaryPhone"
                value={primaryPhone}
                disabled={true}
                required={true}
              />
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  marginTop: 4,
                  fontSize: 12,
                  flexWrap: "wrap",
                }}
              >
                {primaryPhoneVerified && (
                  <span style={{ color: "#15803d", fontWeight: 600 }}>✓ Verified</span>
                )}
                {primaryPhoneVerified && editable && <span aria-hidden="true" style={{ color: "#94a3b8" }}>|</span>}
                {editable && (
                  <button
                    type="button"
                    onClick={() => {
                      setPhoneNotice("");
                      setChangeModalOpen(true);
                    }}
                    style={{
                      background: "transparent",
                      border: 0,
                      padding: 0,
                      color: "#1d4ed8",
                      fontWeight: 600,
                      fontSize: 12,
                      cursor: "pointer",
                      textDecoration: "underline",
                    }}
                  >
                    Change Mobile Number
                  </button>
                )}
              </div>
              {phoneNotice && <span className="form-success" role="status">{phoneNotice}</span>}
              {state.fieldErrors?.primaryPhone && <span className="field-error">{state.fieldErrors.primaryPhone[0]}</span>}
            </div>

            <div className="field">
              <span>Company contact email</span>
              <input
                type="email"
                value={contactEmail}
                disabled={true}
                aria-label="Company contact email"
                style={{ background: "#f8fafc", color: "#475569", cursor: "not-allowed" }}
              />
              <input type="hidden" name="contactEmail" value={contactEmail} />
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  marginTop: 4,
                  fontSize: 12,
                  flexWrap: "wrap",
                }}
              >
                {contactEmailVerified && (
                  <span style={{ color: "#15803d", fontWeight: 600 }}>✓ Verified</span>
                )}
                {contactEmailVerified && editable && <span aria-hidden="true" style={{ color: "#94a3b8" }}>|</span>}
                {editable && (
                  <button
                    type="button"
                    onClick={() => {
                      setEmailNotice("");
                      setChangeEmailOpen(true);
                    }}
                    style={{
                      background: "transparent",
                      border: 0,
                      padding: 0,
                      color: "#1d4ed8",
                      fontWeight: 600,
                      fontSize: 12,
                      cursor: "pointer",
                      textDecoration: "underline",
                    }}
                  >
                    Change Email Address
                  </button>
                )}
              </div>
              {emailNotice && <span className="form-success" role="status">{emailNotice}</span>}
              {state.fieldErrors?.contactEmail && <span className="field-error">{state.fieldErrors.contactEmail[0]}</span>}
            </div>

            <div className="field">
              <span>Alternate mobile number (optional)</span>
              <CountryPhoneField
                name="alternatePhone"
                defaultValue={profile.alternatePhone ?? ""}
                disabled={!editable}
                placeholder="Enter alternate mobile number"
              />
              {state.fieldErrors?.alternatePhone && <span className="field-error">{state.fieldErrors.alternatePhone[0]}</span>}
            </div>

            {afterPhoneFields.map(([name, label, required]) => (
              <label className="field" key={name}>
                {label}
                <input
                  name={name}
                  defaultValue={profile[name] ?? ""}
                  required={required}
                  type={name === "website" ? "url" : "text"}
                />
                {state.fieldErrors?.[name] && <span className="field-error">{state.fieldErrors[name][0]}</span>}
              </label>
            ))}

            {edition !== "SALESPUNCH360_ACCOUNT" ? (
              <>
                <TeamStructureCards
                  name="teamStructure"
                  defaultValue={profile.teamStructure ?? "MANAGERS_AND_SALES"}
                  disabled={!editable}
                />
                <label className="field full">
                  Company description
                  <textarea name="description" defaultValue={profile.description ?? ""} maxLength={2000} />
                </label>
              </>
            ) : (
              <>
                <input type="hidden" name="teamStructure" value={profile.teamStructure} />
                <input type="hidden" name="description" value={profile.description ?? ""} />
              </>
            )}
          </div>
        </fieldset>
        {state.error && <p className="form-error" role="alert">{state.error}</p>}
        {state.success && <p className="form-success" role="status">Saved successfully. Returning…</p>}
        {editable && (
          <button className="primary-button" disabled={pending}>
            {pending ? "Saving…" : "Save Company Details"}
          </button>
        )}
      </form>

      {changeModalOpen && (
        <ChangeMobileModal
          currentPhone={primaryPhone}
          open={changeModalOpen}
          onClose={() => setChangeModalOpen(false)}
          onChanged={(updatedPhone) => {
            setOverriddenPhone(updatedPhone);
            setPhoneNotice(`Primary mobile number updated and verified (${updatedPhone}).`);
            router.refresh();
          }}
        />
      )}

      {changeEmailOpen && (
        <ChangeEmailModal
          currentEmail={contactEmail}
          open={changeEmailOpen}
          onClose={() => setChangeEmailOpen(false)}
          onChanged={(updatedEmail) => {
            setOverriddenEmail(updatedEmail);
            setEmailNotice(`Email address updated and verified (${updatedEmail}).`);
            router.refresh();
          }}
        />
      )}
    </>
  );
}
