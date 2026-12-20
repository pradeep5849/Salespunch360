# Android Release Register

| Version name / code | Requirements | Signed APK & AAB | Internal / Device Tests | Submission / Review | Rollout | Notes | Production Evidence |
|---|---|---|---|---|---|---|---|
| `0.9.0` / `4` | Pre-post-launch baseline (API 36, Google Ads attribution) | Prior signed release | 11 physical-device items deferred | Prior Play baseline | — | Do not disturb prior review | Baseline |
| `0.9.1` / `5` | PL-001, PL-002, PL-003 (`ReportEmployeePicker`), PL-005 (Sale editor parity), PL-006, PL-007, PL-008 (`CASH_TO_CASH`), PL-016 (GPS freeze fix), PL-019 (error mapping + `moneyAccountId`), PL-022 (3 editions) | Building via `android-play-store-release.yml` after merge | Pending physical-device testing (esp. PL-016 GPS route map, PL-001 nav bars, PL-007 Privacy dialog, PL-019 bank/UPI sale receipt) | **Approval required before Play upload** | Pending | No Play Store publication performed | Pending |

> Note: Separate branch `perf/android-memory-optimisation` was verified to have **zero merge conflicts** with `main` (`8494fd8`) and remains unmerged pending final decision.
