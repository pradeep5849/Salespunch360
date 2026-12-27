import { ConfirmedActionForm } from "@/components/ui/confirmed-action-form";
import { SaveSubmitButton } from "@/components/account/save-feedback";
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
      <section className="billing-card" style={{maxWidth:480,margin:"16px auto",display:"grid",gap:16,padding:20}}>
        <h1 style={{fontSize:"1.5rem",margin:0}}>Cancel unpaid order</h1>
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
            <ConfirmedActionForm action={cancelPendingOrderAction} style={{display:"grid",gap:16}} successMessage="Order cancelled">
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
              <SaveSubmitButton pendingLabel="Working…" style={{background:"#b91c1c",color:"#fff",border:0,borderRadius:8,padding:"12px 16px",fontWeight:600,minHeight:44}}>Confirm cancellation</SaveSubmitButton>
            </ConfirmedActionForm>
          </>
        ) : (
          <p>
            {order.status === "CANCELLED"
              ? "This order has been cancelled."
              : "This order cannot be cancelled."}
          </p>
        )}
        <Link href="/workspace/billing/history" style={{textAlign:"center",padding:12,border:"1px solid currentColor",borderRadius:8}}>
          Keep order / Back to Payment History
        </Link>
      </section>
    </main>
  );
}
