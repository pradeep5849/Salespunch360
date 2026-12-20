# Web Release Register

| Requirements | PR / Commit | CI | Merge | Hostinger Auto Deployment | Production Evidence | Rollback |
|---|---|---|---|---|---|---|
| PL-020 | #395 / `0b83dcb815c1004b5b818a68b2db96194d1e3d6a` | Passed | Merged | Deployed | Verified 2026-12-20: `/android` returns HTTP 307 to `https://play.google.com/store/apps/details?id=com.salespunch360.mobile`; `/sw.js` returns 200 (`sp360-shell-v1`); desktop popup suppressed in `src/app/pwa-install.tsx` | Revert #395 |
| PL-021, PL-022 | Pending (Batch 1 PR) | Pending | Pending | Pending | Pending | Revert Batch 1 PR |
