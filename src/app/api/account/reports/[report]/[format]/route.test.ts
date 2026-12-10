import { beforeEach, it, expect, vi } from "vitest";
import { NextRequest } from "next/server";
import { z } from "zod";
const m = vi.hoisted(() => ({ run: vi.fn(), permission: vi.fn() }));
vi.mock("@/lib/auth/authorization", () => ({
  requirePermission: m.permission,
}));
vi.mock("@/lib/db", () => ({
  db: {
    accountSettings: { findUnique: async () => null },
    company: {
      findUniqueOrThrow: async () => ({
        name: "Company",
        _count: { branches: 1 },
      }),
    },
  },
}));
vi.mock("@/lib/account/reports/service", () => ({ runFinancialReport: m.run }));
import { GET } from "./route";
beforeEach(() => {
  vi.clearAllMocks();
  m.permission.mockResolvedValue({ companyId: "tenant-a" });
  m.run.mockResolvedValue({
    title: "Sales",
    columns: ["Amount"],
    rows: [[10]],
  });
});
for (const format of ["csv", "xlsx", "pdf"])
  it(`${format} accepts a generated page URL without passing UI-only state to strict financial validation`, async () => {
    const response = await GET(
      new NextRequest(
        `http://localhost/api/account/reports/sale-report/${format}?generate=1&from=2026-11-01&to=2026-11-30&customerId=selected`,
      ),
      { params: Promise.resolve({ report: "sale-report", format }) },
    );
    expect(response.status).toBe(200);
    expect(m.run).toHaveBeenCalledWith("sale-report", {
      from: "2026-11-01",
      to: "2026-11-30",
      customerId: "selected",
    });
    expect(m.permission).toHaveBeenCalledWith("ACCOUNT_REPORTS");
  });
it("does not silently discard unknown business filters", async () => {
  m.run.mockRejectedValue(new Error("REPORT_FILTER_NOT_SUPPORTED"));
  const response = await GET(
    new NextRequest(
      "http://localhost/api/account/reports/sale-report/csv?generate=1&foreignScope=untrusted",
    ),
    { params: Promise.resolve({ report: "sale-report", format: "csv" }) },
  );
  expect(response.status).toBe(400);
  expect(await response.json()).toMatchObject({ error: "INVALID_REPORT_FILTER" });
  expect(m.run).toHaveBeenCalledWith("sale-report", {
    foreignScope: "untrusted",
  });
});
it.each(["csv", "xlsx", "pdf"])("returns an actionable validation error for an invalid %s filter", async (format) => {
  m.run.mockImplementationOnce(async (_report, values) =>
    z.object({ branchId: z.string().uuid() }).parse(values),
  );
  const response = await GET(
    new NextRequest(`http://localhost/api/account/reports/profit-loss/${format}?branchId=invalid-branch-id`),
    { params: Promise.resolve({ report: "profit-loss", format }) },
  );
  expect(response.status).toBe(400);
  expect(await response.json()).toEqual({
    error: "INVALID_REPORT_FILTER",
    message: "Check the report filters and try again.",
  });
});
it("preserves unexpected errors for the server error handler", async () => {
  const unexpected = new Error("service unavailable");
  m.run.mockRejectedValueOnce(unexpected);
  await expect(GET(
    new NextRequest("http://localhost/api/account/reports/profit-loss/csv"),
    { params: Promise.resolve({ report: "profit-loss", format: "csv" }) },
  )).rejects.toBe(unexpected);
});
it("returns a clear bounded-result response for an oversized profitability export", async () => {
  m.run.mockRejectedValue(new Error("REPORT_RESULT_LIMIT_EXCEEDED"));
  const response = await GET(new NextRequest("http://localhost/api/account/reports/invoices/csv?generate=1&from=2026-01-01&to=2026-12-31"), { params: Promise.resolve({ report: "invoices", format: "csv" }) });
  expect(response.status).toBe(422);
  expect(await response.json()).toMatchObject({ error: "REPORT_RESULT_LIMIT_EXCEEDED", message: expect.stringContaining("Narrow the date range") });
});
