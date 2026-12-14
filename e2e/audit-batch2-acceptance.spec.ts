import { randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { hash } from "@node-rs/argon2";
import { expect, test, type Page } from "@playwright/test";

const db = new PrismaClient();
const companyId = randomUUID();
const branchId = randomUUID();
const userId = randomUUID();
const fyId = randomUUID();
const cashId = randomUUID();
const incomeId = randomUUID();
const vendorId = randomUUID();
const productId = randomUUID();
const password = "Batch2-browser-fixture-934!";
const email = `${userId}@example.test`;

async function signIn(page: Page) {
  test.setTimeout(90000);
  await page.goto("/sign-in");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign In", exact: true }).click();
  await expect(page).toHaveURL(/workspace\/account/, { timeout: 25000 });
}

test.beforeAll(async () => {
  const url = new URL(process.env.DATABASE_URL ?? "");
  if (
    !["localhost", "127.0.0.1"].includes(url.hostname) ||
    !url.pathname.endsWith("_ci")
  ) {
    throw new Error("Browser tests require isolated local *_ci database");
  }
  await db.company.create({
    data: {
      id: companyId,
      name: "Batch 2 browser fixture",
      slug: `batch2-browser-${companyId}`,
      productEdition: "SALESPUNCH360_ACCOUNT",
      subscriptionStatus: "TRIAL",
      trialStartedAt: new Date(),
      trialEndsAt: new Date(Date.now() + 7 * 86400000),
    },
  });
  await db.accountSettings.create({
    data: {
      companyId,
      enabledModules: ["INVENTORY", "EXPENSES", "SALES"],
      itemSettings: { enabled: true },
    },
  });
  await db.branch.create({
    data: {
      id: branchId,
      companyId,
      name: "Primary branch",
      code: "PRIMARY",
      isPrimary: true,
    },
  });
  await db.user.create({
    data: {
      id: userId,
      companyId,
      name: "Batch 2 Admin",
      email,
      passwordHash: await hash(password),
      role: "ACCOUNT_USER",
      accountRole: "ACCOUNT_ADMIN",
      accountAccessActive: true,
      emailVerifiedAt: new Date(),
    },
  });
  await db.financialYear.create({
    data: {
      id: fyId,
      companyId,
      name: "2026-27",
      startDate: new Date("2026-04-01"),
      endDate: new Date("2027-03-31"),
    },
  });
  await db.ledgerAccount.createMany({
    data: [
      {
        id: cashId,
        companyId,
        code: "100",
        name: "Cash",
        accountClass: "ASSET",
        normalBalance: "DEBIT",
        systemKey: "CASH",
      },
      {
        id: incomeId,
        companyId,
        code: "400",
        name: "Income",
        accountClass: "INCOME",
        normalBalance: "CREDIT",
      },
    ],
  });
  await db.vendor.create({
    data: {
      id: vendorId,
      companyId,
      name: "Batch2 Supplier",
    },
  });
  await db.accountProduct.create({
    data: {
      id: productId,
      companyId,
      name: "Steel Rod 12mm",
      trackInventory: false,
      costPrice: 120,
      salePrice: 150,
    },
  });
});

test.afterAll(async () => {
  await db.mobileSession.deleteMany({ where: { userId } });
  await db.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.account_cleanup_company_id',${companyId},true)`;
    await tx.accountingAuditEvent.deleteMany({ where: { companyId } });
    await tx.journalLine.deleteMany({ where: { companyId } });
    await tx.journalEntry.deleteMany({ where: { companyId } });
  });
  await db.accountProduct.deleteMany({ where: { companyId } });
  await db.vendor.deleteMany({ where: { companyId } });
  await db.accountingPeriodLock.deleteMany({ where: { companyId } });
  await db.ledgerAccount.deleteMany({ where: { companyId } });
  await db.financialYear.deleteMany({ where: { companyId } });
  await db.numberingSeries.deleteMany({ where: { companyId } });
  await db.accountOperationalAudit.deleteMany({ where: { companyId } });
  await db.accountSettings.deleteMany({ where: { companyId } });
  await db.user.deleteMany({ where: { companyId } });
  await db.branch.deleteMany({ where: { companyId } });
  await db.company.deleteMany({ where: { id: companyId } });
  await db.$disconnect();
});

test("A048-F08 & A071-F01 / A107-F04: dashboard renders cleanly and Transaction Settings persists IMAGE shareAs", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await signIn(page);

  await page.goto("/workspace/account/dashboard");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

  await page.goto("/workspace/account/settings/transactions");
  const shareSelect = page.getByLabel("Share Transaction as");
  await expect(shareSelect).toBeVisible();
  await shareSelect.selectOption("IMAGE");
  await page.getByRole("button", { name: /Save transaction settings/i }).click();
  await expect(page.getByText(/saved/i)).toBeVisible({ timeout: 10000 });
  await page.reload();
  await expect(page.getByLabel("Share Transaction as")).toHaveValue("IMAGE");
  expect(errors).toEqual([]);
});

test("A084-F03 & A104-F04: Cash Flow report shows Opening/Closing cash and WhatsApp share actions", async ({
  page,
}) => {
  await signIn(page);
  await page.goto("/workspace/account/reports/cash-flow");
  await page.getByLabel("From", { exact: true }).fill("2026-04-01");
  await page.getByLabel("To / As of", { exact: true }).fill("2026-12-31");
  await page.getByRole("button", { name: /Generate report/i }).click();
  await expect(page.getByText("Opening cash")).toBeVisible({ timeout: 15000 });
  await expect(page.getByText("Closing cash")).toBeVisible();
  await expect(page.getByRole("button", { name: "Share on WhatsApp" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Share PDF" })).toBeVisible();
});

test("A109-F05 & A109-F06: Purchase Bill editor supports item search, inline Add New Item, Save & New, and More options", async ({
  page,
}) => {
  await signIn(page);
  await page.goto("/workspace/account/transactions/new?type=PURCHASE_BILL");
  await page.getByLabel("Line type").selectOption("MATERIAL");
  await expect(page.getByLabel("Search items")).toBeVisible();
  await expect(page.getByRole("button", { name: "Add New Item" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Save & New" })).toBeVisible();
  await page.getByText("⋮ More options").click();
  await expect(page.getByRole("button", { name: "Share (save draft first)" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Print (save draft first)" })).toBeVisible();
});
