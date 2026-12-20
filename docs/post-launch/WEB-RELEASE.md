# Web Release Register

| Requirements | PR / Commit | CI | Merge | Hostinger Auto Deployment | Production Evidence | Rollback |
|---|---|---|---|---|---|---|
| PL-020 | #395 / `0b83dcb815c1004b5b818a68b2db96194d1e3d6a` | Passed | Merged | Deployed | Verified 2026-12-20: `/android` HTTP 307 → Play Store; `/sw.js` 200 (`sp360-shell-v1`); desktop popup suppressed | Revert #395 |
| PL-021, PL-022 | #397 / `af47692f6d7158bb11e7f2b6345a9b18ab433126` | All 6/6 passed + `native-rendering` | Merged | Deployed | Verified 2026-12-20: `https://www.salespunch360.com/register` renders all 3 editions (`Field Sales & CRM`, `SalesPunch360 Account`, `SalesPunch360 Plus`); `/pricing` HTTP 200 | Revert #397 |
| PL-008, PL-009, PL-010–015 (menu/capital slice) | #399 / `97de7562594347da3be055b57db7ce1458993062` | All 6/6 passed | Merged | Auto-deploy triggered | Pending post-deploy UI check | Revert #399 |
| PL-017, PL-019 (backend) | #398 / `1d8ee3140bb751e83104b9df9444d2a5c29b9953` | All 6/6 passed | Merged | Auto-deploy triggered | Pending post-deploy API check | Revert #398 |
