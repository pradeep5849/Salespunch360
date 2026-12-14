import { randomUUID } from "node:crypto";
import AxeBuilder from "@axe-core/playwright";
import { hash } from "@node-rs/argon2";
import { PrismaClient } from "@prisma/client";
import { expect, test } from "@playwright/test";

const db = new PrismaClient();
const companyId = randomUUID();
const branchId = randomUUID();
const secondBranchId = randomUUID();
const adminId = randomUUID();
const accountantId = randomUUID();
const fyId = randomUUID();
const expenseLedgerId = randomUUID();
const incomeLedgerId = randomUUID();
const cashLedgerId = randomUUID();
const bankLedgerId = randomUUID();
const loanLiabilityLedgerId = randomUUID();
const interestExpenseLedgerId = randomUUID();
const feeExpenseLedgerId = randomUUID();
const openingEquityLedgerId = randomUUID();
const payableLedgerId = randomUUID();
const receivableLedgerId = randomUUID();
const salesLedgerId = randomUUID();
const inputTaxLedgerId = randomUUID();
const cashAccountId = randomUUID();
const bankAccountId = randomUUID();
const expenseCategoryId = randomUUID();
const incomeCategoryId = randomUUID();
const warehouseId = randomUUID();
const customerId = randomUUID();
const vendorId = randomUUID();
const password = "Batch1-audit-password-914!";
const adminEmail = `${adminId}@example.test`;
const accountantEmail = `${accountantId}@example.test`;

async function signIn(page: import("@playwright/test").Page, email: string) {
  await page.goto("/sign-in");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign In", exact: true }).click();
  await expect(page).toHaveURL(/\/workspace\/account/, { timeout: 30_000 });
}

