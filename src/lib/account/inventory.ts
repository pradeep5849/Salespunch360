import { inventoryBatchInput, inventorySerialInput } from "./inventory-tracking-input";
import { ACCOUNT_ROLE_PERMISSIONS } from "@/lib/auth/permissions";
import { Prisma, StockMovementType } from "@prisma/client";
import { z } from "zod";
import { db } from "@/lib/db";
import {
  AuthorizationError,
  requirePermission,
  requirePermissionForMutation,
} from "@/lib/auth/authorization";
import { requireAccountModules } from "./modules";
import { resolveItemSettings } from "./item-settings-policy";
import type { ProjectActor } from "./projects";
const D = Prisma.Decimal,
  Z = new D(0),
  qty = z.string().regex(/^\d{1,14}(\.\d{1,4})?$/),
  money = z.string().regex(/^\d{1,16}(\.\d{1,4})?$/);
export {
  signedQuantity,
  stockValuation,
  chooseProductRate,
  itemProfitability,
} from "./inventory-policy";
import {
  stockMovementValue,
  stockValuation,
  signedQuantity,
  isInboundStockMovement,
} from "./inventory-policy";
async function actor(write = false) {
  const a = (
    write
      ? await requirePermissionForMutation("ACCOUNT_STOCK")
      : await requirePermission("ACCOUNT_STOCK")
  ) as ProjectActor;
  await assertInventoryAvailable(a);
  if (a.accountRole === "PROJECT_MANAGER") throw new AuthorizationError();
  return a;
}
export async function assertInventoryAvailable(a: {
  companyId: string | null;
}) {
  await requireAccountModules(a, "INVENTORY");
  if (!a.companyId) throw new AuthorizationError();
  const settings = await db.accountSettings.findUnique({
    where: { companyId: a.companyId },
    select: { itemSettings: true },
  });
  const policy = resolveItemSettings(settings?.itemSettings);
  if (!policy.enabled) throw new Error("ITEMS_DISABLED");
  return policy;
}
const branchAllowed = (a: ProjectActor, id: string) =>
  a.branchAccessScope !== "SELECTED_BRANCHES" || a.branchIds?.includes(id);
async function warehouse(
  tx: Prisma.TransactionClient,
  a: ProjectActor,
  id: string,
) {
  const row = await tx.warehouse.findFirst({
    where: { id, companyId: a.companyId, isActive: true },
  });
  if (!row || !branchAllowed(a, row.branchId)) throw new AuthorizationError();
  return row;
}
async function product(
  tx: Prisma.TransactionClient,
  a: ProjectActor,
  id: string,
) {
  const row = await tx.accountProduct.findFirst({
    where: { id, companyId: a.companyId, isActive: true, trackInventory: true },
  });
  if (!row) throw new Error("INVALID_INVENTORY_PRODUCT");
  return row;
}
async function balance(
  tx: Prisma.TransactionClient,
  companyId: string,
  warehouseId: string,
  productId: string,
  batchId?: string,
  serialNumberId?: string,
) {
  const rows = await tx.stockMovement.findMany({
    where: {
      companyId,
      warehouseId,
      productId,
      ...(batchId ? { batchId } : {}),
      ...(serialNumberId ? { serialNumberId } : {}),
    },
    select: { movementType: true, quantity: true },
  });
  return rows.reduce(
    (n, r) => n.add(signedQuantity(r.movementType, r.quantity)),
    Z,
  );
}
const movement = z
  .object({
    requestKey: z.string().guid().optional(),
    warehouseId: z.string().guid(),
    productId: z.string().guid(),
    quantity: qty,
    unitCost: money.prefault("0"),
    movementDate: z.coerce.date(),
    batchId: z.string().guid().optional(),
    serialNumberId: z.string().guid().optional(),
    reason: z.string().trim().min(1).max(1000).optional(),
    sourceType: z.string().max(80),
    sourceId: z.string().max(160),
    sourceLineId: z.string().guid().optional(),
  })
  .strict();
