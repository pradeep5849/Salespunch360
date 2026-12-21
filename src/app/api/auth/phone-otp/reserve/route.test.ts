import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  assertTrustedOrigin: vi.fn(),
}));
vi.mock("@/lib/security/request", () => ({
  assertTrustedOrigin: mocks.assertTrustedOrigin,
}));
import { POST } from "./route";

const request = (phone: unknown) => new Request("https://example.invalid/api/auth/phone-otp/reserve", {
  method: "POST",
  body: JSON.stringify({ phone }),
  headers: { "Content-Type": "application/json", Origin: "https://example.invalid" },
});

describe("Firebase SMS validation API (PL-021)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.assertTrustedOrigin.mockResolvedValue(undefined);
    process.env.PHONE_VERIFICATION_ENABLED = "true";
  });
  it("fails closed when feature is disabled", async () => {
    process.env.PHONE_VERIFICATION_ENABLED = "false";
    expect((await POST(request("+919876543210"))).status).toBe(503);
  });
  it("rejects requests missing Origin", async () => {
    const noOrigin = new Request("https://example.invalid/api/auth/phone-otp/reserve", {
      method: "POST", body: JSON.stringify({ phone: "+919876543210" }),
      headers: { "Content-Type": "application/json" },
    });
    expect((await POST(noOrigin)).status).toBe(403);
  });
  it("rejects an untrusted origin", async () => {
    mocks.assertTrustedOrigin.mockRejectedValue(new Error("UNTRUSTED_ORIGIN"));
    expect((await POST(request("+919876543210"))).status).toBe(403);
  });
  it("rejects invalid phone numbers", async () => {
    expect((await POST(request("9876543210"))).status).toBe(400);
  });
  it("delegates SMS quota and abuse prevention to Firebase", async () => {
    const response = await POST(request("+919876543210"));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ allowed: true, providerManaged: true });
  });
});
