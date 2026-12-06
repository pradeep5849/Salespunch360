import { describe, expect, it } from "vitest";
import { homeSettlementDocumentTarget } from "./home-settlement-target";

describe("settlement application targets", () => {
  it("retains the target document type for native type-aware navigation", () => {
    expect(homeSettlementDocumentTarget({ type: "PURCHASE_BILL", documentNumber: "PB-1", status: "POSTED" }, "purchase-id"))
      .toEqual({ number: "PB-1", type: "PURCHASE_BILL", status: "POSTED", href: "/workspace/account/transactions/purchase-id" });
  });

  it("keeps the existing invoice destination", () => {
    expect(homeSettlementDocumentTarget({ type: "SALES_INVOICE", documentNumber: "SI-1", status: "POSTED" }, "sale-id").href)
      .toBe("/workspace/account/sales/sale-id");
  });
});
