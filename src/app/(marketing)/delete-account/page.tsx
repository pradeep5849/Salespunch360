import type { Metadata } from "next";
import { PageHero } from "@/components/public/marketing-ui";
import Link from "next/link";
import { AccountDeletionForm } from "@/components/public/account-deletion-form";

export const metadata: Metadata = {
  title: "Request account deletion",
  description: "Request deletion of your SalesPunch360 company account and associated data.",
  alternates: { canonical: "/delete-account" },
};

export default function DeleteAccountPage() {
  return (
    <>
      <PageHero eyebrow="Privacy" title="Request account deletion" copy="SalesPunch360 account and associated data deletion requests." />
      <section className="form-card-public"><AccountDeletionForm /></section>
      <section className="legal">
        <h2>Company creators and primary administrators</h2>
        <p>If you created your company account, you can request its deletion even if you no longer have access to the app.</p>
        <ol>
          <li>Complete the account deletion request form above.</li>
          <li>Provide your company name and registered email address.</li>
          <li>We will contact you to verify your identity and authority, confirm the scope of deletion and explain any applicable retention requirements before processing the request.</li>
        </ol>
        <p>Do not send passwords or one-time verification codes. Submitting a request does not immediately delete any data.</p>
        <h2>Employee and additional administrator accounts</h2>
        <p>These accounts are created and managed by your company. Contact your company creator to request removal of your individual account and associated personal data. Individual users cannot authorize deletion of the entire company workspace. If you cannot reach your company creator or wish to exercise applicable privacy rights, contact SalesPunch360 using the contact form.</p>
        <h2>Data covered by deletion</h2>
        <p>Verified company deletion requests cover the company account, associated user profiles and workspace data, including attendance, location records, uploaded photos and business records, except where retention is required or otherwise legally permitted. Individual account removal does not automatically erase shared company records.</p>
        <h2>Retention</h2>
        <p>Financial, tax, security and dispute-related records may need to be retained for applicable legal or legitimate recordkeeping obligations. We will explain the applicable retention periods and any exceptions when confirming your request. Uninstalling the app does not delete server-side data.</p>
        <p>See our <Link href="/privacy">Privacy Policy</Link> for more information.</p>
        
      </section>
    </>
  );
}
