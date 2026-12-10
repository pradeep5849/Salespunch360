import { createHmac } from "node:crypto";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({
  order: vi.fn(),
  verify: vi.fn(),
  activate: vi.fn(),
}));
vi.mock("@/lib/db", () => ({ db: { billingOrder: { findUnique: m.order } } }));
vi.mock("@/lib/billing/cashfree-verification", () => ({
  verifyCashfreePayment: m.verify,
}));
vi.mock("@/lib/billing/service", () => ({
  activateVerifiedPayment: m.activate,
}));
import { POST } from "./route";
const id = "11111111-1111-4111-8111-111111111111";
const secret = "isolated-webhook-test-secret-not-production";
const sample = {
  type: "PAYMENT_SUCCESS_WEBHOOK",
  data: {
    order: { order_id: "order_OFR_2" },
    payment: {
      cf_payment_id: "1453002795",
      payment_amount: 1,
      payment_currency: "INR",
      payment_status: "SUCCESS",
    },
  },
};
function signed(
  body: unknown = sample,
  options: {
    timestamp?: string;
    tamper?: boolean;
    key?: string;
    headers?: Record<string, string>;
  } = {},
) {
  const raw = typeof body === "string" ? body : JSON.stringify(body);
  const timestamp = options.timestamp ?? String(Date.now());
  const signature = createHmac("sha256", options.key ?? secret)
    .update(timestamp + raw)
    .digest("base64");
  return new Request(
    "https://www.salespunch360.com/api/billing/cashfree/webhook",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-webhook-timestamp": timestamp,
        "x-webhook-signature": signature,
        ...options.headers,
      },
      body: raw + (options.tamper ? " " : ""),
    },
  );
}
beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("CASHFREE_ENV", "production");
  vi.stubEnv("CASHFREE_APP_ID", "isolated-webhook-app-id");
  vi.stubEnv("CASHFREE_SECRET_KEY", secret);
  vi.spyOn(console, "info").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});
it("acknowledges a signed Cashfree 2023-08-01 sample without database/gateway/activation", async () => {
  const response = await POST(signed());
  expect(response.status).toBe(200);
  expect(await response.json()).toMatchObject({
    code: "NON_LOCAL_ORDER_IGNORED",
  });
  expect(m.order).not.toHaveBeenCalled();
  expect(m.verify).not.toHaveBeenCalled();
  expect(m.activate).not.toHaveBeenCalled();
});
it.each(["PAYMENT_FAILED_WEBHOOK", "PAYMENT_USER_DROPPED_WEBHOOK"])(
  "acknowledges signed sample %s without mutation",
  async (type) => {
    expect((await POST(signed({ ...sample, type }))).status).toBe(200);
    expect(m.order).not.toHaveBeenCalled();
    expect(m.activate).not.toHaveBeenCalled();
  },
);
it.each<{ options: NonNullable<Parameters<typeof signed>[1]>; code: string }>([
  { options: { tamper: true }, code: "SIGNATURE_MISMATCH" },
  { options: { key: "wrong-merchant-secret" }, code: "SIGNATURE_MISMATCH" },
  {
    options: { timestamp: String(Date.now() - 600000) },
    code: "TIMESTAMP_EXPIRED",
  },
  {
    options: { timestamp: String(Date.now() + 600000) },
    code: "TIMESTAMP_EXPIRED",
  },
  { options: { timestamp: "invalid" }, code: "TIMESTAMP_FORMAT_INVALID" },
  {
    options: { headers: { "x-webhook-signature": "" } },
    code: "SIGNATURE_FORMAT_INVALID",
  },
  {
    options: { headers: { "x-webhook-signature": "invalid" } },
    code: "SIGNATURE_FORMAT_INVALID",
  },
  {
    options: { headers: { "x-webhook-timestamp": "" } },
    code: "TIMESTAMP_FORMAT_INVALID",
  },
])(
  "returns and logs $code without accessing payment authorities",
  async ({ options, code }) => {
    const response = await POST(signed(sample, options));
    expect(response.status).toBe(401);
    const result = await response.json();
    expect(result).toMatchObject({ code });
    expect(JSON.parse(vi.mocked(console.warn).mock.calls[0][0])).toMatchObject({
      code,
      correlationId: result.requestId,
    });
    expect(m.order).not.toHaveBeenCalled();
    expect(m.verify).not.toHaveBeenCalled();
    expect(m.activate).not.toHaveBeenCalled();
  },
);
it("rejects unsigned dashboard-looking test objects", async () => {
  const response = await POST(
    new Request("https://www.salespunch360.com/api/billing/cashfree/webhook", {
      method: "POST",
      body: JSON.stringify({ data: { test_object: true } }),
    }),
  );
  expect(response.status).toBe(401);
  expect(await response.json()).toMatchObject({
    code: "TIMESTAMP_FORMAT_INVALID",
  });
  expect(m.order).not.toHaveBeenCalled();
  expect(m.activate).not.toHaveBeenCalled();
});
it("acknowledges a signed unknown UUID without gateway verification or activation", async () => {
  m.order.mockResolvedValue(null);
  const response = await POST(
    signed({ ...sample, data: { ...sample.data, order: { order_id: id } } }),
  );
  expect(response.status).toBe(200);
  expect(await response.json()).toMatchObject({
    code: "UNKNOWN_ORDER_IGNORED",
  });
  expect(m.verify).not.toHaveBeenCalled();
  expect(m.activate).not.toHaveBeenCalled();
});
it("real local success still requires independent verification and activation", async () => {
  const order = { id, paymentEnvironment: "production" };
  const verified = {
    providerPaymentId: "cashfree_live_1453002795",
    amount: "1.00",
    orderId: id,
  };
  m.order.mockResolvedValue(order);
  m.verify.mockResolvedValue(verified);
  const response = await POST(
    signed({ ...sample, data: { ...sample.data, order: { order_id: id } } }),
  );
  expect(response.status).toBe(200);
  expect(m.verify).toHaveBeenCalledWith(order);
  expect(m.activate).toHaveBeenCalledWith(verified);
});
it("a valid signature is insufficient when the remote state is unconfirmed", async () => {
  m.order.mockResolvedValue({ id });
  m.verify.mockResolvedValue(null);
  expect(
    (
      await POST(
        signed({
          ...sample,
          data: { ...sample.data, order: { order_id: id } },
        }),
      )
    ).status,
  ).toBe(503);
  expect(m.activate).not.toHaveBeenCalled();
});
it("returns a retryable configuration failure without accepting any event", async () => {
  vi.stubEnv("CASHFREE_SECRET_KEY", "");
  expect((await POST(signed())).status).toBe(503);
  expect(m.order).not.toHaveBeenCalled();
});
it("classifies authenticated malformed JSON as 400, not an unavailable server", async () => {
  expect((await POST(signed("{"))).status).toBe(400);
  expect(m.order).not.toHaveBeenCalled();
});
it("enforces both declared and actual payload limits", async () => {
  expect(
    (await POST(signed(sample, { headers: { "content-length": "65537" } })))
      .status,
  ).toBe(413);
  expect((await POST(signed("x".repeat(65537)))).status).toBe(413);
  expect(m.order).not.toHaveBeenCalled();
});

