import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  verifyFirebasePhoneProof: vi.fn(),
  executeRaw: vi.fn(),
  userFindUnique: vi.fn(),
  userFindFirst: vi.fn(),
  userUpdate: vi.fn(),
  companyUpdate: vi.fn(),
  branchUpdateMany: vi.fn(),
}));

vi.mock("@/lib/auth/firebase-phone-verification", () => ({
  verifyFirebasePhoneProof: mocks.verifyFirebasePhoneProof,
}));

vi.mock("@/lib/db", () => ({
  db: {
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
      }),
    ),
  },
}));

import {
  ChangeMobileError,
  changeVerifiedPrimaryMobile,
  resetChangeMobileReplayCache,
  validateInternationalPhone,
} from "./change-mobile";

const root = resolve(process.cwd());
const read = (rel: string) => readFileSync(resolve(root, rel), "utf8");

const verifiedOwner = {
  id: "user-1",
  companyId: "company-1",
  role: "COMPANY_ADMIN",
  salesRole: "PRIMARY_ADMIN",
  accountRole: "ACCOUNT_ADMIN",
  isActive: true,
  emailVerifiedAt: new Date("2026-12-20T00:00:00Z"),
  phone: "+919876543210",
  phoneVerifiedAt: new Date("2026-12-20T00:00:00Z"),
  firebasePhoneUid: "fb-uid-old",
};

beforeEach(() => {
  vi.clearAllMocks();
  resetChangeMobileReplayCache();
  mocks.executeRaw.mockResolvedValue(1);
  mocks.userFindUnique.mockImplementation(async (args: { where: { id?: string; firebasePhoneUid?: string } }) => {
    if (args.where.id === "user-1") return verifiedOwner;
    return null;
  });
  mocks.userFindFirst.mockResolvedValue(null);
  mocks.userUpdate.mockResolvedValue({ id: "user-1" });
  mocks.companyUpdate.mockResolvedValue({ id: "company-1" });
  mocks.branchUpdateMany.mockResolvedValue({ count: 1 });
  mocks.verifyFirebasePhoneProof.mockResolvedValue({
    firebaseUid: "fb-uid-new",
    phoneNumber: "+919123456789",
    verifiedAt: new Date("2026-12-25T10:00:00Z"),
    authTime: Math.floor(Date.parse("2026-12-25T10:00:00Z") / 1000),
  });
});

