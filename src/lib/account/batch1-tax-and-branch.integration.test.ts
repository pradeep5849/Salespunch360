import { randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

const url = process.env.ACCOUNT_INTEGRATION_DATABASE_URL;
if (
  url &&
  (!["127.0.0.1", "localhost"].includes(new URL(url).hostname) ||
    !new URL(url).pathname.endsWith("_test"))
) {
  throw new Error("Local isolated test database required");
}

const client = new PrismaClient({
  datasources: {
    db: {
      url: url ?? "postgresql://test:test@127.0.0.1:55432/salespunch360_test",
    },
  },
});

vi.mock("@/lib/db", () => ({
  db: new Proxy({}, { get: (_, k) => client[k as keyof PrismaClient] }),
}));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => undefined }),
}));

import { createExpenseForActor, expenseOptionsForActor } from "./expenses";
import { mobileCreateExpense } from "@/lib/mobile/account-expenses";
import {
  mobileAccountBootstrap,
  mobileAccountDashboard,
  mobileAccountHome,
} from "@/lib/mobile/account";
import type { MobileAppPrincipal } from "@/lib/mobile/auth";

const companyId = randomUUID();
const activeBranchId = randomUUID();
const secondBranchId = randomUUID();
const inactiveBranchId = randomUUID();
const adminId = randomUUID();
const restrictedUserId = randomUUID();
const fyId = randomUUID();
const expenseLedgerId = randomUUID();
const incomeLedgerId = randomUUID();
const cashLedgerId = randomUUID();
const inputTaxLedgerId = randomUUID();
const cgstItcLedgerId = randomUUID();
const sgstItcLedgerId = randomUUID();
const igstItcLedgerId = randomUUID();
const cessItcLedgerId = randomUUID();
const cashAccountId = randomUUID();
const expenseCategoryId = randomUUID();
const incomeCategoryId = randomUUID();

import type { ProjectActor } from "./projects";

const adminPrincipal: MobileAppPrincipal = {
  id: adminId,
  name: "Tax Admin",
  email: `${adminId}@example.test`,
  role: "ACCOUNT_USER",
  salesRole: null,
  managerType: null,
  accountRole: "ACCOUNT_ADMIN",
  companyId,
  productEdition: "SALESPUNCH360_ACCOUNT",
  branchAccessScope: "ALL_BRANCHES",
  branchIds: [activeBranchId, secondBranchId],
  authorizedWorkspaces: ["ACCOUNT"],
};

const restrictedPrincipal: MobileAppPrincipal = {
  id: restrictedUserId,
  name: "Branch Accountant",
  email: `${restrictedUserId}@example.test`,
  role: "ACCOUNT_USER",
  salesRole: null,
  managerType: null,
  accountRole: "ACCOUNTANT",
  companyId,
  productEdition: "SALESPUNCH360_ACCOUNT",
  branchAccessScope: "SELECTED_BRANCHES",
  branchIds: [activeBranchId],
  authorizedWorkspaces: ["ACCOUNT"],
};

const adminActor = {
  id: adminId,
  companyId,
  accountRole: "ACCOUNT_ADMIN",
  branchAccessScope: "ALL_BRANCHES",
  branchIds: [activeBranchId, secondBranchId],
} as ProjectActor;

