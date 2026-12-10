import { beforeEach, expect, it, vi } from "vitest";
import { POST as expenseItem } from "./account/expense-items/route";
import { POST as expenseAttachment } from "./account/expenses/[id]/attachments/route";
import { POST as imports } from "./account/imports/route";
import { POST as signature } from "./account/signature/route";
import { POST as register } from "./auth/register/route";
import { POST as logo } from "./company/logo/route";
import { POST as field } from "./field/route";

const m = vi.hoisted(() => ({ auth: vi.fn() }));
vi.mock("@/lib/auth/email-verification", () => ({
  issueEmailVerification: vi.fn(),
}));
vi.mock("@/lib/mobile/auth", () => ({
  authenticateMobileToken: m.auth,
  authenticateMobileSalesToken: m.auth,
  createMobileSession: vi.fn(),
  mobileBootstrap: vi.fn(),
}));
vi.mock("@/lib/mobile/account-transactions", () => ({
  permit: (actor: unknown) => actor,
}));
vi.mock("@/lib/billing/entitlement", () => ({
  assertOperationalWrite: vi.fn(),
}));

const attachment = (request: Request) =>
  expenseAttachment(request, { params: Promise.resolve({ id: "fixture" }) });

function multipart(overLimit = false) {
  const body = new FormData();
  body.set("fixture", new File(["fixture"], "fixture.txt"));
  return new Request("https://example.invalid", {
    method: "POST",
    body,
    headers: overLimit
      ? { "content-length": String(12 * 1024 * 1024) }
      : undefined,
  });
}

beforeEach(() => {
  m.auth.mockReset().mockResolvedValue({ id: "actor", companyId: "tenant" });
});

it.each([
  ["expense item", expenseItem],
  ["expense attachment", attachment],
  ["import", imports],
  ["signature", signature],
  ["registration", register],
  ["company logo", logo],
  ["field check-in", field],
] as const)(
  "%s rejects a declared body over its limits before it is consumed",
  async (_name, handler) => {
    const request = multipart(true);
    expect((await handler(request)).status).toBe(413);
    expect(request.bodyUsed).toBe(false);
  },
);

it.each([
  ["expense attachment", attachment],
  ["signature", signature],
  ["company logo", logo],
] as const)(
  "%s authenticates before reading multipart",
  async (_name, handler) => {
    m.auth.mockRejectedValue(new Error("MOBILE_UNAUTHORIZED"));
    const request = multipart();
    expect((await handler(request)).status).toBe(401);
    expect(request.bodyUsed).toBe(false);
  },
);
