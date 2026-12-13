import { describe, expect, it } from "vitest";
import { itemSchema, workPackageSchema } from "./validation";

describe("A042 shared numeric master controls", () => {
  const fields = {
    name: "Fractional master",
    sellingRate: "12.50",
    cost: "4.25",
    taxRate: "2.50",
  };

  it("accepts fractional rates, costs and tax for item and work package", () => {
    const expected = { sellingRate: 12.5, cost: 4.25, taxRate: 2.5 };
    expect(itemSchema.parse(fields)).toMatchObject(expected);
    expect(workPackageSchema.parse({
      ...fields,
      workCategoryId: "9c6a77cb-6389-4c8a-9452-e53d410d3260",
    })).toMatchObject(expected);
  });

  it.each([
    { sellingRate: "-0.01" },
    { cost: "-0.01" },
    { taxRate: "-0.01" },
    { taxRate: "100.01" },
    { sellingRate: "100000000000000000" },
    { cost: "100000000000000000" },
  ])("rejects out-of-range inputs %j", (invalid) => {
    expect(itemSchema.safeParse({ ...fields, ...invalid }).success).toBe(false);
  });
});
