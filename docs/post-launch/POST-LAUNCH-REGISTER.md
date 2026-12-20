# Master Post-Launch Requirement Register (PL-001 to PL-022)

Repository: `pradeep5849/Salespunch360` · Production: `https://www.salespunch360.com` · Android: `com.salespunch360.mobile`

Total approved post-launch requirements: **22**.

| ID | Scope | Status | PR / Commit | Test Evidence | Production |
|---|---|---|---|---|---|
| PL-001 | Safe areas (Android dynamic insets, fixed action bars above nav bar) | Merged (Android release pending) | #398 / `1d8ee31` | All 6/6 CI checks passed incl. `android` | Pending Android v0.9.1 (code 5) |
| PL-002 | Expandable menus (orange headings `#E96912`, Material chevrons) | Merged (Android release pending) | #398 / `1d8ee31` | All 6/6 CI checks passed incl. `android` | Pending Android v0.9.1 (code 5) |
| PL-003 | Standard selectors (anchored searchable dropdowns, employee multi-select) | Partial / follow-up | — | Existing `SmartSelect` & `AppDropdowns` retained; `ReportEmployeePicker` & `LeadsScreen` raw pickers and Web `"Showing Saved Items"` test-locked label remain | Pending |
| PL-004 | Compact calendar date pickers (single & range) | Partial / follow-up | — | Existing M3 `DateField` and Web `<input type="date">` remain | Pending |
| PL-005 | Transaction editor parity (Sale & applicable editors) | Partial / follow-up | — | Follow-up needed: Android firm selector, party balance display, inline GST%/discount in Add Items, Round Off & Balance Due, UPI/CARD + Add Payment Type, separate image/doc pickers, atomic new-party on Save | Pending |
| PL-006 | Welcome "View Plans & Pricing" link opens `/pricing` | Merged (Android release pending) | #397 / `af47692` | All 6/6 CI checks + `native-rendering` passed; `/pricing` returns HTTP 200 | Pending Android v0.9.1 (code 5) |
| PL-007 | "Privacy & Attribution Choices" `AlertDialog` & consent uncheck fix | Merged (Android release pending) | #397 / `af47692` | All 6/6 CI checks + `native-rendering` passed | Pending Android v0.9.1 (code 5) |
| PL-008 | Cash & Bank (`CASH_TO_CASH`, duplicate menu removal, split capital/drawings) | Merged (partial; 2×2 popup & search follow-up) | #399 / `97de756` | All 6/6 CI checks passed | Auto-deploy via Hostinger |
| PL-009 | Owner Capital (`Invested Capital` label; direct non-cash asset contribution follow-up) | Merged (partial; direct asset contribution follow-up) | #399 / `97de756` | All 6/6 CI checks passed | Auto-deploy via Hostinger |
| PL-010 | Original ID mapping pending — one of six workstreams below* | Partial (menu cleanup merged) | #399 / `97de756` | All 6/6 CI checks passed | Auto-deploy via Hostinger |
| PL-011 | Original ID mapping pending — one of six workstreams below* | Partial (menu cleanup merged) | #399 / `97de756` | All 6/6 CI checks passed | Auto-deploy via Hostinger |
| PL-012 | Original ID mapping pending — one of six workstreams below* | Partial (menu cleanup merged) | #399 / `97de756` | All 6/6 CI checks passed | Auto-deploy via Hostinger |
| PL-013 | Original ID mapping pending — one of six workstreams below* | Partial (menu cleanup merged) | #399 / `97de756` | All 6/6 CI checks passed | Auto-deploy via Hostinger |
| PL-014 | Original ID mapping pending — one of six workstreams below* | Partial (menu cleanup merged) | #399 / `97de756` | All 6/6 CI checks passed | Auto-deploy via Hostinger |
| PL-015 | Original ID mapping pending — one of six workstreams below* | Partial (menu cleanup merged) | #399 / `97de756` | All 6/6 CI checks passed | Auto-deploy via Hostinger |
| PL-016 | GPS report freeze (memoized JSON, keyed item, deferred `zoomToBoundingBox`) | Merged (physical-device verification pending) | #398 / `1d8ee31` | All 6/6 CI checks passed incl. `android` | Pending Android v0.9.1 (code 5) |
| PL-017 | Telecaller attendance visibility (mobile API parity + Web `Telecaller` label) | Merged | #398 / `1d8ee31` | All 6/6 CI checks passed | Auto-deploy via Hostinger |
| PL-018 | Leads parity (Create, Assign, visible assignee, delete confirm, idempotency) | Audited; existing flows verified in code | — | Delete confirm & assignee display present; retry key stability on modified inputs noted for follow-up | Pending E2E |
| PL-019 | Android sale posting error mapping (`commercialActionFailure`), read fallback, Android error text | Merged (`moneyAccountId` payload field follow-up) | #398 / `1d8ee31` | All 6/6 CI checks passed | Auto-deploy via Hostinger |
| PL-020 | Mobile-only app download popup (Play Store / iOS Add to Home Screen) | Verified live | #395 / `0b83dcb` | `/android` → HTTP 307 Play Store; `/sw.js` 200; desktop suppressed in `pwa-install.tsx` | Verified live |
| PL-021 | Remove custom Firebase SMS/OTP quotas & hourly caps (Firebase manages) | Merged | #397 / `af47692` | `reserve/route.test.ts` (5/5) + all 6/6 CI checks passed | Auto-deploy via Hostinger |
| PL-022 | Restore all three registration editions (`SALESPUNCH360`, `_ACCOUNT`, `_PLUS`) | Verified live on Web; Android release pending | #397 / `af47692` | `register/route.test.ts` (7/7) + all 6/6 CI checks + `native-rendering` passed | Verified live on `/register` |

\* **PL-010–PL-015 Reconciliation Note:** No individual numeric mapping exists in repository docs or git history prior to the Codex package. The six approved workstreams are:
1. Company-wide assets (furniture/equipment vs startup transport expense).
2. Opening balances (guided company-wide opening balance setup with balanced check).
3. Advanced accounting (Journals, Chart of Accounts, Audit History removed from ordinary menus in #399; Accounting Reports linked in Settings; Financial Years unchanged; P&L in Reports).
4. Cheques (Open/Closed/All, received/issued, deposit/transfer, empty state — existing clearance flow verified).
5. More Transactions (General Settings persistent on/off checkboxes — currently only Fixed Assets editable).
6. Dashboard (always-visible compact receivables/payables, monthly sales line trend, most-used reports, bank-wise & cash-wise balances, open cheques, loans).
