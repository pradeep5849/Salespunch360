import { PrismaClient } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({
  client: null as unknown as PrismaClient,
  reconcile: vi.fn(),
  gateway: vi.fn(),
}));
vi.mock("@/lib/db", () => ({
  db: new Proxy(
    {},
    {
      get: (_, key) => {
        const value = m.client[key as keyof PrismaClient];
        return typeof value === "function" ? value.bind(m.client) : value;
      },
    },
  ),
}));
vi.mock("./cashfree-cancellation", () => ({
  reconcileCashfreeCancellation: m.reconcile,
}));
vi.mock("./cashfree-client", () => ({ createCashfreeOrder: m.gateway }));
import { cancelPendingOrderForActor, activateVerifiedPayment } from "./service";
import { startCashfreeCheckout } from "./cashfree-checkout";
const url = process.env.ANALYTICS_INTEGRATION_DATABASE_URL;
function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((r) => {
    resolve = r;
  });
  return { promise, resolve };
}
describe.skipIf(!url)("real database payment/cancellation races", () => {
  beforeAll(() => {
    const parsed = new URL(url!);
    if (parsed.hostname !== "127.0.0.1" || parsed.pathname !== "/analytics_ci")
      throw new Error("ISOLATED_FIXTURE_REQUIRED");
    m.client = new PrismaClient({ datasourceUrl: url });
    vi.stubEnv("CASHFREE_ENV", "production");
    vi.stubEnv("CASHFREE_APP_ID", "fixture");
    vi.stubEnv("CASHFREE_SECRET_KEY", "fixture");
  });
  afterAll(async () => {
    await m.client?.$disconnect();
    vi.unstubAllEnvs();
  });
  async function fixture(started = true) {
    const companyId = randomUUID(),
      id = randomUUID(),
      orderId = randomUUID();
    await m.client.company.create({
      data: { id: companyId, name: "Cancellation fixture", slug: companyId },
    });
    await m.client.user.create({
      data: {
        id,
        companyId,
        name: "Owner",
        email: id + "@example.invalid",
        phone: "9876543210",
        passwordHash: "fixture",
        role: "COMPANY_ADMIN",
        salesRole: "PRIMARY_ADMIN",
        salesAccessActive: true,
      },
    });
    await m.client.billingOrder.create({
      data: {
        id: orderId,
        companyId,
        createdByUserId: id,
        paymentEnvironment: "production",
        status: "PENDING",
        billingPeriod: "YEARLY",
        managerSeats: 1,
        salesSeats: 1,
        managerUnitPrice: 50,
        salesUnitPrice: 50,
        currency: "INR",
        subtotal: 100,
        totalAmount: 100,
        idempotencyKey: orderId,
        providerOrderId: started ? orderId : null,
        createdAt: new Date(Date.now() - 60000),
        expiresAt: new Date(Date.now() + 3600000),
      },
    });
    return { actor: { id, companyId }, orderId };
  }
  it("holds checkout's row update until cancellation commits, then refuses to create a session", async () => {
    const { actor, orderId } = await fixture();
    const entered = deferred(),
      release = deferred();
    m.reconcile.mockImplementationOnce(async () => {
      entered.resolve();
      await release.promise;
    });
    m.gateway.mockReset();
    const cancelling = cancelPendingOrderForActor(actor, orderId);
    await entered.promise;
    const checkout = startCashfreeCheckout(actor, orderId).then(
      () => "STARTED",
      (e) => e.message,
    );
    // Observe a real PostgreSQL lock wait, not just promise scheduling.
    let blocked = false;
    try {
      for (let attempt = 0; attempt < 100; attempt++) {
        const rows = await m.client.$queryRaw<Array<{ blocked: bigint }>>`
          SELECT count(*) AS blocked FROM pg_stat_activity
          WHERE datname = current_database() AND pid <> pg_backend_pid()
            AND wait_event_type = 'Lock' AND query LIKE '%UPDATE%billing_orders%'
        `;
        if (Number(rows[0].blocked) > 0) {
          blocked = true;
          break;
        }
        await new Promise((resolve) => setTimeout(resolve, 20));
      }
    } finally {
      release.resolve();
    }
    await cancelling;
    expect(blocked).toBe(true);
    expect(await checkout).toBe("ORDER_NOT_PAYABLE");
    expect(m.gateway).not.toHaveBeenCalled();
    expect(
      (
        await m.client.billingOrder.findUniqueOrThrow({
          where: { id: orderId },
        })
      ).status,
    ).toBe("CANCELLED");
  });
  it("does not locally cancel when a checkout create is still uncertain", async () => {
    const { actor, orderId } = await fixture(false);
    const entered = deferred(),
      release = deferred();
    m.gateway.mockImplementationOnce(async () => {
      entered.resolve();
      await release.promise;
      return { providerOrderId: orderId, paymentSessionId: "fixture" };
    });
    const checkout = startCashfreeCheckout(actor, orderId);
    await entered.promise;
    m.reconcile.mockRejectedValueOnce(new Error("uncertain-create"));
    await expect(cancelPendingOrderForActor(actor, orderId)).rejects.toThrow(
      "PAYMENT_RECONCILIATION_REQUIRED",
    );
    expect(
      (
        await m.client.billingOrder.findUniqueOrThrow({
          where: { id: orderId },
        })
      ).status,
    ).toBe("PENDING");
    release.resolve();
    await checkout;
  });
  it("rolls back cancellation when a payment wins and permits exactly one idempotent activation", async () => {
    const { actor, orderId } = await fixture();
    const entered = deferred(),
      release = deferred();
    m.reconcile.mockImplementationOnce(async () => {
      entered.resolve();
      await release.promise;
      throw new Error("PAYMENT_ALREADY_PAID");
    });
    const cancelling = cancelPendingOrderForActor(actor, orderId).then(
      () => "CANCELLED",
      (e) => e.message,
    );
    await entered.promise;
    const payment = {
      orderId,
      provider: "CASHFREE",
      providerPaymentId: "cashfree_live_" + Date.now(),
      amount: "100.00",
      currency: "INR" as const,
      capturedAt: new Date(),
    };
    const captures = Promise.all([
      activateVerifiedPayment(payment),
      activateVerifiedPayment(payment),
    ]);
    release.resolve();
    expect(await cancelling).toBe("PAYMENT_ALREADY_PAID");
    await captures;
    expect(
      (
        await m.client.billingOrder.findUniqueOrThrow({
          where: { id: orderId },
        })
      ).status,
    ).toBe("PAID");
    expect(
      await m.client.paymentTransaction.count({ where: { orderId } }),
    ).toBe(1);
    expect(
      await m.client.companySubscription.count({
        where: { sourceOrderId: orderId },
      }),
    ).toBe(1);
    await expect(cancelPendingOrderForActor(actor, orderId)).rejects.toThrow(
      "ORDER_NOT_PENDING",
    );
  });
  it("duplicate cancellation yields one audit and no duplicate effects", async () => {
    const { actor, orderId } = await fixture(false);
    await Promise.all([
      cancelPendingOrderForActor(actor, orderId),
      cancelPendingOrderForActor(actor, orderId),
    ]);
    expect(
      await m.client.billingAuditEvent.count({
        where: {
          companyId: actor.companyId,
          entityId: orderId,
          type: "ORDER_CANCELLED",
        },
      }),
    ).toBe(1);
  });
});
