import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import { quotationEditorInitial } from "@/lib/quotations/editor-data";
import { QuotationEditor } from "./quotation-editor";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));
vi.mock("@/app/actions/quotations", () => ({ refreshQuotationEditorOptionsAction: vi.fn() }));
vi.mock("@/components/account/quotation-item-dialog", () => ({ QuotationItemDialog: () => null }));
vi.mock("@/components/account/quotation-party-dialog", () => ({ QuotationPartyDialog: () => null }));
vi.mock("@/components/account/quotation-party-balance", () => ({ QuotationPartyBalance: () => null }));
vi.mock("@/components/account/quotation-totals-preview", () => ({ QuotationTotalsPreview: () => null }));

const fixture = {
  branchId: "branch",
  customerId: "customer",
  sourceLeadId: null,
  documentType: "QUOTATION",
  revisions: [{
    issueDate: new Date("2026-10-12T00:00:00.000Z"),
    validUntil: new Date("2026-11-03T00:00:00.000Z"),
    adjustments: [],
    paymentSchedule: [],
    lines: [{ id: "line", lineType: "CUSTOM", itemName: "Service", quantity: "1", rate: "100" }],
  }],
};

const options = {
  branches: [{ id: "branch", name: "Branch", code: "MAIN" }],
  customers: [{ id: "customer", name: "Customer", contactPerson: null, branchId: "branch" }],
  leads: [], products: [], services: [], workPackages: [], units: [], canCost: false,
};

afterEach(() => vi.unstubAllEnvs());

it.each(["America/Los_Angeles", "Asia/Kolkata"])("retains saved issue and validity dates in %s", (zone) => {
  vi.stubEnv("TZ", zone);
  const initial = quotationEditorInitial(fixture);
  const action = vi.fn(async () => ({}));
  const edit = renderToStaticMarkup(<QuotationEditor action={action} options={options} initial={initial} lockIdentity />);
  const revision = renderToStaticMarkup(<QuotationEditor action={action} options={options} initial={{
    ...initial, validUntil: "2026-11-05",
  }} lockIdentity />);

  expect(edit).toMatch(/type="date"[^>]*value="2026-10-12"/);
  expect(edit).toMatch(/type="date"[^>]*value="2026-11-03"/);
  expect(revision).toMatch(/type="date"[^>]*value="2026-10-12"/);
  expect(revision).toMatch(/type="date"[^>]*value="2026-11-05"/);
});
