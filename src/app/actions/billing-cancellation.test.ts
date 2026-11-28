import { beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({
  cancel: vi.fn(),
  guard: vi.fn(),
  refresh: vi.fn(),
  redirect: vi.fn((url: string) => {
    throw new Error("REDIRECT:" + url);
  }),
}));
vi.mock("@/lib/security/request", () => ({ mutationGuard: m.guard }));
vi.mock("@/lib/billing/service", () => ({
  cancelCurrentCompanyPendingOrder: m.cancel,
  changePrice: vi.fn(),
  createAccountPackageOrder: vi.fn(),
  manualOverride: vi.fn(),
}));
vi.mock("next/cache", () => ({ revalidatePath: m.refresh }));
vi.mock("next/navigation", () => ({ redirect: m.redirect }));
vi.mock("@/lib/billing/diagnostics", () => ({ logBillingFailure: vi.fn() }));
import { cancelPendingOrderAction } from "./billing";
function form(confirmed = true) {
  const f = new FormData();
  f.set("orderId", "order");
  if (confirmed) f.set("confirmCancellation", "yes");
  return f;
}
beforeEach(() => {
  vi.clearAllMocks();
  m.cancel.mockResolvedValue(undefined);
  m.guard.mockResolvedValue(undefined);
});
it("returns successful cancellation to Payment History, never pending checkout", async () => {
  await expect(cancelPendingOrderAction(form())).rejects.toThrow(
    "REDIRECT:/workspace/billing/history",
  );
  expect(m.cancel).toHaveBeenCalledWith("order");
  expect(m.refresh).toHaveBeenCalledWith("/workspace/billing/history");
});
it("requires explicit confirmation before cancellation", async () => {
  await expect(cancelPendingOrderAction(form(false))).rejects.toThrow(
    "CONFIRMATION_REQUIRED",
  );
  expect(m.cancel).not.toHaveBeenCalled();
});
it.each([
  "PAYMENT_ALREADY_PAID",
  "PAYMENT_RECONCILIATION_REQUIRED",
  "PAYMENT_ENVIRONMENT_MISMATCH",
])("keeps %s on the cancellation-only screen", async (code) => {
  m.cancel.mockRejectedValueOnce(new Error(code));
  await expect(cancelPendingOrderAction(form())).rejects.toThrow(
    `/workspace/billing/cancel?order=order&error=${code}`,
  );
});
it("denied mutation never calls cancellation", async () => {
  m.guard.mockRejectedValueOnce(new Error("UNTRUSTED_ORIGIN"));
  await expect(cancelPendingOrderAction(form())).rejects.toThrow(
    "CANCELLATION_UNAVAILABLE",
  );
  expect(m.cancel).not.toHaveBeenCalled();
});
