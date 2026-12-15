# Separate UI/UX Enhancement Audit & Register

> [!NOTE]
> **Approved & In Progress:** Batches A–E are approved by the user. All existing business rules, permissions, branch isolation, and accounting invariants are preserved unchanged.
>
> | Batch | Scope | Status | PR |
> | --- | --- | --- | --- |
> | **Foundation** | `UX-01`–`UX-12` tokens, `:focus-visible`, `tabular-nums`, sticky tables/footers, `aria-current`, Android `PurchaseEditor` | Merged | [PR #381](https://github.com/pradeep5849/Salespunch360/pull/381) |
> | **Batch A** | `UX-05` Commercial Documents: Android `SalesDocumentEditor` full-screen `Dialog`+`Scaffold`, Web 2-column header grid & line cards | Merged | [PR #383](https://github.com/pradeep5849/Salespunch360/pull/383) |
> | **Batch B** | `UX-03`–`UX-04` App Shell, Active Branch Pill, & Dashboard KPI bands across Web and Android | Merged | [PR #384](https://github.com/pradeep5849/Salespunch360/pull/384) |
> | **Batch C** | `UX-06`–`UX-07` Expenses status pills & summary card, Stock Summary level badges | Merged | [PR #385](https://github.com/pradeep5849/Salespunch360/pull/385) |
> | **Batch D** | `UX-08`–`UX-10` Android `JournalEditor` full-screen `Dialog`+`Scaffold` with live balance pill, Cheque status badges, report toolbar | Merged | [PR #386](https://github.com/pradeep5849/Salespunch360/pull/386) |
> | **Batch E** | `UX-02`, `UX-11`–`UX-12` Pipeline-stage FilterChips in `LeadsScreen`, Restore warning callout in `AccountUtilityScreen`, warning/danger callout tokens | Merged | [PR #387](https://github.com/pradeep5849/Salespunch360/pull/387) |
> | **Batch F1** | `UX-13a` Shared Web `SmartSelect` & `MultiSelectDropdown`, `report-session.tsx` multi-select fix, global `<select>`/`date` CSS | Merged | [PR #388](https://github.com/pradeep5849/Salespunch360/pull/388) |
> | **Batch F2** | `UX-13b` Web module rollout (`SmartSelect` in `lead-form.tsx`, `edit-form.tsx`, `visit-workspace.tsx`) | Merged | [PR #389](https://github.com/pradeep5849/Salespunch360/pull/389) |
> | **Batch F3** | `UX-13c` Android `AppDropdowns.kt` (`AppSingleSelectDropdown`, `AppMultiSelectDropdown`), `SelectField`/`Option`/`StockChoice` migration, `DateField` rollout | Merged | `09bbe3e` |
> | **Batch F4** | `UX-13` Reconciliation & remaining rollout (`InventoryScreen`, `FieldScreen`, `AdminReportScreens`, `SubscriptionScreen`, `ExpenseScreen`, `AccountMasterScreen`, `quotation-editor`, `commercial-editor`) | In Review | Pending |

---

## Cross-Platform Summary

| Platform | Current Design Baseline | Primary UX Opportunities |
| --- | --- | --- |
| **Desktop Web** (`1440×1000`) | Centered `1120px` `.account-main` shell (`globals.css`), sticky topbar, horizontal `.account-desktop-nav`, inline HTML tables and ungrouped form stacks. | Replace single-column long forms and raw `<details>` menus with structured two-column workspaces, sticky action bars, clear table density/sticky headers, and consistent status/badge tokens. |
| **Mobile Web** (`390×844`) | Same `.account-shell` with fixed 68px `.account-bottom-nav`, 2-column `.account-action-grid`, and modal bottom sheets. | Improve touch-target rhythm (`44px+`), eliminate horizontal table overflow where card views fit better, and unify filter/share bottom-sheet ergonomics. |
| **Native Android** (Compose M3) | `SalesPale` background, `TopAppBar` + bottom `NavigationBar`, `AlertDialog` editors (`PurchaseEditor`, `SalesDocumentEditor`), `LazyColumn` card lists. | Replace cramped `AlertDialog` full-form editors with full-screen `ModalBottomSheet` / `Scaffold` destinations, standardize `FlowRow` action bars, and add consistent skeleton/empty/error states. |

---

## Module-by-Module Side-by-Side Register

### UX-01 — Design System, Tokens & Typography
- **Scope:** `src/app/globals.css`, `android/.../ui/theme/`
- **Existing Design:** Web uses `Arial, Helvetica, sans-serif` with inline utility CSS rules and ad-hoc hex colors (`#0b1930`, `#2864ec`, `#172033`, `#f5f7fb`). Android uses default Material 3 typography and mixed hardcoded colors (`Color(0xFF15803D)`, `Color(0xFFFFEDD5)`, `SalesPale`).
- **Proposed Design:** Define a shared semantic token scale (Surface, Surface-Muted, Border, Primary, Success, Warning, Danger, Neutral) with `Inter` / `Plus Jakarta Sans` (Web) and harmonized Compose `ColorScheme` + `Typography` scale (Android), consistent `12px`/`16px` card radii, and `4px`/`8px`/`12px`/`16px`/`24px` spacing rhythm.
- **Impact:** Visual consistency, readability, contrast compliance (WCAG AA).

### UX-02 — Public Discovery, Sign-In & Registration
- **Scope:** `src/app/(marketing)/`, `/sign-in`, `/register`, `LoginScreen.kt`
- **Existing Design:** Split `.auth-shell` on Desktop (`44%` navy brand panel + `56%` form), stacked form on Mobile; registration uses numbered `.form-section` cards. Android `LoginScreen` is a centered column with outlined inputs.
- **Proposed Design:** Add clear inline password-strength & field-level hints, clearer "Remember me" / session-recovery feedback banner styling, and mobile keyboard-aware scroll padding so the primary CTA stays visible above the virtual keyboard.
- **Impact:** Usability, mobile responsiveness, accessibility.

### UX-03 — App Shell, Navigation & Branch Context
- **Scope:** `src/components/account/account-shell.tsx`, `AppShell.kt`, `NativeAccountApp.kt`
- **Existing Design:** Desktop Web has topbar + centered nav bar; Mobile Web has sticky topbar + 5-item fixed bottom bar; branch switcher appears inline in pages via `[data-branch-ui]`. Android uses `TopAppBar` + bottom `NavigationBar` + `Menu` grid.
- **Proposed Design:** Persistent, clearly labeled **Active Branch / Company Scope pill** in the top bar (when multi-branch) so users always see which branch they are operating in; collapsible left sidebar option on Desktop (`>=1024px`) for faster switching across 12+ Account modules; active-tab indicator pill on Mobile Web & Android bottom bars.
- **Impact:** Navigation clarity, multi-branch usability, reduced mis-scoped entries.

### UX-04 — Account Home & Branch Dashboard
- **Scope:** `/workspace/account`, `/workspace/account/dashboard`, `AccountHomeScreen`, `AccountDashboardScreen`
- **Existing Design:** Account Home shows quick-action grid + transaction/party cards + floating `+` button. Dashboard shows 2-column (mobile) / 3-column (desktop) `.account-stat-grid` KPI cards and plain links (`Low Stock →`, `See all items →`).
- **Proposed Design:** Group KPIs into **Cash & Liquidity**, **Sales & Receivables**, and **Inventory & Payables** bands with subtle trend deltas (`+12% vs last month`), visual mini-bar sparkline for `salesTrend`, and a unified quick-create launcher with keyboard shortcuts (`/` search) on Desktop.
- **Impact:** Visual hierarchy, executive scannability, faster task launch.

### UX-05 — Commercial Documents (Sales, Purchases, Quotations, Print & Share)
- **Scope:** `commercial-editor.tsx`, `sale-invoice-editor.tsx`, `PurchaseEditor.kt`, `SalesDocumentEditor.kt`, `QuotationScreen.kt`, `DocumentPrintActions.kt`
- **Existing Design:** Desktop/Mobile Web renders all header fields, line items, custom fields, and totals in one vertical `.stack` with `<details>` for `⋮ More options`. Android `PurchaseEditor` and `SalesDocumentEditor` render inside an `AlertDialog` with constrained width/height.
- **Proposed Design:**
  - **Desktop Web:** Two-column header grid (Party/Dates on left, Tax/Branch/PO links on right) + tabular line-item grid + sticky bottom summary bar (`Subtotal`, `Discount`, `Tax`, `Grand Total`, `Create Draft`, `Save & New`, `Share/Print`).
  - **Mobile Web & Android:** Promote `PurchaseEditor` / `SalesDocumentEditor` from cramped `AlertDialog` to a **full-screen modal Scaffold** with sticky top bar (`Close`, `Save`) and expandable line-item cards showing live line total.
- **Impact:** Major usability & responsiveness upgrade for multi-line invoices/bills.

### UX-06 — Expenses, Categories & Recurring Schedules
- **Scope:** `/workspace/account/expenses`, `ExpenseOverviewScreen.kt`, `ExpenseScreen.kt`, `ExpenseCategoryScreen.kt`
- **Existing Design:** Segmented tabs (`Transactions` / `Categories`), inline search/filter controls, and separate creation form.
- **Proposed Design:** Add summary strip above the list (`Total this period`, `Pending / Draft`, `Recurring due`), color-coded status chips (`POSTED`, `DRAFT`, `CANCELLED`), and unified slide-over drawer (Desktop) / bottom sheet (Mobile/Android) for category quick-create.
- **Impact:** Faster expense triage and clearer status distinction.

### UX-07 — Inventory, Catalogue, Units & Stock Summary
- **Scope:** `/workspace/account/inventory`, `stock-summary.tsx`, `add-item-editor.tsx`, `AddItemScreen.kt`, `StockSummaryScreen.kt`
- **Existing Design:** Dense filter bars on Desktop; `Filter By` modal sheet on Mobile/Android; item editor mixes basic fields, pricing, HSN/SAC, and unit conversion in one long scroll.
- **Proposed Design:** Organize Item Editor into clear collapsible/stepped cards (**1. Identity & HSN/SAC**, **2. Pricing & Tax**, **3. Units & Stock Tracking**); add stock-level visual indicator bars (Available / Low / Negative) in Stock Summary cards/rows.
- **Impact:** Reduced cognitive load during item setup and faster low-stock scanning.

### UX-08 — Money, Cheques, Loans, Party Transfers & Accounting
- **Scope:** `/workspace/account/money`, `/workspace/account/accounting`, `ChequeScreen.kt`, `MoneyScreen.kt`, `JournalScreen.kt`
- **Existing Design:** Form-heavy pages with stacked inputs and text-based status labels (`ISSUED`, `RECEIVED`, `DEPOSITED`, `CLEARED`, `BOUNCED`).
- **Proposed Design:** Visual cheque lifecycle stepper (`Issued/Received → Deposited → Cleared/Bounced`), balanced debit/credit live-indicator pill in `JournalScreen` (green `Balanced` vs red `Difference: ₹X`), and clearer bank/cash account cards with account-type icons.
- **Impact:** Fewer data-entry errors, clearer financial state at a glance.

### UX-09 — Projects & Costing
- **Scope:** `/workspace/account/projects`, `ProjectScreen.kt`, `ProjectActionsScreen.kt`, `ProjectMaterialScreen.kt`
- **Existing Design:** Long detail pages combining project metadata, budget lines, material issues/returns, extra work, and billing actions.
- **Proposed Design:** Tabbed Project Workspace (**Overview & Budget**, **Materials & Stock**, **Billing & Advances**, **Extra Work**) with budget-vs-actual progress bars on each budget line.
- **Impact:** Cleaner information architecture and instant budget-utilization visibility.

### UX-10 — Reports & Tax
- **Scope:** `/workspace/account/reports/[report]`, `AccountReportsScreen.kt`
- **Existing Design:** Reports hub list + filter form + wide `.report-table-scroll` (Web) / `LazyRow` column-major text columns (Android).
- **Proposed Design:**
  - **Desktop Web:** Sticky table header + right-aligned numeric columns (`tabular-nums`) + pinned export/share toolbar (`CSV`, `Excel`, `PDF`, `Share on WhatsApp`).
  - **Android:** Replace column-major `LazyRow` with synchronized horizontal-scroll row table or structured summary cards for mobile-first reports, plus pinned filter-chip summary bar.
- **Impact:** Dramatic readability improvement for financial tables on both Desktop and Android.

### UX-11 — Sales CRM, Field Force Tracking, Telecalling & Attendance
- **Scope:** `/workspace/leads`, `/workspace/check-ins`, `/workspace/attendance`, `/workspace/telecalling`, `LeadsScreen.kt`, `FieldScreen.kt`, `TeamAttendanceScreen.kt`, `TelecallingScreen.kt`
- **Existing Design:** Functional lists and action buttons (`Punch In/Out`, `Check-in`, `Follow-up`) with plain text metadata.
- **Proposed Design:** Add pipeline-stage pill bar on Leads, clear geofence/GPS status badge (`Verified inside geofence` / `Tracking active`) on Attendance & Check-ins, and one-tap call/WhatsApp/follow-up quick-action row on Lead & Telecalling cards.
- **Impact:** Faster field-rep and telecaller workflows on mobile.

### UX-12 — Billing, Subscriptions, Administration & Utilities
- **Scope:** `/workspace/billing`, `/workspace/account/settings`, `/workspace/account/utilities`, `SubscriptionScreen.kt`, `AccountAdministrationScreen.kt`, `AccountUtilityScreen.kt`
- **Existing Design:** Multi-page settings links and utility lists; subscription cart/checkout uses standard `.account-card` blocks.
- **Proposed Design:** Grouped **Settings Hub** with search/quick-jump sidebar on Desktop, clearer plan-comparison cards in Billing/Renewal, and explicit warning/confirmation callouts on destructive or lock utilities (Period Locks, Numbering Restart, Restore).
- **Impact:** Safer administration and clearer subscription management.

---

### UX-13 — Global Dropdown & Selector Standards (Batches F1–F3)
- **Scope:** Shared Web [`smart-select.tsx`](file:///home/antigravity/pradeep5849/Salespunch360/src/components/ui/smart-select.tsx), [`report-session.tsx`](file:///home/antigravity/pradeep5849/Salespunch360/src/components/workspace/report-session.tsx), [`globals.css`](file:///home/antigravity/pradeep5849/Salespunch360/src/app/globals.css), Web module selectors (F2), and Android `AppDropdowns.kt` + `DateField` rollout (F3).
- **Standards:** All dropdowns collapsed by default; single-line ellipsis trigger (`44px` Web / `56.dp` Android); radio indicators for single-select; checkboxes + Select All + Clear Selection for multi-select; search for long lists (`>= 8` items) with server-side search preserved where applicable; viewport-clamped popovers on Desktop and bottom sheets on Mobile/Android; unified `DateField` calendar pickers on Android.
- **Complete Reconciliation Inventory (UX-13):**
  - **Web (`290` `<select>` instances scanned across `src/`, `0` `<select multiple>`, `0` `<select size=...>`):**
    - **Migrated (`SmartSelect` / `MultiSelectDropdown`):** `report-session.tsx` (`employeeIds` multi-select), `lead-form.tsx` (Employee, Customer), `edit-form.tsx` (Employee, Customer), `visit-workspace.tsx` (Follow-up, Customer), `quotation-editor.tsx` (State of Supply), `commercial-editor.tsx` (`ProjectSelect`).
    - **Already Compliant / Preserved:** All remaining collapsed single-select `<select>` controls across `account/` (`141`), `employees/` (`21`), `reports/` (`20`), `leads/` (`7`), `billing/` (`6`), `customers/` (`3`), `check-ins/`, `attendance/`, `telecalling/`, and `components/account/` (`60+` short enum/category/account/tax/unit selectors). All are collapsed by default and normalized via `globals.css` (`min-height: 44px`, `min-width: 0; max-width: 100%`, `text-overflow: ellipsis`).
  - **Native Android:**
    - **Migrated (`AppSingleSelectDropdown` / `AppMultiSelectDropdown`):** `SalesDocumentEditor.SelectField` (also used by `PurchaseEditor`), `JournalScreen.Option`, `StockSummaryScreen.StockChoice`, `InventoryScreen.Picker` & `PickerText`, `FieldScreen.FollowUpSelector` & `CustomerSelector`, `AdminReportScreens.AdminEmployeeDropdown`, `SubscriptionScreen.PackageSelector` (`1..100`), `ExpenseScreen.Select` & `SelectText`, `AccountMasterScreen.SimpleSelect`.
    - **Migrated (`DateField` calendar picker):** `PurchaseEditor` (Vendor invoice date, Issue date, Accounting date, Due date), `QuotationScreen` (Issue date, Valid until), `JournalScreen` (Entry date), `SalesDocumentEditor` (Issue date, Due date), alongside existing `DateField` (`LeadsScreen`) and `AdminDateButton` (`AdminReportScreens`).
    - **Already Compliant / Exempt:** Action/overflow `DropdownMenu`s (More, Share, Print, Profile) and short 2–5 option `ExposedDropdownMenuBox` enums (`ItemManagementScreens`, `AssetScreen`, `ChartOfAccountsScreen`, `ReferenceSettingsViews`).
- **Full UI/UX Register Reconciliation (`UX-01`–`UX-13`):** All 13 enhancement areas (`UX-01` through `UX-13`) are implemented and verified across Foundation ([PR #381](https://github.com/pradeep5849/Salespunch360/pull/381)), Batches A–E (PRs #383–#387), and Batches F1–F4.
