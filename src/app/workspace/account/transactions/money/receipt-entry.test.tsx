import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({}) }));
vi.mock("@/app/actions/commercial", () => ({ saveSettlementWithFeedback: vi.fn() }));
vi.mock("@/app/actions/receipt-entry", () => ({ receiptEntryReview: vi.fn(), createReceiptMoneyAccount: vi.fn() }));
vi.mock("@/app/actions/account-masters", () => ({ createSaleCustomerAction: vi.fn() }));
import { MoneyForm } from "./money-form";

it("UI-RECEIPT-CHEQUE-F01 keeps a duplicated cheque in cheque mode and requests fresh instrument details", () => {
  const html = renderToStaticMarkup(
    <MoneyForm
      allowedTypes={["CUSTOMER_RECEIPT"]}
      initialType="CUSTOMER_RECEIPT"
      initialDraft={{
        type: "CUSTOMER_RECEIPT", branchId: "branch", partyId: "party",
        paymentMode: "CHEQUE", moneyAccountId: "bank", amount: "100", notes: "",
      }}
      branches={[{ id: "branch", name: "Branch" }]}
      customers={[]}
      vendors={[]}
      documents={[]}
      openings={[]}
      moneyAccounts={[]}
      projects={[]}
    />,
  );
  expect(html).toContain("Cheque number");
  expect(html).toContain("Cheque date");
  expect(html).toMatch(/type="checkbox"[^>]*checked/);
});
