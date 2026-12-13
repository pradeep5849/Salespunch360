import { beforeEach, expect, it, vi } from "vitest";
import { AuthorizationError } from "@/lib/auth/authorization";

const m = vi.hoisted(() => ({ authenticate: vi.fn(), download: vi.fn() }));
vi.mock("@/lib/mobile/auth", () => ({ authenticateMobileToken: m.authenticate }));
vi.mock("@/lib/mobile/account-expenses", () => ({ mobileExpenseDownload: m.download }));
import { GET } from "./route";

const actor = { userId: "fixture-user" };
const call = () => GET(
  new Request("http://localhost/api/v1/mobile/account/expense-attachments/fixture-id"),
  { params: Promise.resolve({ id: "fixture-id" }) },
);

beforeEach(() => {
  vi.resetAllMocks();
  m.authenticate.mockResolvedValue(actor);
});

it("downloads scoped Unicode expense evidence privately with bytes intact", async () => {
  m.download.mockResolvedValue({
    data: Buffer.from("expense receipt"),
    name: "Receipt №1 (march's copy).pdf",
    mimeType: "application/pdf",
  });
  const response = await call();
  expect(m.download).toHaveBeenCalledWith(actor, "fixture-id");
  expect(response.status).toBe(200);
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  expect(response.headers.get("x-content-type-options")).toBe("nosniff");
  expect(response.headers.get("content-disposition")).toBe(
    "attachment; filename*=UTF-8''Receipt%20%E2%84%961%20%28march%27s%20copy%29.pdf",
  );
  expect(await response.text()).toBe("expense receipt");
});

it("returns a private denial without revealing the attachment", async () => {
  m.download.mockRejectedValue(new AuthorizationError());
  const response = await call();
  expect(response.status).toBe(403);
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  expect(response.headers.get("content-disposition")).toBeNull();
});
