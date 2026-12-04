/** Owner-run, non-financial smoke check. Never prints tokens, password or response bodies. */
import { readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { chromium } from "@playwright/test";
import { z } from "zod";
const schema = z.object({
  companies: z.array(
    z.object({
      id: z.string().uuid(),
      users: z.array(
        z.object({
          id: z.string().uuid(),
          email: z.string().email(),
          key: z.string(),
          webAllowed: z.boolean(),
        }),
      ),
    }),
  ),
});
async function main() {
  const password = process.env.PLAY_REVIEW_PASSWORD;
  const path = process.env.PLAY_REVIEW_REPORT_PATH;
  if (!password || !path)
    throw new Error("SECURE_PASSWORD_AND_PRIVATE_REPORT_REQUIRED");
  const base =
    process.env.PLAY_REVIEW_VERIFY_URL ?? "https://www.salespunch360.com";
  const target = new URL(base);
  if (
    target.origin !== "https://www.salespunch360.com" ||
    target.username ||
    target.password ||
    target.pathname !== "/" ||
    target.search ||
    target.hash
  )
    throw new Error("CANONICAL_PRODUCTION_TARGET_REQUIRED");
  const report = schema.parse(JSON.parse(await readFile(path, "utf8")));
  if (
    report.companies.length !== 3 ||
    report.companies.flatMap((c) => c.users).length !== 20
  )
    throw new Error("EXPECTED_TWENTY_ACCOUNTS");
  const browser = await chromium.launch(
    process.env.PLAY_REVIEW_CHROMIUM_PATH
      ? { executablePath: process.env.PLAY_REVIEW_CHROMIUM_PATH }
      : {},
  );
  let failures = 0;
  try {
    for (const company of report.companies)
      for (const user of company.users) {
        let mobile = false,
          web = false;
        try {
          const signIn = async () => {
            const response = await fetch(
              new URL("/api/v1/mobile/auth/login", target),
              {
                method: "POST",
                redirect: "error",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  identifier: user.email,
                  password,
                  deviceId: randomUUID(),
                }),
                signal: AbortSignal.timeout(30000),
              },
            );
            if (!response.ok) throw new Error("LOGIN_FAILED");
            const body = await response.json();
            if (
              body.phoneVerificationRequired ||
              body.bootstrap?.user?.id !== user.id ||
              typeof body.accessToken !== "string"
            )
              throw new Error("LOGIN_STATE_INVALID");
            return body.accessToken as string;
          };
          const first = await signIn(),
            second = await signIn();
          const phone = async (token: string) =>
            fetch(new URL("/api/v1/mobile/auth/verify-phone", target), {
              headers: { Authorization: "Bearer " + token },
              redirect: "error",
              signal: AbortSignal.timeout(30000),
            });
          if ((await phone(first)).ok) throw new Error("OLD_TOKEN_STILL_VALID");
          const status = await phone(second);
          if (!status.ok || (await status.json()).required !== false)
            throw new Error("OTP_STILL_REQUIRED");
          const logout = await fetch(
            new URL("/api/v1/mobile/auth/logout", target),
            {
              method: "POST",
              headers: { Authorization: "Bearer " + second },
              redirect: "error",
              signal: AbortSignal.timeout(30000),
            },
          );
          if (!logout.ok || (await phone(second)).ok)
            throw new Error("LOGOUT_FAILED");
          mobile = true;
        } catch {
          /* Report only a sanitized outcome, never an HTTP body or token. */
        }
        const context = await browser.newContext();
        try {
          const page = await context.newPage();
          await page.goto(new URL("/sign-in", target).href);
          await page.getByLabel("Email", { exact: true }).fill(user.email);
          await page.getByLabel("Password", { exact: true }).fill(password);
          await page
            .getByRole("button", { name: "Sign In", exact: true })
            .click();
          if (user.webAllowed) {
            await page.waitForURL((url) =>
              url.pathname.startsWith("/workspace"),
            );
            const status = await context.request.get(
              new URL("/api/auth/session-status", target).href,
            );
            if (!status.ok() || !(await status.json()).authenticated)
              throw new Error("WEB_SESSION_INVALID");
            if (
              user.key === "primary-admin" &&
              company === report.companies[2]
            ) {
              await page.locator(".profile-menu button.user-chip").click();
              await page
                .getByRole("menuitem", { name: "Switch to Accounts" })
                .click();
              await page.waitForURL((url) =>
                url.pathname.startsWith("/workspace/account"),
              );
              await page
                .getByRole("button", { name: "Open profile menu" })
                .click();
              await page
                .getByRole("menuitem", { name: "Switch to Sales", exact: true })
                .click();
              await page.waitForURL((url) => url.pathname === "/workspace");
            }
            web = true;
          } else {
            await page
              .getByText(
                "No access. Please log in using the SalesPunch360 app.",
                { exact: true },
              )
              .waitFor();
            web = true;
          }
        } catch {
          /* No browser traces/screenshots containing credential fields. */
        } finally {
          await context.close();
        }
        console.info(
          `${user.email}: Android API ${mobile ? "PASS" : "FAIL"}; Web ${web ? (user.webAllowed ? "PASS" : "EXPECTED ROLE DENIAL") : "FAIL"}`,
        );
        if (!mobile || !web) failures++;
      }
  } finally {
    await browser.close();
  }
  if (failures) throw new Error("REVIEW_LOGIN_VERIFICATION_INCOMPLETE");
}
main().catch(() => {
  console.error(
    "Review login verification did not complete successfully. No passwords, tokens or response bodies were logged.",
  );
  process.exitCode = 1;
});
