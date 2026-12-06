import { describe, expect, it } from "vitest";
import { allocationForTarget, resolveInitialMoneyType } from "./money-form";

describe("money transaction query preselection", () => {
  it.each(["CUSTOMER_RECEIPT", "VENDOR_PAYMENT"])("preselects allowed %s", type => {
    expect(resolveInitialMoneyType(["CUSTOMER_RECEIPT", "VENDOR_PAYMENT"], type)).toBe(type);
  });
  it("defaults only when no type is requested and preserves unavailable explicit requests", () => {
    expect(resolveInitialMoneyType(["CUSTOMER_RECEIPT"])).toBe("CUSTOMER_RECEIPT");
    expect(resolveInitialMoneyType(["CUSTOMER_RECEIPT"], "NOT_REAL")).toBe("");
    expect(resolveInitialMoneyType(["CUSTOMER_RECEIPT"], "VENDOR_PAYMENT")).toBe("");
  });
  it("submits exactly the selected allocation identifier",()=>{expect(allocationForTarget("opening:opening-id","25")).toEqual({openingBalanceId:"opening-id",amount:"25"});expect(allocationForTarget("document:invoice-id","25")).toEqual({documentId:"invoice-id",amount:"25"})});
});
