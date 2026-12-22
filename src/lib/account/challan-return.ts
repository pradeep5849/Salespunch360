import crypto from "crypto";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { AuthorizationError } from "@/lib/auth/authorization";
import { canUsePermission } from "@/lib/auth/permissions";
import { db } from "@/lib/db";
import { ensureOpenFinancialYearForDate } from "./financial-year";
import { inAccountTransaction } from "./transaction-scope";
import type { ProjectActor } from "./projects";

const D = Prisma.Decimal;

export const challanReturnLineSchema = z.object({
  sourceLineId: z.string().guid(),
  quantity: z
    .union([z.number(), z.string()])
    .refine(
      (value) => /^\d+(?:\.\d{1,4})?$/.test(String(value).trim()),
      "Enter a valid positive return quantity with up to 4 decimal places.",
    ),
});

export const challanReturnSchema = z.object({
  creationRequestKey: z.string().guid(),
  sourceDocumentId: z.string().guid(),
  warehouseId: z.string().guid(),
  returnDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  reason: z.string().trim().max(1000).optional(),
  lines: z.array(challanReturnLineSchema).min(1).max(200),
});

export type ChallanReturnInput = z.infer<typeof challanReturnSchema>;

function challanReturnHash(input: ChallanReturnInput): string {
  const sortedLines = [...input.lines]
    .map((line) => ({
      sourceLineId: line.sourceLineId,
      quantity: new D(line.quantity).toFixed(4),
    }))
    .sort((a, b) => a.sourceLineId.localeCompare(b.sourceLineId));
  return crypto
    .createHash("sha256")
    .update(
      JSON.stringify({
        sourceDocumentId: input.sourceDocumentId,
        warehouseId: input.warehouseId,
        returnDate: input.returnDate,
        reason: input.reason ?? "",
        lines: sortedLines,
      }),
    )
    .digest("hex");
}

function assertChallanReturnPermissions(actor: ProjectActor) {
  if (
    !actor.companyId ||
    !canUsePermission(actor, "SALESPUNCH360_ACCOUNT", "ACCOUNT_ACCOUNTS") ||
    !canUsePermission(actor, "SALESPUNCH360_ACCOUNT", "ACCOUNT_STOCK")
  ) {
    throw new AuthorizationError();
  }
}

function assertBranchScope(actor: ProjectActor, branchId: string) {
  if (
    actor.branchAccessScope === "SELECTED_BRANCHES" &&
    !actor.branchIds?.includes(branchId)
  ) {
    throw new AuthorizationError();
  }
}

function computeReturnableLines(
  lines: Array<{
    id: string;
    productId: string | null;
    warehouseId: string | null;
    batchId: string | null;
    serialNumberId: string | null;
    itemName: string;
    unitName: string | null;
    unitSymbol: string | null;
    quantity: Prisma.Decimal;
    rate: Prisma.Decimal;
    taxRate: Prisma.Decimal;
    lineType: string;
  }>,
  returnedByLine: Map<string, Prisma.Decimal>,
  invoicedByLine: Map<string, Prisma.Decimal>,
) {
  return lines
    .filter((line) => line.lineType === "PRODUCT" && Boolean(line.productId))
    .map((line) => {
      const dispatched = new D(line.quantity);
      const alreadyReturned = returnedByLine.get(line.id) ?? new D(0);
      const alreadyInvoiced = invoicedByLine.get(line.id) ?? new D(0);
      const remaining = dispatched.sub(alreadyReturned).sub(alreadyInvoiced);
      return {
        sourceLineId: line.id,
        productId: line.productId!,
        warehouseId: line.warehouseId,
        batchId: line.batchId,
        serialNumberId: line.serialNumberId,
        itemName: line.itemName,
        unitName: line.unitName,
        unitSymbol: line.unitSymbol,
        dispatchedQuantity: dispatched.toString(),
        alreadyReturnedQuantity: alreadyReturned.toString(),
        alreadyInvoicedQuantity: alreadyInvoiced.toString(),
        maxReturnableQuantity: (remaining.gt(0) ? remaining : new D(0)).toString(),
        rate: new D(line.rate).toFixed(2),
        taxRate: new D(line.taxRate).toFixed(4),
      };
    });
}

