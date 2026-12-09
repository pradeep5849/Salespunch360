# Comprehensive local audit verification checkpoint

27 November 2026. Audit only at application revision `7ae78254574f101073e9bd0fb32cf71d53a5c30e`. **The full application audit is not complete.** This checkpoint expands local verification and records the remaining gates instead of converting source/test presence into acceptance.

## Executed checks

| Check | Actual result |
| --- | --- |
| Broad existing Vitest suite | 725 result files;4,346 passed,3 failed,525 skipped |
| Guarded real PostgreSQL subset | 26 passed,0 failed/skipped across stock retry, units, tax settings and allocated payment |
| Local schema setup | All169 migration SQL files applied in order to a new localhost-only PostgreSQL16 fixture; no production connection or Prisma production migration history verification |
| Prisma schema validation | Passed after configuring synthetic local DATABASE_URL/DIRECT_URL; initial missing-DIRECT_URL output retained |
| ESLint | Passed with max-warnings0 |
| TypeScript | Passed with4096MiB Node heap; initial default-heap OOM retained as an environment/resource result, not a code diagnostic |
| Cleanup fixture diagnostic |52 cases passed in a temporary copy with one missing mocked API added to each transaction fixture; original failing suite unchanged |
| Fresh npm advisory lookup | Not executed: automatic approval review rejected external dependency-metadata export |
| Android build/JVM/device | Not rerun: no local Android SDK; historical CI evidence remains revision-specific |
| Browser/release/deployment acceptance | Not executed in this checkpoint |

The26 SQL cases were all skipped in the broad run. Matching their exact files shows a combined case disposition of4,372 passed,3 failed and499 still gated, out of the same4,874 discovered cases. This is a combination of separate environments/runs, **not one green full run**. The52 diagnostic cases overlap the original cleanup file and must not be added as new independent product coverage.

## New finding: TST326-F01

Low severity, open. Three broad-run failures come from transaction mocks in `tenant-cleanup-database.test.ts` that lack `$executeRawUnsafe`, now used by the cleanup implementation's deferred-constraint stage. The code has the method on real Prisma transactions; the mock fails before the assertions reach their intended lead cleanup/rollback stages.

A diagnostic copy adding that mock method passed all52 cases. This confirms a test-fixture defect; it does **not** prove real tenant deletion succeeds, preserves everything intended, or is safe to execute. No tenant purge was run. The original test and application code remain unchanged because current scope is audit only. Separately authorized correction must update the permanent test and rerun the original broad suite before claiming green status.

This brings the newer A202+ follow-up scope to17 open findings. It is not the entire application's historical defect count. Prior16 findings remain open and unimplemented by this audit.

## Real database boundaries

The owned `full-audit-local-ci` PostgreSQL container listened only on127.0.0.1:55435 with a synthetic *_ci database. Test env guards reject nonlocal/nonfixture URLs. Existing producers exercised stock replay/transfer, unit snapshots, settings/catalog concurrency, allocations and financial constraints with generated fixture companies and data. All26 cases passed; no failures/skips in this subset.

The container was removed after completion to reclaim local disk. Migration SQL was executed directly in filename order: this is not production deployment, native `_prisma_migrations` checksum acceptance, a disaster-recovery rehearsal, or acceptance of all169 migrations on every historical starting schema.

## Coverage reconciliation

[Per-test-file results](test-file-results.json) preserve broad-run and optional database-subset outcomes.303 original TST IDs match exact executed source paths and are updated with bounded execution status. Original Android tests and unmatched/wrapped PDF paths are not declared run. All4,567 original IDs remain retained.

Selected configuration records cover local scripts, CI declarations, Prisma build/migration gates, Android manifest/release source, Next security headers and test/build configuration. Release Android source uses HTTPS and disables cleartext; backup rules and provider declarations were inspected. No signed APK, OS behavior, branch protection, workflow dispatch, CI secret state or deployment was verified. Existing configuration text is not evidence that a scheduled workflow/hosted process is active.

## Why “complete all” cannot yet be signed off

1. The original broad suite still fails three permanent tests; the diagnostic is not a fix.
2.499 gated cases remain unexecuted after the selected SQL subset. Their environment/fixture requirements and any destructive local-recovery scopes must be reviewed individually; no production URL may be supplied to make them pass.
3. The full item-level audit is incomplete: remaining native/component/conditional UI/navigation/API/action/service/setting/database evidence still needs reconciliation at meaningful function/interaction level. Aggregate test success cannot complete these rows automatically.
4. Browser/mobile web and installed Android acceptance, offline/reconnect/permission lifecycle and real notification delivery remain pending.
5. Live Hostinger runtime, schedules, current deployed revision, live financial reconciliation and release acceptance were not checked or changed. Historical successful records remain historical.
6. Live dependency advisory verification is blocked by automatic approval review because npm audit exports dependency metadata to the registry. It was not bypassed via another command/tool. No vulnerability-free claim is made.

Current workspace has limited free disk and no Android SDK; no production build/browser server/SDK download was attempted to manufacture release evidence. No user reference image was needed for these backend/local checks. No app/UI implementation, PR, merge, hosting/secret change or real-company mutation occurred.

Full/initial/diagnostic output and source hashes are retained alongside this checkpoint. Passing probes can confirm open defects; they do not close findings.

## Owner-approved advisory follow-up

After explicit owner approval of the dependency metadata transfer, the [fresh npm lookup](../dependency-advisory-followup/README.md) completed successfully and reported zero vulnerabilities on27November2026. This supersedes the blocked advisory disposition above only. Other audit gaps and the original broad-suite failures remain open; no dependencies or application code changed.
