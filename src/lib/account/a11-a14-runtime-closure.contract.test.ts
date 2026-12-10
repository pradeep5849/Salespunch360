import { compactSource } from "@/lib/testing/compact-source";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
const read = (p: string) => readFileSync(p, "utf8");
describe("A11-A14 runtime closure", () => {
  it("wires stock and component tax into the atomic commercial post", () => {
    const s = compactSource(read("src/lib/account/commercial.ts"));
    expect(s).toMatch(
      /commercialInventoryInTx\(tx,actor,inventoryDocument,correction\?financialDate:undefined,correction\?\.stockCosts,?\)/,
    );
    expect(s).toMatch(/projectPurchaseReturnsInTx\(tx,actor,doc,source,?\)/);
    expect(s).toMatch(
      /commercialReturnBaseQuantity\(line\)\.sub\(projectReturns\.projectReturnQuantities\.get\(line\.id\)\?\?0,?\)/,
    );
    expect(s).toContain("INVENTORY_ASSET");
    expect(s).toContain("COGS");
    for (const key of [
      "CGST_PAYABLE",
      "SGST_PAYABLE",
      "IGST_PAYABLE",
      "CESS_PAYABLE",
      "CGST_ITC",
      "SGST_ITC",
      "IGST_ITC",
      "CESS_ITC",
    ])
      expect(s).toContain(key);
  });
  it("uses authoritative report queries and secured exports", () => {
    const s = read("src/lib/account/reports/service.ts"),
      route = read("src/app/api/account/reports/[report]/[format]/route.ts");
    expect(s).toMatch(
      /journalEntry:\s*{\s*status:\s*{\s*in:\s*\[\.\.\.LEDGER_EFFECTIVE_JOURNAL_STATUSES\]/,
    );
    expect(s).toContain("projectRecordScope");
    expect(route).toContain('requirePermission("ACCOUNT_REPORTS")');
    expect(route).toMatch(/runFinancialReport\(report,\s*filter\)/);
  });
  it("hardens same-company historical relations forward-only", () => {
    const s = read(
      "prisma/migrations/20260911240000_a11_a14_runtime_closure/migration.sql",
    );
    for (const name of [
      "stock_movements_batch_fk",
      "stock_movements_creator_fk",
      "product_prices_customer_fk",
      "assets_purchase_line_fk",
      "asset_assignment_actor_fk",
    ])
      expect(s).toContain(name);
    expect(s).not.toMatch(
      /session_replication_role|DROP TABLE|TRUNCATE|DELETE FROM/i,
    );
  });
  it("replaces placeholder pages with actions and database reports", () => {
    expect(
      read("src/app/workspace/account/inventory/[section]/page.tsx"),
    ).toContain("openingAction");
    expect(read("src/app/workspace/account/assets/new/page.tsx")).toContain(
      "createAssetAction",
    );
    expect(read("src/app/workspace/account/tax/[section]/page.tsx")).toContain(
      "/workspace/account/reports/gst-party",
    );
    expect(
      read("src/app/workspace/account/reports/[report]/page.tsx"),
    ).toContain("runFinancialReport");
  });
});
