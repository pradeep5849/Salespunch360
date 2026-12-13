import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import ExpensesPage from "./page";

vi.mock("@/lib/auth/authorization", () => ({
  AuthorizationError: class extends Error {},
  requirePermission: vi.fn(async () => ({ companyId: "company", accountRole: "ACCOUNT_ADMIN" })),
}));
vi.mock("@/lib/account/branch-context", () => ({
  resolveAccountBranchContext: vi.fn(async () => ({
    context: { mode: "BRANCH", branchId: "east", branchName: "East" },
    branches: [],
  })),
}));
vi.mock("@/lib/db", () => ({
  db: { expenseCategory: { findMany: vi.fn(async () => []) } },
}));
vi.mock("@/lib/account/expenses", () => ({
  expensePageForActor: vi.fn(async () => ({
    rows: [],
    summary: { expense: "0", income: "0" },
  })),
  expenseSummaryForActor: vi.fn(async () => ({ categories: [] })),
}));
vi.mock("@/components/account/expense-overview", () => ({
  ExpenseOverview: () => null,
}));
vi.mock("@/components/account/display-preferences", () => ({
  AccountDate: () => null,
  ClientMoney: () => null,
}));

it("explains a successfully loaded empty branch and retains the authorized create link", async () => {
  const html = renderToStaticMarkup(await ExpensesPage({ searchParams: Promise.resolve({}) }));
  expect(html).toContain("No expenses have been recorded for this scope.");
  expect(html).toContain('href="/workspace/account/expenses/new?branchId=east"');
  expect(html).not.toContain("Clear filters");
});

it("explains zero filtered matches and clears filters inside the same branch", async () => {
  const html = renderToStaticMarkup(await ExpensesPage({ searchParams: Promise.resolve({ q: "Travel" }) }));
  expect(html).toContain("No expenses match these filters.");
  expect(html).toContain('href="/workspace/account/expenses?branchId=east">Clear filters');
});
