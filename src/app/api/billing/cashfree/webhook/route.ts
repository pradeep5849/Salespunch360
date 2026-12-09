import { randomUUID } from "node:crypto";
import { db } from "@/lib/db";
import { cashfreeWebhookRejection } from "@/lib/billing/cashfree-client";
import { cashfreeAvailable } from "@/lib/billing/cashfree-config";
import { verifyCashfreePayment } from "@/lib/billing/cashfree-verification";
import { activateVerifiedPayment } from "@/lib/billing/service";
import { logEvent } from "@/lib/logging";
import { z } from "zod";

const eventSchema = z.object({
  type: z.string().min(1).max(100),
  data: z.object({
    // Cashfree's 2023-08-01 examples use IDs such as order_OFR_2.
    // Only our UUID orders can proceed to subscription activation below.
    order: z.object({ order_id: z.string().regex(/^[A-Za-z0-9_-]{3,45}$/) }),
    payment: z.unknown().optional(),
  }),
});
const MAX_WEBHOOK_BYTES = 64 * 1024;

async function readWebhookBody(request: Request): Promise<string | null> {
  if (Number(request.headers.get("content-length")) > MAX_WEBHOOK_BYTES)
    return null;
  const reader = request.body?.getReader();
  if (!reader) return "";

  const decoder = new TextDecoder();
  let bytes = 0;
  let raw = "";
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return raw + decoder.decode();
      bytes += value.byteLength;
      if (bytes > MAX_WEBHOOK_BYTES) {
        void reader.cancel().catch(() => {});
        return null;
      }
      raw += decoder.decode(value, { stream: true });
    }
  } finally {
    reader.releaseLock();
  }
}

export async function POST(request: Request) {
  const correlationId = randomUUID();
  const started = Date.now();
  function reply(status: number, code: string) {
    logEvent(status >= 500 ? "error" : status >= 400 ? "warn" : "info", {
      category: "CASHFREE_WEBHOOK",
      correlationId,
      code,
      durationMs: Date.now() - started,
    });
    return Response.json(
      { code, requestId: correlationId },
      {
        status,
        headers: { "Cache-Control": "no-store", "X-Request-ID": correlationId },
      },
    );
  }
  if (!cashfreeAvailable()) return reply(503, "CONFIGURATION_UNAVAILABLE");
  try {
    const raw = await readWebhookBody(request);
    if (raw === null) return reply(413, "PAYLOAD_TOO_LARGE");
    const timestamp = request.headers.get("x-webhook-timestamp") ?? "";
    const signature = request.headers.get("x-webhook-signature") ?? "";
    // Dashboard probes and unknown orders never bypass HMAC or replay checks.
    const rejection = cashfreeWebhookRejection(raw, timestamp, signature);
    if (rejection) return reply(401, rejection);
    let body: unknown;
    try {
      body = JSON.parse(raw);
    } catch {
      return reply(400, "INVALID_JSON");
    }
    // A signed dashboard connectivity probe does not contain payment fields.
    if (body && typeof body === "object" && !Array.isArray(body)) {
      const probe = body as {
        type?: unknown;
        data?: { order?: { order_id?: unknown } };
      };
      if (!probe.type || !probe.data?.order?.order_id)
        return reply(200, "WEBHOOK_ENDPOINT_VERIFIED");
    }
    const event = eventSchema.safeParse(body);
    if (!event.success) return reply(400, "INVALID_EVENT");
    if (event.data.type !== "PAYMENT_SUCCESS_WEBHOOK")
      return reply(200, "EVENT_IGNORED");
    const checkedPayment = z
      .object({
        cf_payment_id: z.union([z.string(), z.number()]),
        payment_amount: z.number(),
        payment_currency: z.literal("INR"),
        payment_status: z.literal("SUCCESS"),
      })
      .safeParse(event.data.data.payment);
    if (!checkedPayment.success) return reply(400, "INVALID_PAYMENT");
    const payment = checkedPayment.data;
    // Signed provider samples and notifications for another integration are
    // acknowledged without querying a UUID column, contacting Cashfree, or
    // mutating any payment/subscription. Acknowledgement is not fulfilment.
    const localId = z.string().uuid().safeParse(event.data.data.order.order_id);
    if (!localId.success) return reply(200, "NON_LOCAL_ORDER_IGNORED");
    const order = await db.billingOrder.findUnique({
      where: { id: localId.data },
    });
    if (!order) return reply(200, "UNKNOWN_ORDER_IGNORED");
    const verified = await verifyCashfreePayment(order);
    if (!verified) return reply(503, "PAYMENT_NOT_CONFIRMED");
    if (
      String(payment.cf_payment_id) !==
        verified.providerPaymentId.replace(/^cashfree_(sandbox|live)_/, "") ||
      !Number.isFinite(payment.payment_amount) ||
      Math.abs(
        payment.payment_amount * 100 - Math.round(payment.payment_amount * 100),
      ) > 0.000001 ||
      payment.payment_amount.toFixed(2) !== verified.amount
    )
      return reply(400, "PAYMENT_MISMATCH");
    await activateVerifiedPayment(verified);
    return reply(200, "PAYMENT_PROCESSED");
  } catch (error) {
    if (
      error instanceof Error &&
      error.message === "PAYMENT_ENVIRONMENT_MISMATCH"
    )
      return reply(409, "PAYMENT_ENVIRONMENT_MISMATCH");
    // Do not log exception messages, headers, raw payloads, or customer data.
    return reply(503, "PROCESSING_FAILED");
  }
}
