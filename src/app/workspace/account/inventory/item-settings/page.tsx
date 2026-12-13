import { resolveItemSettings } from "@/lib/account/item-settings-policy";
import { getItemSettingsData } from "@/lib/account/settings";
import { updateItemSettingsAction } from "@/app/actions/account-settings";
import { AccountPageHeader } from "@/components/account/account-shell";
import {
  SaveFeedbackForm,
  SaveSubmitButton,
} from "@/components/account/save-feedback";
const toggles = [
  ["enabled", "Enable Items", "Show item workflows in Account."],
  [
    "barcodeScanning",
    "Barcode scanning for items",
    "Allow supported clients to capture barcodes.",
  ],
  [
    "stockMaintenance",
    "Stock maintenance",
    "Track product quantities through the inventory ledger.",
  ],
  ["itemUnits", "Item Units", "Enable units and a default unit."],
  ["itemCategory", "Item Category", "Organise items with categories."],
  [
    "partyWiseRate",
    "Party-wise item rate",
    "Use customer-specific price records.",
  ],
  ["wholesalePrice", "Wholesale Price", "Allow wholesale price tiers."],
  ["itemWiseTax", "Item-wise tax", "Use the tax configured on each item."],
  [
    "taxOnMrp",
    "MRP includes tax",
    "Enable optional tax-inclusive MRP entry. Invoice tax still uses the selling price.",
  ],
  [
    "itemWiseDiscount",
    "Item-wise discount",
    "Allow line-level item discounts.",
  ],
  [
    "updateSalePrice",
    "Update sale price from transaction",
    "Allow a transaction to update an item sale price.",
  ],
  [
    "additionalFields",
    "Additional Item Fields",
    "Show additional item metadata.",
  ],
  ["customFields", "Item Custom Fields", "Use company item custom fields."],
  ["description", "Description", "Show item descriptions."],
  ["hsnSac", "HSN/SAC Code", "Enable GST classification codes."],
  [
    "additionalCess",
    "Additional CESS",
    "Enable supported additional CESS fields.",
  ],
] as const;
export default async function Page() {
  const { settings, units } = await getItemSettingsData();
  const saved = resolveItemSettings(settings?.itemSettings);
  const selectedUnit = units.find((unit) =>
    [unit.symbol, unit.name].some((value) => value.toLowerCase() === saved.defaultUnit.toLowerCase()),
  );
  return (
    <div className="account-inner-page">
      <AccountPageHeader
        title="Item Settings"
        backHref="/workspace/account/inventory"
      />
      <SaveFeedbackForm
        action={updateItemSettingsAction}
        className="account-item-settings"
        errorMessages={{
          INVALID_DEFAULT_UNIT: "Select an active company unit.",
          DEFAULT_UNIT_REQUIRES_ITEM_UNITS: "Clear the default unit before turning off Item Units.",
        }}
      >
        <section>
          <h2>General Items</h2>
          <label>
            Item Type
            <select
              name="itemType"
              defaultValue={String(saved.itemType ?? "BOTH")}
            >
              <option value="PRODUCTS">Products</option>
              <option value="SERVICES">Services</option>
              <option value="BOTH">Products and Services</option>
            </select>
          </label>
          {toggles.slice(0, 14).map(([key, label, help]) => (
            <label className="account-setting-toggle" key={key}>
              <input
                type="checkbox"
                name={key}
                defaultChecked={saved[key] === true}
              />
              <span>
                <b>{label}</b>
                <small>{help}</small>
              </span>
            </label>
          ))}
          <label>
            Default Unit{" "}
            <select aria-label="Default Unit" name="defaultUnit" defaultValue={selectedUnit?.symbol ?? saved.defaultUnit}>
              <option value="">No default unit</option>
              {saved.defaultUnit && !selectedUnit ? (
                <option value={saved.defaultUnit}>{saved.defaultUnit} (saved value)</option>
              ) : null}
              {units.map((unit) => (
                <option key={unit.symbol} value={unit.symbol}>{unit.name} ({unit.symbol})</option>
              ))}
            </select>
          </label>
          <label>
            Quantity decimal places
            <select
              name="quantityDecimals"
              defaultValue={String(saved.quantityDecimals ?? 2)}
            >
              {[0, 1, 2, 3, 4].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          <label className="account-setting-toggle unavailable">
            <input type="checkbox" disabled />
            <span>
              <b>Manufacturing · Coming Soon</b>
              <small>
                No manufacturing backend is available; this setting cannot be
                enabled.
              </small>
            </span>
          </label>
        </section>
        <section>
          <h2>GST</h2>
          {toggles.slice(14).map(([key, label, help]) => (
            <label className="account-setting-toggle" key={key}>
              <input
                type="checkbox"
                name={key}
                defaultChecked={saved[key] === true}
              />
              <span>
                <b>{label}</b>
                <small>{help}</small>
              </span>
            </label>
          ))}
        </section>
        <SaveSubmitButton className="account-primary">
          Save Item Settings
        </SaveSubmitButton>
      </SaveFeedbackForm>
    </div>
  );
}
