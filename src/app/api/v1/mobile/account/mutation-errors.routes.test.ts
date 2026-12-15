import { beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({
  auth: vi.fn(),
  replace: vi.fn(),
  remove: vi.fn(),
  expense: vi.fn(),
  expenseAction: vi.fn(),
  projectAction: vi.fn(),
  execute: vi.fn(),
  preview: vi.fn(),
  log: vi.fn(),
}));
vi.mock("@/lib/mobile/auth", () => ({ authenticateMobileToken: m.auth }));
vi.mock("@/lib/mobile/account-transactions", () => ({
  mobileReplaceSale: m.replace,
  mobileDeleteSale: m.remove,
  mobileSalesDetail: vi.fn(),
}));
vi.mock("@/lib/mobile/account-expenses", () => ({
  mobileUpdateExpense: m.expense,
  mobileExpenseAction: m.expenseAction,
  mobileExpenseDetail: vi.fn(),
}));
vi.mock("@/lib/mobile/account-projects", () => ({
  mobileProjectAction: m.projectAction,
}));
vi.mock("@/lib/mobile/account-administration", () => ({
  mobileImportExecute: m.execute,
  mobileImportPreview: m.preview,
  mobileUtilities: vi.fn(),
}));
vi.mock("@/lib/logging", () => ({ logEvent: m.log }));
import {
  PATCH as replace,
  DELETE as remove,
} from "@/app/api/v1/mobile/account/transactions/[id]/route";
import { PATCH as expense } from "@/app/api/v1/mobile/account/expenses/[id]/route";
import { POST as expenseAction } from "@/app/api/v1/mobile/account/expenses/[id]/action/route";
import { POST as projectAction } from "@/app/api/v1/mobile/account/projects/[id]/action/route";
import { POST as execute } from "@/app/api/v1/mobile/account/imports/[id]/execute/route";
import { POST as preview } from "@/app/api/v1/mobile/account/imports/route";
const user = { id: "verified-actor", companyId: "own-company" },
  id = "11111111-1111-4111-8111-111111111111",
  body = { action: "AUDIT", companyId: "forged-company" };
const routes = [
  ["replace", "PATCH", replace, m.replace, true],
  ["delete", "DELETE", remove, m.remove, false],
  ["expense", "PATCH", expense, m.expense, true],
  ["expense action", "POST", expenseAction, m.expenseAction, true],
  ["project action", "POST", projectAction, m.projectAction, true],
  ["execute import", "POST", execute, m.execute, false],
] as const;
const ctx = () => ({ params: Promise.resolve({ id }) });
const request = (method: string, payload = JSON.stringify(body)) =>
  new Request("https://audit.invalid/api/write", {
    method,
    headers: {
      authorization: "Bearer audit",
      "content-type": "application/json",
    },
    body: payload,
  });
beforeEach(() => {
  vi.resetAllMocks();
  m.auth.mockResolvedValue(user);
  for (const r of routes) r[3].mockResolvedValue({ id });
  m.preview.mockResolvedValue({ id });
});
for (const [name, method, handler, service, readsJson] of routes) {
  it(`${name}: unauthorized token blocks mutation adapter`, async () => {
    m.auth.mockRejectedValue(new Error("MOBILE_UNAUTHORIZED"));
    expect((await handler(request(method), ctx())).status).toBe(401);
    expect(service).not.toHaveBeenCalled();
  });
  it(`${name}: verified actor and route ID reach adapter`, async () => {
    const response = await handler(request(method), ctx());
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(service).toHaveBeenCalledWith(
      ...(readsJson ? [user, id, body] : [user, id]),
    );
  });
  it(`${name}: module denial from mutation adapter returns403`, async () => {
    service.mockRejectedValue(new Error("MODULE_DISABLED:AUDIT"));
    expect((await handler(request(method), ctx())).status).toBe(403);
  });
  if (readsJson)
    it(`${name}: malformed JSON returns400 before adapter`, async () => {
      expect((await handler(request(method, "{broken"), ctx())).status).toBe(
        400,
      );
      expect(service).not.toHaveBeenCalled();
    });
}
it("multipart import without file authenticates first and returns400", async () => {
  const form = new FormData();
  form.set("type", "ITEMS");
  const response = await preview(
    new Request("https://audit.invalid/import", { method: "POST", body: form }),
  );
  expect(response.status).toBe(400);
  expect(await response.json()).toMatchObject({ error: "INVALID_IMPORT_FILE" });
  expect(m.preview).not.toHaveBeenCalled();
  expect(m.auth).toHaveBeenCalled();
});
it("valid multipart passes authenticated actor, file, type and strict update flag", async () => {
  const form = new FormData();
  form.set("type", "ITEMS");
  form.set("file", new File(["x"], "audit.csv", { type: "text/csv" }));
  form.set("updateExisting", "false");
  const response = await preview(
    new Request("https://audit.invalid/import", { method: "POST", body: form }),
  );
  expect(response.status).toBe(200);
  expect(m.preview).toHaveBeenCalledWith(
    user,
    "ITEMS",
    expect.any(File),
    false,
  );
});

it("invalid import token returns401 even when the file is missing", async () => {
  m.auth.mockRejectedValue(new Error("MOBILE_UNAUTHORIZED"));
  const response = await preview(
    new Request("https://audit.invalid/import", {
      method: "POST",
      body: new FormData(),
    }),
  );
  expect(response.status).toBe(401);
  expect(m.preview).not.toHaveBeenCalled();
});
it("malformed authenticated multipart returns400 without calling import preview", async () => {
  const response = await preview(
    new Request("https://audit.invalid/import", {
      method: "POST",
      headers: { "content-type": "multipart/form-data" },
      body: "broken",
    }),
  );
  expect(response.status).toBe(400);
  expect(m.preview).not.toHaveBeenCalled();
});
it("empty authenticated import file returns400 without preview", async () => {
  const data = new FormData();
  data.set("file", new File([], "empty.csv"));
  const response = await preview(
    new Request("https://audit.invalid/import", { method: "POST", body: data }),
  );
  expect(response.status).toBe(400);
  expect(m.preview).not.toHaveBeenCalled();
});
