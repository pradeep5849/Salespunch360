# Web Release Register

| Requirements | PR / Commit | CI | Merge | Hostinger Auto Deployment | Production Evidence | Rollback |
|---|---|---|---|---|---|---|
| PL-020 | #395 / `0b83dcb815c1004b5b818a68b2db96194d1e3d6a` | Passed | Merged | Deployed | Verified 2026-12-20: `/android` HTTP 307 → Play Store; `/sw.js` 200 (`sp360-shell-v1`); desktop popup suppressed | Revert #395 |
| PL-021, PL-022 | #397 / `af47692f6d7158bb11e7f2b6345a9b18ab433126` | All 6/6 passed + `native-rendering` | Merged | Deployed | Verified 2026-12-20: `https://www.salespunch360.com/register` renders all 3 editions; `/pricing` HTTP 200 | Revert #397 |
| PL-008, PL-009, PL-010–015 (menu/capital) | #399 / `97de7562594347da3be055b57db7ce1458993062` | All 6/6 passed | Merged | Auto-deployed | Merged on `main` | Revert #399 |
| PL-017, PL-019 (backend) | #398 / `1d8ee3140bb751e83104b9df9444d2a5c29b9953` | All 6/6 passed | Merged | Auto-deployed | Merged on `main` | Revert #398 |
| PL-008 (search + 2×2 popup), PL-010–015 (Dashboard cards) | #402 / `8494fd8` | All 6/6 passed | Merged | Auto-deployed | `dashboard/page.test.tsx` (6/6) passed | Revert #402 |
| PL-003 (`"Showing Saved Items"` removed) | #408 / `6cdbe91` | All 6/6 passed | Merged | Auto-deployed | `sale-invoice-vyapar.test.ts` (3/3) passed | Revert #408 |
| PL-005 (atomic inline `newParty`, split Image/Document pickers) | #410 / `faf421c` | All 6/6 passed | Merged | Auto-deploy triggered | `sale-submit.test.ts` (4/4), `sale-invoice-vyapar.test.ts` (3/3) | Revert #410 |
| PL-009 (direct non-cash owner asset contribution) | #412 / `4887d73` | All 6/6 passed | Merged | Auto-deploy triggered | `owner-asset-contribution.test.ts` (3/3) | Revert #412 |
| PL-010–015 (More Transactions toggles, SVG sales trend, Cheques/Loans cards) | #411 / `fd2775f` | All 6/6 passed | Merged | Auto-deploy triggered | `dashboard/page.test.tsx` (6/6) | Revert #411 |
| Live-screenshot visual & WCAG contrast fixes (`.ux-select-trigger`, `a.account-primary`, Bank/Cash stray dot, Attendance refresh, Sale Editor polish) | #415 / `8bf6479` | All 6/6 passed | Merged | Auto-deploy triggered | Verified visually on live captures | Revert #415 |
| PL-010–015 (`Other Income` toggle & `Print Amount on Challan` preference in `transactionDefaults`, honored in HTML/PDF + shared Android PDF) | #422 / `2b196d9` | All 6/6 passed | Merged | Auto-deploy triggered | `print-challan-amount.test.ts` (4/4), `y04-print-coverage.test.ts` (52/52) | Revert #422 |
| PL-010–015 (Delivery Challan Return workflow, 3 additive Prisma enum values, `ChallanReturnPanel`, inbound `inventory-policy`, return receipt print/PDF) | #424 / `c3fe34f` | `web`, `migration`, `android`, `native-rendering`, Lighthouse passed; `analytics` desktop 16/16 passed (7 mobile-chromium hit pre-existing PL-020 `pwa-install` overlap) | Merged | Auto-deploy triggered | `challan-return.test.ts` (5/5), `inventory-policy.test.ts` (7/7), `stock-detail.test.ts` (13/13), `print-challan-amount.test.ts` (4/4) | Revert #424 (additive enums are safe to leave in Postgres) |
