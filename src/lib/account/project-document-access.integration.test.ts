import { beforeAll, afterAll, describe, it, expect, vi } from "vitest";
import { randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";
const url = process.env.ACCOUNT_CHECKPOINT_DATABASE_URL;
if (
  url &&
  (!["127.0.0.1", "localhost"].includes(new URL(url).hostname) ||
    !new URL(url).pathname.endsWith("_ci"))
)
  throw new Error("ISOLATED_SCOPE_FIX_DB_REQUIRED");
const client = new PrismaClient({
  datasources: {
    db: { url: url ?? "postgresql://test:test@127.0.0.1:55432/scope_ci" },
  },
});
vi.mock("@/lib/db", () => ({
  db: new Proxy({}, { get: (_, key) => client[key as keyof PrismaClient] }),
}));
import { DEFAULT_LEDGER_ACCOUNTS } from "@/lib/accounting/default-accounts";
import { setPrivateStorageForTests } from "@/lib/storage";
import { submitSaleForActor } from "@/lib/account/sale-submit";
import { getCommercialDocumentForActor } from "@/lib/account/commercial";
import { loadPrintDocumentForActor } from "@/lib/account/print";
import {
  listSaleAttachmentsForActor,
  downloadSaleAttachmentForActor,
} from "@/lib/account/sale-attachments";
import { accountHomeScopes } from "@/lib/account/account-home";
const companyId = randomUUID(),
  branchId = randomUUID(),
  adminId = randomUUID(),
  pmId = randomUUID(),
  customerId = randomUUID(),
  otherProject = randomUUID(),
  ownProject = randomUUID(),
  foreignCompanyId = randomUUID();
let otherInvoice = "",
  ownInvoice = "",
  fileId = "";
const objects = new Map<string, Buffer>();
const admin = {
  id: adminId,
  companyId,
  name: "Synthetic account admin",
  email: adminId + "@example.invalid",
  role: "ACCOUNT_USER",
  accountRole: "ACCOUNT_ADMIN",
  accountAccessActive: true,
  salesAccessActive: false,
  isActive: true,
  branchAccessScope: "ALL_BRANCHES",
  branchIds: [],
} as const;
const pm = {
  ...admin,
  id: pmId,
  accountRole: "PROJECT_MANAGER",
  branchAccessScope: "SELECTED_BRANCHES",
  branchIds: [branchId],
} as const;
describe.skipIf(!url)("assigned project document and evidence reads", () => {
  beforeAll(async () => {
    await client.company.createMany({
      data: [
        {
          id: companyId,
          name: "Synthetic project scope",
          slug: "project-scope-" + companyId,
          productEdition: "SALESPUNCH360_ACCOUNT",
        },
        {
          id: foreignCompanyId,
          name: "Other synthetic company",
          slug: "project-scope-" + foreignCompanyId,
          productEdition: "SALESPUNCH360_ACCOUNT",
        },
      ],
    });
    await client.branch.create({
      data: {
        id: branchId,
        companyId,
        name: "Synthetic location",
        code: "SQL",
        isPrimary: true,
      },
    });
    for (const [id, accountRole] of [
      [adminId, "ACCOUNT_ADMIN"],
      [pmId, "PROJECT_MANAGER"],
    ] as const)
      await client.user.create({
        data: {
          id,
          companyId,
          name: "Synthetic actor",
          email: id + "@example.invalid",
          passwordHash: "synthetic-not-a-login",
          role: "ACCOUNT_USER",
          accountRole,
          accountAccessActive: true,
        },
      });
    await client.customer.create({
      data: {
        id: customerId,
        companyId,
        branchId,
        name: "Synthetic customer",
        isAccountCustomer: true,
      },
    });
    await client.accountSettings.create({
      data: {
        companyId,
        enabledModules: ["PROJECTS"],
        transactionDefaults: {
          transactionPreferences: { linkPayments: false },
        },
      },
    });
    await client.financialYear.create({
      data: {
        companyId,
        name: "Synthetic audit year",
        startDate: new Date("2026-01-01"),
        endDate: new Date("2026-12-31"),
      },
    });
    await client.ledgerAccount.createMany({
      data: DEFAULT_LEDGER_ACCOUNTS.map((row) => ({ ...row, companyId })),
    });
    for (const [id, manager] of [
      [otherProject, adminId],
      [ownProject, pmId],
    ])
      await client.project.create({
        data: {
          id,
          companyId,
          branchId,
          customerId,
          createdById: adminId,
          projectManagerId: manager,
          projectNumber: "SCOPE-" + id.slice(0, 8),
          name: "Synthetic project",
          status: "ACTIVE",
          startDate: new Date("2026-01-01"),
          projectValue: "1000",
        },
      });
    setPrivateStorageForTests({
      put: async (k, b) => {
        objects.set(k, Buffer.from(b));
      },
      get: async (k) => {
        const b = objects.get(k);
        if (!b) throw new Error("MISSING_SYNTHETIC_FILE");
        return b;
      },
      delete: async (k) => {
        objects.delete(k);
      },
    });
    for (const projectId of [otherProject, ownProject]) {
      const saved = await submitSaleForActor(
        admin as never,
        {
          type: "SALES_INVOICE",
          branchId,
          partyId: customerId,
          projectId,
          issueDate: "2026-11-20",
          idempotencyKey: randomUUID(),
          lines: [
            {
              lineType: "CUSTOM",
              itemName: "Synthetic work",
              quantity: "1",
              rate: "100",
              taxRate: "0",
            },
          ],
        },
        {},
        "sale-save-receipt",
        [
          new File(["%PDF-synthetic-file"], "proof.pdf", {
            type: "application/pdf",
          }),
        ],
      );
      if (projectId === otherProject) otherInvoice = saved.id;
      else ownInvoice = saved.id;
    }
    fileId = (
      await listSaleAttachmentsForActor(admin as never, otherInvoice)
    )[0].id;
  }, 30000);
  it("real SQL Home scope and print deny the other project and commercial detail deny the other project", async () => {
    const scoped = accountHomeScopes(pm as never, {
      mode: "BRANCH",
      branchId,
      branchName: "Synthetic location",
    });
    expect(
      await client.commercialDocument.findMany({
        where: { id: otherInvoice, ...scoped.document },
        select: { id: true },
      }),
    ).toEqual([]);
    await expect(
      loadPrintDocumentForActor(pm as never, "SALES_INVOICE", otherInvoice),
    ).rejects.toThrow("PRINT_DOCUMENT_NOT_FOUND");
    await expect(
      getCommercialDocumentForActor(pm as never, otherInvoice),
    ).rejects.toThrow("NOT_FOUND");
  });
  it("real SQL attachment metadata and bytes deny the other project", async () => {
    await expect(
      listSaleAttachmentsForActor(pm as never, otherInvoice),
    ).rejects.toThrow();
    await expect(
      downloadSaleAttachmentForActor(pm as never, fileId),
    ).rejects.toThrow();
  });
  it("own managed project remains readable and printable", async () => {
    expect(
      (await getCommercialDocumentForActor(pm as never, ownInvoice)).projectId,
    ).toBe(ownProject);
    expect(
      (
        await loadPrintDocumentForActor(
          pm as never,
          "SALES_INVOICE",
          ownInvoice,
        )
      ).document.total,
    ).toBe("100");
  });
  it("empty branch scope and foreign tenant still deny actual file reads", async () => {
    await expect(
      downloadSaleAttachmentForActor({ ...pm, branchIds: [] } as never, fileId),
    ).rejects.toThrow();
    await expect(
      downloadSaleAttachmentForActor(
        { ...pm, companyId: foreignCompanyId } as never,
        fileId,
      ),
    ).rejects.toThrow();
  });
  it("own-project private evidence and administrator access remain available", async () => {
    const rows = await listSaleAttachmentsForActor(pm as never, ownInvoice);
    expect(rows).toHaveLength(1);
    expect(
      (
        await downloadSaleAttachmentForActor(pm as never, rows[0].id)
      ).data.toString(),
    ).toBe("%PDF-synthetic-file");
    expect(
      (
        await downloadSaleAttachmentForActor(admin as never, fileId)
      ).data.toString(),
    ).toBe("%PDF-synthetic-file");
    expect(
      (await getCommercialDocumentForActor(admin as never, otherInvoice))
        .projectId,
    ).toBe(otherProject);
  });
  it("commercial detail and metadata preserve branch and tenant restrictions", async () => {
    await expect(
      getCommercialDocumentForActor(
        { ...pm, branchIds: [] } as never,
        ownInvoice,
      ),
    ).rejects.toThrow("NOT_FOUND");
    await expect(
      getCommercialDocumentForActor(
        { ...pm, companyId: foreignCompanyId } as never,
        ownInvoice,
      ),
    ).rejects.toThrow("NOT_FOUND");
    await expect(
      listSaleAttachmentsForActor(
        { ...pm, branchIds: [] } as never,
        ownInvoice,
      ),
    ).rejects.toThrow();
  });
  afterAll(async () => {
    setPrivateStorageForTests(undefined);
    await client.$disconnect();
  });
});
