import { expect, test, type Page } from "@playwright/test";
// Next may still be prefetching links when an assertion completes. Drain proxy handlers before closing the page.
test.use({ serviceWorkers: "block" });
test.afterEach(async ({ page }) => {
  await page.unrouteAll({ behavior: "wait" });
});
const canonical = "https://www.salespunch360.com";
async function fixture(page: Page) {
  const scripts: string[] = [];
  const claims: string[] = [];
  await page.route("https://www.googletagmanager.com/**", async (route) => {
    scripts.push(route.request().url());
    await route.fulfill({
      contentType: "application/javascript",
      body: "window.__sp360GaStub = true;",
    });
  });
  // Serve the local production build under its canonical origin. No real Google requests.
  await page.route(canonical + "/**", async (route) => {
    const original = new URL(route.request().url());
    if (original.pathname === "/api/analytics/events") {
      claims.push(route.request().postData() ?? "");
      await route.fulfill({ status: 204 });
      return;
    }
    const response = await route.fetch({
      url: "http://127.0.0.1:3000" + original.pathname + original.search,
    });
    await route.fulfill({ response });
  });
  return { scripts, claims };
}
async function openPreferences(page: Page) {
  const footer = page.getByRole("contentinfo", {
    name: "Cookie preferences",
    exact: true,
  });
  await expect(footer).toBeVisible();
  const details = footer.locator("details");
  if (!(await details.evaluate((node) => (node as HTMLDetailsElement).open))) {
    await footer.locator("summary").click();
  }
  return footer;
}
test("basic consent: no Google before consent; analytics-only does not grant advertising; navigation is sanitized and single-counted", async ({
  page,
}) => {
  const seen = await fixture(page);
  await page.goto(canonical + "/?email=private@example.invalid");
  const banner = page.getByRole("complementary", { name: "Cookie consent" });
  await expect(banner).toBeVisible();
  await expect(banner.getByRole("button")).toHaveCount(2);
  await expect(
    banner.getByText(
      "We use cookies for analytics and advertising measurement.",
      { exact: false },
    ),
  ).toBeVisible();
  await openPreferences(page);
  expect(seen.scripts).toHaveLength(0);
  expect(seen.claims).toHaveLength(0);
  await page
    .getByRole("button", { name: "Analytics only", exact: true })
    .click();
  await expect.poll(() => seen.scripts.length).toBe(1);
  const commands = () =>
    page.evaluate(() =>
      ((window as unknown as { dataLayer: unknown[][] }).dataLayer ?? []).map(
        (command) => Array.from(command),
      ),
    );
  await expect
    .poll(
      async () =>
        (await commands()).filter(
          (command) => command[0] === "event" && command[1] === "page_view",
        ).length,
    )
    .toBe(1);
  const initial = await commands();
  expect(JSON.stringify(initial)).not.toContain("private@example.invalid");
  expect(
    initial.some(
      (command) =>
        command[0] === "consent" &&
        command[1] === "update" &&
        (command[2] as Record<string, string>).ad_storage === "denied",
    ),
  ).toBeTruthy();
  await page.evaluate(() =>
    window.history.pushState({}, "", "/privacy?phone=9999999999#private"),
  );
  await expect
    .poll(
      async () =>
        (await commands()).filter(
          (command) => command[0] === "event" && command[1] === "page_view",
        ).length,
    )
    .toBe(2);
  expect(JSON.stringify(await commands())).not.toContain("9999999999");
  await openPreferences(page);
  await page
    .getByRole("button", { name: "Reject optional", exact: true })
    .click();
  await page.evaluate(() =>
    window.history.pushState(
      {},
      "",
      "/about?email=after-withdrawal@example.invalid",
    ),
  );
  await expect
    .poll(async () =>
      page.evaluate(
        () =>
          (window as unknown as Record<string, unknown>)[
            "ga-disable-G-CNJNMM4XHV"
          ],
      ),
    )
    .toBe(true);
  expect(
    (await commands()).filter(
      (command) => command[0] === "event" && command[1] === "page_view",
    ),
  ).toHaveLength(2);
});
test("rejecting optional cookies persists without loading analytics", async ({
  page,
}) => {
  const seen = await fixture(page);
  await page.goto(canonical + "/");
  await page
    .getByRole("button", { name: "Reject optional", exact: true })
    .click();
  await page.reload();
  await expect(
    page
      .getByRole("contentinfo", { name: "Cookie preferences", exact: true })
      .locator("summary"),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Analytics only", exact: true }),
  ).toHaveCount(0);
  expect(seen.scripts).toHaveLength(0);
  expect(seen.claims).toHaveLength(0);
});
test("GPC prevents loading analytics and disables optional grant buttons", async ({
  page,
  context,
}) => {
  await context.addCookies([
    {
      name: "sp360_analytics_consent",
      value: "v1:1:1",
      domain: "www.salespunch360.com",
      path: "/",
      secure: true,
    },
  ]);
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "globalPrivacyControl", {
      configurable: true,
      value: true,
    }),
  );
  const seen = await fixture(page);
  await page.goto(canonical + "/privacy");
  await openPreferences(page);
  await expect(
    page.getByRole("button", { name: "Analytics only", exact: true }),
  ).toBeDisabled();
  expect(seen.scripts).toHaveLength(0);
  expect(seen.claims).toHaveLength(0);
});

