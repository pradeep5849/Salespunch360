import { beforeEach, describe, expect, it, vi } from "vitest";
import { Prisma } from "@prisma/client";

const D = Prisma.Decimal;
const calls = vi.hoisted(() => ({
  owners: vi.fn(),
  aggregate: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  db: {
    $transaction: async (fn: (tx: unknown) => unknown) =>
      fn({
        ownerFinancialAccount: { findMany: calls.owners },
        journalLine: { aggregate: calls.aggregate },
      }),
    ownerFinancialAccount: { findMany: calls.owners },
    journalLine: { aggregate: calls.aggregate },
  },
}));

vi.mock("@/lib/auth/authorization", () => ({
  AuthorizationError: class extends Error {},
}));

import { ownerCapitalSummaryForActor } from "./owner-capital-summary";
import { assertOpeningAllocation, openingOutstanding } from "./opening-balances";
import type { ProjectActor } from "./projects";

const actor = {
  id: "admin-1",
  companyId: "company-1",
  accountRole: "ACCOUNT_ADMIN",
  isActive: true,
  accountAccessActive: true,
  branchAccessScope: "ALL_BRANCHES",
  branchIds: [],
} as unknown as ProjectActor;

describe("multi-partner opening balance validation (3-partner INR 30 lakh scenario)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("aggregates historical capital for three partners totaling INR 30,00,000 balanced against INR 30,00,000 assets", async () => {
    const partnerLedgers = [
      { capitalLedgerId: "cap-partner-a" }, // ₹12,00,000
      { capitalLedgerId: "cap-partner-b" }, // ₹10,00,000
      { capitalLedgerId: "cap-partner-c" }, // ₹8,00,000
    ];
    const totalCapital = new D("1200000.00")
      .add("1000000.00")
      .add("800000.00");

    calls.owners.mockResolvedValue(partnerLedgers);
    calls.aggregate
      // Owner capital ledgers sum (credit - debit)
      .mockResolvedValueOnce({
        _sum: { credit: totalCapital, debit: new D("0.00") },
      })
      // Asset-class ledgers sum (debit - credit)
      .mockResolvedValueOnce({
        _sum: { debit: new D("3000000.00"), credit: new D("0.00") },
      });

    const summary = await ownerCapitalSummaryForActor(actor);
    expect(summary).toEqual({
      ownerCount: 3,
      capital: "3000000.00",
      companyAssets: "3000000.00",
    });
    expect(calls.aggregate.mock.calls[0][0].where.ledgerAccountId).toEqual({
      in: ["cap-partner-a", "cap-partner-b", "cap-partner-c"],
    });
    // Ensure company-wide ALL_BRANCHES does not over-filter branchId
    expect(
      calls.aggregate.mock.calls[0][0].where.journalEntry.branchId,
    ).toBeUndefined();
  });

  it("prevents over-allocation and cross-tenant corruption on opening balance settlements", () => {
    const opening = {
      companyId: "company-1",
      branchId: "branch-1",
      partyType: "CUSTOMER" as const,
      partyId: "party-1",
      amount: new D("1000000.00"),
    };
    expect(
      openingOutstanding(opening.amount, [new D("400000.00"), new D("600000.00")]).toFixed(2),
    ).toBe("0.00");
    expect(() =>
      assertOpeningAllocation(
        opening,
        { ...opening, amount: new D("100000.01") },
        [new D("900000.00")],
      ),
    ).toThrow("OPENING_ALLOCATION_EXCEEDS_OUTSTANDING");
    expect(() =>
      assertOpeningAllocation(
        opening,
        { ...opening, companyId: "other-company", amount: new D("100.00") },
        [],
      ),
    ).toThrow("INVALID_OPENING_TENANT");
  });

  it("rejects unauthorized roles from reading company-wide partner capital", async () => {
    await expect(
      ownerCapitalSummaryForActor({
        ...actor,
        accountRole: "DATA_ENTRY",
      } as ProjectActor),
    ).rejects.toThrow();
    expect(calls.owners).not.toHaveBeenCalled();
  });
});
