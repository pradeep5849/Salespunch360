# Native inventory follow-up 1: Account transaction dispatch

27 November 2026. Audit only at application revision `7ae78254574f101073e9bd0fb32cf71d53a5c30e`. This extends the complete inventory beyond the web A001–A242 register. It does not create A243 or mark the Android inventory complete.

Nine original symbols have **partial source call-path coverage** for this slice: N156 native Account root, N158 home, N159 transaction launcher, N164 destination notice, N259 Purchase screen, N260 Vendor Payment screen, N262 Sales screen, N263 Customer Receipt screen and N270 Sales editor. Owning-symbol interactions outside this slice remain pending.

## Dispatch observations

| Requested type | Native destination and current handling |
| --- | --- |
| SALES_INVOICE | Sales screen; direct editor initialization supports order, quotation, duplicate and project context; explicit branch context is dropped |
| SALES_ORDER / PROFORMA_INVOICE | Sales screen with type filtering; ordinary non-invoice entry requires tapping New |
| DELIVERY_CHALLAN / CREDIT_NOTE | Sales screen with type filtering; sourceDocumentId supplied by Home shortcuts is not forwarded |
| PURCHASE_BILL / PURCHASE_ORDER / DEBIT_NOTE | Purchase screen; direct editor initialization accepts order/project/branch context; other preparation combinations were not fully assessed |
| SUBCONTRACT_PURCHASE | No matching Sales/Purchase native dispatcher; destination notice. Existing A236-F01, not counted again |
| CUSTOMER_RECEIPT | Customer Receipt screen; initial route selects receipt when allowed |
| CUSTOMER_ADVANCE | Same screen, but initialRoute selects receipt if receipt is allowed, despite the advance request |
| VENDOR_PAYMENT | Vendor Payment screen; default type is payment |
| VENDOR_ADVANCE | Same screen; requested type is not forwarded, leaving the default payment type |

Source only: these rows describe call paths, not executed Kotlin UI or installed-device behavior. Role/module/branch authorization remains enforced by shared backend services; no bypass is established.

## New open findings

- **N156-F01 — Medium:** Sales entry drops source invoice and explicit branch context. Home emits Return and Delivery Challan links with sourceDocumentId, but the dispatcher/screen omit that parameter. BranchId is similarly not passed to Sales screen/newDocument. Users may manually recover a source/branch; the shortcut itself does not carry the intended context. This is not a claim that credit-note posting is absent or that an unauthorized branch is accepted.
- **N263-F01 — Medium:** Allowed advance deep links lose the requested type. Vendor screen never receives the requested type; Customer initialRoute prefers receipt whenever receipt is allowed. This differs from the existing web A237-F01 unavailable-type fallback. No payment was posted to demonstrate financial damage.

Detailed source evidence and recommended validation are in the [register](audit-register.json). No implementation decision was required to record these findings, and no application/UI code changed.

## Verification and rejected assumptions

Forty existing JS/TS baseline cases passed, zero failed/skipped, across `account-purchases.runtime.test.ts`, `account-transactions.contract.test.ts`, `a17-navigation.test.ts` and `home-noncommercial.test.ts`. These include mocked service branch/role restrictions and source contracts; they do **not** execute the Kotlin dispatcher or directly reproduce either new finding at runtime. No new Kotlin tests, Gradle build, emulator/device run, payment, stock movement or journal entry was performed. Source hashes are recorded separately.

The visible Vendor screen Branch label alone is not a single-location defect: shared SelectField calls hideSingleLocationBranchControl before rendering. PurchaseScreen also does consume initialBranchId, so the Sales branch-context gap must not be generalized to all transaction screens. Existing mobileServices still use authoritative shared commercial producers. Prior invoice-only internal detail behavior must not be confused with the mobile adapter's separate credit-note support.

## Remaining scope

Continue with native settings, utilities, report and detail navigation, including query/ID preservation and role/branch behavior, then map their API methods and meaningful tests. Device acceptance and all unreviewed portions of these nine symbols remain pending. Keep the existing UI while auditing; do not fix findings or open an implementation PR without a separate instruction.