test("production Android browser handoff uses production SDK mode and scoped CSP", async ({
  page,
}) => {
  await fixture(page);
  await page.route("https://sdk.cashfree.com/**", (route) =>
    route.fulfill({
      contentType: "application/javascript",
      body: `window.__paymentCalls=[];window.Cashfree=function(options){return {checkout:async function(input){window.__paymentCalls.push({mode:options.mode,session:input.paymentSessionId});}}};`,
    }),
  );
  const response = await page.goto(
    canonical + "/payment/checkout#session=synthetic-session",
  );
  await expect(
    page.getByRole("heading", { name: "SalesPunch360 payment", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("Sandbox only. No real money is charged."),
  ).toHaveCount(0);
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          (window as unknown as { __paymentCalls?: unknown[] }).__paymentCalls,
      ),
    )
    .toEqual([{ mode: "production", session: "synthetic-session" }]);
  expect(response?.headers()["content-security-policy"]).toContain(
    "https://payments.cashfree.com",
  );
  expect(response?.headers()["content-security-policy"]).not.toContain(
    "https://sandbox.cashfree.com",
  );
});
test("invalid handoff cannot launch checkout", async ({ page }) => {
  await fixture(page);
  await page.route("https://sdk.cashfree.com/**", (route) =>
    route.fulfill({
      contentType: "application/javascript",
      body: "window.__paymentCalls=[];window.Cashfree=function(){return {checkout:async function(){window.__paymentCalls.push(true)}}};",
    }),
  );
  await page.goto(canonical + "/payment/checkout");
  await expect(page.getByRole("status")).toHaveText("Invalid payment session.");
  expect(
    await page.evaluate(
      () => (window as unknown as { __paymentCalls: unknown[] }).__paymentCalls,
    ),
  ).toHaveLength(0);
});
test("legacy sandbox handoff refuses production and return screen never claims success", async ({
  page,
}) => {
  const seen = await fixture(page);
  await page.goto(canonical + "/payment/sandbox#session=synthetic");
  await expect(
    page.getByRole("heading", { name: "Update SalesPunch360" }),
  ).toBeVisible();
  await page.goto(canonical + "/payment/complete?order=synthetic");
  await expect(
    page.getByText("Your payment attempt has ended.", { exact: false }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Payment successful" }),
  ).toHaveCount(0);
  expect(seen.claims).toHaveLength(0);
});

test("compact banner meets layout targets and exposes only two equal-size initial choices", async ({
  page,
}, testInfo) => {
  await fixture(page);
  await page.goto(canonical + "/");
  const banner = page.getByRole("complementary", { name: "Cookie consent" });
  await expect(banner).toBeVisible();
  await expect(banner.getByRole("button")).toHaveText([
    "Reject optional",
    "Accept all cookies",
  ]);
  await expect(banner.getByRole("heading")).toHaveCount(0);
  await expect(
    banner.getByRole("link", { name: "Privacy Policy" }),
  ).toHaveAttribute("href", "/privacy");
  const box = await banner.boundingBox();
  expect(box).not.toBeNull();
  const mobile = testInfo.project.name.startsWith("mobile");
  expect(box!.height).toBeGreaterThanOrEqual(mobile ? 100 : 60);
  expect(box!.height).toBeLessThanOrEqual(mobile ? 150 : 90);
  const buttons = await banner.getByRole("button").all();
  const bounds = await Promise.all(
    buttons.map((button) => button.boundingBox()),
  );
  for (const b of bounds) expect(b!.height).toBeGreaterThanOrEqual(44);
  expect(Math.abs(bounds[0]!.width - bounds[1]!.width)).toBeLessThanOrEqual(1);
  const description = await banner
    .locator("p")
    .evaluate((node) => getComputedStyle(node).fontSize);
  expect(Number.parseFloat(description)).toBeGreaterThanOrEqual(12);
  expect(Number.parseFloat(description)).toBeLessThanOrEqual(13);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  expect(
    await page
      .locator("body")
      .evaluate((node) => getComputedStyle(node).filter),
  ).toBe("none");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await banner.screenshot({
    path: testInfo.outputPath("compact-cookie-banner.png"),
  });
  await banner.getByRole("button", { name: "Reject optional" }).focus();
  await page.keyboard.press("Tab");
  await expect(
    banner.getByRole("button", { name: "Accept all cookies" }),
  ).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(banner).toHaveCount(0);
});
test("accept-all persists, loads the tag once and retains advertising personalization denial", async ({
  page,
  context,
}) => {
  const seen = await fixture(page);
  await page.goto(canonical + "/");
  await page
    .getByRole("complementary", { name: "Cookie consent" })
    .getByRole("button", { name: "Accept all cookies" })
    .click();
  await expect.poll(() => seen.scripts.length).toBe(1);
  expect(
    (await context.cookies()).find(
      (cookie) => cookie.name === "sp360_analytics_consent",
    )?.value,
  ).toBe("v1:1:1");
  const updates = await page.evaluate(() =>
    ((window as unknown as { dataLayer: unknown[][] }).dataLayer ?? [])
      .map((command) => Array.from(command))
      .filter((command) => command[0] === "consent" && command[1] === "update"),
  );
  expect(updates.at(-1)?.[2]).toMatchObject({
    analytics_storage: "granted",
    ad_storage: "granted",
    ad_user_data: "granted",
    ad_personalization: "denied",
  });
  await page.reload();
  await expect(
    page
      .getByRole("contentinfo", { name: "Cookie preferences", exact: true })
      .locator("summary"),
  ).toHaveCount(0);
  await expect(
    page.getByRole("complementary", { name: "Cookie consent" }),
  ).toHaveCount(0);
  await expect.poll(() => seen.scripts.length).toBe(2);
  await expect(page.locator("script#sp360-ga4")).toHaveCount(1);
});
for (const [value, description] of [
  ["v1:0:0", "Optional cookies are off."],
  ["v1:1:0", "Analytics is on. Advertising measurement is off."],
  ["v1:1:1", "Analytics and advertising measurement are on."],
] as const) {
  test(`existing selection ${value} is retained without prompting again`, async ({
    page,
    context,
  }) => {
    await context.addCookies([
      {
        name: "sp360_analytics_consent",
        value,
        domain: "www.salespunch360.com",
        path: "/",
        secure: true,
      },
    ]);
    const seen = await fixture(page);
    await page.goto(canonical + "/privacy");
    const footer = await openPreferences(page);
    await expect(
      page.getByRole("complementary", { name: "Cookie consent" }),
    ).toHaveCount(0);
    await expect(footer.getByRole("status")).toHaveText(description);
    if (value === "v1:0:0") expect(seen.scripts).toHaveLength(0);
    else await expect.poll(() => seen.scripts.length).toBe(1);
    expect(
      (await context.cookies()).find(
        (cookie) => cookie.name === "sp360_analytics_consent",
      )?.value,
    ).toBe(value);
  });
}
test("narrow viewport and doubled text can expand without clipping controls or footer preferences", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await fixture(page);
  await page.goto(canonical + "/");
  await page.addStyleTag({ content: "html {font-size:200% !important;}" });
  const banner = page.getByRole("complementary", { name: "Cookie consent" });
  await expect(banner).toBeVisible();
  for (const name of ["Reject optional", "Accept all cookies"]) {
    const button = banner.getByRole("button", { name });
    await expect(button).toBeVisible();
    expect(
      await button.evaluate((node) => node.scrollHeight <= node.clientHeight),
    ).toBe(true);
  }
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  const footer = await openPreferences(page);
  await footer
    .getByRole("button", { name: "Analytics only", exact: true })
    .click();
  await expect(banner).toHaveCount(0);
  await expect(footer).toHaveCount(0);
  await page.goto(canonical + "/privacy");
  await openPreferences(page);
  await expect(footer.getByRole("status")).toHaveText(
    "Analytics is on. Advertising measurement is off.",
  );
});
test("DNT keeps both initial and detailed advertising grants disabled", async ({
  page,
}) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "doNotTrack", {
      configurable: true,
      value: "1",
    }),
  );
  const seen = await fixture(page);
  await page.goto(canonical + "/");
  const banner = page.getByRole("complementary", { name: "Cookie consent" });
  await expect(
    banner.getByRole("button", { name: "Accept all cookies" }),
  ).toBeDisabled();
  await banner.getByRole("button", { name: "Reject optional" }).click();
  await page.goto(canonical + "/privacy");
  const footer = await openPreferences(page);
  await expect(
    footer.getByRole("button", { name: "Analytics only" }),
  ).toBeDisabled();
  await expect(
    footer.getByRole("button", { name: "Accept all cookies" }),
  ).toBeDisabled();
  expect(seen.scripts).toHaveLength(0);
});

