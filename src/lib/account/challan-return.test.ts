import { beforeEach, describe, expect, it, vi } from "vitest";
import { Prisma } from "@prisma/client";

const D = Prisma.Decimal;
const COMPANY = "11111111-1111-4111-8111-111111111111";
const BRANCH = "22222222-2222-4222-8222-222222222222";
const SOURCE_ID = "33333333-3333-4333-8333-333333333333";
const LINE_ID = "44444444-4444-4444-8444-444444444444";
const WH_ALT = "55555555-5555-4555-8555-555555555555";
const PRODUCT_ID = "66666666-6666-4666-8666-666666666666";
const REQ_KEY = "77777777-7777-4777-8777-777777777777";
const USER_ID = "88888888-8888-4888-8888-888888888888";

const mocks = vi.hoisted(() => ({
  findFirstDoc: vi.fn(),
  createDoc: vi.fn(),
  findManyLines: vi.fn(),
  findFirstWarehouse: vi.fn(),
  findFirstSeries: vi.fn(),
  createSeries: vi.fn(),
  updateSeries: vi.fn(),
  createMovement: vi.fn(),
  createAudit: vi.fn(),
  executeRaw: vi.fn(),
  ensureOpenFy: vi.fn(),
}));

vi.mock("./transaction-scope", () => ({
  inAccountTransaction: async (_opts: unknown, fn: (tx: unknown) => Promise<unknown>) =>
    fn({
      $executeRaw: mocks.executeRaw,
      commercialDocument: {
        findFirst: mocks.findFirstDoc,
        create: mocks.createDoc,
      },
      commercialDocumentLine: { findMany: mocks.findManyLines },
      warehouse: { findFirst: mocks.findFirstWarehouse },
      numberingSeries: {
        findFirst: mocks.findFirstSeries,
        create: mocks.createSeries,
        update: mocks.updateSeries,
      },
      stockMovement: { create: mocks.createMovement },
      accountingAuditEvent: { create: mocks.createAudit },
    }),
}));

vi.mock("./financial-year", () => ({
  ensureOpenFinancialYearForDate: mocks.ensureOpenFy,
}));

vi.mock("@/lib/auth/permissions", () => ({
  canUsePermission: () => true,
}));

import { postChallanReturnForActor } from "./challan-return";

const actor = {
  id: USER_ID,
  companyId: COMPANY,
  accountRole: "ACCOUNT_ADMIN" as const,
  branchAccessScope: "ALL_BRANCHES" as const,
  branchIds: [BRANCH],
  isActive: true,
  salesAccessActive: false,
  accountAccessActive: true,
} as never;

const sourceChallan = {
  id: SOURCE_ID,
  companyId: COMPANY,
  branchId: BRANCH,
  type: "DELIVERY_CHALLAN",
  status: "POSTED",
  documentNumber: "DC-0001",
  customerId: "99999999-9999-4999-8999-999999999999",
  vendorId: null,
  partyId: "99999999-9999-4999-8999-999999999999",
  partyName: "Apex Trading Co.",
  billingName: null,
  projectId: null,
  taxMode: "EXCLUSIVE",
  lines: [
    {
      id: LINE_ID,
      lineType: "PRODUCT",
      productId: PRODUCT_ID,
      warehouseId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
      batchId: null,
      serialNumberId: null,
      itemName: "LED Flood Light 100W",
      itemCode: "LED-100",
      description: null,
      unitName: "Pieces",
      unitSymbol: "PCS",
      quantity: new D("10"),
      rate: new D("100.00"),
      taxRate: new D("18"),
      hsnSacCode: "9405",
    },
  ],
};

