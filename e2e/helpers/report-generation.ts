import { expect, type Page } from "@playwright/test";
import { reportCalendarDate } from "../../src/lib/account/reports/dates";

/** Existing financial calculation scenarios must now explicitly generate their report. */
export async function openGeneratedAccountReport(page: Page, url: string) {
  await page.goto(url);
  const generate = page.getByRole("button", {
    name: "Generate Report",
    exact: true,
  });
  if (!(await generate.count())) return; // Existing authorization-denial assertions handle denied routes.
  const from = page.locator('input[name="from"]');
  const to = page.locator('input[name="to"]');
  if ((await from.count()) && !(await from.inputValue())) {
    await page
      .getByLabel("Report period", { exact: true })
      .selectOption("FINANCIAL_YEAR");
  } else if ((await to.count()) && !(await to.inputValue())) {
    await to.fill(reportCalendarDate());
  }
  await generate.click();
  await expect(page).toHaveURL(/generate=1/);
}