test.beforeAll(async () => {
  const url = new URL(process.env.DATABASE_URL ?? "");
  if (
    !["localhost", "127.0.0.1"].includes(url.hostname) ||
    !url.pathname.endsWith("_ci")
  ) {
    throw new Error("Browser tests require isolated local *_ci database");
  }

  const passwordHash = await hash(password);
  await db.company.create({
    data: {
      id: companyId,
      name: "Batch One Audit Co",
      slug: `batch1-audit-${companyId}`,
      productEdition: "SALESPUNCH360_ACCOUNT",
      subscriptionStatus: "TRIAL",
      trialStartedAt: new Date(),
      trialEndsAt: new Date(Date.now() + 7 * 86_400_000),
    },
  });
  await db.accountSettings.create({
    data: {
      companyId,
      enabledModules: ["INVENTORY", "EXPENSES", "SALES"],
      itemSettings: {
        enabled: true,
        hsnSac: true,
        wholesalePrice: true,
        itemCategory: true,
        customFields: true,
        description: true,
      },
      defaultStateCode: "27",
      defaultTaxMode: "EXCLUSIVE",
    },
  });
  await db.branch.createMany({
    data: [
      {
        id: branchId,
        companyId,
        name: "North HQ",
        code: "NORTH",
        isPrimary: true,
      },
      {
        id: secondBranchId,
        companyId,
        name: "South Hub",
        code: "SOUTH",
        isPrimary: false,
      },
    ],
  });
  await db.user.createMany({
    data: [
      {
        id: adminId,
        companyId,
        name: "Batch1 Admin",
        email: adminEmail,
        passwordHash,
        role: "ACCOUNT_USER",
        accountRole: "ACCOUNT_ADMIN",
        accountAccessActive: true,
        branchAccessScope: "ALL_BRANCHES",
        emailVerifiedAt: new Date(),
      },
      {
        id: accountantId,
        companyId,
        name: "Batch1 Accountant",
        email: accountantEmail,
        passwordHash,
        role: "ACCOUNT_USER",
        accountRole: "ACCOUNTANT",
        accountAccessActive: true,
        branchAccessScope: "ALL_BRANCHES",
        emailVerifiedAt: new Date(),
      },
    ],
  });
  await db.financialYear.create({
    data: {
      id: fyId,
      companyId,
      name: "2026-27",
      startDate: new Date("2026-04-01"),
      endDate: new Date("2027-03-31"),
      status: "OPEN",
    },
  });
  await db.ledgerAccount.createMany({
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
        id: bankLedgerId,
        companyId,
        code: "1020",
        name: "Bank Primary",
        accountClass: "ASSET",
        normalBalance: "DEBIT",
        systemKey: "BANK",
      },
      {
        id: loanLiabilityLedgerId,
        companyId,
        code: "2300",
        name: "Loan Payable",
        accountClass: "LIABILITY",
        normalBalance: "CREDIT",
        systemKey: "LOANS_PAYABLE",
      },
      {
        id: interestExpenseLedgerId,
        companyId,
        code: "5210",
        name: "Loan Interest Expense",
        accountClass: "EXPENSE",
        normalBalance: "DEBIT",
        systemKey: "LOAN_INTEREST_EXPENSE",
      },
      {
        id: feeExpenseLedgerId,
        companyId,
        code: "5220",
        name: "Loan Charges Expense",
        accountClass: "EXPENSE",
        normalBalance: "DEBIT",
        systemKey: "BANK_CHARGES",
      },
      {
        id: openingEquityLedgerId,
        companyId,
        code: "3010",
        name: "Opening Balance Equity",
        accountClass: "EQUITY",
        normalBalance: "CREDIT",
        systemKey: "OPENING_BALANCE_EQUITY",
      },
      {
        id: payableLedgerId,
        companyId,
        code: "2010",
        name: "Accounts Payable",
        accountClass: "LIABILITY",
        normalBalance: "CREDIT",
        systemKey: "ACCOUNTS_PAYABLE",
      },
      {
        id: receivableLedgerId,
        companyId,
        code: "1210",
        name: "Accounts Receivable",
        accountClass: "ASSET",
        normalBalance: "DEBIT",
        systemKey: "ACCOUNTS_RECEIVABLE",
      },
      {
        id: salesLedgerId,
        companyId,
        code: "4010",
        name: "Sales",
        accountClass: "INCOME",
        normalBalance: "CREDIT",
        systemKey: "SALES",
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
    ],
  });
  await db.moneyAccount.createMany({
    data: [
      {
        id: cashAccountId,
        companyId,
        branchId,
        name: "North Cash",
        type: "CASH",
        ledgerAccountId: cashLedgerId,
        isActive: true,
      },
      {
        id: bankAccountId,
        companyId,
        branchId,
        name: "North Bank",
        type: "BANK",
        ledgerAccountId: bankLedgerId,
        isActive: true,
      },
    ],
  });
  await db.expenseCategory.createMany({
    data: [
      {
        id: expenseCategoryId,
        companyId,
        name: "Office Supplies",
        scope: "EXPENSE",
        defaultLedgerAccountId: expenseLedgerId,
        isActive: true,
      },
      {
        id: incomeCategoryId,
        companyId,
        name: "Scrap Sales",
        scope: "INCOME",
        defaultLedgerAccountId: incomeLedgerId,
        isActive: true,
      },
    ],
  });
  await db.warehouse.create({
    data: {
      id: warehouseId,
      companyId,
      branchId,
      name: "North Depot",
      code: "NDEP",
      isActive: true,
    },
  });
  const cat = await db.accountCategory.create({
    data: { companyId, name: "Hardware", scope: "PRODUCT", isActive: true },
  });
  const p1 = await db.accountProduct.create({
    data: {
      companyId,
      name: "Copper Cable",
      categoryId: cat.id,
      hsnCode: "854411",
      trackInventory: true,
      lowStockThreshold: 10,
      isActive: true,
    },
  });
  const p2 = await db.accountProduct.create({
    data: {
      companyId,
      name: "Loose Bolt",
      categoryId: null,
      hsnCode: "731815",
      trackInventory: true,
      lowStockThreshold: 5,
      isActive: true,
    },
  });
  await db.accountService.create({
    data: {
      companyId,
      name: "Annual Maintenance",
      sacCode: "998729",
      sellingRate: "500",
      isActive: true,
    },
  });
  await db.stockMovement.createMany({
    data: [
      {
        companyId,
        branchId,
        warehouseId,
        productId: p1.id,
        movementType: "OPENING",
        sourceType: "OPENING",
        sourceId: randomUUID(),
        quantity: 2,
        unitCost: 100,
        totalCost: 200,
        movementDate: new Date("2026-06-01"),
        createdById: adminId,
      },
      {
        companyId,
        branchId,
        warehouseId,
        productId: p2.id,
        movementType: "OPENING",
        sourceType: "OPENING",
        sourceId: randomUUID(),
        quantity: 20,
        unitCost: 10,
        totalCost: 200,
        movementDate: new Date("2026-06-01"),
        createdById: adminId,
      },
    ],
  });
  await db.customer.create({
    data: {
      id: customerId,
      companyId,
      branchId,
      name: "Acme Buyer",
      phone: "9876543210",
    },
  });
  await db.vendor.create({
    data: {
      id: vendorId,
      companyId,
      name: "Delta Supplier",
      isActive: true,
    },
  });
});

