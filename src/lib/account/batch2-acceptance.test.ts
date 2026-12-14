import { describe, expect, it, vi } from "vitest";
import {
  normalizeTransactionPreferences,
  transactionPreferencesSchema,
} from "./transaction-settings";
import {
  changeCommercialLineType,
  commercialLinePayload,
  newCommercialLine,
  resolveInitialCommercialDocumentType,
} from "@/app/workspace/account/transactions/new/commercial-editor";

vi.mock("@/lib/db", () => ({ db: {} }));

describe("Batch 2 audit acceptance unit checks", () => {
  it("A071-F01 / A107-F04: transactionPreferencesSchema supports ASK, PDF, and IMAGE", () => {
    for (const shareAs of ["ASK", "PDF", "IMAGE"] as const) {
      const normalized = normalizeTransactionPreferences({ shareAs });
      const parsed = transactionPreferencesSchema.parse(normalized);
      expect(parsed.shareAs).toBe(shareAs);
    }
    expect(() =>
      transactionPreferencesSchema.parse({
        ...normalizeTransactionPreferences({}),
        shareAs: "FAX",
      }),
    ).toThrow();
    expect(normalizeTransactionPreferences(null).shareAs).toBe("ASK");
  });

  it("A109-F05 / A109-F06: commercial line reset and type resolution", () => {
    expect(
      resolveInitialCommercialDocumentType(
        ["PURCHASE_ORDER", "PURCHASE_BILL"],
        "PURCHASE_BILL",
      ),
    ).toBe("PURCHASE_BILL");
    expect(
      resolveInitialCommercialDocumentType(["PURCHASE_ORDER"], "SALES_INVOICE"),
    ).toBe("");

    const base = {
      ...newCommercialLine("PRODUCT"),
      sourceId: "prod-1",
      taxRate: "18",
      unitSelection: "SECONDARY" as const,
      quotationUnitReviewRequired: true,
    };
    const changed = changeCommercialLineType(base, "SERVICE");
    expect(changed.lineType).toBe("SERVICE");
    expect(changed.sourceId).toBe("");
    expect(changed.quotationUnitReviewRequired).toBe(false);
    expect(changed.unitSelection).toBeUndefined();

    const payload = commercialLinePayload(base, false);
    expect(payload.quotationUnitReviewRequired).toBeUndefined();
    expect(payload.unitConversionSnapshot).toBeUndefined();
  });
});
