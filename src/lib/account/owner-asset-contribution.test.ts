import { describe, expect, it, vi } from "vitest";
vi.mock("@/lib/auth/permissions", () => ({
  canUsePermission: (
    actor: { permissions?: string[] },
    _product: string,
    permission: string,
  ) => Boolean(actor.permissions?.includes(permission)),
}));
import { postOwnerAssetContributionForActor } from "./owner-asset-contribution";

const BRANCH_ID = "11111111-1111-4111-8111-111111111111";
const OWNER_ID = "22222222-2222-4222-8222-222222222222";
const REQ_KEY = "33333333-3333-4333-8333-333333333333";

const baseActor = {
  id: "user-1",
  companyId: "company-1",
  branchAccessScope: "ALL_BRANCHES",
  branchIds: [BRANCH_ID],
  permissions: ["ACCOUNT_JOURNAL_POST", "ACCOUNT_MASTER_WRITE"],
} as unknown as Parameters<typeof postOwnerAssetContributionForActor>[0];

describe("postOwnerAssetContributionForActor guards", () => {
  it("rejects without ACCOUNT_MASTER_WRITE permission", async () => {
    const actor = {
      ...baseActor,
      permissions: ["ACCOUNT_JOURNAL_POST"],
    } as unknown as Parameters<typeof postOwnerAssetContributionForActor>[0];
    await expect(
      postOwnerAssetContributionForActor(actor, {
        idempotencyKey: REQ_KEY,
        branchId: BRANCH_ID,
        ownerFinancialAccountId: OWNER_ID,
        name: "Delivery Van",
        agreedValue: "500000.00",
        contributionDate: "2026-12-20",
      }),
    ).rejects.toThrow();
  });

  it("rejects non-positive agreedValue", async () => {
    await expect(
      postOwnerAssetContributionForActor(baseActor, {
        idempotencyKey: REQ_KEY,
        branchId: BRANCH_ID,
        ownerFinancialAccountId: OWNER_ID,
        name: "Delivery Van",
        agreedValue: "0",
        contributionDate: "2026-12-20",
      }),
    ).rejects.toThrow("INVALID_AMOUNT");
  });

  it("rejects unauthorized branch under SELECTED_BRANCHES scope", async () => {
    const actor = {
      ...baseActor,
      branchAccessScope: "SELECTED_BRANCHES",
      branchIds: ["99999999-9999-4999-8999-999999999999"],
    } as unknown as Parameters<typeof postOwnerAssetContributionForActor>[0];
    await expect(
      postOwnerAssetContributionForActor(actor, {
        idempotencyKey: REQ_KEY,
        branchId: BRANCH_ID,
        ownerFinancialAccountId: OWNER_ID,
        name: "Delivery Van",
        agreedValue: "500000.00",
        contributionDate: "2026-12-20",
      }),
    ).rejects.toThrow();
  });
});
