# Page-by-Page Web–Android Parity Audit Register

Master reference: Existing **Web UI** (`https://www.salespunch360.com`), except where explicitly approved redesigns in `docs/post-launch/UI-REFERENCES.html` apply to both platforms.

| Module / Screen | Web Master Path | Android Path | Parity Status | PR / Commit | Verification / Remaining Dependency |
|---|---|---|---|---|---|
| Welcome & Pricing | `src/app/(marketing)/pricing/page.tsx` | `LoginScreen.kt` (`PublicWelcomeScreen`) | Aligned | #397 (`af47692`) | `/pricing` returns HTTP 200; physical-device check on v0.9.2 |
| Privacy & Attribution Choices | `src/components/analytics/analytics-provider.tsx` | `LoginScreen.kt` (`AlertDialog`) | Aligned | #397 (`af47692`) | Dialog opens visibly; uncheck persists `false, false`; device check pending |
| Registration (3 Editions) | `src/app/register/page.tsx`, `registration-form.tsx` | `LoginScreen.kt` (`NativeRegistrationScreen`) | Aligned & Live (Web) | #397 (`af47692`) | Web `/register` verified live; `register/route.test.ts` (7/7) |
| Firebase Phone OTP | `src/app/api/auth/phone-otp/reserve/route.ts`, `verify-mobile-form.tsx` | `FirebasePhoneOtp.kt`, `RegistrationPhoneOtp.kt` | Aligned | #397 (`af47692`) | Custom quotas/caps removed; Firebase enforces; live OTP device check pending |
| App Install Download Popup | `src/app/pwa-install.tsx`, `/android` | N/A (Web-only) | Verified Live | #395 (`0b83dcb`) | `/android` → 307 Play Store; `/sw.js` 200; desktop suppressed |
| Navigation / Expandable Menus | `src/lib/account/navigation.ts`, `workspace-header.tsx` | `NativeAccountApp.kt`, `SalesDrawer.kt` | Aligned | #398 (`1d8ee31`), #399 (`97de756`) | Orange `#E96912` headings + Material chevrons; duplicate entries removed |
| Safe Areas & Fixed Bars | N/A (Web viewport) | `SalesDocumentDetail.kt`, `SalesDocumentEditor.kt`, `PurchaseEditor.kt`, `CustomerReceiptScreen.kt`, `JournalScreen.kt`, `InvoicePdfPreview.kt` | Aligned | #398 (`1d8ee31`) | Dynamic `.navigationBarsPadding()` / `.imePadding()`; gesture & 3-button device check pending |
| Report Employee Selector | `src/components/workspace/report-session.tsx` | `ReportEmployeePicker.kt` (`AppMultiSelectDropdown`) | Aligned | #401 (`43df0b4`) | Searchable multi-select, mutually exclusive `All Employees` + `Done` |
| Leads Pickers & Follow-up | `src/app/workspace/leads/` | `LeadsScreen.kt` (`AppSingleSelectDropdown`) | Aligned | #408 (`6cdbe91`) | Searchable assignee/employee/telecaller pickers + stable `creationRequestKey` |
| Date Picker Controls | `src/components/workspace/report-filters.tsx`, `report-date-range.tsx` | `DateField.kt` (`showModeToggle=true`) | Aligned | #408 (`6cdbe91`) | Calendar & compact input toggle enabled |
| Sale / Transaction Editor | `sale-invoice-vyapar.tsx`, `sale-bottom-details.tsx` | `SalesDocumentEditor.kt`, `SaleAttachmentControls.kt`, `AccountSalesModels.kt` | Aligned (core + inline party + split pickers) | #398, #401, #408, #410 (`faf421c`) | Firm Name, Round Off, `UPI`/`CARD`, Balance Due, GST%, `moneyAccountId`, `"Showing Saved Items"` removed, atomic inline `newParty` on Save (`ACCOUNT_ACCOUNTS` + `creationRequestKey`), separate **Add Image** / **Add Document** pickers on Web & Android |
| Sale Posting & Errors | `src/app/api/v1/mobile/account/transactions/route.ts` | `AccountSalesViewModel.kt`, `AccountSalesModels.kt` | Aligned | #398 (`1d8ee31`), #401 (`43df0b4`) | `commercialActionFailure` 400/409, post-commit read fallback, `moneyAccountId` forwarded; live bank/UPI reversal check pending |
| Bank Accounts & Cash In-Hand | `src/components/account/money-account-directory.tsx`, `money-account-actions.tsx` | `MoneyScreen.kt`, `MoneyTransferMode.kt` | Aligned (Web + mode) | #399 (`97de756`), #402 (`8494fd8`) | `CASH_TO_CASH` added on both; Web live search + 2×2 Deposit/Withdraw popup |
| Owner Capital & Profit Withdrawals | `src/app/workspace/account/money/capital/owner-forms.tsx`, `owner-asset-contribution-form.tsx` | `MoneyScreen.kt`, `AssetFundingScreen.kt` | Aligned (Web direct asset contribution merged) | #399 (`97de756`), #412 (`4887d73`) | `Invested Capital` label, split nav, direct non-cash owner asset contribution (`DR FIXED_ASSETS / CR Owner Capital` + atomic `Asset` register entry) |
| Cheques | `src/app/workspace/account/money/cheques/page.tsx` | `ChequeScreen.kt` | Aligned (existing flow + Dashboard card) | #411 (`fd2775f`) | Open/Closed/All, deposit/transfer, empty state present + live Open Cheques dashboard card |
| More Transactions Settings | `src/components/account/general-settings-form.tsx` | Settings routes | Aligned (5 `AccountModule` flags persisted) | #411 (`fd2775f`) | Persistent toggles for Estimate/Quotation, Proforma Invoice, Sale/Purchase Order, Fixed Assets, Delivery Challan; 3 unsupported flags clearly marked unavailable |
| Account Dashboard | `src/app/workspace/account/dashboard/page.tsx`, `branch-dashboard.ts` | `NativeAccountApp.kt` | Aligned (SVG line trend + live cards) | #402 (`8494fd8`), #411 (`fd2775f`) | Receivables/Payables, Cash/Bank links, Most-Used Reports shortcuts, responsive SVG monthly sales trend line, live Open Cheques & Active Loans cards |
| GPS Route Report | Web GPS reports | `ReportsScreen.kt`, `NativeMap.kt` | Merged (emulator passed; device test pending) | #398 (`1d8ee31`), #407 (`f0dbfcd`) | Memoized parsing, keyed `LazyColumn` item, deferred non-animated `zoomToBoundingBox`; `nativeMapAndLargeInventoryComposeMemory` passed in #407; physical-device check still recommended |
| Telecaller Attendance | `src/app/workspace/attendance/page.tsx`, `service.ts` | `src/app/api/v1/mobile/attendance/overview/route.ts` | Aligned | #398 (`1d8ee31`) | Active telecallers included on mobile API; `Telecaller` role label shown on Web |
| Android Memory Lifecycle | N/A | `SalesPunchApp.kt`, `BitmapSampling.kt`, 4 preview screens | Merged | #407 (`f0dbfcd`) | Coil trim (9.0 MB → 0), sampled 4000×3000 previews (−75%), manual-only `workflow_dispatch` benchmark; all 7/7 CI checks passed |

