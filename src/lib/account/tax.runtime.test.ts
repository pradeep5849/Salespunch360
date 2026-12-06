import { beforeEach, expect, it, vi } from "vitest";
import { Prisma } from "@prisma/client";

const m = vi.hoisted(() => ({
  documents: vi.fn(),
  expenses: vi.fn(),
  journals: vi.fn(),
  branch: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  db: {
    commercialDocument: { findMany: m.documents },
    expenseTransaction: { findMany: m.expenses },
    journalEntry: { findMany: m.journals },
    branch: { findFirst: m.branch },
  },
}));
vi.mock("@/lib/account/modules", () => ({ requireAccountModules: vi.fn() }));

import { gstReportForActor } from "./tax";
import type { ProjectActor } from "./projects";

const actor = {
  id: "actor",
  companyId: "company",
  accountRole: "ACCOUNT_ADMIN",
  branchAccessScope: "SELECTED_BRANCHES",
  branchIds: ["branch"],
} as ProjectActor;
const D = Prisma.Decimal;

beforeEach(() => {
  vi.clearAllMocks();
  m.documents.mockResolvedValue([]);
  m.expenses.mockResolvedValue([]);
  m.journals.mockResolvedValue([]);
  m.branch.mockResolvedValue({ id: "branch" });
});

it("includes effective posted standalone expenses in GST inward totals and rows", async () => {
  m.expenses.mockResolvedValue([
    {
      id: "expense",
      transactionNumber: "EXP-1",
      transactionDate: new Date("2026-10-12T00:00:00Z"),
      type: "OFFICE_EXPENSE",
      journalEntryId: "journal-posted",
      taxableAmount: new D("100"),
      cgstAmount: new D("9"),
      sgstAmount: new D("9"),
      igstAmount: new D(0),
      cessAmount: new D(0),
    },
    {
      id: "future-reversal",
      transactionNumber: "EXP-2",
      transactionDate: new Date("2026-10-12T00:00:00Z"),
      type: "PROJECT_EXPENSE",
      journalEntryId: "journal-reversed-before-cutoff",
      taxableAmount: new D("50"),
      cgstAmount: new D("4.5"),
      sgstAmount: new D("4.5"),
      igstAmount: new D(0),
      cessAmount: new D(0),
    },
  ]);
  m.journals.mockResolvedValue([{ id: "journal-posted" }]);

  const report = await gstReportForActor(actor, {
    from: "2026-10-01",
    to: "2026-10-31",
  });

  expect(report.rows).toEqual([
    expect.objectContaining({
      id: "expense",
      date: new Date("2026-10-12T00:00:00Z"),
      number: "EXP-1",
      type: "OFFICE_EXPENSE",
      party: "Standalone expense",
      taxable: new D("100"),
      cgst: new D("9"),
      sgst: new D("9"),
      tds: new D(0),
      tcs: new D(0),
    }),
  ]);
  expect(report.inward).toMatchObject({
    taxable: new D("100"),
    cgst: new D("9"),
    sgst: new D("9"),
  });
  expect(report.outward.taxable).toEqual(new D(0));
  expect(m.expenses.mock.calls[0][0].where).toMatchObject({
    companyId: "company",
    branchId: { in: ["branch"] },
    status: { in: ["POSTED", "REVERSED"] },
    type: { not: "OTHER_INCOME" },
    transactionDate: {
      gte: new Date("2026-10-01T00:00:00Z"),
      lte: new Date("2026-10-31T00:00:00Z"),
    },
  });
  expect(m.journals.mock.calls[0][0].where).toMatchObject({
    companyId: "company",
    branchId: { in: ["branch"] },
    entryDate: { lte: new Date("2026-10-31T00:00:00Z") },
    OR: expect.any(Array),
  });
});

it("keeps report rows empty for expenses without an effective posted journal", async () => {
  m.expenses.mockResolvedValue([
    {
      id: "draft-or-void",
      transactionNumber: "EXP-VOID",
      transactionDate: new Date("2026-10-12T00:00:00Z"),
      type: "OFFICE_EXPENSE",
      journalEntryId: "journal-void",
      taxableAmount: new D("100"),
      cgstAmount: new D("9"),
      sgstAmount: new D("9"),
      igstAmount: new D(0),
      cessAmount: new D(0),
    },
  ]);

  const report = await gstReportForActor(actor, {
    from: "2026-10-01",
    to: "2026-10-31",
  });

  expect(report.rows).toEqual([]);
  expect(report.inward.taxable).toEqual(new D(0));
  expect(m.journals).toHaveBeenCalledTimes(1);
});
