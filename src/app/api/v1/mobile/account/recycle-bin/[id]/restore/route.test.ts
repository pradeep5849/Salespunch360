import { beforeEach, expect, it, vi } from "vitest";
import { POST } from "./route";

const mocks = vi.hoisted(() => ({
  authenticate: vi.fn(),
  restore: vi.fn(),
}));

vi.mock("@/lib/mobile/auth", () => ({ authenticateMobileToken: mocks.authenticate }));
vi.mock("@/lib/mobile/account-administration", () => ({ mobileRecycleRestore: mocks.restore }));

const actor = { id: "actor", companyId: "company" };
const params = Promise.resolve({ id: "archive" });
const request = new Request("https://app.example/api/v1/mobile/account/recycle-bin/archive/restore", {
  method: "POST",
  headers: { authorization: "Bearer example" },
});

beforeEach(() => {
  vi.resetAllMocks();
  mocks.authenticate.mockResolvedValue(actor);
});

it.each([
  ["RECYCLE_RECORD_NOT_FOUND", 404, "already restored"],
  ["RESTORE_BUSINESS_KEY_CONFLICT", 409, "same identifier"],
  ["RESTORE_DEPENDENCY_MISSING", 409, "needed for this restore is missing"],
])("provides actionable recovery when restore returns %s", async (error, status, message) => {
  mocks.restore.mockRejectedValueOnce(new Error(error));
  const response = await POST(request, { params });
  expect(mocks.restore).toHaveBeenCalledWith(actor, "archive");
  expect(response.status).toBe(status);
  expect(response.headers.get("cache-control")).toBe("no-store");
  expect(await response.json()).toEqual({ error, message: expect.stringContaining(message) });
});

it("keeps authentication failures on the existing response path", async () => {
  mocks.authenticate.mockRejectedValueOnce(new Error("MOBILE_UNAUTHORIZED"));
  expect((await POST(request, { params })).status).toBe(401);
  expect(mocks.restore).not.toHaveBeenCalled();
});
