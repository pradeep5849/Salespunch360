import { describe, it, expect } from "vitest";
import { receiptCents, receiptLinkReview } from "./receipt-link-review";
describe("receipt link review", () => {
  const limits = new Map([
    ["document:one", "593.00"],
    ["document:two", "100.00"],
  ]);
  it("links 593 from 1100 and leaves exactly 507 for future application", () => {
    expect(
      receiptLinkReview(
        "1100",
        [{ target: "document:one", amount: "593" }],
        limits,
      ),
    ).toEqual({ error: null, unused: BigInt(50700) });
  });
  it("rejects excess invoice amounts, excess cash, duplicate and unavailable targets", () => {
    for (const links of [
      [{ target: "document:one", amount: "594" }],
      [
        { target: "document:one", amount: "500" },
        { target: "document:two", amount: "100" },
      ],
      [
        { target: "document:one", amount: "1" },
        { target: "document:one", amount: "2" },
      ],
      [{ target: "foreign", amount: "1" }],
    ])
      expect(receiptLinkReview("593", links, limits).error).toBeTruthy();
  });
  it("supports an unlinked advance and rejects invalid or overprecise inputs", () => {
    expect(receiptLinkReview("1100", [], limits).unused).toBe(BigInt(110000));
    for (const value of ["Infinity", "1e3", "-1", "1.001", "", "NaN"])
      expect(receiptCents(value)).toBeNull();
    expect(receiptLinkReview("0", [], limits).error).toBeTruthy();
  });
  it("retains exact cents above JavaScript's safe integer range", () => {
    expect(receiptCents("9999999999999999.99")).toBe(
      BigInt("999999999999999999"),
    );
  });
});

import { receiptDiscountReview } from "./receipt-link-review";
describe("single invoice receipt discount", () => {
  const limits = new Map([["document:invoice", "100.00"]]);
  it("settles 100 with 90 cash plus 10 discount without unused credit", () => {
    expect(
      receiptDiscountReview("90", "10", "document:invoice", limits),
    ).toEqual({
      error: null,
      unused: BigInt(0),
      settlementAmount: "100.00",
      discountAmount: "10",
    });
  });
  it("rejects excessive settlement, missing/foreign targets and invalid amounts", () => {
    expect(
      receiptDiscountReview("90", "11", "document:invoice", limits).error,
    ).toBe(
      "Cash received plus payment discount cannot exceed the invoice balance.",
    );
    for (const [cash, discount, target] of [
      ["90", "10", "document:foreign"],
      ["0", "100", "document:invoice"],
      ["90", "-1", "document:invoice"],
      ["90", "1.001", "document:invoice"],
      ["90", "NaN", "document:invoice"],
    ])
      expect(
        receiptDiscountReview(cash, discount, target, limits).error,
      ).toBeTruthy();
  });
  it("keeps exact cents and supports partial single-invoice settlement", () => {
    expect(
      receiptDiscountReview("59.30", "0.70", "document:invoice", limits),
    ).toMatchObject({
      error: null,
      settlementAmount: "60.00",
      unused: BigInt(0),
    });
  });
});
