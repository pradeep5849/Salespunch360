import { expect, it } from "vitest";
import { exportCsv } from "./financial-reports";
import { parseCsv } from "./imports";

it("exports report labels as literal text and retains signed financial amounts", () => {
  const csv = exportCsv(
    ["Label", "Amount"],
    [
      ["=Budget", -10],
      ["  +Adjustment", "-1,234.50"],
      ['Note, "quoted"', "-12.00"],
      ["＠Budget", 0],
    ],
  );

  expect(csv.startsWith("\uFEFF")).toBe(true);
  expect(parseCsv(csv.slice(1))).toEqual([
    ["Label", "Amount"],
    ["'=Budget", "-10"],
    ["'  +Adjustment", "-1,234.50"],
    ['Note, "quoted"', "-12.00"],
    ["'＠Budget", "0"],
  ]);
});
