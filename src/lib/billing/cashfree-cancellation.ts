import { assertCashfreeOrderEnvironment } from "./cashfree-config";
import {
  fetchCashfreeOrder,
  fetchCashfreePayments,
  terminateCashfreeOrder,
} from "./cashfree-client";

type Order = {
  id: string;
  providerOrderId: string | null;
  paymentEnvironment: string | null;
  currency: string;
  totalAmount: { toFixed(n: number): string };
};
function checkedOrder(value: unknown, order: Order) {
  const remote = value as Record<string, unknown> | null;
  if (
    !remote ||
    remote.order_id !== order.id ||
    remote.order_currency !== order.currency ||
    typeof remote.order_amount !== "number" ||
    !Number.isFinite(remote.order_amount) ||
    Math.abs(
      remote.order_amount * 100 - Math.round(remote.order_amount * 100),
    ) > 0.000001 ||
    remote.order_amount.toFixed(2) !== order.totalAmount.toFixed(2)
  )
    throw new Error("PAYMENT_RECONCILIATION_REQUIRED");
  if (remote.order_status === "PAID") throw new Error("PAYMENT_ALREADY_PAID");
  return remote.order_status;
}
function checkedPayments(value: unknown, order: Order) {
  if (!Array.isArray(value)) throw new Error("PAYMENT_RECONCILIATION_REQUIRED");
  for (const payment of value) {
    if (
      !payment ||
      typeof payment !== "object" ||
      (payment.order_id !== undefined && payment.order_id !== order.id)
    )
      throw new Error("PAYMENT_RECONCILIATION_REQUIRED");
    if (payment.payment_status === "SUCCESS")
      throw new Error("PAYMENT_ALREADY_PAID");
    // Pending, unknown and late-authorisation states are never assumed unpaid.
    if (
      ![
        "FAILED",
        "USER_DROPPED",
        "CANCELLED",
        "VOID",
        "NOT_ATTEMPTED",
      ].includes(payment.payment_status)
    )
      throw new Error("PAYMENT_RECONCILIATION_REQUIRED");
  }
}
// Caller holds company + order locks until the final local state update.
export async function reconcileCashfreeCancellation(order: Order) {
  assertCashfreeOrderEnvironment(order);
  if (order.providerOrderId !== order.id || order.currency !== "INR")
    throw new Error("PAYMENT_RECONCILIATION_REQUIRED");
  const state = checkedOrder(await fetchCashfreeOrder(order.id), order);
  checkedPayments(await fetchCashfreePayments(order.id), order);
  if (state === "ACTIVE") await terminateCashfreeOrder(order.id);
  else if (
    !["TERMINATED", "EXPIRED", "TERMINATION_REQUESTED"].includes(String(state))
  )
    throw new Error("PAYMENT_RECONCILIATION_REQUIRED");
  // A PATCH acknowledgement (including TERMINATION_REQUESTED) is not finality.
  let finalState = checkedOrder(await fetchCashfreeOrder(order.id), order);
  checkedPayments(await fetchCashfreePayments(order.id), order);
  // One bounded retry for asynchronous termination, within the transaction timeout.
  if (finalState === "TERMINATION_REQUESTED") {
    await new Promise<void>((resolve) => setTimeout(resolve, 750));
    finalState = checkedOrder(await fetchCashfreeOrder(order.id), order);
    checkedPayments(await fetchCashfreePayments(order.id), order);
  }
  if (finalState === "TERMINATED" || finalState === "EXPIRED") return;
  // Termination may be asynchronous. Never mark an acknowledged request as cancelled.
  if (finalState === "TERMINATION_REQUESTED") {
    console.warn("CASHFREE_CANCELLATION_TERMINATION_PENDING");
  }
  throw new Error("PAYMENT_RECONCILIATION_REQUIRED");
}
