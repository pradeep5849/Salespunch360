import { Prisma } from "@prisma/client";
import { expect, it, vi } from "vitest";
import { DEFAULT_DISPLAY_PREFERENCES } from "../display-preferences";
import type { ProjectActor } from "../projects";
import { formatReport } from "./display";
import { runFinancialReportForActor } from "./service";

const mocks = vi.hoisted(() => ({
  projects: vi.fn(),
  costing: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  db: { project: { findMany: mocks.projects } },
}));
vi.mock("../project-costing", () => ({
  loadProjectCostingForActor: mocks.costing,
}));
vi.mock("../projects", () => ({
  authorizedProjectBranchIds: async () => ["branch"],
  projectRecordScope: () => ({ companyId: "company", branchId: "branch" }),
}));

it("shows the saved budget alongside actual cost and variance in the report and export", async () => {
  const actor = {
    companyId: "company",
    accountRole: "ACCOUNT_ADMIN",
  } as ProjectActor;
  mocks.projects.mockResolvedValue([
    { id: "project", name: "Project", projectNumber: "P-1" },
  ]);
  mocks.costing.mockResolvedValue({
    budget: new Prisma.Decimal("170.25"),
    metrics: {
      contractRevenueBase: new Prisma.Decimal("300"),
      actualCost: new Prisma.Decimal("42"),
      profit: new Prisma.Decimal("35"),
      budgetVariance: new Prisma.Decimal("128.25"),
    },
  });

  const report = await runFinancialReportForActor(
    actor,
    "budget-vs-actual",
    {},
  );
  const budgetIndex = report.columns.indexOf("Budget");
  expect(report.columns.slice(budgetIndex, budgetIndex + 2)).toEqual([
    "Budget",
    "Actual Cost",
  ]);
  expect(report.rows[0]?.slice(budgetIndex)).toEqual([
    "170.25",
    "42",
    "35",
    "128.25",
  ]);
  expect(
    formatReport(report, DEFAULT_DISPLAY_PREFERENCES, true).rows[0]?.[
      budgetIndex
    ],
  ).toBe("170.25");
  const projectReport = await runFinancialReportForActor(actor, "projects", {});
  expect(projectReport.columns).not.toContain("Budget");
});
