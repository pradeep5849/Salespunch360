import Link from "next/link";
import { redirect } from "next/navigation";
import { billingOrderForCurrentCompany } from "@/lib/billing/service";
import { cancelPendingOrderAction } from "@/app/actions/billing";
import { cancellationMessages } from "@/lib/billing/cancellation-feedback";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ order?: string; error?: string }>;
}) {
  const query = await searchParams;
  if (!query.order) redirect("/workspace/billing/history");
  const order = await billingOrderForCurrentCompany(query.order);
  return (
    <main className="billing-content">
      <section className="billing-card">
        <h1>Cancel unpaid order</h1>
        <p>
          Order {order.id} · {order.currency} {order.totalAmount.toFixed(2)} ·{" "}
          {order.status}
        </p>
        {query.error && (
          <p role="alert">
            {cancellationMessages[query.error] ??
              cancellationMessages.CANCELLATION_UNAVAILABLE}
          </p>
        )}
        {order.status === "PENDING" && order.canCancel ? (
          <>
            <p>
              We will check the existing payment attempts and terminate an
              eligible unpaid Cashfree order. Cancellation completes only after
              safe reconciliation. A captured or unresolved payment cannot be
              cancelled here.
            </p>
            <form action={cancelPendingOrderAction}>
              <input type="hidden" name="orderId" value={order.id} />
              <label>
                <input
                  type="checkbox"
                  name="confirmCancellation"
                  value="yes"
                  required
                />{" "}
                I confirm cancellation of this unpaid order. Do not pay against
                it after cancellation.
              </label>
              <button type="submit">Confirm cancellation</button>
            </form>
          </>
        ) : (
          <p>
            {order.status === "CANCELLED"
              ? "This order has been cancelled."
              : "This order cannot be cancelled."}
          </p>
        )}
        <Link href="/workspace/billing/history">
          Keep order / Back to Payment History
        </Link>
      </section>
    </main>
  );
}
