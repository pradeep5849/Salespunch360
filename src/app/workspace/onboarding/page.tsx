import { ConfirmedActionForm } from "@/components/ui/confirmed-action-form";
import { SaveSubmitButton } from "@/components/account/save-feedback";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireTenantUser } from "@/lib/auth/authorization";
import { getCompanyOnboardingStatus } from "@/lib/auth/onboarding-gate";
import { db } from "@/lib/db";
import { resendVerificationEmailAction } from "./resend-email-action";

export const dynamic = "force-dynamic";

export default async function OnboardingPage() {
  const user = await requireTenantUser();
  const [status, company] = await Promise.all([
    getCompanyOnboardingStatus(user.companyId),
    db.company.findUnique({
      where: { id: user.companyId },
      select: { name: true, productEdition: true },
    }),
  ]);

  if (status.unlocked) {
    redirect(
      company?.productEdition === "SALESPUNCH360_ACCOUNT"
        ? "/workspace/account/dashboard"
        : "/workspace",
    );
  }

  // Step 3: Email is verified, proceed sequentially to Company Setup only.
  if (status.emailVerified && !status.companySetupComplete) {
    redirect("/workspace/company-profile");
  }

  // Step 2: Email is NOT verified — show ONLY email verification (no company setup link).
  return (
    <main style={{ maxWidth: 640, margin: "40px auto", padding: "0 20px" }}>
      <h1 style={{ fontSize: 28, fontWeight: 700, marginBottom: 8 }}>
        Verify your email address
      </h1>
      <p style={{ color: "#475569", marginBottom: 24, lineHeight: 1.5 }}>
        Before setting up {company?.name ?? "your company"} or accessing any
        business operations, please verify your administrator email address.
      </p>

      <section
        style={{
          border: "1px solid #cbd5e1",
          borderRadius: 12,
          padding: 20,
          marginBottom: 20,
          background: "#fff",
        }}
      >
        <p style={{ margin: "0 0 14px", color: "#334155", fontSize: 15, lineHeight: 1.5 }}>
          Click the verification link sent to your registered email address.
          Once verified, check your status to continue to company setup.
        </p>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center" }}>
          <ConfirmedActionForm action={resendVerificationEmailAction} successMessage="Verification email sent">
            <SaveSubmitButton pendingLabel="Working…">Resend Verification Email</SaveSubmitButton>
          </ConfirmedActionForm>
          <Link href="/workspace/onboarding">Check Verification Status</Link>
        </div>
      </section>

      <Link href="/sign-out">Sign out</Link>
    </main>
  );
}
