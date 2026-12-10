import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { POST as analytics } from "./analytics/events/route";
import { POST as webOtp } from "./auth/phone-otp/reserve/route";
import { POST as login } from "./v1/mobile/auth/login/route";
import { POST as mobileOtp } from "./v1/mobile/auth/phone-otp/reserve/route";

const m = vi.hoisted(() => ({
  session: vi.fn(),
  reserve: vi.fn(),
  rate: vi.fn(),
}));
vi.mock("next/headers", () => ({
  cookies: () => ({ get: () => ({ value: "v1:1:0" }) }),
}));
vi.mock("@/lib/auth/session", () => ({ getAuthenticatedUser: m.session }));
vi.mock("@/lib/auth/authorization", () => ({
  requirePermissionForMutation: vi.fn(),
}));
vi.mock("@/lib/auth/phone-otp-send-budget", () => ({
  reservePhoneOtpSend: m.reserve,
  PhoneOtpSendLimitError: Error,
}));
vi.mock("@/lib/security/request", () => ({
  assertTrustedOrigin: vi.fn(),
  consumeRateLimit: m.rate,
  requestFingerprint: vi.fn(),
}));
vi.mock("@/lib/mobile/auth", () => ({
  createMobileSession: m.session,
  mobileBootstrap: vi.fn(),
}));
vi.mock("@/lib/analytics/server", () => ({
  productionAnalytics: () => true,
  claimCheckout: vi.fn(),
  claimPurchase: vi.fn(),
  claimRegistration: vi.fn(),
  internalCompany: vi.fn(),
}));

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("PHONE_VERIFICATION_ENABLED", "true");
  vi.stubEnv("MOBILE_PHONE_VERIFICATION_ENABLED", "true");
});
afterEach(() => vi.unstubAllEnvs());

it.each([
  ["analytics", analytics],
  ["Web OTP", webOtp],
  ["mobile login", login],
  ["mobile OTP", mobileOtp],
] as const)(
  "%s enforces the JSON limit before parsing or calling its service",
  async (_name, handler) => {
    const origin = "https://www.salespunch360.com";
    const request = new Request(origin, {
      method: "POST",
      body: "{}",
      headers: {
        origin,
        "content-type": "application/json",
        "content-length": "65537",
      },
    });
    expect((await handler(request)).status).toBe(413);
    expect(request.bodyUsed).toBe(false);
    expect(m.session).not.toHaveBeenCalled();
    expect(m.reserve).not.toHaveBeenCalled();
    expect(m.rate).not.toHaveBeenCalled();
  },
);