export async function createStockMovementForActor(
  a: ProjectActor,
  type: StockMovementType,
  raw: unknown,
) {
  await assertInventoryAvailable(a);
  const {requestKey,...d} = movement.parse(raw);
  if(requestKey)d.sourceId=requestKey;
  return db.$transaction(
    async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "companies" WHERE "id"=${a.companyId}::uuid FOR UPDATE`;
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`${a.companyId}:${d.warehouseId}:${d.productId}`}))`;
      const [w, p, settings] = await Promise.all([
        warehouse(tx, a, d.warehouseId),
        product(tx, a, d.productId),
        tx.accountSettings.findUnique({ where: { companyId: a.companyId! } }),
      ]);
      const q = new D(d.quantity);
      if(requestKey){
        const saved=await tx.stockMovement.findFirst({where:{companyId:a.companyId,sourceType:d.sourceType,sourceId:requestKey}});
        if(saved){
          if(saved.movementType!==type||saved.warehouseId!==w.id||saved.productId!==p.id||!saved.quantity.equals(q)||!saved.unitCost.equals(d.unitCost)||saved.movementDate.toISOString().slice(0,10)!==d.movementDate.toISOString().slice(0,10)||(saved.batchId??undefined)!==d.batchId||(saved.serialNumberId??undefined)!==d.serialNumberId||(saved.reason??undefined)!==d.reason)throw new Error("IDEMPOTENCY_CONFLICT");
          return saved;
        }
      }
      if (p.trackingMode === "BATCH" && !d.batchId)
        throw new Error("BATCH_REQUIRED");
      if (p.trackingMode === "SERIAL" && (!d.serialNumberId || !q.equals(1)))
        throw new Error("SERIAL_QUANTITY_MISMATCH");
      if (
        d.batchId &&
        !(await tx.inventoryBatch.findFirst({
          where: { id: d.batchId, companyId: a.companyId, productId: p.id },
        }))
      )
        throw new AuthorizationError();
      if (
        d.serialNumberId &&
        !(await tx.inventorySerialNumber.findFirst({
          where: {
            id: d.serialNumberId,
            companyId: a.companyId,
            productId: p.id,
          },
        }))
      )
        throw new AuthorizationError();
      if (
        !isInboundStockMovement(type) &&
        !(settings?.negativeStockAllowed ?? false) &&
        (
          await balance(
            tx,
            a.companyId!,
            w.id,
            p.id,
            d.batchId,
            d.serialNumberId,
          )
        ).lt(q)
      )
        throw new Error("INSUFFICIENT_STOCK");
      const unitCost = new D(d.unitCost);
      const row = await tx.stockMovement.create({
        data: {
          ...d,
          companyId: a.companyId!,
          branchId: w.branchId,
          movementType: type,
          quantity: q,
          unitCost,
          totalCost: q.mul(unitCost).toDecimalPlaces(2),
          createdById: a.id,
        },
      });
      await tx.accountOperationalAudit.create({
        data: {
          companyId: a.companyId!,
          actorUserId: a.id,
          eventType: `STOCK_${type}`,
          entityType: "STOCK_MOVEMENT",
          entityId: row.id,
          metadata: { reason: d.reason },
        },
      });
      return row;
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
}
export async function createStockMovement(
  type: StockMovementType,
  raw: unknown,
) {
  return createStockMovementForActor(await actor(true), type, raw);
}
export const createOpeningStock = (raw: unknown) =>
  createStockMovement("OPENING", raw);
export const adjustStock = (direction: "IN" | "OUT", raw: unknown) =>
  createStockMovement(
    direction === "IN" ? "ADJUSTMENT_IN" : "ADJUSTMENT_OUT",
    raw,
  );
export const transferInput = z
  .object({
    requestKey: z.string().guid().optional(),
    sourceWarehouseId: z.string().guid(),
    destinationWarehouseId: z.string().guid(),
    productId: z.string().guid(),
    quantity: qty,
    movementDate: z.coerce.date(),
    batchId: z.string().guid().optional(),
    serialNumberId: z.string().guid().optional(),
    reason: z.string().trim().min(1),
  })
  .strict();
export async function transferStockForActor(a: ProjectActor, raw: unknown) {
  await assertInventoryAvailable(a);
  const d = transferInput.parse(raw);
  if (d.sourceWarehouseId === d.destinationWarehouseId)
    throw new Error("SAME_WAREHOUSE");
  return db.$transaction(
    async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "companies" WHERE "id"=${a.companyId}::uuid FOR UPDATE`;
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`${a.companyId}:${d.productId}:${[d.sourceWarehouseId, d.destinationWarehouseId].sort().join(":")}`}))`;
      const [source, destination, p, settings] = await Promise.all([
          warehouse(tx, a, d.sourceWarehouseId),
          warehouse(tx, a, d.destinationWarehouseId),
          product(tx, a, d.productId),
          tx.accountSettings.findUnique({ where: { companyId: a.companyId! } }),
        ]),
        sourceRows = await tx.stockMovement.findMany({
          where: {
            companyId: a.companyId,
            warehouseId: source.id,
            productId: p.id,
            ...(d.batchId ? { batchId: d.batchId } : {}),
            ...(d.serialNumberId ? { serialNumberId: d.serialNumberId } : {}),
          },
          orderBy: [
            { movementDate: "asc" },
            { createdAt: "asc" },
            { id: "asc" },
          ],
        }),
        valuation = stockValuation(sourceRows),
        q = new D(d.quantity);
      if(d.requestKey){
        const saved=await tx.stockMovement.findMany({where:{companyId:a.companyId,sourceType:"TRANSFER",sourceId:d.requestKey}});
        if(saved.length){
          const out=saved.find(row=>row.movementType==="TRANSFER_OUT"),incoming=saved.find(row=>row.movementType==="TRANSFER_IN");
          if(saved.length!==2||!out||!incoming||out.warehouseId!==source.id||incoming.warehouseId!==destination.id||saved.some(row=>row.productId!==p.id||!row.quantity.equals(q)||row.movementDate.toISOString().slice(0,10)!==d.movementDate.toISOString().slice(0,10)||(row.batchId??undefined)!==d.batchId||(row.serialNumberId??undefined)!==d.serialNumberId||row.reason!==d.reason))throw new Error("IDEMPOTENCY_CONFLICT");
          return [out,incoming];
        }
      }
      if (
        !(settings?.negativeStockAllowed ?? false) &&
        valuation.quantity.lt(q)
      )
        throw new Error("INSUFFICIENT_STOCK");
      if (d.serialNumberId && (!q.equals(1) || !valuation.quantity.equals(1)))
        throw new Error("SERIAL_NOT_AVAILABLE");
      const transferId = d.requestKey ?? crypto.randomUUID(),
        unitCost = valuation.quantity.gt(0)
          ? valuation.stockValue.div(valuation.quantity)
          : valuation.averageUnitCost,
        totalCost = q.mul(unitCost).toDecimalPlaces(2),
        base = {
          companyId: a.companyId!,
          productId: p.id,
          quantity: q,
          unitCost,
          totalCost,
          sourceType: "TRANSFER",
          sourceId: transferId,
          batchId: d.batchId,
          serialNumberId: d.serialNumberId,
          reason: d.reason,
          movementDate: d.movementDate,
          createdById: a.id,
        };
      return Promise.all([
        tx.stockMovement.create({
          data: {
            ...base,
            branchId: source.branchId,
            warehouseId: source.id,
            movementType: "TRANSFER_OUT",
          },
        }),
        tx.stockMovement.create({
          data: {
            ...base,
            branchId: destination.branchId,
            warehouseId: destination.id,
            movementType: "TRANSFER_IN",
          },
        }),
      ]);
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
}
export async function transferStock(raw: unknown) {
  return transferStockForActor(await actor(true), raw);
}
export async function inventorySnapshotForActor(a: ProjectActor, asOf?: Date) {
  await assertInventoryAvailable(a);
  const warehouses = await db.warehouse.findMany({
    where: {
      companyId: a.companyId,
      isActive: true,
      ...(a.branchAccessScope === "SELECTED_BRANCHES"
        ? { branchId: { in: a.branchIds ?? [] } }
        : {}),
    },
  });
  // Repeatable read keeps paginated history coherent while another request posts stock.
  return db.$transaction(
    async (tx) => {
      const grouped = new Map<
        string,
        {
          warehouseId: string;
          productId: string;
          quantity: Prisma.Decimal;
          previouslyStocked: boolean;
          value: Prisma.Decimal;
        }
      >();
      let cursor: string | undefined;
      for (;;) {
        const rows = await tx.stockMovement.findMany({
          where: {
            companyId: a.companyId,
            warehouseId: { in: warehouses.map((w) => w.id) },
            ...(asOf ? { movementDate: { lte: asOf } } : {}),
          },
          select: {
            id: true,
            warehouseId: true,
            productId: true,
            movementType: true,
            quantity: true,
            unitCost: true,
            totalCost: true,
            sourceType: true,
          },
          orderBy: [
            { movementDate: "asc" },
            { createdAt: "asc" },
            { id: "asc" },
          ],
          take: 1000,
          ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
        });
        for (const row of rows) {
          const key = `${row.warehouseId}:${row.productId}`,
            state = grouped.get(key) ?? {
              warehouseId: row.warehouseId,
              productId: row.productId,
              quantity: Z,
              previouslyStocked: false,
              value: Z,
            };
          const q = signedQuantity(row.movementType, row.quantity);
          state.value = state.value.add(
            stockMovementValue(state.quantity, state.value, row),
          );
          state.quantity = state.quantity.add(q);
          state.previouslyStocked ||= q.gt(0);
          grouped.set(key, state);
        }
        if (rows.length < 1000) break;
        cursor = rows[rows.length - 1].id;
      }
      return [...grouped.values()].map((row) => ({
        warehouseId: row.warehouseId,
        productId: row.productId,
        quantity: row.quantity,
        previouslyStocked: row.previouslyStocked,
        averageUnitCost: row.quantity.gt(0)
          ? row.value.div(row.quantity).toDecimalPlaces(4)
          : Z,
        stockValue: row.value.toDecimalPlaces(2),
      }));
    },
    {
      isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
      timeout: 30000,
    },
  );
}
const warehouseInput = z
  .object({
    branchId: z.string().guid(),
    name: z.string().trim().min(1).max(160),
    code: z.string().trim().min(1).max(60),
    address: z.string().max(2000).optional(),
    isDefault: z.coerce.boolean().prefault(false),
  })
  .strict();
export async function inventorySnapshot(asOf?: Date) {
  return inventorySnapshotForActor(await actor(), asOf);
}
export async function listWarehousesForActor(a: ProjectActor) {
  await assertInventoryAvailable(a);
  return db.warehouse.findMany({
    where: {
      companyId: a.companyId,
      ...(a.branchAccessScope === "SELECTED_BRANCHES"
        ? { branchId: { in: a.branchIds ?? [] } }
        : {}),
    },
    orderBy: [{ branchId: "asc" }, { name: "asc" }],
  });
}
export async function listWarehouses() {
  return listWarehousesForActor(await actor());
}
export async function createWarehouse(raw: unknown) {
  const a = await actor(true),
    d = warehouseInput.parse(raw);
  if (
    !branchAllowed(a, d.branchId) ||
    !(await db.branch.findFirst({
      where: { id: d.branchId, companyId: a.companyId, isActive: true },
    }))
  )
    throw new AuthorizationError();
  return db.$transaction(async (tx) => {
    if (d.isDefault)
      await tx.warehouse.updateMany({
        where: {
          companyId: a.companyId,
          branchId: d.branchId,
          isDefault: true,
        },
        data: { isDefault: false },
      });
    const row = await tx.warehouse.create({
      data: { ...d, companyId: a.companyId! },
    });
    await auditInventory(tx, a, "WAREHOUSE_CREATED", "WAREHOUSE", row.id);
    return row;
  });
}
export async function updateWarehouse(id: string, raw: unknown) {
  const a = await actor(true),
    d = warehouseInput.omit({ branchId: true }).partial().parse(raw),
    current = await db.warehouse.findFirst({
      where: {
        id,
        companyId: a.companyId,
        ...(a.branchAccessScope === "SELECTED_BRANCHES"
          ? { branchId: { in: a.branchIds ?? [] } }
          : {}),
      },
    });
  if (!current) throw new AuthorizationError();
  return db.$transaction(async (tx) => {
    if (d.isDefault)
      await tx.warehouse.updateMany({
        where: {
          companyId: a.companyId,
          branchId: current.branchId,
          isDefault: true,
          id: { not: id },
        },
        data: { isDefault: false },
      });
    const row = await tx.warehouse.update({ where: { id }, data: d });
    await auditInventory(tx, a, "WAREHOUSE_UPDATED", "WAREHOUSE", id);
    return row;
  });
}
export async function deactivateWarehouse(id: string) {
  const a = await actor(true),
    current = await db.warehouse.findFirst({
      where: {
        id,
        companyId: a.companyId,
        ...(a.branchAccessScope === "SELECTED_BRANCHES"
          ? { branchId: { in: a.branchIds ?? [] } }
          : {}),
      },
    });
  if (!current) throw new AuthorizationError();
  const row = await db.warehouse.update({
    where: { id },
    data: { isActive: false, isDefault: false },
  });
  return row;
}
const itemInventoryInput = z
  .object({
    trackInventory: z.coerce.boolean(),
    trackingMode: z.enum(["NONE", "BATCH", "SERIAL"]),
    barcode: z.string().trim().max(120).optional(),
    hsnCode: z.string().trim().max(12).optional(),
    lowStockThreshold: qty.prefault("0"),
    costPrice: money.optional(),
    salePrice: money.optional(),
  })
  .strict();
export async function updateInventoryProduct(productId: string, raw: unknown) {
  const a = await actor(true),
    d = itemInventoryInput.parse(raw),
    product = await db.accountProduct.findFirst({
      where: { id: productId, companyId: a.companyId, isActive: true },
    });
  if (!product) throw new AuthorizationError();
  if (!d.trackInventory && d.trackingMode !== "NONE")
    throw new Error("TRACKING_REQUIRES_INVENTORY");
  return db.accountProduct.update({
    where: { id: productId },
    data: {
      ...d,
      barcode: d.barcode || null,
      hsnCode: d.hsnCode || null,
      lowStockThreshold: new D(d.lowStockThreshold),
      costPrice: d.costPrice === undefined ? undefined : new D(d.costPrice),
      salePrice: d.salePrice === undefined ? undefined : new D(d.salePrice),
    },
  });
}
export async function listInventoryProductsForActor(a: ProjectActor, options: { includeInactive?: boolean } = {}) {
  await assertInventoryAvailable(a);
  return db.accountProduct.findMany({
    where: { companyId: a.companyId, ...(options.includeInactive ? {} : { isActive: true }) },
    include: { unit: true, category: true },
    orderBy: { name: "asc" },
  });
}
export async function listInventoryProducts() {
  return listInventoryProductsForActor(await actor());
}
export async function createBatchForActor(a: ProjectActor, raw: unknown) {
  await assertInventoryAvailable(a);
  const d = inventoryBatchInput.parse(raw),
    p = await db.accountProduct.findFirst({
      where: {
        id: d.productId,
        companyId: a.companyId,
        isActive: true,
        trackInventory: true,
        trackingMode: "BATCH",
      },
    });
  if (!p) throw new AuthorizationError();
  if (d.manufacturedDate && d.expiryDate && d.expiryDate < d.manufacturedDate)
    throw new Error("INVALID_EXPIRY");
  return db.inventoryBatch.create({ data: { ...d, companyId: a.companyId! } });
}
export async function createBatch(raw: unknown) {
  return createBatchForActor(await actor(true), raw);
}
async function inventoryRowsWithProducts<T extends {productId:string}>(companyId:string,rows:T[]){
 if(!rows.length)return [] as (T & {product:{id:string;name:string;code:string|null}|null})[];
 const products=await db.accountProduct.findMany({where:{companyId,id:{in:[...new Set(rows.map(row=>row.productId))]}},select:{id:true,name:true,code:true}});
 const byId=new Map(products.map(product=>[product.id,product]));
 return rows.map(row=>({...row,product:byId.get(row.productId)??null}));
}
export async function listBatchesForActor(a: ProjectActor, productId?: string) {
  await assertInventoryAvailable(a);
  const rows=await db.inventoryBatch.findMany({
    where: { companyId: a.companyId, ...(productId ? { productId } : {}) },
    orderBy: { createdAt: "desc" },
  });
  return inventoryRowsWithProducts(a.companyId!,rows);
}
export async function listBatches(productId?: string) {
  return listBatchesForActor(await actor(), productId);
}
export async function registerSerialNumberForActor(
  a: ProjectActor,
  raw: unknown,
) {
  await assertInventoryAvailable(a);
  const d = inventorySerialInput.parse(raw),
    p = await db.accountProduct.findFirst({
      where: {
        id: d.productId,
        companyId: a.companyId,
        isActive: true,
        trackInventory: true,
        trackingMode: "SERIAL",
      },
    });
  if (!p) throw new AuthorizationError();
  return db.inventorySerialNumber.create({
    data: { ...d, companyId: a.companyId! },
  });
}
export async function registerSerialNumber(raw: unknown) {
  return registerSerialNumberForActor(await actor(true), raw);
}
export async function listSerialNumbersForActor(
  a: ProjectActor,
  productId?: string,
) {
  await assertInventoryAvailable(a);
  const rows = await db.inventorySerialNumber.findMany({
      where: { companyId: a.companyId, ...(productId ? { productId } : {}) },
      orderBy: { createdAt: "desc" },
    }),
    movements = await db.stockMovement.findMany({
      where: {
        companyId: a.companyId,
        serialNumberId: { in: rows.map((x) => x.id) },
      },
      orderBy: [{ movementDate: "asc" }, { createdAt: "asc" }, { id: "asc" }],
    });
  return inventoryRowsWithProducts(a.companyId!,rows.map((row) => ({
    ...row,
    quantity: movements
      .filter((x) => x.serialNumberId === row.id)
      .reduce((n, x) => n.add(signedQuantity(x.movementType, x.quantity)), Z),
  })));
}
export async function listSerialNumbers(productId?: string) {
  return listSerialNumbersForActor(await actor(), productId);
}
const priceInput = z
  .object({
    productId: z.string().guid(),
    priceType: z.enum(["RETAIL", "WHOLESALE", "CUSTOMER"]),
    customerId: z.string().guid().optional(),
    rate: money,
    effectiveFrom: z.preprocess(
      (value) => (value === "" ? undefined : value),
      z
        .union([
          z.date(),
          z
            .string()
            .date()
            .transform((value) => new Date(value)),
        ])
        .optional(),
    ),
    effectiveTo: z.preprocess(
      (value) => (value === "" ? undefined : value),
      z
        .union([
          z.date(),
          z
            .string()
            .date()
            .transform((value) => new Date(value)),
        ])
        .optional(),
    ),
  })
  .strict();
async function validatePrice(
  a: ProjectActor,
  d: z.infer<typeof priceInput>,
  client: Pick<
    Prisma.TransactionClient,
    "accountSettings" | "accountProduct" | "customer"
  > = db,
) {
  if (
    !a.accountRole ||
    !ACCOUNT_ROLE_PERMISSIONS[a.accountRole].includes("ACCOUNT_STOCK")
  )
    throw new AuthorizationError();
  const settings = resolveItemSettings(
    (
      await client.accountSettings.findUnique({
        where: { companyId: a.companyId },
        select: { itemSettings: true },
      })
    )?.itemSettings,
  );
  if (!settings.enabled) throw new Error("ITEMS_DISABLED");
  if (d.priceType === "WHOLESALE" && !settings.wholesalePrice)
    throw new Error("WHOLESALE_PRICING_DISABLED");
  if (d.priceType === "CUSTOMER" && !settings.partyWiseRate)
    throw new Error("CUSTOMER_PRICING_DISABLED");
  if (d.effectiveFrom && d.effectiveTo && d.effectiveFrom > d.effectiveTo)
    throw new Error("INVALID_PRICE_DATES");
  if (new D(d.rate).toDecimalPlaces(2).gte("10000000000000000"))
    throw new Error("PRICE_VALUE_OUT_OF_RANGE");
  if (
    !(await client.accountProduct.findFirst({
      where: { id: d.productId, companyId: a.companyId, isActive: true },
    }))
  )
    throw new AuthorizationError();
  if (d.priceType === "CUSTOMER") {
    if (
      !d.customerId ||
      !(await client.customer.findFirst({
        where: {
          id: d.customerId,
          companyId: a.companyId,
          isActive: true,
          isAccountCustomer: true,
          ...(a.branchAccessScope === "SELECTED_BRANCHES"
            ? { branchId: { in: a.branchIds ?? [] } }
            : {}),
        },
      }))
    )
      throw new AuthorizationError();
  } else if (d.customerId) throw new Error("CUSTOMER_ONLY_PRICE");
}
const priceAuditSnapshot = (row: {
  productId: string;
  priceType: string;
  customerId: string | null;
  rate: Prisma.Decimal;
  effectiveFrom: Date | null;
  effectiveTo: Date | null;
}) => ({
  productId: row.productId,
  priceType: row.priceType,
  customerId: row.customerId ?? null,
  rate: row.rate.toString(),
  effectiveFrom: row.effectiveFrom?.toISOString().slice(0, 10) ?? null,
  effectiveTo: row.effectiveTo?.toISOString().slice(0, 10) ?? null,
});
async function assertExistingPriceScope(
  a: ProjectActor,
  row: { customerId: string | null },
  tx: Prisma.TransactionClient,
) {
  if (
    row.customerId &&
    !(await tx.customer.findFirst({
      where: {
        id: row.customerId,
        companyId: a.companyId,
        isActive: true,
        isAccountCustomer: true,
        ...(a.branchAccessScope === "SELECTED_BRANCHES"
          ? { branchId: { in: a.branchIds ?? [] } }
          : {}),
      },
    }))
  )
    throw new AuthorizationError();
}
export async function createProductPriceForActor(
  a: ProjectActor,
  raw: unknown,
) {
  await assertInventoryAvailable(a);
  const d = priceInput.parse(raw);
  return db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "companies" WHERE "id"=${a.companyId}::uuid FOR UPDATE`;
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${a.companyId + ":account-settings"}))`;
    await validatePrice(a, d, tx);
    const row = await tx.productPrice.create({
      data: {
        ...d,
        companyId: a.companyId,
        rate: new D(d.rate).toDecimalPlaces(2),
      },
    });
    await auditInventory(
      tx,
      a,
      "PRODUCT_PRICE_CREATED",
      "PRODUCT_PRICE",
      row.id,
      { after: priceAuditSnapshot(row) },
    );
    return row;
  });
}
export async function createProductPrice(raw: unknown) {
  return createProductPriceForActor(await actor(true), raw);
}
export async function updateProductPrice(id: string, raw: unknown) {
  const a = await actor(true),
    d = priceInput.parse(raw);
  return db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "companies" WHERE "id"=${a.companyId}::uuid FOR UPDATE`;
    const current = await tx.productPrice.findFirst({
      where: { id, companyId: a.companyId },
    });
    if (!current) throw new AuthorizationError();
    await assertExistingPriceScope(a, current, tx);
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${a.companyId + ":account-settings"}))`;
    await validatePrice(a, d, tx);
    const row = await tx.productPrice.update({
      where: { id },
      data: {
        ...d,
        customerId: d.priceType === "CUSTOMER" ? d.customerId : null,
        effectiveFrom: d.effectiveFrom ?? null,
        effectiveTo: d.effectiveTo ?? null,
        rate: new D(d.rate).toDecimalPlaces(2),
      },
    });
    await auditInventory(tx, a, "PRODUCT_PRICE_UPDATED", "PRODUCT_PRICE", id, {
      before: priceAuditSnapshot(current),
      after: priceAuditSnapshot(row),
    });
    return row;
  });
}
export async function deactivateProductPrice(id: string) {
  const a = await actor(true);
  return db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "companies" WHERE "id"=${a.companyId}::uuid FOR UPDATE`;
    const current = await tx.productPrice.findFirst({
      where: { id, companyId: a.companyId },
    });
    if (!current) throw new AuthorizationError();
    await assertExistingPriceScope(a, current, tx);
    if (!current.isActive) return;
    await tx.productPrice.update({ where: { id }, data: { isActive: false } });
    await auditInventory(
      tx,
      a,
      "PRODUCT_PRICE_DEACTIVATED",
      "PRODUCT_PRICE",
      id,
      { before: priceAuditSnapshot(current) },
    );
  });
}
export async function listProductPricesForActor(
  a: ProjectActor,
  productId?: string,
) {
  await assertInventoryAvailable(a);
  if (
    !a.accountRole ||
    !ACCOUNT_ROLE_PERMISSIONS[a.accountRole].includes("ACCOUNT_STOCK")
  )
    throw new AuthorizationError();
  const policy = resolveItemSettings(
    (
      await db.accountSettings.findUnique({
        where: { companyId: a.companyId },
        select: { itemSettings: true },
      })
    )?.itemSettings,
  );
  const generalTypes: Array<"RETAIL" | "WHOLESALE"> = [
    "RETAIL",
    ...(policy.wholesalePrice ? ["WHOLESALE" as const] : []),
  ];
  const customers = policy.partyWiseRate
    ? await db.customer.findMany({
        where: {
          companyId: a.companyId,
          isActive: true,
          isAccountCustomer: true,
          ...(a.branchAccessScope === "SELECTED_BRANCHES"
            ? { branchId: { in: a.branchIds ?? [] } }
            : {}),
        },
        select: { id: true },
      })
    : [];
  return db.productPrice.findMany({
    where: {
      companyId: a.companyId,
      ...(productId ? { productId } : {}),
      OR: [
        { priceType: { in: generalTypes }, customerId: null },
        ...(policy.partyWiseRate
          ? [
              {
                priceType: "CUSTOMER" as const,
                customerId: { in: customers.map((customer) => customer.id) },
              },
            ]
          : []),
      ],
    },
    orderBy: { createdAt: "desc" },
  });
}
export async function listProductPrices(productId?: string) {
  return listProductPricesForActor(await actor(), productId);
}
async function auditInventory(
  tx: Prisma.TransactionClient,
  a: ProjectActor,
  eventType: string,
  entityType: string,
  entityId: string,
  metadata?: Prisma.InputJsonValue,
) {
  await tx.accountOperationalAudit.create({
    data: {
      companyId: a.companyId!,
      actorUserId: a.id,
      eventType,
      entityType,
      entityId,
      metadata,
    },
  });
}
export async function inventoryOptionsForActor(
  a: ProjectActor,
  section = "all",
) {
  const itemSettings = await assertInventoryAvailable(a);
  const needsBranches = [
    "all",
    "warehouses",
    "stock",
    "low-stock",
    "opening",
    "transfers",
    "adjustments",
  ].includes(section);
  const branches = needsBranches
    ? await db.branch.findMany({
        where: {
          companyId: a.companyId,
          isActive: true,
          ...(a.branchAccessScope === "SELECTED_BRANCHES"
            ? { id: { in: a.branchIds ?? [] } }
            : {}),
        },
        orderBy: { name: "asc" },
      })
    : [];
  const [warehouses, products, customers, batches, serials] = await Promise.all(
    [
      [
        "all",
        "stock",
        "low-stock",
        "opening",
        "transfers",
        "adjustments",
      ].includes(section)
        ? db.warehouse.findMany({
            where: {
              companyId: a.companyId,
              isActive: true,
              branchId: { in: branches.map((x) => x.id) },
            },
            orderBy: { name: "asc" },
          })
        : Promise.resolve([]),
      [
        "all",
        "batches",
        "warehouses",
        "stock",
        "low-stock",
        "opening",
        "transfers",
        "adjustments",
      ].includes(section)
        ? db.accountProduct.findMany({
            where: { companyId: a.companyId, isActive: true },
            orderBy: { name: "asc" },
          })
        : Promise.resolve([]),
      ["all", "items"].includes(section)
        ? db.customer.findMany({
            where: {
              companyId: a.companyId,
              isActive: true,
              isAccountCustomer: true,
              ...(a.branchAccessScope === "SELECTED_BRANCHES"
                ? { branchId: { in: a.branchIds ?? [] } }
                : {}),
            },
            orderBy: { name: "asc" },
          })
        : Promise.resolve([]),
      ["all", "opening", "transfers", "adjustments"].includes(section)
        ? db.inventoryBatch.findMany({ where: { companyId: a.companyId } })
        : Promise.resolve([]),
      ["all", "opening", "transfers", "adjustments"].includes(section)
        ? db.inventorySerialNumber.findMany({
            where: { companyId: a.companyId },
          })
        : Promise.resolve([]),
    ],
  );
  return {
    branches,
    warehouses,
    products,
    customers,
    batches,
    serials,
    itemSettings,
  };
}
export async function inventoryOptions(section = "all") {
  return inventoryOptionsForActor(await actor(), section);
}
type StockPosition = Awaited<ReturnType<typeof inventorySnapshotForActor>>[number];

export async function lowStockEligiblePositions(
  a: ProjectActor,
  asOf?: Date,
  existingSnapshot?: StockPosition[],
): Promise<StockPosition[]> {
  const [recorded, assigned] = await Promise.all([
    existingSnapshot ?? inventorySnapshotForActor(a, asOf),
    db.warehouseProductAssignment.findMany({
      where: {
        companyId: a.companyId!,
        warehouse: {
          isActive: true,
          ...(a.branchAccessScope === "SELECTED_BRANCHES"
            ? { branchId: { in: a.branchIds ?? [] } }
            : {}),
        },
        ...(asOf ? { assignedAt: { lte: asOf } } : {}),
      },
      select: { warehouseId: true, productId: true },
    }),
  ]);
  const key = (row: { warehouseId: string; productId: string }) =>
    `${row.warehouseId}:${row.productId}`;
  const positions = new Map(recorded.map((row) => [key(row), row]));
  const eligible = new Map(recorded.filter((row) => row.previouslyStocked).map((row) => [key(row), row]));
  for (const row of assigned) {
    const id = key(row);
    eligible.set(id, positions.get(id) ?? {
      ...row, quantity: Z, averageUnitCost: Z, stockValue: Z, previouslyStocked: false,
    });
  }
  return [...eligible.values()];
}

export async function warehouseProductAssignments() {
  const a = await actor();
  return db.warehouseProductAssignment.findMany({
    where: {
      companyId: a.companyId!,
      warehouse: {
        isActive: true,
        ...(a.branchAccessScope === "SELECTED_BRANCHES"
          ? { branchId: { in: a.branchIds ?? [] } }
          : {}),
      },
    },
    select: { warehouseId: true, product: { select: { id: true, name: true } } },
    orderBy: [{ warehouseId: "asc" }, { product: { name: "asc" } }],
  });
}

export async function setWarehouseProductAssignmentForActor(a: ProjectActor, raw: unknown) {
  if (!a.accountRole || !ACCOUNT_ROLE_PERMISSIONS[a.accountRole].includes("ACCOUNT_STOCK"))
    throw new AuthorizationError();
  await assertInventoryAvailable(a);
  const input = z.object({
    warehouseId: z.string().guid(),
    productId: z.string().guid(),
    assigned: z.boolean(),
  }).strict().parse(raw);
  const companyId = a.companyId!;
  await db.$transaction(async (tx) => {
    await warehouse(tx, a, input.warehouseId);
    if (input.assigned) await product(tx, a, input.productId);
    const identity = { companyId, warehouseId: input.warehouseId, productId: input.productId };
    const change = input.assigned
      ? await tx.warehouseProductAssignment.createMany({ data: identity, skipDuplicates: true })
      : await tx.warehouseProductAssignment.deleteMany({ where: identity });
    if (change.count) {
      await auditInventory(tx, a,
        input.assigned ? "WAREHOUSE_PRODUCT_ASSIGNED" : "WAREHOUSE_PRODUCT_UNASSIGNED",
        "WAREHOUSE", input.warehouseId, { productId: input.productId });
    }
  });
}

export async function setWarehouseProductAssignment(raw: unknown) {
  return setWarehouseProductAssignmentForActor(await actor(true), raw);
}

export async function lowStockSnapshotForActor(
  a: ProjectActor,
  asOf?: Date,
  existingSnapshot?: Awaited<ReturnType<typeof inventorySnapshotForActor>>,
) {
  const [snapshot, products, warehouses] = await Promise.all([
      lowStockEligiblePositions(a, asOf, existingSnapshot),
      listInventoryProductsForActor(a),
      listWarehousesForActor(a),
    ]),
    p = new Map(products.map((x) => [x.id, x])),
    w = new Map(warehouses.map((x) => [x.id, x]));
  return snapshot
    .filter(
      (x) =>
        p.get(x.productId)?.trackInventory &&
        x.quantity.lte(p.get(x.productId)!.lowStockThreshold),
    )
    .map((x) => ({
      ...x,
      product: p.get(x.productId)!,
      warehouse: w.get(x.warehouseId)!,
    }));
}
export async function lowStockSnapshot() {
  return lowStockSnapshotForActor(await actor());
}
export async function recordOpeningStock(raw: unknown) {
  const d = z
    .object({
      requestKey: z.string().guid().optional(),
      warehouseId: z.string().guid(),
      productId: z.string().guid(),
      quantity: qty,
      unitCost: money,
      movementDate: z.coerce.date(),
      batchId: z.string().guid().optional(),
      serialNumberId: z.string().guid().optional(),
    })
    .strict()
    .parse(raw);
  return createOpeningStock({
    ...d,
    sourceType: "OPENING_STOCK",
    sourceId: d.requestKey ?? crypto.randomUUID(),
  });
}
export async function recordAdjustment(raw: unknown) {
  const d = z
    .object({
      requestKey: z.string().guid().optional(),
      direction: z.enum(["IN", "OUT"]),
      warehouseId: z.string().guid(),
      productId: z.string().guid(),
      quantity: qty,
      unitCost: money.prefault("0"),
      movementDate: z.coerce.date(),
      batchId: z.string().guid().optional(),
      serialNumberId: z.string().guid().optional(),
      reason: z.string().trim().min(1).max(1000),
    })
    .strict()
    .parse(raw);
  const { direction, ...movementInput } = d;
  return adjustStock(direction, {
    ...movementInput,
    sourceType: "STOCK_ADJUSTMENT",
    sourceId: d.requestKey ?? crypto.randomUUID(),
  });
}
