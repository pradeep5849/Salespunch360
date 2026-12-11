"use server";
import { accountAction } from "@/lib/account/action-feedback";
import { revalidatePath } from "next/cache";
import {
  createBatch,
  createProductPrice,
  createWarehouse,
  deactivateProductPrice,
  deactivateWarehouse,
  recordAdjustment,
  recordOpeningStock,
  registerSerialNumber,
  setWarehouseProductAssignment,
  transferStock,
  updateInventoryProduct,
  updateProductPrice,
  updateWarehouse,
} from "@/lib/account/inventory";
const raw = (f: FormData, ...omit: string[]) =>
  Object.fromEntries(
    [...f.entries()].filter(
      ([k, v]) => v !== "" && !k.startsWith("$ACTION_") && !omit.includes(k),
    ),
  );
export async function warehouseAction(f: FormData) {
  const op = String(f.get("operation") || "create"),
    id = String(f.get("id") || "");
  if (op === "deactivate") await deactivateWarehouse(id);
  else if (op === "update")
    await updateWarehouse(id, {...raw(f, "operation", "id"),...(f.has("address")?{address:String(f.get("address")??"")} : {}),...(f.has("isDefault")?{isDefault:f.get("isDefault")==="true"}: {})});
  else await createWarehouse(raw(f, "operation", "id"));
  revalidatePath("/workspace/account/inventory/warehouses");
}
export async function warehouseProductAssignmentAction(form: FormData) {
  const operation = form.get("operation");
  if (operation !== "assign" && operation !== "unassign") throw new Error("INVALID_INPUT");
  await setWarehouseProductAssignment({
    warehouseId: form.get("warehouseId"),
    productId: form.get("productId"),
    assigned: operation === "assign",
  });
  revalidatePath("/workspace/account/inventory/warehouses");
  revalidatePath("/workspace/account/inventory/low-stock");
}

export async function inventoryProductAction(f: FormData) {
  await updateInventoryProduct(String(f.get("productId")), raw(f, "productId"));
  revalidatePath("/workspace/account/inventory/items");
}
export async function batchAction(f: FormData) {
  await createBatch(raw(f));
  revalidatePath("/workspace/account/inventory/batches");
}
export async function serialAction(f: FormData) {
  await registerSerialNumber(raw(f));
  revalidatePath("/workspace/account/inventory/batches");
}
export async function priceAction(f: FormData) {
  const op = String(f.get("operation") || "create"),
    id = String(f.get("id") || "");
  if (op === "deactivate") await deactivateProductPrice(id);
  else if (op === "update")
    await updateProductPrice(id, raw(f, "operation", "id"));
  else await createProductPrice(raw(f, "operation", "id"));
  revalidatePath("/workspace/account/inventory/items");
}
export async function saveProductPriceAction(form: FormData) {
  return accountAction(async () => {
    await priceAction(form);
  }, "Price saved");
}
export async function openingAction(f: FormData) {
  await recordOpeningStock(raw(f));
  revalidatePath("/workspace/account/inventory/stock");
}
export async function adjustmentAction(f: FormData) {
  await recordAdjustment(raw(f));
  revalidatePath("/workspace/account/inventory/stock");
}
export async function transferAction(f: FormData) {
  await transferStock(raw(f));
  revalidatePath("/workspace/account/inventory/stock");
}