async function loadLineQuantities(
  tx: Prisma.TransactionClient,
  companyId: string,
  sourceLineIds: string[],
) {
  if (!sourceLineIds.length) {
    return {
      returnedByLine: new Map<string, Prisma.Decimal>(),
      invoicedByLine: new Map<string, Prisma.Decimal>(),
    };
  }
  const [returnLines, invoiceLines] = await Promise.all([
    tx.commercialDocumentLine.findMany({
      where: {
        companyId,
        sourceCommercialLineId: { in: sourceLineIds },
        document: { type: "DELIVERY_CHALLAN_RETURN", status: "POSTED" },
      },
      select: { sourceCommercialLineId: true, quantity: true },
    }),
    tx.commercialDocumentLine.findMany({
      where: {
        companyId,
        sourceCommercialLineId: { in: sourceLineIds },
        document: { type: "SALES_INVOICE", status: "POSTED" },
      },
      select: { sourceCommercialLineId: true, quantity: true },
    }),
  ]);
  const returnedByLine = new Map<string, Prisma.Decimal>();
  for (const row of returnLines) {
    if (!row.sourceCommercialLineId) continue;
    const prev = returnedByLine.get(row.sourceCommercialLineId) ?? new D(0);
    returnedByLine.set(row.sourceCommercialLineId, prev.add(row.quantity));
  }
  const invoicedByLine = new Map<string, Prisma.Decimal>();
  for (const row of invoiceLines) {
    if (!row.sourceCommercialLineId) continue;
    const prev = invoicedByLine.get(row.sourceCommercialLineId) ?? new D(0);
    invoicedByLine.set(row.sourceCommercialLineId, prev.add(row.quantity));
  }
  return { returnedByLine, invoicedByLine };
}

/**
 * Returns returnable physical lines and authorized active warehouses in the
 * same branch as the source Delivery Challan.
 */
export async function getChallanReturnOptionsForActor(
  actor: ProjectActor,
  sourceDocumentId: string,
) {
  assertChallanReturnPermissions(actor);
  const id = z.string().guid().parse(sourceDocumentId);
  const companyId = actor.companyId!;

  const source = await db.commercialDocument.findFirst({
    where: { id, companyId, type: "DELIVERY_CHALLAN", status: "POSTED" },
    include: { lines: { orderBy: { position: "asc" } } },
  });
  if (!source) throw new Error("CHALLAN_NOT_FOUND");
  assertBranchScope(actor, source.branchId);

  const [warehouses, quantities] = await Promise.all([
    db.warehouse.findMany({
      where: { companyId, branchId: source.branchId, isActive: true },
      orderBy: [{ isDefault: "desc" }, { name: "asc" }],
      select: { id: true, name: true, code: true, isDefault: true },
    }),
    loadLineQuantities(
      db,
      companyId,
      source.lines.map((l) => l.id),
    ),
  ]);

  const lines = computeReturnableLines(
    source.lines,
    quantities.returnedByLine,
    quantities.invoicedByLine,
  );

  return {
    sourceDocumentId: source.id,
    documentNumber: source.documentNumber,
    branchId: source.branchId,
    partyName: source.partyName,
    warehouses,
    lines,
  };
}

/**
 * Posts a full or partial Delivery Challan Return:
 * - Serializes concurrent requests on the source challan row lock (FOR UPDATE).
 * - Prevents duplicate stock movements via creationRequestKey + SHA-256 hash.
 * - Restores physical inventory into the original or another authorized active
 *   warehouse within the same branch using StockMovementType.DELIVERY_CHALLAN_RETURN_IN.
 * - Blocks already-invoiced quantities (USE_CREDIT_NOTE).
 * - Posts zero journal entries (unbilled dispatch posted no revenue/GST/AR).
 */