describe("PL-022 changeVerifiedPrimaryMobile security and atomicity", () => {
  it.each(["SALESPUNCH360", "SALESPUNCH360_ACCOUNT", "SALESPUNCH360_PLUS"] as const)(
    "atomically updates user, company, and primary branch phone for %s after new-number OTP verification",
    async (edition) => {
      const ownerForEdition = {
        ...verifiedOwner,
        accountRole: edition === "SALESPUNCH360" ? null : "ACCOUNT_ADMIN",
      };
      mocks.userFindUnique.mockImplementation(async (args: { where: { id?: string } }) =>
        args.where.id === "user-1" ? ownerForEdition : null,
      );

      const res = await changeVerifiedPrimaryMobile({
        userId: "user-1",
        companyId: "company-1",
        newPhone: "+919123456789",
        idToken: `fresh-firebase-token-${edition}`,
      });

      expect(res.primaryPhone).toBe("+919123456789");
      expect(mocks.verifyFirebasePhoneProof).toHaveBeenCalledWith(`fresh-firebase-token-${edition}`, "+919123456789");
      expect(mocks.userUpdate).toHaveBeenCalledWith({
        where: { id: "user-1" },
        data: expect.objectContaining({
          phone: "+919123456789",
          firebasePhoneUid: "fb-uid-new",
        }),
      });
      // Email and passwordHash must never be touched.
      const userUpdateData = mocks.userUpdate.mock.calls[0][0].data as Record<string, unknown>;
      expect(userUpdateData).not.toHaveProperty("email");
      expect(userUpdateData).not.toHaveProperty("passwordHash");
      expect(mocks.companyUpdate).toHaveBeenCalledWith({
        where: { id: "company-1" },
        data: { primaryPhone: "+919123456789" },
      });
      expect(mocks.branchUpdateMany).toHaveBeenCalledWith({
        where: { companyId: "company-1", isPrimary: true },
        data: { phone: "+919123456789" },
      });
    },
  );

  it("validates international E.164 format and country-specific lengths", () => {
    expect(validateInternationalPhone("+919876543210")).toBe("+919876543210");
    expect(validateInternationalPhone("+14155550100")).toBe("+14155550100");
    expect(validateInternationalPhone("+971501234567")).toBe("+971501234567");
    expect(() => validateInternationalPhone("9876543210")).toThrow(ChangeMobileError);
    expect(() => validateInternationalPhone("+9112345")).toThrow(ChangeMobileError);
  });

  it("rejects failed or mismatched Firebase OTP proofs without touching existing numbers", async () => {
    mocks.verifyFirebasePhoneProof.mockRejectedValue(new Error("INVALID_PHONE_PROOF"));
    await expect(
      changeVerifiedPrimaryMobile({
        userId: "user-1",
        companyId: "company-1",
        newPhone: "+919123456789",
        idToken: "bad-token",
      }),
    ).rejects.toMatchObject({ code: "INVALID_PHONE_PROOF", status: 400 });
    expect(mocks.userUpdate).not.toHaveBeenCalled();
    expect(mocks.companyUpdate).not.toHaveBeenCalled();
  });

  it("prevents OTP proof replay (exact token replay and stale authTime)", async () => {
    await changeVerifiedPrimaryMobile({
      userId: "user-1",
      companyId: "company-1",
      newPhone: "+919123456789",
      idToken: "one-time-token",
    });

    await expect(
      changeVerifiedPrimaryMobile({
        userId: "user-1",
        companyId: "company-1",
        newPhone: "+919123456789",
        idToken: "one-time-token",
      }),
    ).rejects.toMatchObject({ code: "PHONE_PROOF_REPLAYED", status: 409 });

    // Stale authTime older than last phoneVerifiedAt
    mocks.verifyFirebasePhoneProof.mockResolvedValueOnce({
      firebaseUid: "fb-uid-stale",
      phoneNumber: "+919123456788",
      verifiedAt: new Date("2026-12-25T10:00:00Z"),
      authTime: Math.floor(Date.parse("2026-12-19T00:00:00Z") / 1000),
    });
    await expect(
      changeVerifiedPrimaryMobile({
        userId: "user-1",
        companyId: "company-1",
        newPhone: "+919123456788",
        idToken: "stale-token",
      }),
    ).rejects.toMatchObject({ code: "PHONE_PROOF_REPLAYED", status: 409 });
  });

  it("requires verified email address before allowing mobile number change", async () => {
    mocks.userFindUnique.mockImplementation(async (args: { where: { id?: string } }) =>
      args.where.id === "user-1" ? { ...verifiedOwner, emailVerifiedAt: null } : null,
    );
    await expect(
      changeVerifiedPrimaryMobile({
        userId: "user-1",
        companyId: "company-1",
        newPhone: "+919123456789",
        idToken: "valid-token",
      }),
    ).rejects.toMatchObject({ code: "EMAIL_VERIFICATION_REQUIRED", status: 403 });
    expect(mocks.userUpdate).not.toHaveBeenCalled();
  });

  it("enforces tenant isolation and owner role authorization", async () => {
    // Cross-tenant attempt
    await expect(
      changeVerifiedPrimaryMobile({
        userId: "user-1",
        companyId: "company-other",
        newPhone: "+919123456789",
        idToken: "valid-token",
      }),
    ).rejects.toMatchObject({ code: "UNAUTHORIZED", status: 401 });

    // Non-owner sales rep attempt
    mocks.userFindUnique.mockImplementation(async (args: { where: { id?: string } }) =>
      args.where.id === "user-1"
        ? { ...verifiedOwner, role: "USER", salesRole: "SALES", accountRole: null }
        : null,
    );
    await expect(
      changeVerifiedPrimaryMobile({
        userId: "user-1",
        companyId: "company-1",
        newPhone: "+919123456789",
        idToken: "valid-token-2",
      }),
    ).rejects.toMatchObject({ code: "FORBIDDEN", status: 403 });
  });

  it("enforces uniqueness on mobile number and Firebase UID", async () => {
    mocks.userFindFirst.mockResolvedValueOnce({ id: "other-user" });
    await expect(
      changeVerifiedPrimaryMobile({
        userId: "user-1",
        companyId: "company-1",
        newPhone: "+919123456789",
        idToken: "unique-token-1",
      }),
    ).rejects.toMatchObject({ code: "PHONE_IN_USE", status: 409 });

    mocks.userFindUnique.mockImplementation(async (args: { where: { id?: string; firebasePhoneUid?: string } }) => {
      if (args.where.id === "user-1") return verifiedOwner;
      if (args.where.firebasePhoneUid === "fb-uid-new") return { id: "other-user" };
      return null;
    });
    await expect(
      changeVerifiedPrimaryMobile({
        userId: "user-1",
        companyId: "company-1",
        newPhone: "+919123456789",
        idToken: "unique-token-2",
      }),
    ).rejects.toMatchObject({ code: "PHONE_IN_USE", status: 409 });
  });

  it("rejects changing to the same already-verified mobile number", async () => {
    mocks.verifyFirebasePhoneProof.mockResolvedValueOnce({
      firebaseUid: "fb-uid-old",
      phoneNumber: "+919876543210",
      verifiedAt: new Date("2026-12-25T10:00:00Z"),
      authTime: Math.floor(Date.parse("2026-12-25T10:00:00Z") / 1000),
    });
    await expect(
      changeVerifiedPrimaryMobile({
        userId: "user-1",
        companyId: "company-1",
        newPhone: "+919876543210",
        idToken: "same-phone-token",
      }),
    ).rejects.toMatchObject({ code: "SAME_PHONE_NUMBER", status: 400 });
  });
});

