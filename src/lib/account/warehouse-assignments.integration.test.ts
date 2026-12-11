import { randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { afterAll, expect, it, vi } from "vitest";

const url = process.env.ACCOUNT_CHECKPOINT_DATABASE_URL;
if (url && (!["localhost", "127.0.0.1"].includes(new URL(url).hostname) || !new URL(url).pathname.endsWith("_ci"))) {
  throw new Error("Isolated PostgreSQL database required");
}
const db = new PrismaClient({ datasourceUrl: url });
vi.mock("@/lib/db", () => ({ db: new Proxy({}, { get: (_, key) => db[key as keyof PrismaClient] }) }));

import { inventorySnapshotForActor, lowStockSnapshotForActor, setWarehouseProductAssignmentForActor } from "./inventory";
import { mobileLowStock } from "@/lib/mobile/account-inventory";
import { stockSummaryReportForActor } from "./stock-summary-report";
import type { ProjectActor } from "./projects";

const cutoff = new Date("2026-12-01T23:59:59.999Z");

afterAll(async () => db.$disconnect());

it.skipIf(!url)("A186-F01 keeps historically stocked and assigned zero positions scoped to the selected warehouse branches", async () => {
  const company = await db.company.create({ data: { name: "Warehouse audit fixture", slug: randomUUID(), productEdition: "SALESPUNCH360_ACCOUNT" } });
  const companyId = company.id;
  const user = await db.user.create({ data: { companyId, name: "Warehouse admin", email: randomUUID() + "@example.test", passwordHash: "fixture", role: "ACCOUNT_USER", accountRole: "ACCOUNT_ADMIN", accountAccessActive: true } });
  const branches = await Promise.all(["A", "B"].map(code => db.branch.create({ data: { companyId, code, name: code, isPrimary: code === "A" } })));
  const [first, second] = await Promise.all(branches.map(branch => db.warehouse.create({ data: { companyId, branchId: branch.id, code: branch.code, name: branch.name } })));
  await db.accountSettings.create({ data: { companyId, enabledModules: [], itemSettings: { enabled: true } } });
  const actor = {
    ...user, companyId, accountRole: "ACCOUNT_ADMIN", branchAccessScope: "SELECTED_BRANCHES",
    branchIds: [branches[0].id], isActive: true,
  } as ProjectActor;
  const [previous, assigned, never, later, outboundOnly] = await Promise.all(["Previous stock", "Assigned only", "Never tracked here", "Future assignment", "Outbound only"].map(name =>
    db.accountProduct.create({ data: { companyId, name, trackInventory: true, lowStockThreshold: 1 } }),
  ));
  const movement = { companyId, branchId: branches[0].id, warehouseId: first.id, productId: previous.id, quantity: 2, unitCost: 3, totalCost: 6, sourceType: "FIXTURE", createdById: user.id };
  await db.stockMovement.createMany({ data: [
    { ...movement, movementType: "OPENING", sourceId: randomUUID(), movementDate: new Date("2026-11-20") },
    { ...movement, movementType: "ADJUSTMENT_OUT", sourceId: randomUUID(), movementDate: new Date("2026-11-21") },
    { ...movement, productId: outboundOnly.id, movementType: "ADJUSTMENT_OUT", sourceId: randomUUID(), movementDate: new Date("2026-11-21") },
  ] });
  const assignment = { warehouseId: first.id, productId: assigned.id, assigned: true };
  await Promise.all([setWarehouseProductAssignmentForActor(actor, assignment), setWarehouseProductAssignmentForActor(actor, assignment)]);
  await db.warehouseProductAssignment.updateMany({ where: { companyId, warehouseId: first.id, productId: assigned.id }, data: { assignedAt: new Date("2026-11-19") } });
  await db.warehouseProductAssignment.createMany({ data: [
    { companyId, warehouseId: second.id, productId: never.id, assignedAt: new Date("2026-11-19") },
    { companyId, warehouseId: first.id, productId: later.id, assignedAt: new Date("2026-12-02") },
  ] });

  expect(await db.accountOperationalAudit.count({ where: { companyId, eventType: "WAREHOUSE_PRODUCT_ASSIGNED" } })).toBe(1);
  const select = (rows: Awaited<ReturnType<typeof lowStockSnapshotForActor>>) =>
    rows.map(row => [row.productId, row.warehouseId, row.quantity.toString(), row.stockValue.toString()]).sort();
  const expected = [previous.id, assigned.id].map(id => [id, first.id, "0", "0"]).sort();
  const snapshot = await inventorySnapshotForActor(actor, cutoff);
  expect(snapshot.map(row => row.productId).sort()).toEqual([previous.id, outboundOnly.id].sort());
  expect(select(await lowStockSnapshotForActor(actor, cutoff, snapshot))).toEqual(expected);
  expect(select(await mobileLowStock({ ...actor, productEdition: "SALESPUNCH360_ACCOUNT", authorizedWorkspaces: ["ACCOUNT"] } as never, { branchId: branches[0].id, asOf: "2026-12-01" }))).toEqual(expected);
  const summary = await stockSummaryReportForActor(actor, { branchId: branches[0].id, asOf: "2026-12-01", level: "low" });
  expect(summary.filtered.map(row => row.id).sort()).toEqual([previous.id, assigned.id].sort());

  await expect(setWarehouseProductAssignmentForActor(actor, { ...assignment, warehouseId: second.id })).rejects.toThrow();
  await setWarehouseProductAssignmentForActor(actor, { ...assignment, assigned: false });
  expect(select(await lowStockSnapshotForActor(actor, cutoff))).toEqual([[previous.id, first.id, "0", "0"]]);
  expect(await db.stockMovement.count({ where: { companyId } })).toBe(3);
});