export async function postChallanReturnForActor(
  actor: ProjectActor,
  raw: unknown,
) {
  assertChallanReturnPermissions(actor);
  const input = challanReturnSchema.parse(raw);
  const companyId = actor.companyId!;
  const requestHash = challanReturnHash(input);

  const uniqueLineIds = new Set(input.lines.map((l) => l.sourceLineId));
  if (uniqueLineIds.size !== input.lines.length) {
    throw new Error("DUPLICATE_RETURN_LINE");
  }

  return inAccountTransaction(undefined, async (tx) => {
    const existing = await tx.commercialDocument.findFirst({
      where: {
        companyId,
        type: "DELIVERY_CHALLAN_RETURN",
        creationRequestKey: input.creationRequestKey,
      },
      select: {
        id: true,
        documentNumber: true,
        creationRequestHash: true,
      },
    });
    if (existing) {
      if (
        existing.creationRequestHash &&
        existing.creationRequestHash !== requestHash
      ) {
        throw new Error("IDEMPOTENCY_KEY_REUSED");
      }
      return {
        id: existing.id,
        documentNumber: existing.documentNumber,
        replayed: true,
      };
    }

    await tx.$executeRaw`SELECT "id" FROM "commercial_documents" WHERE "id" = ${input.sourceDocumentId}::uuid AND "companyId" = ${companyId}::uuid FOR UPDATE`;

    const source = await tx.commercialDocument.findFirst({
      where: {
        id: input.sourceDocumentId,
        companyId,
        type: "DELIVERY_CHALLAN",
        status: "POSTED",
      },
      include: { lines: { orderBy: { position: "asc" } } },
    });
    if (!source) throw new Error("CHALLAN_NOT_FOUND");
    assertBranchScope(actor, source.branchId);

    const warehouse = await tx.warehouse.findFirst({
      where: {
        id: input.warehouseId,
        companyId,
        branchId: source.branchId,
        isActive: true,
      },
      select: { id: true, name: true },
    });
    if (!warehouse) throw new Error("INVALID_WAREHOUSE");

    const returnDate = new Date(`${input.returnDate}T00:00:00.000Z`);
    await ensureOpenFinancialYearForDate(companyId, returnDate, tx);

    const { returnedByLine, invoicedByLine } = await loadLineQuantities(
      tx,
      companyId,
      source.lines.map((l) => l.id),
    );
    const sourceLineMap = new Map(source.lines.map((l) => [l.id, l]));

    const resolvedLines = input.lines.map((reqLine, index) => {
      const sourceLine = sourceLineMap.get(reqLine.sourceLineId);
      if (!sourceLine || sourceLine.lineType !== "PRODUCT" || !sourceLine.productId) {
        throw new Error("INVALID_RETURN_LINE");
      }
      const qty = new D(reqLine.quantity);
      if (!qty.isFinite() || qty.lte(0)) throw new Error("INVALID_RETURN_QUANTITY");

      const dispatched = new D(sourceLine.quantity);
      const alreadyReturned = returnedByLine.get(sourceLine.id) ?? new D(0);
      const alreadyInvoiced = invoicedByLine.get(sourceLine.id) ?? new D(0);
      const remaining = dispatched.sub(alreadyReturned).sub(alreadyInvoiced);
      if (qty.gt(remaining)) {
        throw new Error(
          alreadyInvoiced.gt(0) && remaining.lte(0)
            ? "USE_CREDIT_NOTE"
            : "EXCEEDS_RETURNABLE_QUANTITY",
        );
      }

      const rate = new D(sourceLine.rate);
      const baseAmount = qty.mul(rate).toDecimalPlaces(2);
      const taxRate = new D(sourceLine.taxRate);
      const taxAmount = baseAmount.mul(taxRate).div(100).toDecimalPlaces(2);
      const lineTotal = baseAmount.add(taxAmount);

      return {
        sourceLine,
        position: index + 1,
        quantity: qty,
        rate,
        baseAmount,
        taxRate,
        taxAmount,
        lineTotal,
      };
    });

    const subtotal = resolvedLines.reduce((sum, l) => sum.add(l.baseAmount), new D(0));
    const taxTotal = resolvedLines.reduce((sum, l) => sum.add(l.taxAmount), new D(0));
    const grandTotal = subtotal.add(taxTotal);

    const seriesKey = "DELIVERY_CHALLAN_RETURN";
    const series = await tx.numberingSeries.findFirst({
      where: { companyId, branchId: source.branchId, seriesKey },
    });
    const nextSeq = series ? Number(series.nextSequence) : 1;
    const prefix = series?.prefix ?? "DCR-";
    const padding = series?.padding ?? 4;
    const suffix = series?.suffix ?? "";
    const documentNumber = `${prefix}${String(nextSeq).padStart(padding, "0")}${suffix}`;
    if (series) {
      await tx.numberingSeries.update({
        where: { id: series.id },
        data: { nextSequence: { increment: 1 } },
      });
    } else {
      await tx.numberingSeries.create({
        data: {
          companyId,
          branchId: source.branchId,
          seriesKey,
          prefix,
          padding,
          suffix,
          nextSequence: BigInt(2),
        },
      });
    }

    const created = await tx.commercialDocument.create({
      data: {
        creationRequestKey: input.creationRequestKey,
        creationRequestHash: requestHash,
        companyId,
        branchId: source.branchId,
        type: "DELIVERY_CHALLAN_RETURN",
        status: "POSTED",
        documentNumber,
        customerId: source.customerId,
        vendorId: source.vendorId,
        partyId: source.partyId,
        partyName: source.partyName,
        billingName: source.billingName,
        sourceDocumentId: source.id,
        projectId: source.projectId,
        issueDate: returnDate,
        postingDate: returnDate,
        notes: input.reason ?? null,
        subtotal,
        taxableTotal: subtotal,
        taxTotal,
        grandTotal,
        payableAmount: grandTotal,
        balanceDue: new D(0),
        taxMode: source.taxMode,
        createdById: actor.id,
        lines: {
          create: resolvedLines.map((l) => ({
            companyId,
            sourceCommercialLineId: l.sourceLine.id,
            position: l.position,
            lineType: "PRODUCT",
            productId: l.sourceLine.productId,
            warehouseId: warehouse.id,
            batchId: l.sourceLine.batchId,
            serialNumberId: l.sourceLine.serialNumberId,
            itemName: l.sourceLine.itemName,
            itemCode: l.sourceLine.itemCode,
            description: l.sourceLine.description,
            unitName: l.sourceLine.unitName,
            unitSymbol: l.sourceLine.unitSymbol,
            quantity: l.quantity,
            rate: l.rate,
            baseAmount: l.baseAmount,
            discountAmount: new D(0),
            taxableAmount: l.baseAmount,
            taxRate: l.taxRate,
            taxAmount: l.taxAmount,
            hsnSacCode: l.sourceLine.hsnSacCode,
            lineTotal: l.lineTotal,
          })),
        },
      },
      include: { lines: { orderBy: { position: "asc" } } },
    });

    for (const line of created.lines) {
      if (!line.productId) continue;
      await tx.stockMovement.create({
        data: {
          companyId,
          branchId: source.branchId,
          warehouseId: warehouse.id,
          productId: line.productId,
          movementType: "DELIVERY_CHALLAN_RETURN_IN",
          quantity: line.quantity,
          unitCost: line.rate,
          totalCost: line.baseAmount,
          sourceType: "DELIVERY_CHALLAN_RETURN",
          sourceId: created.id,
          sourceLineId: line.id,
          batchId: line.batchId,
          serialNumberId: line.serialNumberId,
          movementDate: returnDate,
          reason: input.reason ?? `Return against ${source.documentNumber}`,
          createdById: actor.id,
        },
      });
    }

    await tx.accountingAuditEvent.create({
      data: {
        companyId,
        actorUserId: actor.id,
        eventType: "RECORD_RESTORED",
        entityType: "COMMERCIAL_DOCUMENT",
        entityId: created.id,
        metadata: {
          type: "DELIVERY_CHALLAN_RETURN",
          sourceDocumentId: source.id,
          warehouseId: warehouse.id,
          lineCount: created.lines.length,
        },
      },
    });

    return {
      id: created.id,
      documentNumber: created.documentNumber,
      replayed: false,
    };
  });
}
