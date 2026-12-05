import { beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({
  auth: vi.fn(),
  purchase: vi.fn(),
  sale: vi.fn(),
  project: vi.fn(),
  expense: vi.fn(),
  update: vi.fn(),
  importDetail: vi.fn(),
  log: vi.fn(),
}));
vi.mock("@/lib/mobile/auth", () => ({ authenticateMobileToken: m.auth }));
vi.mock("@/lib/mobile/account-purchases", () => ({
  mobilePurchaseDetail: m.purchase,
}));
vi.mock("@/lib/mobile/account-transactions", () => ({
  mobileSalesDetail: m.sale,
  mobileReplaceSale: vi.fn(),
  mobileDeleteSale: vi.fn(),
}));
vi.mock("@/lib/mobile/account-projects", () => ({
  mobileProjectDetail: m.project,
}));
vi.mock("@/lib/mobile/account-expenses", () => ({
  mobileExpenseDetail: m.expense,
  mobileUpdateExpense: m.update,
}));
vi.mock("@/lib/mobile/account-administration", () => ({
  mobileImportDetail: m.importDetail,
}));
vi.mock("@/lib/logging", () => ({ logEvent: m.log }));
import { GET as purchase } from "@/app/api/v1/mobile/account/purchases/[id]/route";
import { GET as sale } from "@/app/api/v1/mobile/account/transactions/[id]/route";
import { GET as project } from "@/app/api/v1/mobile/account/projects/[id]/route";
import {
  GET as expense,
  PATCH,
} from "@/app/api/v1/mobile/account/expenses/[id]/route";
import { GET as importDetail } from "@/app/api/v1/mobile/account/imports/[id]/route";
const user = { id: "audit-actor" },
  id = "11111111-1111-4111-8111-111111111111";
const routes = [
  ["purchase", purchase, m.purchase],
  ["sale", sale, m.sale],
  ["project", project, m.project],
  ["expense", expense, m.expense],
  ["import", importDetail, m.importDetail],
] as const;
const request = () =>
  new Request("https://audit.invalid/api/detail", {
    headers: { authorization: "Bearer audit" },
  });
const params = () => ({ params: Promise.resolve({ id }) });
beforeEach(() => {
  vi.resetAllMocks();
  m.auth.mockResolvedValue(user);
  for (const r of routes) r[2].mockResolvedValue({ id });
});
for (const [name, handler, service] of routes) {
  it(`${name}: unauthorized token returns401 before domain call`, async () => {
    m.auth.mockRejectedValue(new Error("MOBILE_UNAUTHORIZED"));
    const r = await handler(request(), params());
    expect(r.status).toBe(401);
    expect(service).not.toHaveBeenCalled();
  });
  it(`${name}: forwards verified actor and ID with no-store response`, async () => {
    const r = await handler(request(), params());
    expect(r.status).toBe(200);
    expect(r.headers.get("cache-control")).toBe("no-store");
    expect(service).toHaveBeenCalledWith(user, id);
    expect(await r.json()).toEqual({ id });
  });
  it(`${name}: forbidden domain response stays403`, async () => {
    service.mockRejectedValue(new Error("MOBILE_FORBIDDEN"));
    const r = await handler(request(), params());
    expect(r.status).toBe(403);
  });
  it(`${name}: disabled module stays403`, async () => {
    service.mockRejectedValue(new Error("MODULE_DISABLED:TEST"));
    const r = await handler(request(), params());
    expect(r.status).toBe(403);
  });
  it(`${name}: unexpected error uses reference without private content`, async () => {
    service.mockRejectedValue(new Error("PRIVATE_DATABASE_PASSWORD_AUDIT"));
    const r = await handler(request(), params());
    expect(r.status).toBe(500);
    const b = await r.json();
    expect(b.referenceId).toMatch(/^[a-f0-9-]{36}$/);
    expect(JSON.stringify(b)).not.toContain("PRIVATE");
    expect(JSON.stringify(m.log.mock.calls)).not.toContain("PRIVATE");
  });
}
it.each([
  ["purchase", purchase, m.purchase],
  ["sale", sale, m.sale],
] as const)(
  "%s missing scoped document returns opaque404",
  async (_name, handler, service) => {
    service.mockRejectedValue(new Error("NOT_FOUND"));
    const r = await handler(request(), params());
    expect(r.status).toBe(404);
    expect(await r.json()).toEqual({ error: "NOT_FOUND" });
  },
);
it("expense PATCH malformed JSON returns400 without mutation call", async () => {
  const r = await PATCH(
    new Request("https://audit.invalid/api/detail", {
      method: "PATCH",
      headers: {
        authorization: "Bearer audit",
        "content-type": "application/json",
      },
      body: "{broken",
    }),
    params(),
  );
  expect(r.status).toBe(400);
  expect(m.update).not.toHaveBeenCalled();
});