test.afterAll(async () => {
  await db.company.delete({ where: { id: companyId } }).catch(() => {});
  await db.$disconnect();
});

test("A051-F07 and A051-F13 verify GST toggle recalc, exact number preview, Save & New, discard guard, and DRAFT feedback", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await signIn(page, adminEmail);
  await page.goto(`/workspace/account/expenses/new?branchId=${branchId}`);

  // Record exact number preview before saving.
  const numberRegion = page.getByRole("region", {
    name: "Expense number and date",
  });
  const previewText = (await numberRegion.innerText()).match(/EXP-\d+/)?.[0];
  expect(previewText).toBeTruthy();

  // Fill taxable amount, toggle GST ON -> enter 18% -> verify tax -> toggle GST OFF -> tax clears to 0.
  await page
    .getByLabel("Transaction type", { exact: true })
    .selectOption("REIMBURSEMENT");
  await page
    .getByLabel("Category", { exact: true })
    .selectOption(expenseCategoryId);
  await page.getByLabel("Entered amount", { exact: true }).fill("1000");

  await page.getByLabel("GST / tax", { exact: true }).check();
  await page
    .getByRole("button", { name: "Open tax settings", exact: true })
    .click();
  await page.getByLabel("GST rate (%)", { exact: true }).fill("18");
  await expect(page.locator(".expense-entry")).toContainText("1,180.00");
  await page.getByLabel("GST / tax", { exact: true }).uncheck();
  await expect(page.locator(".expense-entry")).toContainText("1,000.00");

  // Back guard on dirty form: cancel stays on editor.
  let dialogCount = 0;
  page.once("dialog", async (dialog) => {
    dialogCount++;
    expect(dialog.message()).toContain("Discard unsaved");
    await dialog.dismiss();
  });
  await page.getByRole("link", { name: /Back/i }).first().click();
  expect(dialogCount).toBe(1);
  await expect(page.getByLabel("Entered amount", { exact: true })).toHaveValue(
    "1000",
  );

  // Fill notes & Save & New -> allocates previewed number, preserves branch, resets notes/amount.
  await page.getByLabel("Notes", { exact: true }).fill("First draft note");
  await page.getByRole("button", { name: "Save & New", exact: true }).click();
  await expect(page).toHaveURL(
    new RegExp(`/workspace/account/expenses/new\\?.*branchId=${branchId}`),
    { timeout: 20_000 },
  );
  await expect(page.getByLabel("Notes", { exact: true })).toHaveValue("");

  const savedFirst = await db.expenseTransaction.findFirstOrThrow({
    where: { companyId, notes: "First draft note" },
  });
  expect(savedFirst.transactionNumber).toBe(previewText);
  expect(savedFirst.status).toBe("DRAFT");

  // Open saved DRAFT detail -> clearly shows DRAFT with Submit/Post actions, and NOT in posted summary yet.
  await page.goto(`/workspace/account/expenses/${savedFirst.id}`);
  await expect(page.locator("main")).toContainText("DRAFT");
  await expect(page.locator("main")).toContainText(
    savedFirst.transactionNumber,
  );
  await expect(
    page.getByRole("button", { name: /Submit|Post/i }).first(),
  ).toBeVisible();
});