describe("postChallanReturnForActor", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.executeRaw.mockResolvedValue(1);
    mocks.findFirstDoc
      .mockResolvedValueOnce(null) // idempotency check
      .mockResolvedValueOnce(sourceChallan); // source challan
    mocks.findFirstWarehouse.mockResolvedValue({ id: WH_ALT, name: "Alt Warehouse" });
    mocks.findManyLines.mockResolvedValue([]);
    mocks.findFirstSeries.mockResolvedValue(null);
    mocks.createSeries.mockResolvedValue({});
    mocks.createDoc.mockResolvedValue({
      id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
      documentNumber: "DCR-0001",
      lines: [
        {
          id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
          productId: PRODUCT_ID,
          quantity: new D("4"),
          rate: new D("100.00"),
          baseAmount: new D("400.00"),
          batchId: null,
          serialNumberId: null,
        },
      ],
    });
  });

  it("posts partial return to another active warehouse in the same branch with DELIVERY_CHALLAN_RETURN_IN", async () => {
    const res = await postChallanReturnForActor(actor, {
      creationRequestKey: REQ_KEY,
      sourceDocumentId: SOURCE_ID,
      warehouseId: WH_ALT,
      returnDate: "2026-12-22",
      lines: [{ sourceLineId: LINE_ID, quantity: "4" }],
    });
    expect(res).toEqual({
      id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
      documentNumber: "DCR-0001",
      replayed: false,
    });
    expect(mocks.createMovement).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          warehouseId: WH_ALT,
          movementType: "DELIVERY_CHALLAN_RETURN_IN",
          quantity: new D("4"),
        }),
      }),
    );
  });

  it("blocks excess returns beyond remaining unbilled/unreturned quantity", async () => {
    mocks.findManyLines
      .mockResolvedValueOnce([{ sourceCommercialLineId: LINE_ID, quantity: new D("7") }]) // returned
      .mockResolvedValueOnce([]); // invoiced
    await expect(
      postChallanReturnForActor(actor, {
        creationRequestKey: REQ_KEY,
        sourceDocumentId: SOURCE_ID,
        warehouseId: WH_ALT,
        returnDate: "2026-12-22",
        lines: [{ sourceLineId: LINE_ID, quantity: "4" }],
      }),
    ).rejects.toThrow("EXCEEDS_RETURNABLE_QUANTITY");
    expect(mocks.createMovement).not.toHaveBeenCalled();
  });

  it("instructs USE_CREDIT_NOTE when full quantity is already invoiced", async () => {
    mocks.findManyLines
      .mockResolvedValueOnce([]) // returned
      .mockResolvedValueOnce([{ sourceCommercialLineId: LINE_ID, quantity: new D("10") }]); // invoiced
    await expect(
      postChallanReturnForActor(actor, {
        creationRequestKey: REQ_KEY,
        sourceDocumentId: SOURCE_ID,
        warehouseId: WH_ALT,
        returnDate: "2026-12-22",
        lines: [{ sourceLineId: LINE_ID, quantity: "1" }],
      }),
    ).rejects.toThrow("USE_CREDIT_NOTE");
  });

  it("rejects mismatched warehouse outside the source branch", async () => {
    mocks.findFirstWarehouse.mockResolvedValue(null);
    await expect(
      postChallanReturnForActor(actor, {
        creationRequestKey: REQ_KEY,
        sourceDocumentId: SOURCE_ID,
        warehouseId: WH_ALT,
        returnDate: "2026-12-22",
        lines: [{ sourceLineId: LINE_ID, quantity: "2" }],
      }),
    ).rejects.toThrow("INVALID_WAREHOUSE");
  });

  it("rejects idempotency key reuse with different payload hash", async () => {
    mocks.findFirstDoc.mockReset().mockResolvedValueOnce({
      id: "existing-id",
      documentNumber: "DCR-0001",
      creationRequestHash: "different-hash",
    });
    await expect(
      postChallanReturnForActor(actor, {
        creationRequestKey: REQ_KEY,
        sourceDocumentId: SOURCE_ID,
        warehouseId: WH_ALT,
        returnDate: "2026-12-22",
        lines: [{ sourceLineId: LINE_ID, quantity: "2" }],
      }),
    ).rejects.toThrow("IDEMPOTENCY_KEY_REUSED");
  });
});
