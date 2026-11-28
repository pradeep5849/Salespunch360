import { Prisma } from "@prisma/client";
import { beforeEach, afterEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({
  order: vi.fn(),
  payments: vi.fn(),
  terminate: vi.fn(),
}));
vi.mock("./cashfree-client", () => ({
  fetchCashfreeOrder: m.order,
  fetchCashfreePayments: m.payments,
  terminateCashfreeOrder: m.terminate,
}));
import { reconcileCashfreeCancellation } from "./cashfree-cancellation";
const id = "11111111-1111-4111-8111-111111111111";
const local = {
  id,
  providerOrderId: id,
  paymentEnvironment: "production",
  currency: "INR",
  totalAmount: new Prisma.Decimal("100.25"),
};
const remote = (status = "ACTIVE") => ({
  order_id: id,
  order_currency: "INR",
  order_amount: 100.25,
  order_status: status,
});
beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("CASHFREE_ENV", "production");
  vi.stubEnv("CASHFREE_APP_ID", "fixture");
  vi.stubEnv("CASHFREE_SECRET_KEY", "fixture");
  m.order
    .mockResolvedValueOnce(remote())
    .mockResolvedValue(remote("TERMINATED"));
  m.payments.mockResolvedValue([]);
  m.terminate.mockResolvedValue({ order_status: "TERMINATION_REQUESTED" });
});
afterEach(() => vi.unstubAllEnvs());
it.each(["sandbox", "production"])(
  "terminates and independently confirms unpaid %s order",
  async (env) => {
    vi.stubEnv("CASHFREE_ENV", env);
    await reconcileCashfreeCancellation({ ...local, paymentEnvironment: env });
    expect(m.terminate).toHaveBeenCalledWith(id);
    expect(m.order).toHaveBeenCalledTimes(2);
    expect(m.payments).toHaveBeenCalledTimes(2);
  },
);
it.each(["TERMINATED", "EXPIRED"])(
  "reconciles already terminal %s orders without another PATCH",
  async (status) => {
    m.order.mockReset().mockResolvedValue(remote(status));
    await reconcileCashfreeCancellation(local);
    expect(m.terminate).not.toHaveBeenCalled();
  },
);
it("never treats termination acknowledgement as final cancellation", async () => {
  m.order
    .mockReset()
    .mockResolvedValueOnce(remote())
    .mockResolvedValue(remote("TERMINATION_REQUESTED"));
  await expect(reconcileCashfreeCancellation(local)).rejects.toThrow(
    "PAYMENT_RECONCILIATION_REQUIRED",
  );
});
it("rechecks termination requested on an earlier attempt", async () => {
  m.order
    .mockReset()
    .mockResolvedValueOnce(remote("TERMINATION_REQUESTED"))
    .mockResolvedValue(remote("TERMINATED"));
  await reconcileCashfreeCancellation(local);
  expect(m.terminate).not.toHaveBeenCalled();
});
it.each(["PENDING", "ONHOLD", "NEW_UNKNOWN_STATE"])(
  "fails closed for %s attempts before termination",
  async (payment_status) => {
    m.payments.mockResolvedValue([{ payment_status }]);
    await expect(reconcileCashfreeCancellation(local)).rejects.toThrow(
      "PAYMENT_RECONCILIATION_REQUIRED",
    );
    expect(m.terminate).not.toHaveBeenCalled();
  },
);
it("detects a successful attempt even when order still reports active", async () => {
  m.payments.mockResolvedValue([{ payment_status: "SUCCESS" }]);
  await expect(reconcileCashfreeCancellation(local)).rejects.toThrow(
    "PAYMENT_ALREADY_PAID",
  );
  expect(m.terminate).not.toHaveBeenCalled();
});
it("detects payment winning the termination race", async () => {
  m.order
    .mockReset()
    .mockResolvedValueOnce(remote())
    .mockResolvedValue(remote("PAID"));
  await expect(reconcileCashfreeCancellation(local)).rejects.toThrow(
    "PAYMENT_ALREADY_PAID",
  );
});
it("detects an in-flight attempt after terminal order response", async () => {
  m.payments
    .mockResolvedValueOnce([])
    .mockResolvedValue([{ payment_status: "PENDING" }]);
  await expect(reconcileCashfreeCancellation(local)).rejects.toThrow(
    "PAYMENT_RECONCILIATION_REQUIRED",
  );
});
it("detects late success after termination", async () => {
  m.payments
    .mockResolvedValueOnce([])
    .mockResolvedValue([{ payment_status: "SUCCESS" }]);
  await expect(reconcileCashfreeCancellation(local)).rejects.toThrow(
    "PAYMENT_ALREADY_PAID",
  );
});
it.each([
  { order_id: "other" },
  { order_amount: 99 },
  { order_currency: "USD" },
  { order_status: "UNKNOWN" },
])("rejects mismatched gateway snapshot %o", async (patch) => {
  m.order.mockReset().mockResolvedValue({ ...remote(), ...patch });
  await expect(reconcileCashfreeCancellation(local)).rejects.toThrow(
    "PAYMENT_RECONCILIATION_REQUIRED",
  );
  expect(m.terminate).not.toHaveBeenCalled();
});
it("never sends a historical sandbox order to production credentials", async () => {
  await expect(
    reconcileCashfreeCancellation({ ...local, paymentEnvironment: null }),
  ).rejects.toThrow("PAYMENT_ENVIRONMENT_MISMATCH");
  expect(m.order).not.toHaveBeenCalled();
});
it("does not interpret gateway 404 as safely unpaid", async () => {
  m.order
    .mockReset()
    .mockRejectedValue(new Error("CASHFREE_REQUEST_FAILED_404"));
  await expect(reconcileCashfreeCancellation(local)).rejects.toThrow();
  expect(m.terminate).not.toHaveBeenCalled();
});
it("does not interpret timeout as termination", async () => {
  m.terminate.mockRejectedValue(new Error("timeout"));
  await expect(reconcileCashfreeCancellation(local)).rejects.toThrow();
});
it("rejects malformed payment list", async () => {
  m.payments.mockResolvedValue({});
  await expect(reconcileCashfreeCancellation(local)).rejects.toThrow(
    "PAYMENT_RECONCILIATION_REQUIRED",
  );
});
