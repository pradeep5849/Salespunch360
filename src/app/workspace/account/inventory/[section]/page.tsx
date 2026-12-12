import {authorizedAccountBranches,canUseCompanyConsolidation} from "@/lib/account/branch-context";
import {SaveFeedbackForm} from "@/components/account/save-feedback";
import {StockMovementForm} from "@/components/account/stock-movement-form";
import {SaveSubmitButton} from "@/components/account/save-feedback";
import { AccountDate } from "@/components/account/display-preferences";
import { Money } from "@/components/account/account-ui";
import { ProductPriceForm } from "@/components/account/product-price-form";
import { requirePermission } from "@/lib/auth/authorization";
import { inventoryContext } from "@/lib/account/inventory-context";
import type { ProjectActor } from "@/lib/account/projects";
import {
  inventorySnapshotForActor,
  lowStockSnapshotForActor,
} from "@/lib/account/inventory";
import { notFound } from "next/navigation";
import {
  inventoryOptions,
  listBatches,
  listInventoryProducts,
  listProductPrices,
  listSerialNumbers,
  listWarehouses,
  warehouseProductAssignments,
} from "@/lib/account/inventory";
import {
  adjustmentAction,
  batchAction,
  inventoryProductAction,
  openingAction,
  serialAction,
  transferAction,
  warehouseAction,
  warehouseProductAssignmentAction,
} from "@/app/actions/inventory";
const valid = new Set([
  "items",
  "warehouses",
  "stock",
  "opening",
  "transfers",
  "adjustments",
  "low-stock",
  "batches",
]);
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ section: string }>;
  searchParams: Promise<{ branchId?: string; scope?: string; asOf?: string }>;
}) {
  const { section } = await params;
  if (!valid.has(section)) notFound();
  const o = await inventoryOptions(section);
  if (section === "warehouses") {
    const [rows, assignments] = await Promise.all([listWarehouses(), warehouseProductAssignments()]);
    const byWarehouse = new Map<string, typeof assignments>();
    for (const item of assignments) {
      const warehouseAssignments = byWarehouse.get(item.warehouseId) ?? [];
      warehouseAssignments.push(item);
      byWarehouse.set(item.warehouseId, warehouseAssignments);
    }
    const products = o.products.filter((product) => product.trackInventory);
    return (
      <Shell title="Warehouses">
        <form action={warehouseAction} className="stack">
          <label data-branch-ui>
            Branch
            <select aria-label="Branch" name="branchId" required>
              {o.branches.map((x) => (
                <option value={x.id} key={x.id}>
                  {x.name}
                </option>
              ))}
            </select>
          </label>
          <input
            aria-label="Warehouse name"
            name="name"
            placeholder="Warehouse name"
            required
          />
          <input aria-label="Code" name="code" placeholder="Code" required />
          <textarea aria-label="Address" name="address" placeholder="Address" />
          <label>
            <input
              aria-label="Default warehouse"
              type="checkbox"
              name="isDefault"
              value="true"
            />{" "}
            Default warehouse
          </label>
          <button>Create warehouse</button>
        </form>
        <details>
          <summary>Assign a product for low-stock monitoring</summary>
          <p>Assigned products are monitored even before the first stock movement.</p>
          <SaveFeedbackForm action={warehouseProductAssignmentAction} successMessage="Product assigned">
            <input type="hidden" name="operation" value="assign" />
            <label>Warehouse
              <select name="warehouseId" defaultValue="" required>
                <option value="" disabled>Select an active warehouse</option>
                {rows.filter((warehouse) => warehouse.isActive).map((warehouse) => (
                  <option key={warehouse.id} value={warehouse.id}>{warehouse.name} ({warehouse.code})</option>
                ))}
              </select>
            </label>
            <label>Product
              <select name="productId" defaultValue="" required>
                <option value="" disabled>Select a tracked product</option>
                {products.map((product) => (
                  <option key={product.id} value={product.id}>{product.name}{product.code ? ` (${product.code})` : ""}</option>
                ))}
              </select>
            </label>
            <SaveSubmitButton disabled={!products.length || !rows.some((warehouse) => warehouse.isActive)}>Assign product</SaveSubmitButton>
          </SaveFeedbackForm>
        </details>
        {rows.map((x) => (
          <article key={x.id}>
            <b>
              {x.name} ({x.code})
            </b>
            <p>
              {x.address} {x.isDefault ? "· Default" : ""} ·{" "}
              {x.isActive ? "Active" : "Inactive"}
            </p>
            <details><summary>Edit warehouse</summary><SaveFeedbackForm action={warehouseAction} successMessage="Warehouse updated" className="stack">
              <input type="hidden" name="operation" value="update"/><input type="hidden" name="id" value={x.id}/>
              <label>Name<input name="name" required defaultValue={x.name}/></label>
              <label>Code<input name="code" required defaultValue={x.code}/></label>
              <label>Address<textarea name="address" defaultValue={x.address??""}/></label>
              <label>Default warehouse<select name="isDefault" defaultValue={String(x.isDefault)}><option value="true">Yes</option><option value="false">No</option></select></label>
              <SaveSubmitButton>Save warehouse</SaveSubmitButton>
            </SaveFeedbackForm></details>
            {x.isActive && (byWarehouse.get(x.id)?.length ?? 0) > 0 && (
              <details>
                <summary>Low-stock products</summary>
                {(byWarehouse.get(x.id) ?? []).map(({ product }) => (
                  <SaveFeedbackForm key={product.id} action={warehouseProductAssignmentAction} successMessage="Assignment removed">
                    <input type="hidden" name="operation" value="unassign" />
                    <input type="hidden" name="warehouseId" value={x.id} />
                    <input type="hidden" name="productId" value={product.id} />
                    <span>{product.name}</span>
                    <SaveSubmitButton>Remove assignment for {product.name}</SaveSubmitButton>
                  </SaveFeedbackForm>
                ))}
              </details>
            )}
            {x.isActive && (
              <form action={warehouseAction}>
                <input type="hidden" name="id" value={x.id} />
                <button name="operation" value="deactivate">
                  Deactivate
                </button>
              </form>
            )}
          </article>
        ))}
      </Shell>
    );
  }
  if (section === "items") {
    const [items, prices] = await Promise.all([
      listInventoryProducts(),
      listProductPrices(),
    ]);
    return (
      <Shell title="Inventory Items">
        {items.map((x) => (
          <article key={x.id}>
            <h2>
              {x.name} {x.code && `(${x.code})`}
            </h2>
            <SaveFeedbackForm action={inventoryProductAction} className="stack" successMessage="Inventory settings saved">
              <input type="hidden" name="productId" value={x.id} />
              <label>
                <input
                  aria-label="Track inventory"
                  type="checkbox"
                  name="trackInventory"
                  value="true"
                  defaultChecked={x.trackInventory}
                />{" "}
                Track inventory
              </label>
              <label>
                Tracking
                <select
                  aria-label="Tracking mode"
                  name="trackingMode"
                  defaultValue={x.trackingMode}
                >
                  <option>NONE</option>
                  <option>BATCH</option>
                  <option>SERIAL</option>
                </select>
              </label>
              <input
                aria-label="Barcode"
                name="barcode"
                placeholder="Barcode"
                defaultValue={x.barcode ?? ""}
              />
              <input
                aria-label="HSN code"
                name="hsnCode"
                placeholder="HSN"
                defaultValue={x.hsnCode ?? ""}
              />
              <input
                aria-label="Low stock threshold"
                name="lowStockThreshold"
                type="number"
                step="0.0001"
                defaultValue={x.lowStockThreshold.toString()}
              />
              <input
                aria-label="Purchase rate"
                name="costPrice"
                type="number"
                step="0.0001"
                placeholder="Purchase rate"
                defaultValue={x.costPrice?.toString()}
              />
              <input
                aria-label="Sales rate"
                name="salePrice"
                type="number"
                step="0.0001"
                placeholder="Sales rate"
                defaultValue={x.salePrice?.toString()}
              />
              <SaveSubmitButton>Save inventory settings</SaveSubmitButton>
            </SaveFeedbackForm>
            <ProductPriceForm
              productId={x.id}
              productName={x.name}
              wholesale={o.itemSettings.wholesalePrice}
              partyWise={o.itemSettings.partyWiseRate}
              customers={o.customers}
            />

            {prices
              .filter((p) => p.productId === x.id && p.isActive)
              .map((p) => (
                <p key={p.id}>
                  {p.priceType}: <Money value={p.rate.toString()} />
                  {p.customerId && (
                    <>
                      {" "}
                      ·{" "}
                      {o.customers.find(
                        (customer) => customer.id === p.customerId,
                      )?.name ?? "Unavailable customer"}
                    </>
                  )}
                  {p.effectiveFrom && (
                    <>
                      {" "}
                      · From{" "}
                      <AccountDate
                        value={p.effectiveFrom.toISOString().slice(0, 10)}
                      />
                    </>
                  )}
                  {p.effectiveTo && (
                    <>
                      {" "}
                      · To{" "}
                      <AccountDate
                        value={p.effectiveTo.toISOString().slice(0, 10)}
                      />
                    </>
                  )}
                </p>
              ))}
          </article>
        ))}
      </Shell>
    );
  }
  if (section === "batches") {
    const [batches, serials] = await Promise.all([
      listBatches(),
      listSerialNumbers(),
    ]);
    return (
      <Shell title="Batches & Serials">
        <form action={batchAction} className="stack">
          <Product o={o} mode="BATCH" />
          <input
            aria-label="Batch number"
            name="batchNumber"
            placeholder="Batch number"
            required
          />
          <input
            aria-label="Manufactured date"
            name="manufacturedDate"
            type="date"
          />
          <input aria-label="Expiry date" name="expiryDate" type="date" />
          <button>Create batch</button>
        </form>
        <form action={serialAction} className="stack">
          <Product o={o} mode="SERIAL" />
          <input
            aria-label="Serial number"
            name="serialNumber"
            placeholder="Serial number"
            required
          />
          <input aria-label="Expiry date" name="expiryDate" type="date" />
          <button>Register serial</button>
        </form>
        {batches.map((x) => (
          <p key={x.id}>
            {x.product?.name??`Unavailable item (${x.productId})`}{x.product?.code?` (${x.product.code})`:""} · Batch {x.batchNumber} · Expiry{" "}
            {x.expiryDate ? <AccountDate value={x.expiryDate.toISOString()}/> : "—"}
          </p>
        ))}
        {serials.map((x) => (
          <p key={x.id}>
            {x.product?.name??`Unavailable item (${x.productId})`}{x.product?.code?` (${x.product.code})`:""} · Serial {x.serialNumber} · Stock {x.quantity.toString()}
          </p>
        ))}
      </Shell>
    );
  }
  if (section === "stock" || section === "low-stock") {
    const input = await searchParams,
      query = input.branchId === "all" ? {...input,branchId:undefined,scope:"all"} : input,
      a = await requirePermission("ACCOUNT_STOCK"),
      scoped = await inventoryContext(
        { ...a, companyId: a.companyId! } as ProjectActor,
        query,
      );
    const branches=await authorizedAccountBranches({...a,companyId:a.companyId!});
    const rows =
        section === "stock"
          ? await inventorySnapshotForActor(scoped.actor, scoped.asOf)
          : await lowStockSnapshotForActor(scoped.actor, scoped.asOf),
      products = new Map(o.products.map((x) => [x.id, x])),
      warehouses = new Map(o.warehouses.map((x) => [x.id, x]));
    return (
      <Shell title={section === "stock" ? "Stock" : "Low Stock"}>
        <form method="get" className="stack">
          {branches.length>1&&<label data-branch-ui>View<select name="branchId" defaultValue={scoped.context.mode==="COMPANY"?"all":scoped.context.branchId}>
            {canUseCompanyConsolidation({...a,companyId:a.companyId!})&&<option value="all">Company consolidated</option>}
            {branches.map(branch=><option key={branch.id} value={branch.id}>{branch.name}</option>)}
          </select></label>}
          <label>As of<input type="date" name="asOf" defaultValue={query.asOf}/></label><button>Apply stock filters</button>
        </form>
        <p>
          <span data-branch-ui>{scoped.context.mode === "COMPANY"
            ? "Company consolidated"
            : scoped.context.branchName} · </span>As of {query.asOf ? <AccountDate value={query.asOf} /> : "today"}. {section === "low-stock"
            ? "Previously stocked or explicitly assigned products in active warehouses."
            : "Warehouse positions with recorded movements in active warehouses."}
        </p>
        <div role="region" aria-label="Warehouse stock positions" tabIndex={0} style={{maxWidth:"100%",overflowX:"auto"}}>
        <table>
          <thead>
            <tr>
              <th>Product</th>
              <th>Warehouse</th>
              <th>Quantity</th>
              <th>Average cost</th>
              <th>Value</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((x) => (
              <tr key={`${x.warehouseId}:${x.productId}`}>
                <td>{products.get(x.productId)?.name}</td>
                <td>{warehouses.get(x.warehouseId)?.name}</td>
                <td>{x.quantity.toFixed(4)}</td>
                <td><Money value={x.averageUnitCost} /></td>
                <td><Money value={x.stockValue} /></td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
      </Shell>
    );
  }
  const action =
    section === "opening"
      ? openingAction
      : section === "adjustments"
        ? adjustmentAction
        : transferAction;
  return (
    <Shell title={section.replaceAll("-", " ")}>
      <StockMovementForm action={action} initialRequestKey={crypto.randomUUID()}>
        {section === "transfers" ? (
          <>
            <Warehouse o={o} name="sourceWarehouseId" label="Source" />
            <Warehouse
              o={o}
              name="destinationWarehouseId"
              label="Destination"
            />
          </>
        ) : (
          <Warehouse o={o} />
        )}
        <Product o={o} />
        {section === "adjustments" && (
          <select aria-label="Adjustment direction" name="direction">
            <option>IN</option>
            <option>OUT</option>
          </select>
        )}
        <input
          aria-label="Quantity"
          name="quantity"
          type="number"
          min="0.0001"
          step="0.0001"
          required
        />
        {section !== "transfers" && (
          <input
            aria-label="Unit cost"
            name="unitCost"
            type="number"
            min="0"
            step="0.0001"
            defaultValue="0"
          />
        )}
        <input
          aria-label="Movement date"
          name="movementDate"
          type="date"
          required
        />
        <select aria-label="Batch" name="batchId">
          <option value="">No batch</option>
          {o.batches.map((x) => (
            <option key={x.id} value={x.id}>
              {x.batchNumber}
            </option>
          ))}
        </select>
        <select aria-label="Serial" name="serialNumberId">
          <option value="">No serial</option>
          {o.serials.map((x) => (
            <option key={x.id} value={x.id}>
              {x.serialNumber}
            </option>
          ))}
        </select>
        {section !== "opening" && (
          <textarea
            aria-label="Reason"
            name="reason"
            placeholder="Reason"
            required
          />
        )}
        <SaveSubmitButton pendingLabel="Saving…">Save {section}</SaveSubmitButton>
      </StockMovementForm>
    </Shell>
  );
}
function Shell({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="employees-shell">
      <section className="employees-content">
        <h1>Inventory · {title}</h1>
        {children}
      </section>
    </div>
  );
}
function Product({
  o,
  mode,
}: {
  o: Awaited<ReturnType<typeof inventoryOptions>>;
  mode?: string;
}) {
  return (
    <label>
      Product
      <select aria-label="Product" name="productId" required>
        <option value="">Select</option>
        {o.products
          .filter((x) => !mode || x.trackingMode === mode)
          .map((x) => (
            <option value={x.id} key={x.id}>
              {x.name} {x.code && `(${x.code})`}
            </option>
          ))}
      </select>
    </label>
  );
}
function Warehouse({
  o,
  name = "warehouseId",
  label = "Warehouse",
}: {
  o: Awaited<ReturnType<typeof inventoryOptions>>;
  name?: string;
  label?: string;
}) {
  return (
    <label>
      {label}
      <select aria-label={label} name={name} required>
        <option value="">Select</option>
        {o.warehouses.map((x) => (
          <option value={x.id} key={x.id}>
            {x.name}
          </option>
        ))}
      </select>
    </label>
  );
}
