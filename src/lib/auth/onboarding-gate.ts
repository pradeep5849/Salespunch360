import { db } from "@/lib/db";
import { profileComplete } from "@/lib/company/profile";

export type OnboardingMissingStep = "EMAIL_VERIFICATION" | "COMPANY_SETUP";

export interface OnboardingStatus {
  emailVerified: boolean;
  companySetupComplete: boolean;
  unlocked: boolean;
  missing: OnboardingMissingStep[];
}

export class OnboardingRequiredError extends Error {
  readonly code = "ONBOARDING_REQUIRED";
  readonly status = 403;
  readonly missing: OnboardingMissingStep[];

  constructor(missing: OnboardingMissingStep[]) {
    super(
      missing.length === 2
        ? "Complete email verification and company details setup to unlock workspace operations."
        : missing.includes("EMAIL_VERIFICATION")
          ? "Verify your email address to unlock workspace operations."
          : "Complete company details setup to unlock workspace operations.",
    );
    this.name = "OnboardingRequiredError";
    this.missing = missing;
  }
}

export function evaluateOnboardingStatus(input: {
  emailVerifiedAt: Date | null | undefined;
  company: Record<string, unknown> | null | undefined;
}): OnboardingStatus {
  const emailVerified = Boolean(input.emailVerifiedAt);
  const companySetupComplete = Boolean(input.company && profileComplete(input.company));
  const missing: OnboardingMissingStep[] = [];
  if (!emailVerified) missing.push("EMAIL_VERIFICATION");
  if (!companySetupComplete) missing.push("COMPANY_SETUP");
  return {
    emailVerified,
    companySetupComplete,
    unlocked: missing.length === 0,
    missing,
  };
}

/**
 * Evaluates company-wide onboarding readiness across all three editions:
 * SalesPunch360, SalesPunch360 Account, and SalesPunch360 Plus.
 * Business operations stay locked until BOTH email verification and
 * required company details are completed.
 */
export async function getCompanyOnboardingStatus(
  companyId: string,
): Promise<OnboardingStatus> {
  const [company, admin] = await Promise.all([
    db.company.findUnique({
      where: { id: companyId },
      select: {
        name: true,
        addressLine1: true,
        city: true,
        state: true,
        postalCode: true,
        country: true,
        primaryContactName: true,
        primaryPhone: true,
        contactEmail: true,
        teamStructure: true,
      },
    }),
    db.user.findFirst({
      where: {
        companyId,
        OR: [
          { salesRole: "PRIMARY_ADMIN" },
          { role: "COMPANY_ADMIN" },
        ],
      },
      orderBy: { createdAt: "asc" },
      select: { emailVerifiedAt: true },
    }),
  ]);

  return evaluateOnboardingStatus({
    emailVerifiedAt: admin?.emailVerifiedAt ?? null,
    company: company ?? null,
  });
}

export async function assertCompanyOnboardingComplete(
  companyId: string,
): Promise<void> {
  const status = await getCompanyOnboardingStatus(companyId);
  if (!status.unlocked) {
    throw new OnboardingRequiredError(status.missing);
  }
}
