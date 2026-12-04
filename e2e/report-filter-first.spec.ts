import { test, expect, type Page } from "@playwright/test";
import { PrismaClient, AccountModule } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { createSessionToken, hashSessionToken } from "../src/lib/auth/crypto";
import { ACCOUNT_REPORT_KEYS } from "../src/lib/account/reports/catalogue";
import ExcelJS from "exceljs";
const db = new PrismaClient();
let company = "",
  branch = "",
  admin = "",
  one = "",
  two = "",
  foreign = "",
  token = "";
let sessionCookie = "";
test.beforeAll(async () => {
  const url = new URL(process.env.DATABASE_URL ?? "");
  if (
    !["localhost", "127.0.0.1"].includes(url.hostname) ||
    !url.pathname.endsWith("_ci")
  )
    throw new Error(
      "Reports browser tests require an isolated local *_ci database",
    );
  company = randomUUID();
  branch = randomUUID();
  admin = randomUUID();
  one = randomUUID();
  two = randomUUID();
  foreign = randomUUID();
  await db.company.create({
    data: {
      id: company,
      name: "Reports filter-first fixture",
      slug: `reports-${company}`,
      productEdition: "SALESPUNCH360_PLUS",
      subscriptionStatus: "TRIAL",
      trialStartedAt: new Date(),
      trialEndsAt: new Date(Date.now() + 7 * 86400000),
    },
  });
  await db.branch.create({
    data: {
      id: branch,
      companyId: company,
      name: "Report fixture",
      code: "REPORT",
      isPrimary: true,
    },
  });
  await db.accountSettings.create({
    data: { companyId: company, enabledModules: Object.values(AccountModule) },
  });
  for (const [id, name, role, salesRole] of [
    [admin, "Report administrator", "COMPANY_ADMIN", "PRIMARY_ADMIN"],
    [one, "Employee One", "SALES", "SALES"],
    [two, "Employee Two", "SALES", "SALES"],
  ] as const) {
    await db.user.create({
      data: {
        id,
        companyId: company,
        name,
        email: `${id}@example.invalid`,
        passwordHash: "unusable-browser-fixture",
        role,
        salesRole,
        accountRole: id === admin ? "ACCOUNT_ADMIN" : null,
        accountAccessActive: id === admin,
        salesAccessActive: true,
        emailVerifiedAt: new Date(),
      },
    });
  }
  for (const userId of [one, two])
    await db.attendance.create({
      data: {
        companyId: company,
        branchId: branch,
        userId,
        startedAt: new Date("2026-11-01T04:00:00Z"),
        endedAt: new Date("2026-11-01T06:00:00Z"),
      },
    });
  // Foreign IDs are never added to this tenant; the API must reject rather than intersect them.
  sessionCookie = createSessionToken();
  token = createSessionToken();
  await db.session.create({
    data: {
      userId: admin,
      tokenHash: hashSessionToken(sessionCookie),
      expiresAt: new Date(Date.now() + 3600000),
    },
  });
  await db.mobileSession.create({
    data: {
      userId: admin,
      tokenHash: hashSessionToken(token),
      expiresAt: new Date(Date.now() + 3600000),
      lastUsedAt: new Date(),
    },
  });
});
test.afterAll(async () => {
  await db.$disconnect();
});
async function signIn(page: Page) {
  await page.context().addCookies([
    {
      name: "sp360_session",
      value: sessionCookie,
      url: "http://127.0.0.1:3000",
    },
  ]);
}
test("all 68 report destinations open as filters without a generated export", async ({
  page,
}) => {
  test.setTimeout(240000);
  await signIn(page);
  const sales = [
    "attendance",
    "check-ins",
    "check-ins/advanced",
    "leads",
    "gps",
    "geofence-breaches",
    "targets",
    "expenses",
  ];
  for (const path of [
    ...sales.map((key) => `/workspace/reports/${key}`),
    ...ACCOUNT_REPORT_KEYS.map((key) => `/workspace/account/reports/${key}`),
  ]) {
    await page.goto(path);
    await expect(
      page.getByRole("button", { name: "Generate Report", exact: true }),
    ).toBeVisible();
    for (const input of await page.locator('input[type="date"]').all())
      await expect(input).toHaveValue("");
    await expect(
      page.locator(
        'a[href*="/excel?"],a[href*="/xlsx?"],a[href*="/csv?"],a[href*="/pdf?"]',
      ),
    ).toHaveCount(0);
  }
});
test("single, multiple, All, filtered export, dirty invalidation and Reset", async ({
  page,
}) => {
  await signIn(page);
  await page.goto("/workspace/reports/attendance");
  const employee = page.locator('select[name="employeeIds"]');
  await expect(employee).toBeEnabled();
  await page.locator('input[name="start"]').fill("2026-11-01");
  await page.locator('input[name="end"]').fill("2026-11-01");
  await employee.selectOption([one]);
  await page
    .getByRole("button", { name: "Generate Report", exact: true })
    .click();
  await expect(
    page.getByRole("link", { name: "Download Excel" }),
  ).toBeVisible();
  await expect(employee).toHaveValues([one]);
  await employee.selectOption([one, two]);
  await expect(page.getByRole("link", { name: "Download Excel" })).toHaveCount(
    0,
  );
  await page
    .getByRole("button", { name: "Generate Report", exact: true })
    .click();
  await expect(employee).toHaveValues([one, two]);
  const link = page.getByRole("link", { name: "Download Excel" });
  await expect(link).toBeVisible();
  const response = await page.request.get((await link.getAttribute("href"))!);
  expect(response.status()).toBe(200);
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(new Uint8Array(await response.body()).buffer);
  const cells = JSON.stringify(workbook.worksheets[0].getSheetValues());
  expect(cells).toContain("Employee One");
  expect(cells).toContain("Employee Two");
  await employee.selectOption([""]);
  await page
    .getByRole("button", { name: "Generate Report", exact: true })
    .click();
  await expect(page.locator(".report-summary").first()).toContainText("2");
  await page.getByRole("button", { name: "Reset", exact: true }).click();
  await expect(page.locator('input[name="start"]')).toHaveValue("");
  await expect(page.locator('input[name="end"]')).toHaveValue("");
  await expect(link).toHaveCount(0);
});
test("independent Web/native metadata and cohort isolation", async ({
  page,
}) => {
  await signIn(page);
  const web = await page.request.get("/api/reports/employees?type=attendance"),
    headers = { authorization: `Bearer ${token}` };
  const native = await page.request.get(
    "/api/v1/mobile/reports/employees?type=attendance",
    { headers },
  );
  expect(web.status()).toBe(200);
  expect(native.status()).toBe(200);
  expect((await native.json()).employees).toEqual((await web.json()).employees);
  const base =
    "/api/v1/mobile/reports?type=attendance&start=2026-11-01&end=2026-11-01";
  const cohort = await page.request.get(`${base}&employeeIds=${one},${two}`, {
    headers,
  });
  expect(cohort.status()).toBe(200);
  expect((await cohort.json()).summary.total).toBe(2);
  expect(
    (
      await page.request.get(`${base}&employeeIds=${one},${foreign}`, {
        headers,
      })
    ).status(),
  ).toBe(403);
  const anonymous = await page.request.get(
    "/api/v1/mobile/reports/employees?type=attendance",
  );
  expect(anonymous.status()).toBe(401);
});