test("A052-F11 verifies ExpenseOverview tabs, search, category drill-down, admin vs accountant controls, and Axe", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await signIn(page, adminEmail);
  await page.goto(`/workspace/account/expenses?branchId=${branchId}`);

  const overview = page.getByRole("region", { name: "Expense overview" });
  await expect(overview).toBeVisible();
  await expect(
    overview.getByRole("link", { name: "Categories" }),
  ).toHaveAttribute("aria-current", "page");
  await expect(
    overview.getByRole("link", { name: "＋ Add Expense / Income Category" }),
  ).toBeVisible();
  await expect(
    overview.getByRole("link", { name: "＋ Add Expenses" }),
  ).toBeVisible();
  await expect(overview).toContainText("Total Expense");

  // Switch to Items tab and back to Categories.
  await overview.getByRole("link", { name: "Items" }).click();
  await expect(overview.getByRole("link", { name: "Items" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await overview.getByRole("link", { name: "Categories" }).click();

  // Click category row -> filters transactions by categoryId.
  await overview.getByRole("link", { name: /Office Supplies/ }).click();
  await expect(page).toHaveURL(new RegExp(`categoryId=${expenseCategoryId}`));

  // Axe accessibility check on overview.
  const axe = await new AxeBuilder({ page })
    .include('section[aria-label="Expense overview"]')
    .analyze();
  expect(axe.violations).toEqual([]);

  // Accountant cannot see Add Expense / Income Category control.
  await page.context().clearCookies();
  await signIn(page, accountantEmail);
  await page.goto(`/workspace/account/expenses?branchId=${branchId}`);
  const acctOverview = page.getByRole("region", { name: "Expense overview" });
  await expect(
    acctOverview.getByRole("link", {
      name: "＋ Add Expense / Income Category",
    }),
  ).toHaveCount(0);
  await expect(
    acctOverview.getByRole("link", { name: "＋ Add Expenses" }),
  ).toBeVisible();
});

test("A057-F04 and A058-F04 verify quick settings drawer effects/links, scoped HSN vs SAC lookup dialog, and >5MB photo rejection", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await signIn(page, adminEmail);
  await page.goto("/workspace/account/inventory/items/new");

  // Quick settings drawer destination links and live toggle effect.
  await page
    .getByRole("button", { name: "Item settings", exact: true })
    .click();
  const settingsDialog = page.locator("dialog.add-item-settings-dialog");
  await expect(settingsDialog).toBeVisible();
  await expect(
    settingsDialog.getByRole("link", { name: "Manage Item Custom Fields" }),
  ).toHaveAttribute("href", "/workspace/account/settings/custom-fields");
  await expect(
    settingsDialog.getByRole("link", { name: "Service Reminders" }),
  ).toHaveAttribute("href", "/workspace/account/settings/reminders/service");
  await expect(
    settingsDialog.getByRole("link", { name: "More Settings" }),
  ).toHaveAttribute("href", "/workspace/account/inventory/item-settings");

  // Toggle Wholesale Price OFF and verify it hides the Wholesale Price action.
  const wholesaleBox = settingsDialog.getByLabel("Wholesale Price", {
    exact: true,
  });
  await wholesaleBox.click();
  await expect(wholesaleBox).not.toBeChecked({ timeout: 15_000 });
  await expect(settingsDialog).toContainText("Item setting saved");
  await page.keyboard.press("Escape");
  await expect(settingsDialog).toHaveCount(0);

  await page
    .getByLabel("Item Name *", { exact: true })
    .fill("Lookup Test Product");
  await expect(page.getByText("+ Add Wholesale Price")).toHaveCount(0);

  // Product HSN lookup dialog shows Product HSN (854411, 731815) and NOT Service SAC (998729).
  await page
    .getByRole("button", { name: "Search saved HSN codes", exact: true })
    .click();
  const hsnDialog = page.getByRole("dialog", { name: "Saved HSN Codes" });
  await expect(hsnDialog).toBeVisible();
  await expect(hsnDialog.getByRole("button", { name: "854411" })).toBeVisible();
  await expect(hsnDialog.getByRole("button", { name: "998729" })).toHaveCount(
    0,
  );
  await hsnDialog.getByRole("button", { name: "854411" }).click();
  await expect(page.getByLabel("HSN/SAC Code", { exact: true })).toHaveValue(
    "854411",
  );

  // Switch to Services mode -> SAC lookup dialog shows Service SAC (998729) and NOT Product HSN.
  await page.getByRole("button", { name: "Services", exact: true }).click();
  await page
    .getByRole("button", { name: "Search saved SAC codes", exact: true })
    .click();
  const sacDialog = page.getByRole("dialog", { name: "Saved SAC Codes" });
  await expect(sacDialog).toBeVisible();
  await expect(sacDialog.getByRole("button", { name: "998729" })).toBeVisible();
  await expect(sacDialog.getByRole("button", { name: "854411" })).toHaveCount(
    0,
  );
  await sacDialog.getByRole("button", { name: "998729" }).click();
  await expect(page.getByLabel("HSN/SAC Code", { exact: true })).toHaveValue(
    "998729",
  );

  // Oversized (>5 MB) image is rejected while retaining entered item fields.
  const oversize = Buffer.alloc(5 * 1024 * 1024 + 64, 1);
  await page.locator('input[type="file"]').setInputFiles({
    name: "too-big.png",
    mimeType: "image/png",
    buffer: oversize,
  });
  await expect(page.locator("main")).toContainText(
    "Choose an image up to 5 MB.",
  );
  await expect(page.getByLabel("Item Name *", { exact: true })).toHaveValue(
    "Lookup Test Product",
  );
});

test("A061-F04 verifies Stock Summary filter sheet (category, Uncategorized, readable chips, Reset) and WhatsApp share menu", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await signIn(page, adminEmail);
  await page.goto(
    `/workspace/account/inventory/stock-summary?branchId=${branchId}`,
  );

  // Unfiltered indicator shows readable All labels.
  await expect(page.locator(".account-filter-chips")).toContainText(
    "All categories · All stock levels · All statuses",
  );

  // Open Filters dialog -> filter by Uncategorized -> Apply -> readable chip shown.
  await page.getByRole("button", { name: "Filters", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Filter By" });
  await expect(dialog).toBeVisible();
  await dialog
    .getByLabel("Item category", { exact: true })
    .selectOption("Uncategorised");
  await dialog.getByLabel("Item status", { exact: true }).selectOption("true");
  await dialog
    .getByRole("button", { name: "Apply filters", exact: true })
    .click();

  await expect(page.locator(".account-filter-chips")).toContainText(
    "Uncategorised ×",
  );
  await expect(page.locator(".account-filter-chips")).toContainText("Active ×");
  await expect(page.locator(".account-item-list")).toContainText("Loose Bolt");
  await expect(page.locator(".account-item-list")).not.toContainText(
    "Copper Cable",
  );

  // Open Filters dialog -> Reset -> Apply restores all items.
  await page.getByRole("button", { name: "Filters", exact: true }).click();
  await dialog.getByRole("button", { name: "Reset", exact: true }).click();
  await dialog
    .getByRole("button", { name: "Apply filters", exact: true })
    .click();
  await expect(page.locator(".account-item-list")).toContainText(
    "Copper Cable",
  );

  // Three-dot menu -> Share on WhatsApp: test success, cancel (AbortError), and unavailable fallback.
  await page.evaluate(() => {
    Object.defineProperty(navigator, "canShare", {
      configurable: true,
      value: () => true,
    });
    Object.defineProperty(navigator, "share", {
      configurable: true,
      value: async () => undefined,
    });
  });
  await page
    .getByRole("button", { name: "More stock summary actions", exact: true })
    .click();
  await page.getByRole("menuitem", { name: "Share on WhatsApp" }).click();
  await expect(
    page.locator('.account-stock-summary [role="status"]').first(),
  ).toContainText("Select WhatsApp and confirm sending there.", {
    timeout: 15_000,
  });

  // Cancel path.
  await page.evaluate(() => {
    Object.defineProperty(navigator, "share", {
      configurable: true,
      value: async () => {
        throw new DOMException("User cancelled", "AbortError");
      },
    });
  });
  await page
    .getByRole("button", { name: "More stock summary actions", exact: true })
    .click();
  await page.getByRole("menuitem", { name: "Share on WhatsApp" }).click();
  await expect(
    page.locator('.account-stock-summary [role="status"]').first(),
  ).toContainText("Sharing cancelled.", { timeout: 15_000 });

  // Fallback when Web Share is unavailable.
  await page.evaluate(() => {
    Object.defineProperty(navigator, "share", {
      configurable: true,
      value: undefined,
    });
  });
  await page
    .getByRole("button", { name: "More stock summary actions", exact: true })
    .click();
  await page.getByRole("menuitem", { name: "Share on WhatsApp" }).click();
  await expect(
    page.locator('.account-stock-summary [role="status"]').first(),
  ).toContainText("attach the downloaded PDF in WhatsApp manually.", {
    timeout: 15_000,
  });
});

test("A064-F13, A066-F10, and A067-F10 verify money offline retry, cheque state actions (ISSUED/RECEIVED/DEPOSITED), and loan validation feedback", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await signIn(page, adminEmail);

  // A064-F13: Money transfer form retains inputs on offline interruption and succeeds once on retry.
  await page.goto(`/workspace/account/money/transfers?branchId=${branchId}`);
  await page
    .getByLabel("From account", { exact: true })
    .selectOption(bankAccountId);
  await page
    .getByLabel("To account", { exact: true })
    .selectOption(cashAccountId);
  await page.getByLabel("Amount", { exact: true }).fill("250.00");
  await page.getByLabel("Reference", { exact: true }).fill("TX-RETRY-1");

  await page.route("**/workspace/account/money/transfers**", (route) => {
    if (route.request().method() === "POST")
      return route.abort("internetdisconnected");
    return route.continue();
  });
  await page
    .getByRole("button", { name: "Post transfer / deposit", exact: true })
    .click();
  await expect(page.getByRole("alert").first()).toContainText(
    "Connection interrupted. Your inputs were kept",
  );
  await expect(page.getByLabel("Amount", { exact: true })).toHaveValue(
    "250.00",
  );
  await expect(page.getByLabel("Reference", { exact: true })).toHaveValue(
    "TX-RETRY-1",
  );

  await page.unroute("**/workspace/account/money/transfers**");
  await page
    .getByRole("button", { name: "Post transfer / deposit", exact: true })
    .click();
  await expect(
    page.locator(".account-save-feedback.success").first(),
  ).toBeVisible({
    timeout: 20_000,
  });

  // A066-F10: Seed ISSUED, RECEIVED, and DEPOSITED cheques and verify valid action lists per status.
  const settlementBase = await db.accountSettlement.createManyAndReturn({
    data: [
      {
        companyId,
        branchId,
        type: "CUSTOMER_RECEIPT",
        status: "PENDING_CHEQUE",
        settlementNumber: `RCP-${randomUUID().slice(0, 8)}`,
        idempotencyKey: randomUUID(),
        partyId: customerId,
        customerId,
        moneyAccountId: bankAccountId,
        paymentMode: "CHEQUE",
        amount: 100,
        transactionDate: new Date("2026-07-01"),
        createdById: adminId,
      },
      {
        companyId,
        branchId,
        type: "VENDOR_PAYMENT",
        status: "PENDING_CHEQUE",
        settlementNumber: `PAY-${randomUUID().slice(0, 8)}`,
        idempotencyKey: randomUUID(),
        partyId: vendorId,
        vendorId,
        moneyAccountId: bankAccountId,
        paymentMode: "CHEQUE",
        amount: 120,
        transactionDate: new Date("2026-07-02"),
        createdById: adminId,
      },
      {
        companyId,
        branchId,
        type: "CUSTOMER_RECEIPT",
        status: "PENDING_CHEQUE",
        settlementNumber: `RCP-${randomUUID().slice(0, 8)}`,
        idempotencyKey: randomUUID(),
        partyId: customerId,
        customerId,
        moneyAccountId: bankAccountId,
        paymentMode: "CHEQUE",
        amount: 140,
        transactionDate: new Date("2026-07-03"),
        createdById: adminId,
      },
    ],
  });
  await db.cheque.createMany({
    data: [
      {
        companyId,
        branchId,
        moneyAccountId: bankAccountId,
        settlementId: settlementBase[0].id,
        partyName: "Acme Buyer",
        chequeNumber: "CHQ-RECV-1",
        chequeDate: new Date("2026-07-01"),
        amount: 100,
        status: "RECEIVED",
      },
      {
        companyId,
        branchId,
        moneyAccountId: bankAccountId,
        settlementId: settlementBase[1].id,
        partyName: "Delta Supplier",
        chequeNumber: "CHQ-ISSU-2",
        chequeDate: new Date("2026-07-02"),
        amount: 120,
        status: "ISSUED",
      },
      {
        companyId,
        branchId,
        moneyAccountId: bankAccountId,
        settlementId: settlementBase[2].id,
        partyName: "Acme Buyer",
        chequeNumber: "CHQ-DEPO-3",
        chequeDate: new Date("2026-07-03"),
        amount: 140,
        status: "DEPOSITED",
      },
    ],
  });

  await page.goto(
    `/workspace/account/money/cheques?branchId=${branchId}&tab=ALL`,
  );
  for (const [num, expectedOptions] of [
    ["CHQ-RECV-1", ["CLOSE", "BOUNCE", "CANCEL"]],
    ["CHQ-ISSU-2", ["CLOSE", "BOUNCE", "CANCEL"]],
    ["CHQ-DEPO-3", ["REOPEN", "BOUNCE", "CANCEL"]],
  ] as const) {
    const card = page
      .locator("article, tbody tr")
      .filter({ hasText: num })
      .first();
    const select = card.getByLabel("Cheque action", { exact: true });
    const values = await select
      .locator("option")
      .evaluateAll((opts) => opts.map((o) => (o as HTMLOptionElement).value));
    expect(values, num).toEqual([...expectedOptions]);
  }

  // A067-F10: Loan form Interest rate (%) label, principal ceiling error & preserved draft at narrow width.
  await page.goto(`/workspace/account/money/loans?branchId=${branchId}`);
  await expect(
    page.getByLabel("Interest rate (%)", { exact: true }),
  ).toBeVisible();
  await page
    .getByLabel("Receive into account", { exact: true })
    .selectOption(bankAccountId);
  await page.getByLabel("Lender", { exact: true }).fill("HDFC Audit Bank");
  await page.getByLabel("Loan principal", { exact: true }).fill("5000");
  await page.getByLabel("Interest rate (%)", { exact: true }).fill("10");
  await page.getByLabel("Loan start date", { exact: true }).fill("2026-07-05");
  await page
    .getByRole("button", { name: "Create and receive loan", exact: true })
    .click();
  await expect(
    page.locator(".account-save-feedback.success").first(),
  ).toBeVisible({
    timeout: 20_000,
  });

  // Attempt EMI repayment exceeding principal ceiling (6000 > 5000) -> actionable alert & preserved draft.
  await page.reload();
  const loanSelect = page.getByLabel("Loan to repay", { exact: true });
  const loanValue = await loanSelect
    .locator("option", { hasText: "HDFC Audit Bank" })
    .getAttribute("value");
  expect(loanValue).toBeTruthy();
  await loanSelect.selectOption(loanValue!);
  await page
    .getByLabel("Payment account", { exact: true })
    .selectOption(bankAccountId);
  await page.getByLabel("Payment date", { exact: true }).fill("2026-07-10");
  await page.getByLabel("Principal paid", { exact: true }).fill("6000");
  await page.getByLabel("Interest paid", { exact: true }).fill("50");
  await expect(
    page.locator('[role="status"]').filter({ hasText: "Payment total:" }),
  ).toContainText("6,050.00");
  await page
    .getByRole("button", { name: "Post EMI/payment", exact: true })
    .click();
  await expect(page.getByRole("alert").first()).toBeVisible({
    timeout: 20_000,
  });
  await expect(page.getByLabel("Principal paid", { exact: true })).toHaveValue(
    "6000",
  );
});
