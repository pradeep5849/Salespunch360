import { db } from "@/lib/db";
import { lockBillingCompany } from "./company-lock";
import { reconcileCashfreeCancellation } from "./cashfree-cancellation";

export async function cancelPendingOrderInCompany(
  actor: { id: string; companyId: string },
  orderId: string,
) {
  return db.$transaction(
    async (tx) => {
      await lockBillingCompany(tx, actor.companyId);
      // Serializes with the checkout-start marker and activation's existing lock.
      await tx.$queryRaw`SELECT 1::int AS "locked" FROM "billing_orders" WHERE "id"=${orderId}::uuid AND "companyId"=${actor.companyId}::uuid FOR UPDATE`;
      const order = await tx.billingOrder.findFirst({
        where: { id: orderId, companyId: actor.companyId },
      });
      if (!order) throw new Error("NOT_FOUND");
      if (order.status === "CANCELLED") return;
      if (order.status !== "PENDING") throw new Error("ORDER_NOT_PENDING");
      if (
        await tx.paymentTransaction.findFirst({
          where: { orderId, companyId: actor.companyId, status: "CAPTURED" },
          select: { id: true },
        })
      )
        throw new Error("PAYMENT_ALREADY_PAID");
      if (order.providerOrderId) {
        try {
          await reconcileCashfreeCancellation(order);
        } catch (error) {
          if (
            error instanceof Error &&
            ["PAYMENT_ALREADY_PAID", "PAYMENT_ENVIRONMENT_MISMATCH"].includes(
              error.message,
            )
          )
            throw error;
          // Record only allowlisted diagnostic codes, never gateway payloads or credentials.
          const code = error instanceof Error && /^(CASHFREE_REQUEST_FAILED_[1-5]\d{2}|PAYMENT_RECONCILIATION_REQUIRED|CASHFREE_UNAVAILABLE|CASHFREE_CONFIGURATION_INVALID)$/.test(error.message) ? error.message : "UNCLASSIFIED_GATEWAY_FAILURE";
          console.warn("CASHFREE_CANCELLATION_RECONCILE", { code });
          // Includes 404 after an uncertain create/timeout: absence is not finality.
          throw new Error("PAYMENT_RECONCILIATION_REQUIRED");
        }
      }
      const result = await tx.billingOrder.updateMany({
        where: {
          id: order.id,
          companyId: actor.companyId,
          status: "PENDING",
          providerOrderId: order.providerOrderId,
        },
        data: { status: "CANCELLED" },
      });
      if (result.count !== 1) throw new Error("ORDER_NOT_PENDING");
      await tx.billingAuditEvent.create({
        data: {
          companyId: actor.companyId,
          actorUserId: actor.id,
          type: "ORDER_CANCELLED",
          entityId: order.id,
          reason:
            "Explicit cancellation confirmed; unpaid gateway state safely reconciled",
        },
      });
    },
    { maxWait: 10000, timeout: 90000 },
  );
}
