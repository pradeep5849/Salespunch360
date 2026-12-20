# Android Release Register

Current baseline prior to post-launch PRs: `versionName="0.9.0"`, `versionCode=4`, `applicationId="com.salespunch360.mobile"`, `targetSdk=36`.

| Version name / code | Requirements | Signed AAB | Internal / Device Tests | Submission / Review | Rollout | Notes | Production Evidence |
|---|---|---|---|---|---|---|---|
| `0.9.0` / `4` | Pre-post-launch baseline (API 36, Google Ads attribution) | Prior signed release | 11 physical-device items deferred | Prior Play baseline | — | Do not disturb current review | Baseline |
| `0.9.1` / `5` (next) | PL-001, PL-002, PL-006, PL-007, PL-008 (`CASH_TO_CASH`), PL-016, PL-019 (error surfacing), PL-022 (3 editions) — all merged on `main` at `1d8ee31` | Pending version bump & signing | Pending physical device checks (esp. PL-016 GPS route map, PL-001 nav bars, PL-007 dialog) | **Approval required before Play upload** | Pending | Follow-up PRs remain for PL-003/004/005 deeper parity & PL-019 `moneyAccountId` | Pending |

> Note: Separate branch `perf/android-memory-optimisation` (Coil trim, sampled bitmap decoding, 30-min `TrackingService` soak pass) remains unmerged pending final decision.
