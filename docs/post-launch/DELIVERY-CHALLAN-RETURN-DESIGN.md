# Goods Return on Delivery Challan — Design for Approval

**Status:** Approved and implemented on `feat/delivery-challan-return-workflow` (PR #424 pending CI & merge). Three additive `ALTER TYPE ... ADD VALUE IF NOT EXISTS` enum additions applied in `prisma/migrations/20261222191000_add_delivery_challan_return_enums/migration.sql`.

## 1. Objective
Allow authorized users to record full or partial goods returns directly against an issued `DELIVERY_CHALLAN` without creating a bogus invoice, credit note, or duplicate stock movement.

## 2. Core Principles
- **Zero premature accounting:** A Delivery Challan records physical stock dispatch only (`DELIVERY_CHALLAN` does **not** post sales revenue, GST output, or customer receivable). Therefore, returning goods against an **unbilled** Delivery Challan **restores physical inventory only** and posts **zero revenue/GST/AR reversal**.
- **Invoiced challans stay protected:** If any dispatched quantity on a challan has already been converted/billed into a posted `SALES_INVOICE`, only the **unbilled remaining quantity** may be returned via a Challan Return. Already-invoiced quantities **must** be returned using the existing validated `CREDIT_NOTE` workflow.
- **No silent edits or deletions:** Posted returns are immutable audit records. Corrections require an explicit reversal entry with reason and audit trail.

## 3. Proposed Data Model (Minimal Migration Required)
Add `DELIVERY_CHALLAN_RETURN` to:
1. `enum AccountModule` (for independent toggle under General Settings → More Transactions, optional; can also live in `transactionDefaults` if preferred).
2. `enum CommercialDocumentType` (reuse existing `CommercialDocument` + `CommercialDocumentLine` + `sourceDocumentId` link to the original `DELIVERY_CHALLAN`).
3. `enum StockMovementType` (`DELIVERY_CHALLAN_RETURN_IN` — positive quantity into the selected receiving warehouse).

Reuse existing columns:
- `CommercialDocument.sourceDocumentId` → references original `DELIVERY_CHALLAN.id`.
- `CommercialDocument.creationRequestKey` + `creationRequestHash` → strict idempotency & duplicate-submit prevention.
- `CommercialDocumentLine.sourceLineId` → references original `DELIVERY_CHALLAN` line item.
- `CommercialDocument.branchId` / `projectId` / `warehouseId` → branch, project, and warehouse isolation.

## 4. Stock Movement & Partial Return Rules
For each line `L` of the source `DELIVERY_CHALLAN` inside a serializable transaction with a row-level lock (`SELECT ... FOR UPDATE` on the source challan):
```text
maxReturnable(L) = dispatchedQty(L)
                 - alreadyReturnedQty(L)   // sum of posted DELIVERY_CHALLAN_RETURN lines
                 - alreadyInvoicedQty(L)   // sum of posted SALES_INVOICE lines sourced from L
```
- **Validation:**
  - `returnQty(L) > 0` and `returnQty(L) <= maxReturnable(L)` (exact `Prisma.Decimal` precision; respects item quantity decimals).
  - Source challan must have `status = "POSTED"` and belong to the actor's `companyId` and authorized `branchIds`.
  - Receiving warehouse must be active and belong to the actor's authorized branch.
  - Batch/serial-tracked items must match the exact batch/serial numbers originally dispatched and not yet returned/invoiced.
- **Stock effect:** Creates an immutable `StockMovement` (`DELIVERY_CHALLAN_RETURN_IN`, `+returnQty(L)`) into the chosen receiving warehouse (defaults to the original dispatch warehouse).
- **Challan fulfillment status:** Derived from quantities:
  - `OPEN` (no returned/invoiced qty)
  - `PARTIAL` (`0 < returned + invoiced < dispatched`)
  - `CLOSED` (`returned + invoiced == dispatched`)

## 5. Duplicate Prevention & Concurrency
- Client supplies UUID `creationRequestKey`.
- Server computes SHA-256 `creationRequestHash` over `{ sourceDocumentId, warehouseId, returnDate, sortedLines }`.
- Replaying the same key with the **same hash** returns the existing return document (`replayed: true`).
- Replaying the same key with a **different hash** returns HTTP `409 IDEMPOTENCY_KEY_REUSED`.
- Concurrent partial returns on the same challan serialize on the source challan lock, guaranteeing `returned + invoiced <= dispatched` even under parallel taps/requests.

## 6. Accounting Implications
| Scenario | Inventory Movement | Journal Entry |
|---|---|---|
| Return against unbilled `DELIVERY_CHALLAN` | `+returnQty` (`DELIVERY_CHALLAN_RETURN_IN`) | **None** (no revenue/GST/AR was posted on dispatch). If perpetual COGS/WIP-in-transit accounting is enabled later, reverse the exact dispatch cost layer (`DR Inventory / CR Goods Sent on Challan`). |
| Return against already-invoiced quantity | **Blocked** (`USE_CREDIT_NOTE`) | Must use existing `CREDIT_NOTE` flow so GST, revenue, and AR stay balanced. |

## 7. Permissions & UI Surface
- **Permissions:** Requires `ACCOUNT_ACCOUNTS` + `ACCOUNT_INVENTORY` (plus `branchAccessScope` check and `PROJECT_MANAGER` scoping when `projectId` is present).
- **Web:** Action button **"Return Goods"** on posted `DELIVERY_CHALLAN` detail view (hidden if `maxReturnable == 0` for all lines), plus printable return receipt via existing `renderAccountPrintHtml` / `renderAccountPrintPdf`.
- **Android:** Matching **"Return Goods"** button inside `SalesDocumentDetail.kt` calling `POST /api/v1/mobile/account/challan-returns` (shared server transaction).

## 8. Confirmed Decisions & Final Migration Summary
- [x] **Receiving warehouse rule (confirmed 2026-12-22):** Full and partial returns may be received into the **original dispatch warehouse OR another authorized active warehouse within the same branch**.
- [x] **Print Amount on Challan (confirmed 2026-12-22):** `DELIVERY_CHALLAN_RETURN` printouts/PDFs honor `AccountSettings.transactionDefaults.printAmountOnChallan` via the shared `hideAmounts` renderer flag.
- [x] **Accounting & duplicate prevention (confirmed 2026-12-22):** Unbilled returns restore physical stock only (`DR` none / `CR` none); invoiced quantities are blocked (`USE_CREDIT_NOTE`); concurrent requests serialize on source challan row lock (`FOR UPDATE`); SHA-256 `creationRequestHash` prevents duplicate stock movements.
- [ ] **Final sign-off to execute Prisma migration:**
  - `ALTER TYPE "AccountModule" ADD VALUE IF NOT EXISTS 'DELIVERY_CHALLAN_RETURN';` *(optional — can alternatively use `transactionDefaults` JSON)*
  - `ALTER TYPE "CommercialDocumentType" ADD VALUE IF NOT EXISTS 'DELIVERY_CHALLAN_RETURN';`
  - `ALTER TYPE "StockMovementType" ADD VALUE IF NOT EXISTS 'DELIVERY_CHALLAN_RETURN_IN';`
  - No destructive changes; zero existing table columns altered or dropped.
