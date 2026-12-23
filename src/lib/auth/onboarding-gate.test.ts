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
    "enforces OnboardingRequiredError for %s until both requirements pass",
    async (_edition) => {
      calls.companyFindUnique.mockResolvedValueOnce(incompleteCompany);
      calls.userFindFirst.mockResolvedValueOnce({ emailVerifiedAt: null });
      await expect(assertCompanyOnboardingComplete("company-1")).rejects.toThrow(
        OnboardingRequiredError,
      );

      calls.companyFindUnique.mockResolvedValueOnce(completeCompany);
      calls.userFindFirst.mockResolvedValueOnce({ emailVerifiedAt: null });
      await expect(assertCompanyOnboardingComplete("company-1")).rejects.toThrow(
        OnboardingRequiredError,
      );

      calls.companyFindUnique.mockResolvedValueOnce(completeCompany);
      calls.userFindFirst.mockResolvedValueOnce({
        emailVerifiedAt: new Date("2026-12-23T00:00:00Z"),
      });
      await expect(getCompanyOnboardingStatus("company-1")).resolves.toMatchObject({
        unlocked: true,
        missing: [],
      });
    },
  );
});
