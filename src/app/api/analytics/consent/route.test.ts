import { beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({
  auth: vi.fn(),
  web: vi.fn(),
  find: vi.fn(),
  update: vi.fn(),
}));
vi.mock("@/lib/db", () => ({
  db: { user: { findUnique: m.find, update: m.update } },
}));
vi.mock("@/lib/mobile/auth", () => ({ authenticateMobileToken: m.auth }));
vi.mock("@/lib/auth/session", () => ({ getAuthenticatedUser: m.web }));
vi.mock("@/lib/auth/authorization", () => ({
  AuthorizationError: class extends Error {},
}));
import { GET, POST } from "./route";
const origin = "https://www.salespunch360.com";
const request = (
  method = "GET",
  body?: string,
  headers: Record<string, string> = {},
) =>
  new Request(origin + "/api/analytics/consent", {
    method,
    headers: { authorization: "Bearer synthetic-token", ...headers },
    ...(body !== undefined ? { body } : {}),
  });
beforeEach(() => {
  vi.resetAllMocks();
  m.auth.mockResolvedValue({ id: "actor" });
  m.web.mockResolvedValue({ id: "actor" });
  m.find.mockResolvedValue({
    analyticsConsent: null,
    analyticsConsentUpdatedAt: null,
  });
  m.update.mockResolvedValue({});
});
for (const [code, status] of [
  ["MOBILE_UNAUTHORIZED", 401],
  ["MOBILE_FORBIDDEN", 403],
  ["MOBILE_PHONE_VERIFICATION_REQUIRED", 403],
] as const) {
  for (const method of ["GET", "POST"] as const)
    it(`${method} maps ${code} without consent reads/writes`, async () => {
      m.auth.mockRejectedValue(new Error(code));
      const r = await (method === "GET"
        ? GET(request())
        : POST(request("POST", '{"analytics":true,"advertising":true}')));
      expect(r.status).toBe(status);
      expect(r.headers.get("cache-control")).toBe("private, no-store");
      expect(m.find).not.toHaveBeenCalled();
      expect(m.update).not.toHaveBeenCalled();
    });
}
it("returns400 for malformed authenticated JSON without updating consent", async () => {
  const r = await POST(request("POST", "{broken"));
  expect(r.status).toBe(400);
  expect(await r.json()).toEqual({ error: "INVALID_CONSENT" });
  expect(m.update).not.toHaveBeenCalled();
});
it("preserves strict consent validation and privacy-signal rejection", async () => {
  for (const [body, headers] of [
    [JSON.stringify({ analytics: true, advertising: true, extra: true }), {}],
    [
      JSON.stringify({ analytics: true, advertising: true }),
      { "sec-gpc": "1" },
    ],
  ] as const) {
    const r = await POST(request("POST", body, headers));
    expect(r.status).toBe(400);
  }
  expect(m.update).not.toHaveBeenCalled();
});
it("keeps web origin rejection before any identity lookup", async () => {
  const r = await POST(
    new Request(origin + "/api/analytics/consent", {
      method: "POST",
      headers: { origin: "https://foreign.invalid" },
      body: "{}",
    }),
  );
  expect(r.status).toBe(403);
  expect(m.web).not.toHaveBeenCalled();
  expect(m.auth).not.toHaveBeenCalled();
});
it("retains consent reads and successful verified updates", async () => {
  expect((await GET(request())).status).toBe(200);
  expect(
    (await POST(request("POST", '{"analytics":false,"advertising":false}')))
      .status,
  ).toBe(200);
  expect(m.update).toHaveBeenCalledWith({
    where: { id: "actor" },
    data: {
      analyticsConsent: expect.any(String),
      analyticsConsentUpdatedAt: expect.any(Date),
    },
  });
});
it.each(["auth", "find"] as const)(
  "keeps %s infrastructure errors as sanitized503",
  async (boundary) => {
    m[boundary].mockRejectedValue(new Error("synthetic-private-detail"));
    const r = await GET(request());
    expect(r.status).toBe(503);
    expect(await r.json()).toEqual({ error: "CONSENT_UNAVAILABLE" });
  },
);
it("failed consent storage stays503 and never reports successful consent", async () => {
  m.update.mockRejectedValue(new Error("synthetic-private-detail"));
  const r = await POST(
    request("POST", '{"analytics":false,"advertising":false}'),
  );
  expect(r.status).toBe(503);
  expect(await r.json()).toEqual({ error: "CONSENT_UNAVAILABLE" });
});
