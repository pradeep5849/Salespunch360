import { randomBytes, randomUUID } from "node:crypto";
import { expect, it } from "vitest";
import {
  playReviewCompanies,
  playReviewEmail,
  playReviewAssignment,
} from "./play-review-demo-config";
import { loginSchema } from "@/lib/auth/validation";
import { mobileLoginSchema } from "@/lib/mobile/validation";
import { isMobileEligible } from "@/lib/mobile/auth";
import {
  canUseWebLogin,
  resolveWorkspaceAccess,
} from "@/lib/auth/workspace-policy";
import {
  canUsePermission,
  canUsePermissionForMutation,
  PERMISSIONS,
} from "@/lib/auth/permissions";
import { isPlayReviewPrincipal } from "@/lib/auth/play-review-policy";

const configurations = playReviewCompanies.flatMap((company) =>
  company.roles.map((entry) => ({ company, entry })),
);
it("retains exactly three editions and twenty distinct configured login identities", () => {
  expect(playReviewCompanies.map((company) => company.roles.length)).toEqual([
    6, 4, 10,
  ]);
  expect(
    new Set(
      configurations.map(({ company, entry }) =>
        playReviewEmail(company, entry),
      ),
    ).size,
  ).toBe(20);
});
it.each(configurations)(
  "validates $company.slug / $entry.key and keeps normal role permissions",
  ({ company, entry }) => {
    const password = "Aa9!" + randomBytes(24).toString("base64url"),
      email = playReviewEmail(company, entry);
    expect(loginSchema.safeParse({ email, password }).success).toBe(true);
    expect(
      mobileLoginSchema.safeParse({
        identifier: email,
        password,
        deviceId: randomUUID(),
      }).success,
    ).toBe(true);
    const principal = {
      id: randomUUID(),
      companyId: randomUUID(),
      name: entry.name,
      email,
      isActive: true,
      ...playReviewAssignment(company, entry),
    };
    expect(principal.role).not.toBe("SUPER_ADMIN");
    expect(isMobileEligible(principal, company.edition)).toBe(true);
    const access = resolveWorkspaceAccess(principal, company.edition);
    expect(access.canAccessSales).toBe(
      company.edition !== "SALESPUNCH360_ACCOUNT" && Boolean(entry.salesRole),
    );
    expect(access.canAccessAccount).toBe(
      company.edition !== "SALESPUNCH360" &&
        (entry.salesRole === "PRIMARY_ADMIN" || Boolean(entry.accountRole)),
    );
    expect(access.canSwitchWorkspace).toBe(
      company.edition === "SALESPUNCH360_PLUS" &&
        entry.salesRole === "PRIMARY_ADMIN",
    );
    expect(canUseWebLogin(principal)).toBe(
      !["sales-manager", "sales-employee", "telecaller"].includes(entry.key),
    );
    const ordinary = {
      ...principal,
      id: randomUUID(),
      companyId: randomUUID(),
    };
    for (const permission of PERMISSIONS) {
      expect(canUsePermission(principal, company.edition, permission)).toBe(
        canUsePermission(ordinary, company.edition, permission),
      );
      expect(
        canUsePermissionForMutation(principal, company.edition, permission),
      ).toBe(
        canUsePermissionForMutation(ordinary, company.edition, permission),
      );
    }
    expect(
      isPlayReviewPrincipal(
        principal,
        `${principal.companyId}:${principal.id}`,
      ),
    ).toBe(true);
    expect(
      isPlayReviewPrincipal(
        { ...principal, id: randomUUID() },
        `${principal.companyId}:${principal.id}`,
      ),
    ).toBe(false);
  },
);
