import { expect, it, vi } from "vitest";

const revalidate = vi.hoisted(() => vi.fn());
vi.mock("next/cache", () => ({ revalidatePath: revalidate }));
vi.mock("@/lib/db", () => ({
  db: { accountSettings: { findUnique: async () => null } },
}));
vi.mock("@/lib/auth/authorization", () => {
  const actor = { id: "actor", companyId: "company", accountRole: "ACCOUNT_ADMIN" };
  return {
    AuthorizationError: class extends Error {},
    requirePermission: async () => actor,
    requirePermissionForMutation: async () => actor,
  };
});
import Page from "./page";

it("A105-F05 returns a specific inline error for an omitted rate or inconsistent split", async () => {
  const page = await Page();
  const missing = new FormData();
  missing.set("name", "Test tax");
  await expect(page.props.addRate(missing)).resolves.toEqual({ saveError: "TAX_CATALOG_INVALID_INPUT" });

  const inconsistent = new FormData();
  for (const [key, value] of Object.entries({ name: "Test GST", rate: "18", cgst: "9", sgst: "8" })) {
    inconsistent.set(key, value);
  }
  await expect(page.props.addGroup(inconsistent)).resolves.toEqual({ saveError: "TAX_GROUP_SPLIT_MUST_MATCH_RATE" });
  expect(revalidate).not.toHaveBeenCalled();
});
