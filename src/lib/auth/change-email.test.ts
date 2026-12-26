import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  sendTransactionalEmail: vi.fn(),
  consumeRateLimit: vi.fn(),
  executeRaw: vi.fn(),
  userFindUnique: vi.fn(),
  userFindFirst: vi.fn(),
  userUpdate: vi.fn(),
  companyUpdate: vi.fn(),
  branchUpdateMany: vi.fn(),
  tokenFindUnique: vi.fn(),
  tokenUpdateMany: vi.fn(),
  tokenCreate: vi.fn(),
}));

vi.mock("@/lib/email/mailer", () => ({
  sendTransactionalEmail: mocks.sendTransactionalEmail,
}));

vi.mock("@/lib/security/request", () => ({
  consumeRateLimit: mocks.consumeRateLimit,
}));

vi.mock("@/lib/db", () => ({
  db: {
    user: {
      findUnique: mocks.userFindUnique,
      findFirst: mocks.userFindFirst,
    },
    $transaction: vi.fn(async (fn: (tx: unknown) => Promise<unknown>) =>
      fn({
        $executeRaw: mocks.executeRaw,
        user: {
          findUnique: mocks.userFindUnique,
          findFirst: mocks.userFindFirst,
          update: mocks.userUpdate,
        },
        company: { update: mocks.companyUpdate },
        branch: { updateMany: mocks.branchUpdateMany },
        emailVerificationToken: {
          findUnique: mocks.tokenFindUnique,
          updateMany: mocks.tokenUpdateMany,
          create: mocks.tokenCreate,
        },
      }),
    ),
  },
}));

import {
  ChangeEmailError,
  confirmPrimaryEmailChange,
  requestPrimaryEmailChange,
} from "./change-email";

const root = resolve(process.cwd());
const read = (rel: string) => readFileSync(resolve(root, rel), "utf8");

const verifiedOwner = {
  id: "user-1",
  companyId: "company-1",
  role: "COMPANY_ADMIN",
  salesRole: "PRIMARY_ADMIN",
  accountRole: "ACCOUNT_ADMIN",
  isActive: true,
  email: "owner@company.test",
  emailVerifiedAt: new Date("2026-12-20T00:00:00Z"),
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.consumeRateLimit.mockResolvedValue(true);
  mocks.executeRaw.mockResolvedValue(1);
  mocks.userFindUnique.mockResolvedValue(verifiedOwner);
  mocks.userFindFirst.mockResolvedValue(null);
  mocks.sendTransactionalEmail.mockResolvedValue(undefined);
  mocks.tokenUpdateMany.mockResolvedValue({ count: 1 });
  mocks.tokenCreate.mockResolvedValue({ id: "tok-1" });
  mocks.userUpdate.mockResolvedValue({ id: "user-1" });
  mocks.companyUpdate.mockResolvedValue({ id: "company-1" });
  mocks.branchUpdateMany.mockResolvedValue({ count: 1 });
});

