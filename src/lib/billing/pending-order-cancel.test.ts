import { beforeEach, it, expect, vi } from "vitest";
const m = vi.hoisted(() => ({
  user: vi.fn(),
  company: vi.fn(),
  transaction: vi.fn(),
  find: vi.fn(),
  update: vi.fn(),
  audit: vi.fn(),
  permission: vi.fn(),
  raw: vi.fn(),
  payment: vi.fn(),
  reconcile: vi.fn(),
}));
vi.mock("@/lib/auth/authorization", () => ({
  AuthorizationError: class extends Error {},
  requireUser: m.user,
  requireUserForMutation: m.user,
  requireGlobalSuperAdmin: vi.fn(),
  requireGlobalSuperAdminForMutation: vi.fn(),
}));
vi.mock("@/lib/auth/permissions", () => ({ canUsePermission: m.permission }));
vi.mock("@/lib/billing/company-lock", () => ({ lockBillingCompany: vi.fn() }));
vi.mock("@/lib/db", () => ({
  db: { company: { findUnique: m.company }, $transaction: m.transaction },
}));
vi.mock("./cashfree-cancellation", () => ({
  reconcileCashfreeCancellation: m.reconcile,
}));
import { cancelCurrentCompanyPendingOrder } from "./service";
beforeEach(() => {
  vi.clearAllMocks();
  m.permission.mockReturnValue(true);
  m.user.mockResolvedValue({
    id: "owner",
    companyId: "company",
    role: "COMPANY_ADMIN",
    isActive: true,
    salesRole: "PRIMARY_ADMIN",
    salesAccessActive: true,
    accountAccessActive: false,
  });
  m.company.mockResolvedValue({ productEdition: "SALESPUNCH360" });
  m.find.mockResolvedValue({
    id: "order",
    status: "PENDING",
    providerOrderId: null,
  });
  m.update.mockResolvedValue({ count: 1 });
  m.transaction.mockImplementation((work) =>
    work({
      billingOrder: { findFirst: m.find, updateMany: m.update },
      billingAuditEvent: { create: m.audit },
      $queryRaw: m.raw,
      paymentTransaction: { findFirst: m.payment },
    }),
  );
});
it("cancels only the authorized company pending order and records the actor", async () => {
  await cancelCurrentCompanyPendingOrder("order");
  expect(m.find).toHaveBeenCalledWith({
    where: { id: "order", companyId: "company" },
  });
  expect(m.update).toHaveBeenCalledWith({
    where: {
      id: "order",
      companyId: "company",
      status: "PENDING",
      providerOrderId: null,
    },
    data: { status: "CANCELLED" },
  });
  expect(m.audit).toHaveBeenCalledWith({
    data: expect.objectContaining({
      actorUserId: "owner",
      type: "ORDER_CANCELLED",
      entityId: "order",
    }),
  });
});
it("rejects another company order without a write", async () => {
  m.find.mockResolvedValue(null);
  await expect(cancelCurrentCompanyPendingOrder("foreign")).rejects.toThrow(
    "NOT_FOUND",
  );
  expect(m.update).not.toHaveBeenCalled();
});
it("does not cancel a paid order", async () => {
  m.find.mockResolvedValue({ id: "order", status: "PAID" });
  await expect(cancelCurrentCompanyPendingOrder("order")).rejects.toThrow(
    "ORDER_NOT_PENDING",
  );
  expect(m.update).not.toHaveBeenCalled();
});
it("does not audit a lost pending-state race", async () => {
  m.update.mockResolvedValue({ count: 0 });
  await expect(cancelCurrentCompanyPendingOrder("order")).rejects.toThrow(
    "ORDER_NOT_PENDING",
  );
  expect(m.audit).not.toHaveBeenCalled();
});
it("blocks Account-only admins before order lookup", async () => {
  m.permission.mockReturnValue(false);
  m.user.mockResolvedValue({
    id: "admin",
    companyId: "company",
    role: "ACCOUNT_USER",
    accountRole: "ACCOUNT_ADMIN",
    accountAccessActive: true,
    salesAccessActive: false,
    salesRole: null,
  });
  await expect(cancelCurrentCompanyPendingOrder("order")).rejects.toThrow();
  expect(m.find).not.toHaveBeenCalled();
});

it("refuses local cancellation until gateway reconciliation confirms finality", async () => {
  m.reconcile.mockRejectedValueOnce(new Error("uncertain"));
  m.find.mockResolvedValue({
    id: "order",
    status: "PENDING",
    providerOrderId: "order",
  });
  await expect(cancelCurrentCompanyPendingOrder("order")).rejects.toThrow(
    "PAYMENT_RECONCILIATION_REQUIRED",
  );
  expect(m.update).not.toHaveBeenCalled();
  expect(m.audit).not.toHaveBeenCalled();
});

it("reconciles the gateway before cancelling locally", async () => {
  m.find.mockResolvedValue({
    id: "order",
    status: "PENDING",
    providerOrderId: "order",
  });
  m.reconcile.mockResolvedValue(undefined);
  await cancelCurrentCompanyPendingOrder("order");
  expect(m.reconcile).toHaveBeenCalled();
  expect(m.reconcile.mock.invocationCallOrder[0]).toBeLessThan(
    m.update.mock.invocationCallOrder[0],
  );
  expect(m.raw).toHaveBeenCalled();
});
it("does not cancel captured payment despite a stale pending local status", async () => {
  m.payment.mockResolvedValueOnce({ id: "paid" });
  await expect(cancelCurrentCompanyPendingOrder("order")).rejects.toThrow(
    "PAYMENT_ALREADY_PAID",
  );
  expect(m.update).not.toHaveBeenCalled();
});
it("treats repeat cancellation as idempotent without another audit", async () => {
  m.find.mockResolvedValueOnce({ id: "order", status: "CANCELLED" });
  await cancelCurrentCompanyPendingOrder("order");
  expect(m.update).not.toHaveBeenCalled();
  expect(m.audit).not.toHaveBeenCalled();
});