for (const choice of [
  "Reject optional",
  "Analytics only",
  "Accept all cookies",
]) {
  test(`preferences close after ${choice} and stay closed on reload`, async ({
    page,
    context,
  }) => {
    await fixture(page);
    await page.goto(canonical + "/");
    const footer = await openPreferences(page);
    await footer.getByRole("button", { name: choice, exact: true }).click();
    await expect(footer).toHaveCount(0);
    const expected =
      choice === "Reject optional"
        ? "v1:0:0"
        : choice === "Analytics only"
          ? "v1:1:0"
          : "v1:1:1";
    await expect
      .poll(
        async () =>
          (await context.cookies(canonical)).find(
            (cookie) => cookie.name === "sp360_analytics_consent",
          )?.value,
      )
      .toBe(expected);
    await page.reload();
    await expect(footer).toHaveCount(0);
    for (const path of ["/about", "/pricing", "/sign-in", "/register"]) {
      await test.step(`Retain consent on ${path}`, async () => {
        const response = await page.goto(canonical + path);
        expect(response?.ok()).toBe(true);
        await expect(page).toHaveURL(canonical + path);
        await expect(page.getByRole("heading").first()).toBeVisible();
        await expect
          .poll(() =>
            page.evaluate(() =>
              document.cookie
                .split(";")
                .map((v) => v.trim())
                .find((v) => v.startsWith("sp360_analytics_consent=")),
            ),
          )
          .toBe(`sp360_analytics_consent=${expected}`);
        await expect(footer).toHaveCount(0);
        await expect(
          page.getByRole("complementary", { name: "Cookie consent" }),
        ).toHaveCount(0);
      });
    }
    await page.goto(canonical + "/privacy");
    await expect(footer.locator("summary")).toBeVisible();
    await expect(footer.locator("details")).not.toHaveAttribute("open", "");
    await expect(
      page.getByRole("complementary", { name: "Cookie consent" }),
    ).toHaveCount(0);
  });
}
