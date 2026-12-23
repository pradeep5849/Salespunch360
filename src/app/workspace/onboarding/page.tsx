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

  return (
    <main style={{ maxWidth: 680, margin: "40px auto", padding: "0 20px" }}>
      <h1 style={{ fontSize: 28, fontWeight: 700, marginBottom: 8 }}>
        Complete setup to unlock {company?.name ?? "your workspace"}
      </h1>
      <p style={{ color: "#475569", marginBottom: 24, lineHeight: 1.5 }}>
        Business operations (leads, employees, sales, purchases, expenses,
        inventory, parties, cash, bank, and accounting) remain locked until both
        requirements below are completed.
      </p>

      <section
        style={{
          border: "1px solid #cbd5e1",
          borderRadius: 12,
          padding: 18,
          marginBottom: 16,
          background: status.emailVerified ? "#f0fdf4" : "#fff",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
          <div>
            <h2 style={{ margin: "0 0 4px", fontSize: 17 }}>
              1. Verify email address
            </h2>
            <p style={{ margin: 0, color: "#475569", fontSize: 14 }}>
              {status.emailVerified
                ? "Completed — administrator email is verified."
                : "Click the verification link sent to your registered email address."}
            </p>
          </div>
          <span style={{ fontWeight: 700, color: status.emailVerified ? "#15803d" : "#b45309", whiteSpace: "nowrap" }}>
            {status.emailVerified ? "Done" : "Pending"}
          </span>
        </div>
        {!status.emailVerified && (
          <form action={resendVerificationEmailAction} style={{ marginTop: 12 }}>
            <button type="submit">Resend verification email</button>
          </form>
        )}
      </section>

      <section
        style={{
          border: "1px solid #cbd5e1",
          borderRadius: 12,
          padding: 18,
          marginBottom: 24,
          background: status.companySetupComplete ? "#f0fdf4" : "#fff",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
          <div>
            <h2 style={{ margin: "0 0 4px", fontSize: 17 }}>
              2. Complete company details
            </h2>
            <p style={{ margin: 0, color: "#475569", fontSize: 14 }}>
              {status.companySetupComplete
                ? "Completed — required company address and contact details are saved."
                : "Add your business address, city, state, postal code, country, contact name, phone, and email."}
            </p>
          </div>
          <span style={{ fontWeight: 700, color: status.companySetupComplete ? "#15803d" : "#b45309", whiteSpace: "nowrap" }}>
            {status.companySetupComplete ? "Done" : "Pending"}
          </span>
        </div>
        <div style={{ marginTop: 12 }}>
          <Link href="/workspace/company-profile">
            {status.companySetupComplete ? "Review company details" : "Complete company details →"}
          </Link>
        </div>
      </section>

      <div style={{ display: "flex", gap: 16, alignItems: "center" }}>
        <Link href="/workspace/onboarding">Refresh status</Link>
        <Link href="/sign-out">Sign out</Link>
      </div>
    </main>
  );
}
