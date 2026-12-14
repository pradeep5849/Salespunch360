import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import ActiveItemsError from "@/app/workspace/account/inventory/active/error";
import CategoriesError from "@/app/workspace/account/inventory/categories/error";
import UnitsError from "@/app/workspace/account/inventory/units/error";
import { categorySchema, unitSchema } from "./validation";

it.each([
  [ActiveItemsError, "Retry items"],
  [CategoriesError, "Retry categories"],
  [UnitsError, "Retry units"],
] as const)("shows a retry and exit rather than an empty catalogue on read failure", (Boundary, retry) => {
  const markup = renderToStaticMarkup(<Boundary reset={vi.fn()} />);
  expect(markup).toContain('role="alert"');
  expect(markup).toContain(retry);
  expect(markup).toContain('href="/workspace/account/inventory"');
  expect(markup).not.toMatch(/No units|No categories|No active products/);
});

it("rejects blank and excessive catalogue names and unit symbols", () => {
  for (const name of [" ", "a".repeat(101)]) {
    expect(categorySchema.safeParse({ name }).success).toBe(false);
  }
  for (const unit of [
    { name: " ", symbol: "pc" },
    { name: "a".repeat(81), symbol: "pc" },
    { name: "Piece", symbol: " " },
    { name: "Piece", symbol: "s".repeat(21) },
  ]) {
    expect(unitSchema.safeParse(unit).success).toBe(false);
  }
});
