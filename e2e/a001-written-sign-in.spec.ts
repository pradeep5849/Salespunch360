import { expect, test } from "@playwright/test";

test("A001 written sign-in behavior at narrow width and enlarged text", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/sign-in");
  await page.evaluate(() => {
    document.documentElement.style.fontSize = "200%";
  });
  const email = page.getByRole("textbox", { name: "Email", exact: true });
  const password = page.getByLabel("Password", { exact: true });
  await expect(
    page.getByRole("heading", { name: "Welcome Back!" }),
  ).toBeVisible();
  await expect(
    page.getByText("Field force management, simplified"),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "Register Now" })).toBeVisible();
  await email.focus();
  await page.keyboard.press("Tab");
  await expect(password).toBeFocused();
  await password.fill("test-only-visibility");
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("button", { name: "Show password" }),
  ).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(password).toHaveAttribute("type", "text");
  await page.keyboard.press("Enter");
  await expect(password).toHaveAttribute("type", "password");
  await page.keyboard.press("Tab");
  const remember = page.getByRole("checkbox", { name: "Remember me" });
  await expect(remember).toBeFocused();
  await expect(remember).not.toBeChecked();
  await page.keyboard.press("Space");
  await expect(remember).toBeChecked();
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("button", { name: "Sign In", exact: true }),
  ).toBeFocused();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