describe("PL-022 Web and Android UI contracts for locked primary mobile & Change Mobile Number", () => {
  it("locks primary mobile, displays Verified indicator + Change Mobile Number, and keeps alternate phone editable on Web", () => {
    const form = read("src/app/workspace/company-profile/profile-form.tsx");
    expect(form).toContain('name="primaryPhone"');
    expect(form).toContain("disabled={true}");
    expect(form).toContain("✓ Verified");
    expect(form).toContain("Change Mobile Number");
    expect(form).toContain('name="alternatePhone"');
    expect(form).toContain("<ChangeMobileModal");

    const modal = read("src/components/workspace/change-mobile-modal.tsx");
    expect(modal).toContain("/api/account/change-mobile");
    expect(modal).toContain("sendFirebasePhoneCode");
    expect(modal).toContain("Resend OTP");
    expect(modal).toContain("Your email and password login will not change.");
  });

  it("locks primary mobile, displays Verified indicator + Change Mobile Number, and keeps alternate phone editable on Android", () => {
    const screen = read("android/app/src/main/java/com/salespunch360/mobile/ui/CompanyProfileScreen.kt");
    expect(screen).toContain("enabled = false");
    expect(screen).toContain("editable = false");
    expect(screen).toContain("✓ Verified");
    expect(screen).toContain("Change Mobile Number");
    expect(screen).toContain("ChangeMobileDialog");
    expect(screen).toContain("RegistrationPhoneOtp");
    expect(screen).toContain('label = "Alternate phone (optional)"');

    const client = read("android/app/src/main/java/com/salespunch360/mobile/data/CompanyProfileClient.kt");
    expect(client).toContain("val primaryPhoneVerified: Boolean = false");
    expect(client).toContain("api/v1/mobile/auth/change-mobile");
  });
});
