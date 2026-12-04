"use client";
import { useActionState } from "react";
import { requestAccountDeletion, type DeletionState } from "@/app/actions/account-deletion-request";

export function AccountDeletionForm() {
  const [state, action, pending] = useActionState(requestAccountDeletion, {} as DeletionState);
  if (state.ok) return <div className="card inquiry-success" role="status"><h2>Request received</h2><p>Your deletion request has been received. Our team will contact you after verification.</p>{state.copyFailed ? <p>We could not send your confirmation email, but your request was received.</p> : <p>A confirmation email has been sent to the address you provided.</p>}</div>;
  return <form action={action} className="public-form">
    <label>Registered email address<input name="email" type="email" required maxLength={254} autoComplete="email" /></label>
    <label>Company name<input name="company" required minLength={2} maxLength={120} autoComplete="organization" /></label>
    <label className="full">Reason for deletion (optional)<textarea name="reason" maxLength={2000} /></label>
    <label className="full"><span><input type="checkbox" name="confirm" required /> I confirm that I am the company creator.</span></label>
    <label className="honeypot" aria-hidden="true">Website<input name="website" tabIndex={-1} autoComplete="off" /></label>
    {state.error && <p className="form-error full" role="alert">{state.error}</p>}
    <button className="button full" type="submit" disabled={pending}>{pending ? "Submitting…" : "Submit Deletion Request"}</button>
    <p className="full">Submitting this request will not automatically delete your account or data.</p>
  </form>;
}