describe.skipIf(!url)(
  "Batch 1 isolated PostgreSQL acceptance (A051-F06 tax parity, A063-F02 branch scope)",
  () => {
    beforeAll(async () => {
      await client.company.create({
        data: {
          id: companyId,
          name: "Tax Parity Co",
          slug: `tax-parity-${companyId}`,
          productEdition: "SALESPUNCH360_ACCOUNT",
          subscriptionStatus: "TRIAL",
          trialStartedAt: new Date(),
          trialEndsAt: new Date(Date.now() + 7 * 86400000),
        },
      });
      await client.accountSettings.create({
        data: {
          companyId,
          enabledModules: ["EXPENSES", "INVENTORY", "SALES"],
          itemSettings: { enabled: true },
          defaultStateCode: "27",
          defaultTaxMode: "INCLUSIVE",
          compositionEnabled: false,
        },
      });
      await client.branch.createMany({
        data: [
          {
            id: activeBranchId,
            companyId,
            name: "Active West",
            code: "WEST",
            isPrimary: true,
            isActive: true,
          },
          {
            id: secondBranchId,
            companyId,
            name: "Active East",
            code: "EAST",
            isPrimary: false,
            isActive: true,
          },
          {
            id: inactiveBranchId,
            companyId,
            name: "Closed Branch",
            code: "CLOSED",
            isPrimary: false,
            isActive: false,
          },
        ],
      });
      await client.user.createMany({
        data: [
          {
            id: adminId,
            companyId,
            name: "Tax Admin",
            email: adminPrincipal.email,
            passwordHash: "hash",
            role: "ACCOUNT_USER",
            accountRole: "ACCOUNT_ADMIN",
            accountAccessActive: true,
            branchAccessScope: "ALL_BRANCHES",
          },
          {
            id: restrictedUserId,
            companyId,
            name: "Branch Accountant",
            email: restrictedPrincipal.email,
            passwordHash: "hash",
            role: "ACCOUNT_USER",
            accountRole: "ACCOUNTANT",
            accountAccessActive: true,
            branchAccessScope: "SELECTED_BRANCHES",
          },
        ],
      });
      await client.userBranchAccess.create({
        data: {
          userId: restrictedUserId,
          branchId: activeBranchId,
        },
      });
      await client.financialYear.create({
        data: {
          id: fyId,
          companyId,
          name: "2026-27",
          startDate: new Date("2026-04-01"),
          endDate: new Date("2027-03-31"),
          status: "OPEN",
        },
      });
      await client.ledgerAccount.createMany({
        data: [
          {
            id: expenseLedgerId,
            companyId,
            code: "5010",
            name: "Office Expense",
            accountClass: "EXPENSE",
            normalBalance: "DEBIT",
            systemKey: "OFFICE_EXPENSE",
          },
          {
            id: incomeLedgerId,
            companyId,
            code: "4110",
            name: "Other Income",
            accountClass: "INCOME",
            normalBalance: "CREDIT",
            systemKey: "OTHER_INCOME",
          },
          {
            id: cashLedgerId,
            companyId,
            code: "1010",
            name: "Cash in Hand",
            accountClass: "ASSET",
            normalBalance: "DEBIT",
            systemKey: "CASH",
          },
          {
            id: inputTaxLedgerId,
            companyId,
            code: "1310",
            name: "Input Tax Credit",
            accountClass: "ASSET",
            normalBalance: "DEBIT",
            systemKey: "INPUT_TAX_CREDIT",
          },
          {
            id: cgstItcLedgerId,
            companyId,
            code: "1311",
            name: "CGST Input Credit",
            accountClass: "ASSET",
            normalBalance: "DEBIT",
            systemKey: "CGST_ITC",
          },
          {
            id: sgstItcLedgerId,
            companyId,
            code: "1312",
            name: "SGST Input Credit",
            accountClass: "ASSET",
            normalBalance: "DEBIT",
            systemKey: "SGST_ITC",
          },
          {
            id: igstItcLedgerId,
            companyId,
            code: "1313",
            name: "IGST Input Credit",
            accountClass: "ASSET",
            normalBalance: "DEBIT",
            systemKey: "IGST_ITC",
          },
          {
            id: cessItcLedgerId,
            companyId,
            code: "1315",
            name: "CESS Input Credit",
            accountClass: "ASSET",
            normalBalance: "DEBIT",
            systemKey: "CESS_ITC",
          },
        ],
      });
      await client.moneyAccount.create({
        data: {
          id: cashAccountId,
          companyId,
          branchId: activeBranchId,
          name: "Main Cash",
          type: "CASH",
          ledgerAccountId: cashLedgerId,
          isActive: true,
        },
      });
      await client.expenseCategory.createMany({
        data: [
          {
            id: expenseCategoryId,
            companyId,
            name: "Operations",
            scope: "EXPENSE",
            defaultLedgerAccountId: expenseLedgerId,
            isActive: true,
          },
          {
            id: incomeCategoryId,
            companyId,
            name: "Scrap Recovery",
            scope: "INCOME",
            defaultLedgerAccountId: incomeLedgerId,
            isActive: true,
          },
        ],
      });
    });

    afterAll(async () => {
      await client.company.delete({ where: { id: companyId } }).catch(() => {});
      await client.$disconnect();
    });

    it("A051-F06 produces identical totals and balanced journals across Web and Mobile for all 6 tax fixtures and defaults", async () => {
      const options = await expenseOptionsForActor(adminActor);
      expect(options.defaultTaxMode).toBe("INCLUSIVE");
      expect(options.defaultStateCode).toBe("27");
      expect(options.compositionEnabled).toBe(false);

      const fixtures = [
        {
          label: "exclusive-same-state",
          taxableAmount: "1000.00",
          taxRate: "18",
          cessRate: "0",
          taxMode: "EXCLUSIVE" as const,
          taxCreditTreatment: "ELIGIBLE" as const,
          stateOfSupplyCode: "27",
          expectCgst: "90",
          expectSgst: "90",
          expectIgst: "0",
          expectCess: "0",
          expectTotal: "1180",
          expectInputTaxLine: true,
        },
        {
          label: "inclusive-same-state",
          taxableAmount: "1180.00",
          taxRate: "18",
          cessRate: "0",
          taxMode: "INCLUSIVE" as const,
          taxCreditTreatment: "ELIGIBLE" as const,
          stateOfSupplyCode: "27",
          expectCgst: "90",
          expectSgst: "90",
          expectIgst: "0",
          expectCess: "0",
          expectTotal: "1180",
          expectInputTaxLine: true,
        },
        {
          label: "exclusive-with-cess",
          taxableAmount: "1000.00",
          taxRate: "18",
          cessRate: "12",
          taxMode: "EXCLUSIVE" as const,
          taxCreditTreatment: "ELIGIBLE" as const,
          stateOfSupplyCode: "27",
          expectCgst: "90",
          expectSgst: "90",
          expectIgst: "0",
          expectCess: "120",
          expectTotal: "1300",
          expectInputTaxLine: true,
        },
        {
          label: "blocked-itc",
          taxableAmount: "1000.00",
          taxRate: "18",
          cessRate: "0",
          taxMode: "EXCLUSIVE" as const,
          taxCreditTreatment: "BLOCKED" as const,
          stateOfSupplyCode: "27",
          expectCgst: "90",
          expectSgst: "90",
          expectIgst: "0",
          expectCess: "0",
          expectTotal: "1180",
          expectInputTaxLine: false,
        },
        {
          label: "ineligible-itc",
          taxableAmount: "1000.00",
          taxRate: "18",
          cessRate: "0",
          taxMode: "EXCLUSIVE" as const,
          taxCreditTreatment: "INELIGIBLE" as const,
          stateOfSupplyCode: "27",
          expectCgst: "90",
          expectSgst: "90",
          expectIgst: "0",
          expectCess: "0",
          expectTotal: "1180",
          expectInputTaxLine: false,
        },
        {
          label: "inter-state-igst",
          taxableAmount: "1000.00",
          taxRate: "18",
          cessRate: "0",
          taxMode: "EXCLUSIVE" as const,
          taxCreditTreatment: "ELIGIBLE" as const,
          stateOfSupplyCode: "29",
          expectCgst: "0",
          expectSgst: "0",
          expectIgst: "180",
          expectCess: "0",
          expectTotal: "1180",
          expectInputTaxLine: true,
        },
      ];

      for (const fixture of fixtures) {
        const basePayload = {
          type: "OFFICE_EXPENSE" as const,
          branchId: activeBranchId,
          categoryId: expenseCategoryId,
          moneyAccountId: cashAccountId,
          transactionDate: "2026-08-15",
          taxableAmount: fixture.taxableAmount,
          taxRate: fixture.taxRate,
          cessRate: fixture.cessRate,
          taxMode: fixture.taxMode,
          taxCreditTreatment: fixture.taxCreditTreatment,
          stateOfSupplyCode: fixture.stateOfSupplyCode,
          recordAsPaid: true,
          reference: fixture.label,
        };

        const webRow = await createExpenseForActor(adminActor, {
          ...basePayload,
          requestKey: randomUUID(),
        });
        const mobileRow = await mobileCreateExpense(adminPrincipal, {
          ...basePayload,
          requestKey: randomUUID(),
        });

        // Verify exact totals parity between Web and Mobile.
        for (const row of [webRow, mobileRow]) {
          expect(Number(row.cgstAmount), fixture.label).toBe(
            Number(fixture.expectCgst),
          );
          expect(Number(row.sgstAmount), fixture.label).toBe(
            Number(fixture.expectSgst),
          );
          expect(Number(row.igstAmount), fixture.label).toBe(
            Number(fixture.expectIgst),
          );
          expect(Number(row.cessAmount), fixture.label).toBe(
            Number(fixture.expectCess),
          );
          expect(Number(row.totalAmount), fixture.label).toBe(
            Number(fixture.expectTotal),
          );
          expect(row.journalEntryId, fixture.label).toBeTruthy();
        }

        // Verify identical balanced journal structure across Web & Mobile.
        const [webLines, mobileLines] = await Promise.all([
          client.journalLine.findMany({
            where: { journalEntryId: webRow.journalEntryId! },
            orderBy: [{ ledgerAccountId: "asc" }, { debit: "desc" }],
          }),
          client.journalLine.findMany({
            where: { journalEntryId: mobileRow.journalEntryId! },
            orderBy: [{ ledgerAccountId: "asc" }, { debit: "desc" }],
          }),
        ]);
        const normalize = (lines: typeof webLines) =>
          lines.map((l) => ({
            ledgerAccountId: l.ledgerAccountId,
            debit: Number(l.debit),
            credit: Number(l.credit),
          }));
        expect(normalize(mobileLines), fixture.label).toEqual(
          normalize(webLines),
        );
        const totalDebit = webLines.reduce((s, l) => s + Number(l.debit), 0);
        const totalCredit = webLines.reduce((s, l) => s + Number(l.credit), 0);
        expect(totalDebit, fixture.label).toBe(totalCredit);
        expect(totalDebit, fixture.label).toBe(Number(fixture.expectTotal));

        const itcLedgers = new Set<string>([
          inputTaxLedgerId,
          cgstItcLedgerId,
          sgstItcLedgerId,
          igstItcLedgerId,
          cessItcLedgerId,
        ]);
        const hasInputTaxDebit = webLines.some(
          (l) => itcLedgers.has(l.ledgerAccountId) && Number(l.debit) > 0,
        );
        expect(hasInputTaxDebit, fixture.label).toBe(
          fixture.expectInputTaxLine,
        );
      }

      // Taxed Other Income remains explicitly rejected on mobile API.
      await expect(
        mobileCreateExpense(adminPrincipal, {
          type: "OTHER_INCOME",
          branchId: activeBranchId,
          categoryId: incomeCategoryId,
          moneyAccountId: cashAccountId,
          transactionDate: "2026-08-15",
          taxableAmount: "500.00",
          taxRate: "18",
          requestKey: randomUUID(),
        }),
      ).rejects.toThrow("OTHER_INCOME_TAX_REQUIRES_A12");
    });

    it("A063-F02 rejects inactive branch IDs and unauthorized All Branches consolidation across mobile bootstrap, dashboard and home", async () => {
      // Inactive branch is rejected for both admin and branch-scoped user.
      await expect(
        mobileAccountBootstrap(adminPrincipal, { branchId: inactiveBranchId }),
      ).rejects.toThrow();
      await expect(
        mobileAccountDashboard(adminPrincipal, { branchId: inactiveBranchId }),
      ).rejects.toThrow();
      await expect(
        mobileAccountHome(adminPrincipal, { branchId: inactiveBranchId }),
      ).rejects.toThrow();

      // SELECTED_BRANCHES user cannot request scope=all or unassigned branch.
      await expect(
        mobileAccountBootstrap(restrictedPrincipal, { scope: "all" }),
      ).rejects.toThrow();
      await expect(
        mobileAccountDashboard(restrictedPrincipal, { scope: "all" }),
      ).rejects.toThrow();
      await expect(
        mobileAccountHome(restrictedPrincipal, { scope: "all" }),
      ).rejects.toThrow();
      await expect(
        mobileAccountBootstrap(restrictedPrincipal, {
          branchId: secondBranchId,
        }),
      ).rejects.toThrow();

      // Admin CAN switch to active secondBranch and All Branches; restricted user gets only assigned branch.
      const adminCompany = await mobileAccountBootstrap(adminPrincipal, {
        scope: "all",
      });
      expect(adminCompany.branch.mode).toBe("COMPANY");
      expect(adminCompany.canConsolidate).toBe(true);
      expect(adminCompany.availableBranches.map((b) => b.id)).not.toContain(
        inactiveBranchId,
      );

      const restrictedAllowed = await mobileAccountBootstrap(
        restrictedPrincipal,
        { branchId: activeBranchId },
      );
      expect(restrictedAllowed.branch.mode).toBe("BRANCH");
      expect(restrictedAllowed.branch.branchId).toBe(activeBranchId);
      expect(restrictedAllowed.canConsolidate).toBe(false);
    });
  },
);