> Inventory baseline: **195 Web pages** (`src/app/**/page.tsx`) and **56 Android screen/editor files** (`*Screen.kt`, `*Editor.kt`, `*App.kt`).

## Real Rendered Screenshot Parity Findings (2026-12-21)

### Android Emulator Captures (`ParityScreenshotTest`, Run `50731779342`)
10 real Compose screenshots captured on Android 35 emulator and inspected visually side by side against live Web (`390×844`):
- **Captured screens:** `b1_welcome`, `b1_login`, `b2_account_menu`, `b2_sales_notifications`, `b4_expense_editor`, `b5_inventory_tabs`, `b6_parties_home`, `b8_money_accounts_editor`, `b8_money_loans_editor`, `b8_money_owners_editor`.
- **Android defects caught & fixed (PR pending CI):**
  1. **`ExpenseEditor` (`b4_expense_editor.png`) — PL-001:** Bottom gesture bar overlapped `Save & New` and `Save`. Fixed with `.navigationBarsPadding().imePadding()` in `ExpenseScreen.kt`.
  2. **`MoneyEditor` (`b8_money_*.png`) — PL-003:** `Branch`, `Money account`, `Owner / partner`, `Account type`, and `Transaction` dropdowns lacked right-side chevron icons and full-width alignment. Fixed with `ExposedDropdownMenuDefaults.TrailingIcon(expanded = open)` and `Modifier.fillMaxWidth()` in `MoneyScreen.kt`.
  3. **`LoginScreen` (`b1_login.png`) vs Web `b1_signin__mobile.png`:** `Remember me` checkbox touched the `Password` field; button label was `"Sign in"` vs Web `"Sign In"`. Fixed in `LoginScreen.kt` & `LoginRenderingTest.kt`.
  4. **Harness theme fidelity:** Switched `ParityScreenshotTest.kt` from raw `MaterialTheme` to production `AppTheme` so re-captured screenshots reflect actual brand colors.

### Live Web Captures (`play-review-sales`, `play-review-accounts`)
17 live mobile Web screenshots (`390×844`) + desktop landing captured with zero customer data touched.

### Separate Newly Discovered Web Defects (Held Open — Approval Required Before Merge)
PR **#415** (`fix/live-screenshot-visual-defects`, `29867e7`, 6/6 CI passed, **NOT merged**) contains:
- **Previously approved scope:** `.ux-select-trigger` contrast fix for `All Employees` on `/workspace/reports/check-ins` (**PL-003**); stray `·` dot removed between `Bank Accounts` and `Cash In-Hand` (**PL-008**).
- **Newly discovered Web defects (awaiting owner approval):** `a.account-primary` dark blue text on blue button (`New document` / `Create document` on `/workspace/account/transactions`); unstyled `Refresh attendance` button on `/workspace/attendance`; Sale Editor `<`/`⚙` underlines, `Billing Name (Optional)` spacing, inline `Reverse Charge` checkbox.
- **Logged only (not modified):** Landing page `"Start Free Trial"` pill wraps onto 3 lines at `390px`; `/workspace/account/parties/customers` returns HTTP `404` (actual route is `/workspace/account/customers`).

