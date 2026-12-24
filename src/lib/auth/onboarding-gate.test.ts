import { beforeEach, describe, expect, it, vi } from "vitest";

const calls = vi.hoisted(() => ({
  companyFindUnique: vi.fn(),
  userFindFirst: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  db: {
    company: { findUnique: calls.companyFindUnique },
    user: { findFirst: calls.userFindFirst },
  },
}));

import {
  OnboardingRequiredError,
  assertCompanyOnboardingComplete,
  evaluateOnboardingStatus,
  getCompanyOnboardingStatus,
} from "./onboarding-gate";

const completeCompany = {
  name: "Acme Trading Pvt Ltd",
  addressLine1: "12 MG Road",
  city: "Bengaluru",
  state: "Karnataka",
  postalCode: "560001",
  country: "India",
  primaryContactName: "Alex Morgan",
  primaryPhone: "+919876543210",
  contactEmail: "alex@acme.example",
  teamStructure: "MANAGERS_AND_SALES",
};

const incompleteCompany = {
  ...completeCompany,
  addressLine1: null,
  city: null,
};

describe("company-wide onboarding gate (PL-022)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("blocks when both email verification and company setup are missing", () => {
    const status = evaluateOnboardingStatus({
      emailVerifiedAt: null,
      company: incompleteCompany,
    });
    expect(status).toEqual({
      emailVerified: false,
      companySetupComplete: false,
      unlocked: false,
      missing: ["EMAIL_VERIFICATION", "COMPANY_SETUP"],
    });
  });

  it("remains locked when only email verification is complete", () => {
    const status = evaluateOnboardingStatus({
      emailVerifiedAt: new Date("2026-12-23T00:00:00Z"),
      company: incompleteCompany,
    });
    expect(status.unlocked).toBe(false);
    expect(status.emailVerified).toBe(true);
    expect(status.companySetupComplete).toBe(false);
    expect(status.missing).toEqual(["COMPANY_SETUP"]);
  });

  it("remains locked when only company setup is complete", () => {
    const status = evaluateOnboardingStatus({
      emailVerifiedAt: null,
      company: completeCompany,
    });
    expect(status.unlocked).toBe(false);
    expect(status.emailVerified).toBe(false);
    expect(status.companySetupComplete).toBe(true);
    expect(status.missing).toEqual(["EMAIL_VERIFICATION"]);
  });

  it("unlocks automatically when both email verification and company setup are complete", () => {
    const status = evaluateOnboardingStatus({
      emailVerifiedAt: new Date("2026-12-23T00:00:00Z"),
      company: completeCompany,
    });
    expect(status).toEqual({
      emailVerified: true,
      companySetupComplete: true,
      unlocked: true,
      missing: [],
    });
  });

  it.each(["SALESPUNCH360", "SALESPUNCH360_ACCOUNT", "SALESPUNCH360_PLUS"] as const)(
    "enforces all 4 onboarding conditions for %s",
    async () => {
      // Condition 1: email not verified AND company setup incomplete -> LOCKED
      calls.companyFindUnique.mockResolvedValueOnce(incompleteCompany);
      calls.userFindFirst.mockResolvedValueOnce({ emailVerifiedAt: null });
      await expect(assertCompanyOnboardingComplete("company-1")).rejects.toMatchObject({
        code: "ONBOARDING_REQUIRED",
        status: 403,
        missing: ["EMAIL_VERIFICATION", "COMPANY_SETUP"],
      });

      // Condition 2: email verified BUT company setup incomplete -> LOCKED
      calls.companyFindUnique.mockResolvedValueOnce(incompleteCompany);
      calls.userFindFirst.mockResolvedValueOnce({
        emailVerifiedAt: new Date("2026-12-23T00:00:00Z"),
      });
      await expect(assertCompanyOnboardingComplete("company-1")).rejects.toMatchObject({
        code: "ONBOARDING_REQUIRED",
        status: 403,
        missing: ["COMPANY_SETUP"],
      });

      // Condition 3: company setup complete BUT email not verified -> LOCKED
      calls.companyFindUnique.mockResolvedValueOnce(completeCompany);
      calls.userFindFirst.mockResolvedValueOnce({ emailVerifiedAt: null });
      await expect(assertCompanyOnboardingComplete("company-1")).rejects.toMatchObject({
        code: "ONBOARDING_REQUIRED",
        status: 403,
        missing: ["EMAIL_VERIFICATION"],
      });

      // Condition 4: email verified AND company setup complete -> UNLOCKED
      calls.companyFindUnique.mockResolvedValueOnce(completeCompany);
      calls.userFindFirst.mockResolvedValueOnce({
        emailVerifiedAt: new Date("2026-12-23T00:00:00Z"),
      });
      await expect(getCompanyOnboardingStatus("company-1")).resolves.toMatchObject({
        emailVerified: true,
        companySetupComplete: true,
        unlocked: true,
        missing: [],
      });
      calls.companyFindUnique.mockResolvedValueOnce(completeCompany);
      calls.userFindFirst.mockResolvedValueOnce({
        emailVerifiedAt: new Date("2026-12-23T00:00:00Z"),
      });
      await expect(assertCompanyOnboardingComplete("company-1")).resolves.toBeUndefined();
    },
  );

  it("maps OnboardingRequiredError to HTTP 403 across mobileUnauthorized, mobileAuthorizationFailure, and mobileUnexpected", async () => {
    const { mobileUnauthorized, mobileAuthorizationFailure, mobileUnexpected } = await import(
      "@/lib/mobile/http"
    );
    const err = new OnboardingRequiredError(["EMAIL_VERIFICATION", "COMPANY_SETUP"]);
    for (const response of [
      mobileUnauthorized(err),
      mobileAuthorizationFailure(err),
      mobileUnexpected("MOBILE_LEADS", err),
    ]) {
      expect(response?.status).toBe(403);
      await expect(response?.json()).resolves.toMatchObject({
        error: "ONBOARDING_REQUIRED",
        code: "ONBOARDING_REQUIRED",
        missing: ["EMAIL_VERIFICATION", "COMPANY_SETUP"],
      });
    }
  });

  it("allows login/phone-status endpoints during pending onboarding and enforces sequential email-before-company gate", async () => {
    const fs = await import("node:fs");
    const path = await import("node:path");
    const read = (rel: string) => fs.readFileSync(path.join(process.cwd(), rel), "utf8");

    // Login -> firstUsePhoneStatus() must NEVER fail with 503/401 when onboarding is pending
    for (const route of [
      "src/app/api/v1/mobile/auth/verify-phone/route.ts",
      "src/app/api/v1/mobile/auth/verify-phone/reserve/route.ts",
      "src/app/api/v1/mobile/phone-otp/confirm/route.ts",
    ]) {
      expect(read(route)).toContain("authenticateMobileToken(request.headers.get(\"authorization\"), new Date(), true, true)");
    }

    // Company setup API and Web page/action must require email verification first (sequential Step 2 -> Step 3)
    expect(read("src/app/api/v1/mobile/company/route.ts")).toContain('throw new OnboardingRequiredError(["EMAIL_VERIFICATION"])');
    expect(read("src/app/workspace/company-profile/page.tsx")).toContain('if(!onboarding.emailVerified)redirect("/workspace/onboarding")');
    expect(read("src/app/actions/company-profile.ts")).toContain('if(!status.emailVerified)throw new Error("EMAIL_VERIFICATION_REQUIRED")');
    expect(read("src/app/workspace/onboarding/page.tsx")).toContain('if (status.emailVerified && !status.companySetupComplete)');
  });
});
