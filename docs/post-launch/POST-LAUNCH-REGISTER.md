# Master Post-Launch Requirement Register (PL-001 to PL-022)

Repository: `pradeep5849/Salespunch360` · Production: `https://www.salespunch360.com` · Android: `com.salespunch360.mobile`

Total approved post-launch requirements: **22**. Main baseline: `f0dbfcd` (PRs #395, #397, #398, #399, #400, #401, #402, #403, #407, #408).

| ID | Scope | Status | PR / Commit | Test Evidence | Production |
|---|---|---|---|---|---|
| PL-001 | Safe areas (dynamic `.navigationBarsPadding()` + `.imePadding()` on 6 fixed bottom bars) | Merged (awaiting Android v0.9.2 device check) | #398 / `1d8ee31` | All 6/6 CI checks passed incl. `android` | Pending Android v0.9.2 (code 6) |
| PL-002 | Expandable menus (orange `#E96912` headings, Material chevrons) | Merged (awaiting Android v0.9.2 device check) | #398 / `1d8ee31` | All 6/6 CI checks passed incl. `android` | Pending Android v0.9.2 (code 6) |
| PL-003 | Standard selectors (`ReportEmployeePicker` → `AppMultiSelectDropdown`; `"Showing Saved Parties"` & Web `"Showing Saved Items"` removed; `LeadsScreen` 3 pickers migrated to `AppSingleSelectDropdown`) | Merged (awaiting Android v0.9.2 device check) | #401 / `43df0b4`, #408 / `6cdbe91` | `sale-invoice-vyapar.test.ts` (3/3) + all 6/6 CI checks passed | Auto-deploy / v0.9.2 (code 6) |
| PL-004 | Compact calendar date pickers (`DateField` `showModeToggle = true` enabled) | Merged (date range UX parity follow-up optional) | #408 / `6cdbe91` | All 6/6 CI checks passed incl. `android` | Pending Android v0.9.2 (code 6) |
| PL-005 | Transaction editor parity (Firm Name, Round Off, `UPI`/`CARD` + Add Payment Type, live Balance Due, GST% in Add Items) | Merged (partial; atomic new-party on Save & separate image/doc pickers follow-up) | #401 / `43df0b4`, #408 / `6cdbe91` | All 6/6 CI checks passed incl. `android` | Pending Android v0.9.2 (code 6) |
| PL-006 | Welcome "View Plans & Pricing" link opens `/pricing` | Merged (awaiting Android v0.9.2 device check) | #397 / `af47692` | All 6/6 CI checks + `native-rendering`; `/pricing` HTTP 200 | Pending Android v0.9.2 (code 6) |
| PL-007 | "Privacy & Attribution Choices" `AlertDialog` & consent uncheck fix | Merged (awaiting Android v0.9.2 device check) | #397 / `af47692` | All 6/6 CI checks + `native-rendering` passed | Pending Android v0.9.2 (code 6) |
| PL-008 | Cash & Bank (`CASH_TO_CASH`, duplicate menus removed, split Owner Capital / Profit Withdrawals, searchable directory + 2×2 Deposit/Withdraw popup) | Merged (Web live auto-deploy; Android v0.9.2 pending) | #399 / `97de756`, #402 / `8494fd8` | `money-transfer-modes.test.ts` (2/2) + all 6/6 CI checks passed | Auto-deploy via Hostinger |
| PL-009 | Owner Capital (`Invested Capital` label; direct non-cash asset contribution follow-up) | Merged (partial; direct non-cash asset contribution follow-up) | #399 / `97de756` | All 6/6 CI checks passed | Auto-deploy via Hostinger |
| PL-010 | Original ID mapping pending — one of six workstreams below* | Partial (menu cleanup + Dashboard cards merged) | #399 / `97de756`, #402 / `8494fd8` | `dashboard/page.test.tsx` (6/6) + all 6/6 CI checks passed | Auto-deploy via Hostinger |
| PL-011 | Original ID mapping pending — one of six workstreams below* | Partial (menu cleanup + Dashboard cards merged) | #399 / `97de756`, #402 / `8494fd8` | All 6/6 CI checks passed | Auto-deploy via Hostinger |
| PL-012 | Original ID mapping pending — one of six workstreams below* | Partial (menu cleanup + Dashboard cards merged) | #399 / `97de756`, #402 / `8494fd8` | All 6/6 CI checks passed | Auto-deploy via Hostinger |
| PL-013 | Original ID mapping pending — one of six workstreams below* | Partial (menu cleanup + Dashboard cards merged) | #399 / `97de756`, #402 / `8494fd8` | All 6/6 CI checks passed | Auto-deploy via Hostinger |
| PL-014 | Original ID mapping pending — one of six workstreams below* | Partial (menu cleanup + Dashboard cards merged) | #399 / `97de756`, #402 / `8494fd8` | All 6/6 CI checks passed | Auto-deploy via Hostinger |
| PL-015 | Original ID mapping pending — one of six workstreams below* | Partial (menu cleanup + Dashboard cards merged) | #399 / `97de756`, #402 / `8494fd8` | All 6/6 CI checks passed | Auto-deploy via Hostinger |
| PL-016 | GPS report freeze (memoized JSON, keyed item, deferred non-animated `zoomToBoundingBox`) | Merged; emulator hang resolved (`nativeMapAndLargeInventoryComposeMemory` passed in #407) | #398 / `1d8ee31`, #407 / `f0dbfcd` | All 7/7 CI checks passed incl. `native-rendering` | Pending Android v0.9.2 (code 6) |
| PL-017 | Telecaller attendance visibility (mobile API parity + Web `Telecaller` label) | Merged | #398 / `1d8ee31` | All 6/6 CI checks passed | Auto-deploy via Hostinger |
| PL-018 | Leads parity (Create, Assign, visible assignee, delete confirm, stable `creationRequestKey` in `FollowUpDialog`) | Merged (E2E device check pending) | #408 / `6cdbe91` | `leads/deletion.test.ts` (3/3); all 6/6 CI checks passed | Pending E2E |
| PL-019 | Android sale posting error mapping (`commercialActionFailure`), read fallback, error text, `moneyAccountId` forwarded | Merged | #398 / `1d8ee31`, #401 / `43df0b4` | All 6/6 CI checks passed incl. `android` | Auto-deploy / v0.9.2 (code 6) |
| PL-020 | Mobile-only app download popup (Play Store / iOS Add to Home Screen) | Verified live | #395 / `0b83dcb` | `/android` → HTTP 307 Play Store; `/sw.js` 200; desktop suppressed | Verified live |
| PL-021 | Remove custom Firebase SMS/OTP quotas & hourly caps (Firebase manages) | Merged | #397 / `af47692` | `reserve/route.test.ts` (5/5), `phone-otp-policy.test.ts` (5/5), all 6/6 CI checks passed | Auto-deploy via Hostinger |
| PL-022 | Restore all three registration editions (`SALESPUNCH360`, `_ACCOUNT`, `_PLUS`) | Verified live on Web; Android v0.9.2 pending | #397 / `af47692` | `register/route.test.ts` (7/7), all 6/6 CI checks + `native-rendering` passed | Verified live on `/register` |

\* **PL-010–PL-015 Reconciliation Note:** No individual numeric mapping exists in repository docs or git history prior to the Codex package. The six approved workstreams are:
1. Company-wide assets (furniture/equipment vs startup transport expense).
2. Opening balances (guided company-wide opening balance setup with balanced check — follow-up).
3. Advanced accounting (`Journals`, `Chart of Accounts`, `Audit History` removed from ordinary menus in #399; `Accounting Reports` added in Settings; Financial Years unchanged; P&L in Reports).
4. Cheques (Open/Closed/All, received/issued, deposit/transfer, empty state — existing clearance flow verified).
5. More Transactions (General Settings persistent on/off checkboxes — currently only Fixed Assets editable; follow-up).
6. Dashboard (always-visible compact Receivables & Payables, direct Cash/Bank links, Most-Used Reports shortcuts merged in #402; line chart & open cheques/loans widgets follow-up).
