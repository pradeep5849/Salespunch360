import { describe, expect, it } from "vitest";
import { renderAccountPrintHtml, renderAccountPrintPdf } from "./print-renderer";
import { resolveMoreTransactionFlags } from "./settings";
import type { AccountPrintDocument } from "./print";

const sampleChallan: AccountPrintDocument = {
  title: "DELIVERY CHALLAN",
  number: "DC-00012",
  date: "22/12/2026",
  company: "SalesPunch360 Accounts Demo",
  branch: "Main Branch",
  party: "Apex Trading Co.",
  currency: "INR",
  decimalPlaces: 2,
  lines: [
    {
      description: "LED Flood Light 100W",
      quantity: "4",
      unit: "PCS",
      rate: "1250.00",
      taxable: "5000.00",
      tax: "900.00",
      total: "5900.00",
    },
  ],
  subtotal: "5000.00",
  cgst: "450.00",
  sgst: "450.00",
  igst: "0.00",
  cess: "0.00",
  total: "5900.00",
};

describe("More Transactions transactionDefaults flags", () => {
  it("defaults both flags to true for backward compatibility and honors false", () => {
    expect(resolveMoreTransactionFlags(null)).toEqual({
      otherIncomeEnabled: true,
      printAmountOnChallan: true,
    });
    expect(
      resolveMoreTransactionFlags({
        otherIncomeEnabled: false,
        printAmountOnChallan: false,
      }),
    ).toEqual({
      otherIncomeEnabled: false,
      printAmountOnChallan: false,
    });
  });

  it("hides all monetary columns, totals, and amount-in-words in HTML when hideAmounts is true", () => {
    const html = renderAccountPrintHtml({
      ...sampleChallan,
      printOptions: { hideAmounts: true },
    });
    expect(html).toContain("<th>ITEM</th>");
    expect(html).toContain("<th>QTY</th>");
    expect(html).toContain("Total quantity");
    expect(html).not.toContain("<th>RATE</th>");
    expect(html).not.toContain("<th>AMOUNT</th>");
    expect(html).not.toContain("Grand total");
    expect(html).not.toContain("5,900.00");
    expect(html).not.toContain("five thousand nine hundred");
  });

  it("keeps monetary columns and totals in HTML when hideAmounts is false/unset", () => {
    const html = renderAccountPrintHtml(sampleChallan);
    expect(html).toContain("<th>RATE</th>");
    expect(html).toContain("<th>AMOUNT</th>");
    expect(html).toContain("Grand total");
    expect(html).toContain("5,900.00");
  });

  it("produces a valid PDF buffer when hideAmounts is true", async () => {
    const pdf = await renderAccountPrintPdf({
      ...sampleChallan,
      printOptions: { hideAmounts: true },
    });
    expect(pdf.subarray(0, 4).toString("ascii")).toBe("%PDF");
  });
});
