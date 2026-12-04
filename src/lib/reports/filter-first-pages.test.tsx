import { beforeEach, describe, it, expect, vi } from "vitest";
const m = vi.hoisted(() => ({
  run: vi.fn(),
  actor: vi.fn(),
  options: vi.fn(),
  attendance: vi.fn(),
  checkIns: vi.fn(),
  leads: vi.fn(),
  expenses: vi.fn(),
  geofence: vi.fn(),
  gps: vi.fn(),
  targets: vi.fn(),
}));
vi.mock("@/components/workspace/report-session", () => ({
  ReportForm: ({ children }: { children: React.ReactNode }) => (
    <form>
      {children}
      <button>Generate Report</button>
      <button>Reset</button>
    </form>
  ),
  ReportResults: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
  ReportEmployeeSelect: () => null,
}));
vi.mock("@/components/workspace/report-filters", () => ({
  Filters: ({
    filters,
  }: {
    filters: { startText: string; endText: string };
  }) => (
    <form>
      <input name="start" defaultValue={filters.startText} />
      <input name="end" defaultValue={filters.endText} />
      <button>Generate Report</button>
    </form>
  ),
}));
vi.mock("@/lib/account/reports/service", () => ({
  runFinancialReport: m.run,
  reportOptions: m.options,
}));
vi.mock("@/lib/account/reports/loan-statement", () => ({
  loanStatementOptions: async () => [],
}));
vi.mock("@/lib/account/reports/bank-statement", () => ({
  bankStatementOptions: async () => [],
}));
vi.mock("@/lib/account/reports/item-discount", () => ({
  itemDiscountCategories: async () => [],
}));
vi.mock("@/lib/account/reports/stock-detail-options", () => ({
  stockDetailCategories: async () => [],
}));
vi.mock("@/lib/reports/scope", () => ({
  reportActor: m.actor,
  resolveEmployeeScope: async () => [],
}));
vi.mock("@/lib/reports/attendance", () => ({ attendanceReport: m.attendance }));
vi.mock("@/lib/reports/check-ins", () => ({ checkInReport: m.checkIns }));
vi.mock("@/lib/reports/leads", () => ({ leadReport: m.leads }));
vi.mock("@/lib/reports/expenses", () => ({ expenseReport: m.expenses }));
vi.mock("@/lib/reports/geofence", () => ({ geofenceReport: m.geofence }));
vi.mock("@/lib/reports/gps", () => ({ gpsReport: m.gps }));
vi.mock("@/lib/targets/service", () => ({
  monthlyTargetRowsForActor: m.targets,
}));
vi.mock("@/lib/db", () => ({ db: { customer: { findMany: async () => [] } } }));
vi.mock("@/lib/branches/operational-scope", () => ({
  operationalBranchContext: async () => ({ branchId: "branch" }),
}));
import AccountPage from "@/app/workspace/account/reports/[report]/page";
import Attendance from "@/app/workspace/reports/attendance/page";
import CheckIns from "@/app/workspace/reports/check-ins/page";
import Advanced from "@/app/workspace/reports/check-ins/advanced/page";
import Leads from "@/app/workspace/reports/leads/page";
import Expenses from "@/app/workspace/reports/expenses/page";
import Geofence from "@/app/workspace/reports/geofence-breaches/page";
import Gps from "@/app/workspace/reports/gps/page";
import Targets from "@/app/workspace/reports/targets/page";
import { ACCOUNT_REPORT_KEYS } from "@/lib/account/reports/catalogue";
import { renderToStaticMarkup } from "react-dom/server";
beforeEach(() => {
  vi.clearAllMocks();
  m.actor.mockResolvedValue({ salesRole: "ADMIN", companyId: "company" });
  m.options.mockResolvedValue({
    branches: [],
    projects: [],
    customers: [],
    vendors: [],
    products: [],
    owners: [],
    ledgers: [],
  });
  m.run.mockResolvedValue({
    title: "Generated",
    rows: [],
    columns: ["Amount"],
  });
});
describe("every Account report is filter-first", () => {
  for (const report of ACCOUNT_REPORT_KEYS)
    it(`${report}: no initial dataset and no invented dates`, async () => {
      const html = renderToStaticMarkup(
        await AccountPage({
          params: Promise.resolve({ report }),
          searchParams: Promise.resolve({}),
        }),
      );
      expect(m.run).not.toHaveBeenCalled();
      expect(html).toContain("Generate Report");
      expect(html).not.toMatch(/value="\d{4}-\d{2}-\d{2}"/);
      expect(html).not.toContain("/csv?");
    });
  it("dates in a navigation URL do not execute a report", async () => {
    await AccountPage({
      params: Promise.resolve({ report: "sale-report" }),
      searchParams: Promise.resolve({ from: "2026-01-01", to: "2026-01-31" }),
    });
    expect(m.run).not.toHaveBeenCalled();
  });
  it("executes and exports only the explicitly generated selection", async () => {
    const html = renderToStaticMarkup(
      await AccountPage({
        params: Promise.resolve({ report: "sac-sales" }),
        searchParams: Promise.resolve({
          generate: "1",
          from: "2026-01-01",
          to: "2026-01-31",
          classificationSide: "PURCHASES",
        }),
      }),
    );
    expect(m.run).toHaveBeenCalledWith(
      "sac-sales",
      expect.objectContaining({
        classificationSide: "PURCHASES",
        from: "2026-01-01",
        to: "2026-01-31",
      }),
    );
    expect(html).toContain("classificationSide=PURCHASES");
  });
  it("missing required dates cannot run", async () => {
    await AccountPage({
      params: Promise.resolve({ report: "sale-report" }),
      searchParams: Promise.resolve({ generate: "1" }),
    });
    expect(m.run).not.toHaveBeenCalled();
  });
});
it("retains an unavailable saved financial selection instead of broadening it to All", async () => {
  const selected = "00000000-0000-4000-8000-000000000099";
  const html = renderToStaticMarkup(
    await AccountPage({
      params: Promise.resolve({ report: "invoices" }),
      searchParams: Promise.resolve({ customerId: selected }),
    }),
  );
  expect(html).toContain(`value="${selected}" selected=""`);
  expect(html).toContain("Unavailable selection");
  expect(m.run).not.toHaveBeenCalled();
});

describe("all Sales report entry points", () => {
  for (const role of ["PRIMARY_ADMIN", "ADMIN", "MANAGER", "SALES"])
    for (const [name, Page] of Object.entries({
      Attendance,
      CheckIns,
      Advanced,
      Leads,
      Expenses,
      Geofence,
      Gps,
      Targets,
    }))
      it(`${role} ${name}: metadata only on first open`, async () => {
        m.actor.mockResolvedValue({ salesRole: role, companyId: "company" });
        await Page({ searchParams: Promise.resolve({}) });
        for (const spy of [
          m.attendance,
          m.checkIns,
          m.leads,
          m.expenses,
          m.geofence,
          m.gps,
          m.targets,
        ])
          expect(spy).not.toHaveBeenCalled();
      });
});
