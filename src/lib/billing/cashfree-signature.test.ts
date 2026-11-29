import { createHmac } from "node:crypto";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  cashfreeWebhookRejection,
  verifyCashfreeWebhook,
} from "./cashfree-client";
const now = 1795903200000;
const raw = '{ "amount": 170.00, "note": "café" }';
const secret = "fixture-only-secret";
function signature(timestamp: string, body = raw, key = secret) {
  return createHmac("sha256", key)
    .update(timestamp + body)
    .digest("base64");
}
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(now);
  vi.stubEnv("CASHFREE_ENV", "production");
  vi.stubEnv("CASHFREE_APP_ID", "fixture-app");
  vi.stubEnv("CASHFREE_SECRET_KEY", secret);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});
it.each([
  "",
  "invalid",
  "179590320",
  "17959032000000",
  "1795903200000.0",
  " 1795903200000",
  "1795903200000 ",
  "-1795903200000",
])("classifies timestamp format %j before HMAC", (timestamp) => {
  expect(cashfreeWebhookRejection(raw, timestamp, signature(timestamp))).toBe(
    "TIMESTAMP_FORMAT_INVALID",
  );
  expect(verifyCashfreeWebhook(raw, timestamp, signature(timestamp))).toBe(
    false,
  );
});
it.each([-301, 0, 301])("validates Unix seconds at offset %s", (delta) => {
  const timestamp = String(now / 1000 + delta);
  expect(cashfreeWebhookRejection(raw, timestamp, signature(timestamp))).toBe(
    delta === 0 ? null : "TIMESTAMP_EXPIRED",
  );
});
it.each([-300001, 300001, -86400000, 86400000])(
  "preserves replay/future-clock rejection at %sms",
  (delta) => {
    const timestamp = String(now + delta);
    expect(cashfreeWebhookRejection(raw, timestamp, signature(timestamp))).toBe(
      "TIMESTAMP_EXPIRED",
    );
    expect(verifyCashfreeWebhook(raw, timestamp, signature(timestamp))).toBe(
      false,
    );
  },
);
it.each([-300000, 0, 300000])(
  "preserves the inclusive five-minute boundary at %sms",
  (delta) => {
    const timestamp = String(now + delta);
    expect(
      cashfreeWebhookRejection(raw, timestamp, signature(timestamp)),
    ).toBeNull();
    expect(verifyCashfreeWebhook(raw, timestamp, signature(timestamp))).toBe(
      true,
    );
  },
);
it.each([
  "",
  "invalid",
  "A".repeat(43),
  "A".repeat(44),
  "-".repeat(43) + "=",
  "A".repeat(42) + "==",
  " " + "A".repeat(43) + "=",
])("classifies signature format %j", (value) => {
  expect(cashfreeWebhookRejection(raw, String(now), value)).toBe(
    "SIGNATURE_FORMAT_INVALID",
  );
  expect(verifyCashfreeWebhook(raw, String(now), value)).toBe(false);
});
it.each([
  raw + " ",
  JSON.stringify(JSON.parse(raw)),
  raw.replace("café", "cafe"),
])(
  "rejects modified raw bytes without parsing or reserializing for HMAC",
  (body) => {
    expect(
      cashfreeWebhookRejection(body, String(now), signature(String(now))),
    ).toBe("SIGNATURE_MISMATCH");
  },
);
it("classifies a correctly formatted signature from another merchant as mismatch", () => {
  const other = signature(String(now), raw, "another-fixture-secret");
  expect(cashfreeWebhookRejection(raw, String(now), other)).toBe(
    "SIGNATURE_MISMATCH",
  );
  expect(verifyCashfreeWebhook(raw, String(now), other)).toBe(false);
});
it("matches an independently calculated HMAC-SHA256/base64 vector with decimal formatting and UTF-8", () => {
  // Synthetic fixture calculated independently with Python hmac/hashlib.
  expect(
    cashfreeWebhookRejection(
      raw,
      String(now),
      "B/5vBGqqNoGBjMB6QK44MRU9/r70pH5l8ks20sqYNDg=",
    ),
  ).toBeNull();
});
it("classifies the first failing guard deterministically", () => {
  expect(cashfreeWebhookRejection(raw, "invalid", "invalid")).toBe(
    "TIMESTAMP_FORMAT_INVALID",
  );
  expect(cashfreeWebhookRejection(raw, String(now - 300001), "invalid")).toBe(
    "TIMESTAMP_EXPIRED",
  );
});
