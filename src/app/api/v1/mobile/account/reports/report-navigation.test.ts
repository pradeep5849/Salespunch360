import { beforeEach, it, expect, vi } from "vitest";
const m = vi.hoisted(() => ({
  auth: vi.fn(),
  report: vi.fn(),
  export: vi.fn(),
}));
vi.mock("@/lib/mobile/auth", () => ({ authenticateMobileToken: m.auth }));
vi.mock("@/lib/mobile/account-reports", () => ({
  mobileAccountReport: m.report,
  mobileAccountReportExport: m.export,
}));
import { GET as report } from "./[report]/route";
import { GET as exportReport } from "./[report]/[format]/route";
beforeEach(() => {
  vi.clearAllMocks();
  m.auth.mockResolvedValue({ companyId: "tenant-a" });
  m.report.mockResolvedValue({ rows: [] });
  m.export.mockResolvedValue({
    bytes: new Uint8Array([1]),
    mime: "text/csv",
    extension: "csv",
  });
});
it("native report accepts copied generated Web filters but drops only the UI marker", async () => {
  const response = await report(
    new Request(
      "http://localhost/api/v1/mobile/account/reports/customers?generate=1&from=2026-11-01&to=2026-11-30&customerId=selected",
    ),
    { params: Promise.resolve({ report: "customers" }) },
  );
  expect(response.status).toBe(200);
  expect(m.report).toHaveBeenCalledWith(
    { companyId: "tenant-a" },
    "customers",
    { from: "2026-11-01", to: "2026-11-30", customerId: "selected" },
  );
});
it("native exports retain business filter validation", async () => {
  const response = await exportReport(
    new Request(
      "http://localhost/api/v1/mobile/account/reports/customers/csv?generate=1&foreignScope=untrusted",
    ),
    { params: Promise.resolve({ report: "customers", format: "csv" }) },
  );
  expect(response.status).toBe(200);
  expect(m.export).toHaveBeenCalledWith(
    { companyId: "tenant-a" },
    "customers",
    "csv",
    { foreignScope: "untrusted" },
  );
});
it("returns a clear retryable response when profitability reports exceed the safe materialization bound", async () => {
  m.report.mockRejectedValue(new Error("REPORT_RESULT_LIMIT_EXCEEDED"));
  const response = await report(new Request("http://localhost/api/v1/mobile/account/reports/invoices"), { params: Promise.resolve({ report: "invoices" }) });
  expect(response.status).toBe(422);
  expect(await response.json()).toMatchObject({ error: "REPORT_RESULT_LIMIT_EXCEEDED", message: expect.stringContaining("Narrow the date range") });
});
it("returns the same bounded-result response for native exports", async () => {
  m.export.mockRejectedValue(new Error("REPORT_RESULT_LIMIT_EXCEEDED"));
  const response = await exportReport(new Request("http://localhost/api/v1/mobile/account/reports/invoices/csv"), { params: Promise.resolve({ report: "invoices", format: "csv" }) });
  expect(response.status).toBe(422);
  expect(await response.json()).toMatchObject({ error: "REPORT_RESULT_LIMIT_EXCEEDED", message: expect.stringContaining("Narrow the date range") });
});
