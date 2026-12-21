# SalesPunch360 | Approved post-launch implementation
Repository: pradeep5849/Salespunch360. Production: https://www.salespunch360.com. Android: com.salespunch360.mobile.

Implement, not just audit. Read UI-REFERENCES.html, UI-STANDARDS.md, POST-LAUNCH-REGISTER.md and original screenshots before coding. The HTML is illustrative, not production code. Web is the master for Android parity except approved redesigns on both platforms. First audit page-by-page and correct Android parity, then retest and implement outstanding requirements. Preserve all fields, routes, permissions, entitlement, accounting, inventory, GST, security and data. Use shared components globally. Continue through approved scope without repeated approval requests except destructive operations or unresolved design decisions. Preserve prior audit history.

## PL-001 Safe areas
Keep system status/navigation visible globally; dynamic insets, no immersive mode, no overlap of Edit/Delete or fixed Save bars. Test gesture/three-button navigation, keyboard, rotation, dialogs and resume.
## PL-002 Menus
Expandable headings with chevrons; existing Web orange headings and dark submenus are master. Preserve routes and permissions. Test independent expansion and navigation.
## PL-003 Selectors
Outlined fields with right arrow; anchored searchable dropdowns, not cycling or separate full-screen dialogs. Employee multi-select with mutually exclusive All Employees and Done; customer single-select. Item list opens only on field interaction, searchable saved items and Add Item; remove Showing Saved Items label. Apply globally; test tax, payment, state, item and report selectors.
## PL-004 Dates
Compact calendar single/range selection, month navigation, selected date, valid ranges, financial-year and timezone rules. Apply globally.
## PL-005 Transaction editor
Fixed header back/title/Credit-Cash/settings; invoice number/date side by side; firm selector; searchable customer with party balance, billing name; collapsible billed items with quantity, rate, discount, tax and totals; rectangular Add Items; charges, roundoff, total, received, balance; payment type and Add Payment Type, payment reference, state of supply; description/image, separate document, expandable shipping and saved terms; fixed Save & New/Save/more above system nav. Preserve all additional fields and calculations. Typed new party can be created atomically with transaction on Save, no forced separate form, authorization and retry idempotency. Verify item tax rate visible on Android like Web. Apply to applicable transaction editors. Test credit/cash, GST, attachments, stock and ledger posting.
## PL-006 Pricing
Welcome View Plans & Pricing opens actual pricing, audit other links.
## PL-007 Privacy
Fix unresponsive Privacy & Attribution Choices; open, save, persist and enforce consent, no bypass.
## PL-008 Cash & Bank
A bank-only list with balances, search, Add Bank and Deposit/Withdraw; B cash-only list with multiple existing named cash accounts and total; C individual cash history with balance/date/amount; D bank actions Bank to Cash, Cash to Bank, Bank to Bank, Adjust Bank Balance; E cash actions Cash to Bank, Bank to Cash, Cash to Cash, Adjust Cash Balance; F remove duplicate combined account and separate Transfers menu entries only. Reuse transfer logic. Menu Assets, Bank Accounts, Cash In-Hand, Cheques, Owner Capital, Profit Withdrawals, Loans. Internal transfers are not expenses or owner withdrawals. Four-icon 2x2 popup; original references show bottom sheet, final placement was not conclusively settled: use existing responsive popup convention or flag for approval if conflicting. Test balanced postings and account filtering.
## PL-009 Owner Capital and Profit Withdrawals
Unlimited owners, Invested Capital not Remaining Capital; separate capital addition/withdrawal and profit withdrawal screens. Monetary contribution to selected bank/cash; direct asset contribution owner/name/category/agreed value/date/description without artificial cash. Company-funded asset purchases do not reduce contributed capital. Profit withdrawals reduce equity, not operating expenses or contributed capital. Preserve owner edit, history and accounting. Owner loans not newly authorized. Test multiple partners, both contribution methods, withdrawals and balanced ledger.
## PL-010 through PL-015 (exact ID mapping to reconcile)
Six approved workstreams below; do not assign guessed IDs. Recover original mapping from project history/register if available; otherwise flag mapping only, not implementation scope.
- Company-wide assets: distinguish furniture/equipment assets from ordinary startup transport expense; preserve funding and ledger; no duplicate entries.
- Opening balances: existing company with e.g. three partners and INR 30 lakh historical capital; opening assets/liabilities/equity/cash without duplicate historical movements; balanced entries and opening date controls.
- Advanced accounting: Journals, Chart of Accounts, Audit History backend, not ordinary user-facing menus; accounting reports only authorized admin in Settings; Financial Years unchanged, Profit & Loss remains Reports; preserve audit and accounting controls.
- Cheques: Open/Closed/All, received/issued, deposit/transfer, date and destination bank, empty state; verify existing logic and correct clearance accounting.
- More Transactions: enable authorized on/off checkboxes in General Settings; persist, enforce availability without deleting history.
- Dashboard: compact receivables/payables, monthly sales line trend, expenses, most-used reports, separate cash and bank-wise balances, stock value/items/low stock, open cheques received/paid, expense categories, loans. Actual data and permissions, no mock values in production.
## PL-016 GPS report freeze
Android result renders then freezes (Sridhara, 18 Dec 2026, 61.53 km, 355 accepted points, 2 visits). Investigate map, main thread, memory, rerenders and route processing. Test repeated and large reports, scrolling, filters, map and navigation; preserve accuracy; verify Web.
## PL-017 Telecaller attendance
Active Dungi missing while Sridhara and Sushmitha visible. Include active telecallers, working status, start/end times and reports. Verify office attendance/geofence, role and seat rules on both platforms.
## PL-018 Leads
After parity audit verify Create Lead, Assign & Create Lead, assigned employee visibility, authorized delete with confirmation, retry duplicate prevention. Web creation works; do not duplicate existing implementation. Employee selector covered by PL-003.
## PL-019 Sale posting
Web works, Android fails. Trace submission/auth/API/persistence, credit/cash, inventory, accounting, success/error; verify actual records and edit/delete/cancel as applicable. No false success.
## PL-020 Download popup
PR #395 merged at 0b83dcb815c1004b5b818a68b2db96194d1e3d6a; production verification pending. Android browser Google Play, iOS Safari existing Add to Home Screen, desktop no popup, installed app/PWA no popup, dismissible. Reuse admin URL and /android redirect; preserve PWA service worker, homepage badge/QR/footer. URL https://play.google.com/store/apps/details?id=com.salespunch360.mobile. Verify deployment; no redundant implementation.
## PL-021 Firebase SMS
Locate exact custom restrictions introduced in prior commits, verify Firebase project from repository configuration. Remove redundant application-imposed SMS/OTP quotas, resend limits, per-number/daily limits and blocking conditions for Firebase phone auth on Web/Android. Firebase controls quota, abuse prevention, regional policies, app verification and billing. Preserve OTP verification, Play Integrity/reCAPTCHA, session/auth/tenant security, accidental duplicate-submit protection and unrelated transactional SMS controls. Do not remove independent security protections blindly; distinguish custom SMS limits from authentication security. No Firebase billing/regional changes without approval. Show Firebase rejection/throttling errors; test login, registration, verification and resend using test numbers/mocks, no unnecessary real SMS.

## Execution and release
Reconcile register; verify PL020; parity audit; shared UI; transactions; cash/capital; assets/opening/cheques/settings/dashboard; GPS/attendance/leads/sale; SMS; regression and release. Branch/PR, green CI only, Hostinger auto deploy, verify live, no manual deploy or destructive reset. Safe migrations and rollback. Prepare incremented signed Android AAB and internal/physical device tests; no Play Store publication without approval. Maintain linked master, Android and Web trackers. Final report includes every ID, before/after screenshots, tests, PR/commit, release and blockers. Do not mark complete without evidence.