it("verifies a signed UTF-8 body split across chunks at the byte limit", async () => {
  const prefix = '{"message":"';
  const suffix = 'é"}';
  const raw =
    prefix + "a".repeat(65536 - Buffer.byteLength(prefix + suffix)) + suffix;
  const original = signed(raw);
  const bytes = Buffer.from(raw);
  const split = bytes.length - 3;
  const body = new ReadableStream({
    start(controller) {
      controller.enqueue(bytes.subarray(0, split));
      controller.enqueue(bytes.subarray(split));
      controller.close();
    },
  });
  const request = new Request(original.url, {
    method: "POST",
    headers: original.headers,
    body,
    duplex: "half",
  } as RequestInit & { duplex: "half" });

  expect((await POST(request)).status).toBe(200);
  expect(m.order).not.toHaveBeenCalled();
});
it.each([{}, { data: { test_object: true } }, { type: "TEST" }])(
  "acknowledges authenticated dashboard probes without payment mutation",
  async (payload) => {
    const response = await POST(signed(payload));
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      code: "WEBHOOK_ENDPOINT_VERIFIED",
    });
    expect(m.order).not.toHaveBeenCalled();
    expect(m.verify).not.toHaveBeenCalled();
    expect(m.activate).not.toHaveBeenCalled();
  },
);

it("logs only a generated request ID, fixed outcome and duration, never headers, payloads or exceptions", async () => {
  m.order.mockRejectedValue(new Error("PRIVATE_DATABASE_ERROR"));
  const response = await POST(
    signed({
      ...sample,
      data: {
        ...sample.data,
        order: { order_id: id },
        customer_details: { customer_email: "private@example.invalid" },
      },
    }),
  );
  const result = await response.json();
  expect(result.code).toBe("PROCESSING_FAILED");
  expect(response.headers.get("x-request-id")).toBe(result.requestId);
  expect(response.headers.get("cache-control")).toBe("no-store");
  const log = JSON.parse(vi.mocked(console.error).mock.calls[0][0]);
  expect(log).toMatchObject({
    category: "CASHFREE_WEBHOOK",
    code: "PROCESSING_FAILED",
    correlationId: result.requestId,
  });
  const text = JSON.stringify(log);
  for (const privateValue of [
    secret,
    id,
    "PRIVATE_DATABASE_ERROR",
    "private@example.invalid",
    "1453002795",
  ])
    expect(text).not.toContain(privateValue);
});

it("accepts a fresh seconds timestamp signed with the original raw body", async () => {
  const timestamp = String(Math.floor(Date.now() / 1000));
  const raw = JSON.stringify(sample, null, 2);
  const response = await POST(signed(raw, { timestamp }));
  expect(response.status).toBe(200);
  expect(m.activate).not.toHaveBeenCalled();
});
it.each([-600, 600])(
  "rejects seconds timestamp outside replay window: %s",
  async (offset) => {
    const timestamp = String(Math.floor(Date.now() / 1000) + offset);
    const response = await POST(signed(sample, { timestamp }));
    expect(response.status).toBe(401);
    expect(await response.json()).toMatchObject({ code: "TIMESTAMP_EXPIRED" });
    expect(m.activate).not.toHaveBeenCalled();
  },
);
it("rejects a tampered body signed with a seconds timestamp", async () => {
  const timestamp = String(Math.floor(Date.now() / 1000));
  const response = await POST(signed(sample, { timestamp, tamper: true }));
  expect(response.status).toBe(401);
  expect(await response.json()).toMatchObject({ code: "SIGNATURE_MISMATCH" });
});
