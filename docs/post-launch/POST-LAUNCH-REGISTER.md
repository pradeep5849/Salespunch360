# Master Post-Launch Requirement Register (PL-001 to PL-022)

Repository: `pradeep5849/Salespunch360` · Production: `https://www.salespunch360.com` · Android: `com.salespunch360.mobile`

Total approved post-launch requirements: **22**.

| ID | Scope | Status | PR / Commit | Test Evidence | Production |
|---|---|---|---|---|---|
| PL-001 | Safe areas (Android dynamic insets, fixed action bars above nav bar) | In progress (Batch 2) | Pending | Pending | Pending |
| PL-002 | Expandable menus (orange headings, chevrons, Web–Android parity) | In progress (Batch 2) | Pending | Pending | Pending |
| PL-003 | Standard selectors (anchored searchable dropdowns, employee multi-select) | In progress (Batch 2) | Pending | Pending | Pending |
| PL-004 | Compact calendar date pickers (single & range) | In progress (Batch 2) | Pending | Pending | Pending |
| PL-005 | Transaction editor parity (Sale & applicable editors) | Pending (Batch 4) | — | — | Pending |
| PL-006 | Welcome "View Plans & Pricing" link opens `/pricing` | Implemented (Batch 1) | Pending PR | Pending CI | Pending |
| PL-007 | "Privacy & Attribution Choices" dialog & consent persistence | Implemented (Batch 1) | Pending PR | Pending CI | Pending |
| PL-008 | Cash & Bank separate lists, actions, duplicate menu removal | Pending (Batch 5) | — | — | Pending |
| PL-009 | Owner Capital (Invested Capital) & Profit Withdrawals | Pending (Batch 5) | — | — | Pending |
| PL-010 | Original ID mapping pending — one of six workstreams below* | Pending (Batch 5) | — | — | Pending |
| PL-011 | Original ID mapping pending — one of six workstreams below* | Pending (Batch 5) | — | — | Pending |
| PL-012 | Original ID mapping pending — one of six workstreams below* | Pending (Batch 5) | — | — | Pending |
| PL-013 | Original ID mapping pending — one of six workstreams below* | Pending (Batch 5) | — | — | Pending |
| PL-014 | Original ID mapping pending — one of six workstreams below* | Pending (Batch 5) | — | — | Pending |
| PL-015 | Original ID mapping pending — one of six workstreams below* | Pending (Batch 5) | — | — | Pending |
| PL-016 | GPS report freeze (Android `NativeMap` / `GpsRouteMap`) | In progress (Batch 3) | Pending | Pending | Pending |
| PL-017 | Telecaller attendance visibility (Web & Android) | In progress (Batch 3) | Pending | Pending | Pending |
| PL-018 | Leads parity (Create, Assign, visible assignee, delete confirm, idempotency) | In progress (Batch 3) | Pending | Pending | Pending |
| PL-019 | Android sale posting error mapping, `moneyAccountId`, read fallback | In progress (Batch 3) | Pending | Pending | Pending |
| PL-020 | Mobile-only app download popup (Play Store / iOS Add to Home Screen) | Verified live | #395 / `0b83dcb` | `/android` → 307 Play Store; `/sw.js` 200; desktop suppressed in `pwa-install.tsx` | Verified |
| PL-021 | Remove custom Firebase SMS/OTP quotas & hourly caps (Firebase manages) | Implemented (Batch 1) | Pending PR | Pending CI | Pending |
| PL-022 | Restore all three registration editions (`SALESPUNCH360`, `_ACCOUNT`, `_PLUS`) | Implemented (Batch 1) | Pending PR | Pending CI | Pending |

\* **PL-010–PL-015 Reconciliation Note:** No individual numeric mapping exists in repository docs or git history prior to this package. The six approved workstreams tracked under PL-010–PL-015 are:
1. Company-wide assets (furniture/equipment vs startup transport expense).
2. Opening balances (assets/liabilities/equity/cash, opening date, balanced check).
3. Advanced accounting (Journals, Chart of Accounts, Audit History backend/admin Settings only; Financial Years unchanged; P&L in Reports).
4. Cheques (Open/Closed/All, received/issued, deposit/transfer, destination bank, clearance accounting).
5. More Transactions (General Settings on/off checkboxes, persisted and enforced).
6. Dashboard (compact receivables/payables, monthly sales line trend, expenses, most-used reports, separate cash & bank-wise balances, stock value/items/low stock, open cheques, expense categories, loans).
