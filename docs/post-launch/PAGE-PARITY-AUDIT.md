# Page-by-Page Web–Android Parity Audit Register

Master reference: Existing **Web UI** (`https://www.salespunch360.com`), except where explicitly approved redesigns in `docs/post-launch/UI-REFERENCES.html` apply to both platforms. *(Dependency security remediation PR #437 introduces no UI or Android parity changes; see [`DEPENDENCY-SECURITY-REGISTER.md`](DEPENDENCY-SECURITY-REGISTER.md).)*

| Module / Screen | Web Master Path | Android Path | Parity Status | PR / Commit | Verification / Remaining Dependency |
|---|---|---|---|---|---|
| Welcome & Pricing | `src/app/(marketing)/pricing/page.tsx` | `LoginScreen.kt` (`PublicWelcomeScreen`) | Aligned | #397 (`af47692`) | `/pricing` returns HTTP 200; physical-device check on v0.9.2 |
| Privacy & Attribution Choices | `src/components/analytics/analytics-provider.tsx` | `LoginScreen.kt` (`AlertDialog`) | Aligned | #397 (`af47692`) | Dialog opens visibly; uncheck persists `false, false`; device check pending |
| Registration & Company Setup (3 Editions) | `src/app/register/page.tsx`, `registration-form.tsx`, `src/components/country-phone-field.tsx`, `src/app/workspace/onboarding/page.tsx`, `src/app/workspace/company-profile/page.tsx`, `profile-form.tsx`, `change-mobile-modal.tsx` | `LoginScreen.kt` (`NativeRegistrationScreen`), `CountryPhoneField.kt`, `OnboardingRequiredScreen.kt`, `CompanyProfileScreen.kt` | Aligned (#430, #431, #433, #435) | #397, #430, #431, #433, #435 (`d690b2e`) | Inline product feature explanation, searchable `[🇮🇳 +91 ▼]` country code picker, strict sequential onboarding across all 3 editions, auto-populated & locked verified primary mobile (`✓ Verified \| Change Mobile Number`, new-number-only Firebase OTP, atomic user+company+branch sync, `PRIMARY_PHONE_LOCKED` API guard), editable alternate `CountryPhoneField`; physical-device UI & OTP verification **pending** on `0.9.61` (`versionCode 11`) |
| Firebase Phone OTP | `src/app/api/auth/phone-otp/reserve/route.ts`, `verify-mobile-form.tsx` | `FirebasePhoneOtp.kt`, `RegistrationPhoneOtp.kt` | Confirmed working on device | #397, #421 | OTP delivery verified on Android `0.9.4` (8); left untouched in PR #430; re-verify redirect on Play-installed build |
| App Install Download Popup | `src/app/pwa-install.tsx`, `/android` | N/A (Web-only) | Verified Live | #395, #426 (`e12a0a8`) | `/android` → 307 Play Store; `/sw.js` 200; mobile `Cookie preferences` overlap fixed & `analytics` CI green |
| Navigation / Expandable Menus | `src/lib/account/navigation.ts`, `workspace-header.tsx` | `NativeAccountApp.kt`, `SalesDrawer.kt` | Aligned | #398 (`1d8ee31`), #399 (`97de756`) | Orange `#E96912` headings + Material chevrons; duplicate entries removed |
| Safe Areas & Fixed Bars | N/A (Web viewport) | `SalesDocumentDetail.kt`, `SalesDocumentEditor.kt`, `PurchaseEditor.kt`, `CustomerReceiptScreen.kt`, `JournalScreen.kt`, `InvoicePdfPreview.kt`, `LoginScreen.kt`, `FirstUsePhoneDialog.kt` | Aligned (PR #430) | #398, #417, #418, PR #430 | Registration/Login insets moved before `verticalScroll` + `FirstUsePhoneDialog` scrollable so `Resend OTP` clears gesture & 3-button nav bars |
| Report Employee Selector | `src/components/workspace/report-session.tsx` | `ReportEmployeePicker.kt` (`AppMultiSelectDropdown`) | Aligned | #401 (`43df0b4`) | Searchable multi-select, mutually exclusive `All Employees` + `Done` |
| Leads Pickers & Follow-up | `src/app/workspace/leads/` | `LeadsScreen.kt` (`AppSingleSelectDropdown`) | Aligned | #408 (`6cdbe91`) | Searchable assignee/employee/telecaller pickers + stable `creationRequestKey` |
| Date Picker Controls | `src/components/workspace/report-filters.tsx`, `report-date-range.tsx` | `DateField.kt` (`showModeToggle=true`) | Aligned | #408 (`6cdbe91`) | Calendar & compact input toggle enabled |
| Sale / Transaction Editor | `sale-invoice-vyapar.tsx`, `sale-bottom-details.tsx` | `SalesDocumentEditor.kt`, `SaleAttachmentControls.kt`, `AccountSalesModels.kt` | Aligned (core + inline party + split pickers) | #398, #401, #408, #410 (`faf421c`) | Firm Name, Round Off, `UPI`/`CARD`, Balance Due, GST%, `moneyAccountId`, `"Showing Saved Items"` removed, atomic inline `newParty` on Save (`ACCOUNT_ACCOUNTS` + `creationRequestKey`), separate **Add Image** / **Add Document** pickers on Web & Android |
| Sale Posting & Errors | `src/app/api/v1/mobile/account/transactions/route.ts` | `AccountSalesViewModel.kt`, `AccountSalesModels.kt` | Aligned | #398 (`1d8ee31`), #401 (`43df0b4`) | `commercialActionFailure` 400/409, post-commit read fallback, `moneyAccountId` forwarded; live bank/UPI reversal check pending |
| Bank Accounts & Cash In-Hand | `src/components/account/money-account-directory.tsx`, `money-account-actions.tsx` | `MoneyScreen.kt`, `MoneyTransferMode.kt` | Aligned (Web + mode) | #399 (`97de756`), #402 (`8494fd8`) | `CASH_TO_CASH` added on both; Web live search + 2×2 Deposit/Withdraw popup |
| Owner Capital & Profit Withdrawals | `src/app/workspace/account/money/capital/owner-forms.tsx`, `owner-asset-contribution-form.tsx` | `MoneyScreen.kt`, `AssetFundingScreen.kt` | Aligned (Web direct asset contribution merged) | #399 (`97de756`), #412 (`4887d73`) | `Invested Capital` label, split nav, direct non-cash owner asset contribution (`DR FIXED_ASSETS / CR Owner Capital` + atomic `Asset` register entry) |
| Cheques | `src/app/workspace/account/money/cheques/page.tsx` | `ChequeScreen.kt` | Aligned (existing flow + Dashboard card) | #411 (`fd2775f`) | Open/Closed/All, deposit/transfer, empty state present + live Open Cheques dashboard card |
| More Transactions Settings | `src/components/account/general-settings-form.tsx` | `AccountAdministrationScreen.kt` | Aligned (all 7 switches + Challan Return active) | #411, #422, #423, #424 (`c3fe34f`) | Persistent toggles for Estimate/Quotation, Proforma Invoice, Other Income, Sale/Purchase Order, Fixed Assets, Delivery Challan, Print Amount on Challan; Goods Return on Delivery Challan live on posted challan detail views |
| Delivery Challan Return | `src/app/workspace/account/transactions/[id]/challan-return-panel.tsx` | `ChallanReturnDialog.kt`, `SalesDocumentDetail.kt` | Aligned | #424 (`c3fe34f`) | Full & partial returns to same-branch active warehouse, `FOR UPDATE` locking, idempotency key, `DELIVERY_CHALLAN_RETURN_IN` inbound stock, zero premature journal entries, shared print/PDF respecting `Print Amount on Challan` |
| Account Dashboard | `src/app/workspace/account/dashboard/page.tsx`, `branch-dashboard.ts` | `NativeAccountApp.kt` | Aligned (native line chart + live cards) | #402, #411, #423 (`d54588f`) | Receivables/Payables, Cash/Bank links, Most-Used Reports shortcuts, native Compose `Canvas` orange monthly sales trend line (`#E96912`), live Open Cheques & Active Loans cards |
| GPS Route Report | Web GPS reports | `ReportsScreen.kt`, `NativeMap.kt` | Fixed (#433; device test on `0.9.6`) | #398 (`1d8ee31`), #407 (`f0dbfcd`), #433 (`926b4a8`) | `ensureOsmConfigured` (`Configuration.load`, cache dir, compliant `SalesPunch360/<ver>` User-Agent), explicit `TileSourceFactory.MAPNIK`, `OnLayoutChangeListener` route auto-fit, `clipToBounds()`, **Retry map** button, and 900-point sampling verified by `denseGpsRouteSamplingBoundsRenderedPointsAndPreservesEndpoints` |
| Telecaller Attendance | `src/app/workspace/attendance/page.tsx`, `service.ts` | `src/app/api/v1/mobile/attendance/overview/route.ts` | Aligned | #398 (`1d8ee31`) | Active telecallers included on mobile API; `Telecaller` role label shown on Web |
| Android Memory Lifecycle | N/A | `SalesPunchApp.kt`, `BitmapSampling.kt`, 4 preview screens | Merged | #407 (`f0dbfcd`) | Coil trim (9.0 MB → 0), sampled 4000×3000 previews (−75%), manual-only `workflow_dispatch` benchmark; all 7/7 CI checks passed |

> Inventory baseline: **195 Web pages** (`src/app/**/page.tsx`) and **56 Android screen/editor files** (`*Screen.kt`, `*Editor.kt`, `*App.kt`).

## Real Rendered Screenshot Parity Findings (2026-12-21)

### Android Emulator Captures (`ParityScreenshotTest`, Runs `50731779342`, `50734128748`, `50739436061`)
11 real Compose screenshots captured on Android 35 emulator under production **`AppTheme`** and inspected visually side by side against live Web (`390×844`):
- **Captured screens:** `b1_welcome`, `b1_login`, `b2_account_menu`, `b2_sales_notifications`, `b4_expense_editor`, `b5_inventory_tabs`, `b6_parties_home`, `b8_money_accounts_editor`, `b8_money_loans_editor`, `b8_money_owners_editor`, `b8_money_transfers_editor`.
- **Android defects caught & merged:**
  1. **`MoneyEditor` (`b8_money_*.png`) — PL-003 (#416 / `275395f`):** Added `ExposedDropdownMenuDefaults.TrailingIcon(expanded = open)` and `Modifier.fillMaxWidth()` to `Pick` and `PickText` dropdowns across Accounts, Loans, Owners, Capital, and Transfers. Visually confirmed in `after` screenshots.
  2. **`LoginScreen` (`b1_login.png`) vs Web `b1_signin__mobile.png` (#416 / `275395f`):** Added `10.dp` spacing above `Remember me` and aligned button label to Web's `"Sign In"`. Visually confirmed in `after` screenshot.
  3. **Harness theme fidelity (#416 / `275395f`):** Switched `ParityScreenshotTest.kt` to production `AppTheme` (`b1_welcome` button confirmed brand blue `#2563EB`; `b8_money_transfers_editor` confirmed brand blue radio + `Cash to Cash` + chevrons).
  4. **Full-screen Dialog safe-area helper (#417 / `e2c7caf`):** Added `FullScreenDialog.kt` (`safeFullScreenDialogProperties()` with `decorFitsSystemWindows = true`) across 10 full-screen dialog screens; moved `Add item photo`, `error`, and `matches` out of the header `Row` in `AddExpenseItemScreen.kt`. Root-window `ViewCompat` inset added to `safeDialogBottomBar()` for `ExpenseEditor` gesture-bar clearance on API 35/36.

### Live Web Captures (`play-review-sales`, `play-review-accounts`)
17 live mobile Web screenshots (`390×844`) + desktop landing captured with zero customer data touched.

### Approved Web Visual Defect Fixes (Merged)
PR **#415** (`8bf6479`, 6/6 CI passed, **approved & merged**):
- `.ux-select-trigger` contrast fix for `All Employees` on `/workspace/reports/check-ins` (**PL-003**).
- Stray `·` dot removed between `Bank Accounts` and `Cash In-Hand` (**PL-008**).
- `a.account-primary` contrast fix (`New document` / `Create document` on `/workspace/account/transactions`).
- Styled `Refresh attendance` button on `/workspace/attendance`.
- Sale Editor `<`/`⚙` underlines removed, `Billing Name (Optional)` spacing, inline `Reverse Charge` checkbox.

### Logged Only (Not Modified)
- Landing page `"Start Free Trial"` pill wraps onto 3 lines at `390px`.
- `/workspace/account/parties/customers` returns HTTP `404` (actual route is `/workspace/account/customers`).

## Reconciled 9-Batch Coverage Summary (2026-12-23, through PR #427)

| Metric | Web Routes (`page.tsx`) | Android Files (`.kt`) | Notes |
|---|---|---|---|
| Total applicable inventory | **195** | **56** | Excludes backend-only / internal routes |
| Rendered screenshots captured | **20** (live demo across Sales, Accounts & Plus editions) | **43** (12 static/`AppTheme` + 31 ViewModel-backed via `ParityFakeApi`, incl. `b2_vm_account_dashboard`, `b2_vm_account_dashboard_liquidity`, `b2_vm_general_settings`, `b2_vm_general_settings_more`, `b3_vm_challan_return_dialog`, and fixed `b9_vm_targets`) | Zero customer data touched; all 3 editions covered |
| Visually inspected & compared | **20** | **40** (+3 new captures added in PR #427 inspected upon CI artifact download) | Actual PNGs reviewed side by side |
| Defects corrected & merged | **6** (#415 visual fixes + #426 `src/app/pwa.css` mobile overlap fix) | **9** (#416, #417, #418, #420, #421: `MoneyEditor`, `LoginScreen`, `FullScreenDialog` 10 dialogs, `ExpenseEditor`/`AddExpenseItemScreen` nav insets, `DateField`, `PurchaseScreen`, `AssetFundingScreen`, `AccountSalesScreen`, `TeamAttendanceScreen`) | All merged after green CI |
| Emulator-verified | Live Web checked | **43** compiled & rendered on Android 35 emulator (`AppTheme`) | `b9_vm_targets` DTO schema fixed in PR #427 |
| Pending (real device / live E2E) | **0** live Web screenshots pending (production DB enum check awaits authorized Hostinger DB access) | PL-001 nav bars, PL-007 Privacy dialog, PL-010–015 live Challan Return/print/dashboard, PL-016 dense GPS route, PL-017 telecaller punch, PL-018 lead assign/delete, PL-019 bank/UPI sale & reversal, **PL-021/PL-022 live Firebase OTP `errorCode` capture**, plus **11 prior deferred physical-device items** | Separate from automated parity; consolidated checklist in [`ANDROID-RELEASE.md`](ANDROID-RELEASE.md) |

### New Defects Caught via `ParityViewModelScreenshotTest` (PR #419) & Fixed in PR #420
1. **`DateField.kt` (`b9_vm_sales_reports.png`):** `From Date` wrapped onto 2 lines inside its `OutlinedTextField`, making it taller than `To Date` → added `maxLines = 1, overflow = TextOverflow.Ellipsis`.
2. **`PurchaseScreen.kt` (`b3_vm_purchases_list.png`):** Stray `" · · "` dots rendered when optional fields were blank → filtered blank values before joining with `" · "`.
3. **`AssetFundingScreen.kt` (PL-009 + PL-003):** Added mobile route `POST /api/v1/mobile/account/money/owner-asset-contribution` (reusing `postOwnerAssetContributionForActor`), `ApiClient.contributeOwnerAsset`, expandable **Contribute Asset (Non-Cash)** card in `AssetFundingScreen.kt`, and `trailingIcon` + `fillMaxWidth()` on `FundingSourcePicker`.




---

### Post-Launch 11 Corrections Parity Update (2026-12-27 — PRs #438, #439, #440, #441)
- **Web–Android Parity Preserved & Expanded:**
  - **C01–C02:** Verified Email Lock & Change Email modal/dialog implemented identically across Web (`profile-form.tsx`, `change-email-modal.tsx`) and Android (`CompanyProfileScreen.kt`).
  - **C03:** Visual Team Structure hierarchy cards (`With Managers` vs `Without Managers`) aligned on Web (`team-structure-cards.tsx`) and Android (`CompanyProfileScreen.kt`).
  - **C04:** Privacy Choices removed from Billing & Subscription and placed in Operational Settings & Account General Settings on both Web and Android.
  - **C05–C06:** `Primary Admin — Included` / `Additional Admin` and `Primary Account Admin — Included` / `Additional Account Admin` aligned on Web and Android.
  - **C07:** **100%** date-only field coverage: `CalendarDatePicker` on Web (all 42+ TSX files + `CustomFieldInput` `DATE`) and `DateField.kt` on Android (including final 7 screens in PR #441). Zero manual date-only inputs remain.
  - **C08:** Independent Password Visibility (`PasswordField`) + immediate mismatch indication aligned across Login, Registration, Add/Edit User, Telecaller, Account Admin, and Change Password on Web and Android.
  - **C09:** Global Save & Action Feedback: `ActionFeedbackProvider` + `ConfirmedActionForm` + `SaveSubmitButton` on Web (including 10 server-action files in PR #441) and `AppFeedback` + `mirrorActionFeedback` across 26+ mutation ViewModels on Android.
  - **C10–C11:** Locked Operational Settings (`Edit / Save / Cancel`), GPS-only Office Location capture, independent Customer Check-in Geofence, and Dashboard Live Tracking GPS sync & empty states aligned on Web and Android.
- **Physical-Device Verification Status:** Pending next approved testing APK (current APK remains `0.9.61` / `versionCode 11`).

## 2026-12-31 · End Attendance

Web submits a measurement without batch metadata. Play 0.9.62 encodes clientPointId as null. The mobile adapter accepts only null or absent metadata, then passes validated measurements to existing policy. Local tests cover geofence rejection, branch scope, competing checkout, bootstrap and travel. The owner confirmed End Attendance on a physical device with the existing Play Store app after PR #444. Checkout is closed. Cross-device status, dashboards and admin reports were outside this confirmation.