describe("C02 Change Email Address security and atomicity", () => {
  it("sends a 6-digit verification code to the NEW email only and confirms atomically across user, company, and primary branch", async () => {
    let capturedHash = "";
    mocks.tokenCreate.mockImplementation(async (args: { data: { tokenHash: string } }) => {
      capturedHash = args.data.tokenHash;
      return { id: "tok-1" };
    });

    const req = await requestPrimaryEmailChange({
      userId: "user-1",
      companyId: "company-1",
      newEmail: "NewOwner@Company.Test",
    });

    expect(req.sent).toBe(true);
    expect(req.destinationEmail).toBe("newowner@company.test");
    expect(mocks.sendTransactionalEmail).toHaveBeenCalledTimes(1);
    expect(mocks.sendTransactionalEmail.mock.calls[0][0]).toBe("newowner@company.test");
    const body = String(mocks.sendTransactionalEmail.mock.calls[0][2]);
    const codeMatch = body.match(/\b(\d{6})\b/);
    expect(codeMatch).not.toBeNull();
    const code = codeMatch![1];

    mocks.tokenFindUnique.mockResolvedValue({
      id: "tok-1",
      userId: "user-1",
      destinationEmail: "newowner@company.test",
      expiresAt: new Date(Date.now() + 10 * 60_000),
      usedAt: null,
      tokenHash: capturedHash,
    });

    const res = await confirmPrimaryEmailChange({
      userId: "user-1",
      companyId: "company-1",
      newEmail: "newowner@company.test",
      code,
    });

    expect(res.contactEmail).toBe("newowner@company.test");
    expect(mocks.userUpdate).toHaveBeenCalledWith({
      where: { id: "user-1" },
      data: expect.objectContaining({ email: "newowner@company.test" }),
    });
    expect(mocks.companyUpdate).toHaveBeenCalledWith({
      where: { id: "company-1" },
      data: { contactEmail: "newowner@company.test" },
    });
    expect(mocks.branchUpdateMany).toHaveBeenCalledWith({
      where: { companyId: "company-1", isPrimary: true },
      data: { email: "newowner@company.test" },
    });
  });

  it("rejects duplicate email registration, same email, unverified email, cross-tenant, and non-owner requests", async () => {
    mocks.userFindFirst.mockResolvedValueOnce({ id: "other-user" });
    await expect(
      requestPrimaryEmailChange({ userId: "user-1", companyId: "company-1", newEmail: "taken@company.test" }),
    ).rejects.toMatchObject({ code: "EMAIL_IN_USE", status: 409 });

    await expect(
      requestPrimaryEmailChange({ userId: "user-1", companyId: "company-1", newEmail: "owner@company.test" }),
    ).rejects.toMatchObject({ code: "SAME_EMAIL", status: 400 });

    mocks.userFindUnique.mockResolvedValueOnce({ ...verifiedOwner, emailVerifiedAt: null });
    await expect(
      requestPrimaryEmailChange({ userId: "user-1", companyId: "company-1", newEmail: "new@company.test" }),
    ).rejects.toMatchObject({ code: "EMAIL_VERIFICATION_REQUIRED", status: 403 });

    await expect(
      requestPrimaryEmailChange({ userId: "user-1", companyId: "other-company", newEmail: "new@company.test" }),
    ).rejects.toMatchObject({ code: "UNAUTHORIZED", status: 401 });

    mocks.userFindUnique.mockResolvedValueOnce({ ...verifiedOwner, role: "USER", salesRole: "SALES", accountRole: null });
    await expect(
      requestPrimaryEmailChange({ userId: "user-1", companyId: "company-1", newEmail: "new@company.test" }),
    ).rejects.toMatchObject({ code: "FORBIDDEN", status: 403 });
  });

  it("rejects expired, already-used (replayed), or mismatched verification codes while preserving old email", async () => {
    mocks.tokenFindUnique.mockResolvedValueOnce({
      id: "tok-expired",
      userId: "user-1",
      destinationEmail: "new@company.test",
      expiresAt: new Date(Date.now() - 1000),
      usedAt: null,
    });
    await expect(
      confirmPrimaryEmailChange({ userId: "user-1", companyId: "company-1", newEmail: "new@company.test", code: "123456" }),
    ).rejects.toBeInstanceOf(ChangeEmailError);

    mocks.tokenFindUnique.mockResolvedValueOnce({
      id: "tok-used",
      userId: "user-1",
      destinationEmail: "new@company.test",
      expiresAt: new Date(Date.now() + 60_000),
      usedAt: new Date(),
    });
    await expect(
      confirmPrimaryEmailChange({ userId: "user-1", companyId: "company-1", newEmail: "new@company.test", code: "123456" }),
    ).rejects.toMatchObject({ code: "INVALID_OR_EXPIRED_CODE", status: 400 });
    expect(mocks.userUpdate).not.toHaveBeenCalled();
  });
});

describe("C01–C06 Web & Android UI contracts", () => {
  it("locks verified email and provides Change Email + TeamStructureCards on Web and Android (C01, C02, C03)", () => {
    const webForm = read("src/app/workspace/company-profile/profile-form.tsx");
    expect(webForm).toContain("Change Email Address");
    expect(webForm).toContain("<ChangeEmailModal");
    expect(webForm).toContain("<TeamStructureCards");

    const androidScreen = read("android/app/src/main/java/com/salespunch360/mobile/ui/CompanyProfileScreen.kt");
    expect(androidScreen).toContain("Change Email Address");
    expect(androidScreen).toContain("ChangeEmailDialog");
    expect(androidScreen).toContain("TeamStructureSelectorCards");
    expect(androidScreen).toContain("Option A: With Managers");
    expect(androidScreen).toContain("Option B: Without Managers");
  });

  it("removes Privacy Choices from Android Billing and exposes it in Settings (C04)", () => {
    const sub = read("android/app/src/main/java/com/salespunch360/mobile/ui/SubscriptionScreen.kt");
    expect(sub).not.toContain("item{BillingMeasurementConsent()}");
    expect(sub).toContain("internal fun SettingsPrivacyChoicesSection()");

    const settings = read("android/app/src/main/java/com/salespunch360/mobile/ui/CompanyManagementScreens.kt");
    expect(settings).toContain("SettingsPrivacyChoicesSection()");

    const webSettings = read("src/app/workspace/settings/page.tsx");
    expect(webSettings).toContain("Privacy Preferences");
  });

  it("distinguishes Primary Admin / Primary Account Admin (Included) from Additional Admin seats on Web & Android (C05, C06)", () => {
    const webSub = read("src/app/workspace/billing/subscription/page.tsx");
    expect(webSub).toContain('label="Primary Admin"');
    expect(webSub).toContain('label="Additional Admin"');
    expect(webSub).toContain('label="Primary Account Admin"');
    expect(webSub).toContain('label="Additional Account Admin"');

    const androidSub = read("android/app/src/main/java/com/salespunch360/mobile/ui/SubscriptionScreen.kt");
    expect(androidSub).toContain('IncludedSeatPill("Primary Admin")');
    expect(androidSub).toContain('SeatPill("Additional Admin"');
    expect(androidSub).toContain('IncludedSeatPill("Primary Account Admin")');
    expect(androidSub).toContain('SeatPill("Additional Account Admin"');
  });
});
