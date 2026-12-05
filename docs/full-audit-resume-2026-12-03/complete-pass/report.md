# Full application audit — consolidated 3 December 2026 pass

**Mode: audit only. Application source, existing tests, UI, permissions, payment configuration and production data were not changed. No PR, merge, deployment, real payment, SMS, Google Ads campaign or production notification was initiated.**

Source: `pradeep5849/Salespunch360` main `65aa22cd3d80fc498cc4a15643700986240c1ebc`. Evidence is stored on the pre-existing audit evidence checkout, separately from this clean detached application source. User-facing date is India time; raw tool and CI timestamps retain UTC.

## What this pass establishes

The original PDF's **4,567 overlapping inventory IDs** are accounted for: 4,555 have current source anchors and 12 source-path rows were deliberately retired with the Cashfree-only transition (PR253), with replacement code reviewed. The robots metadata routes were traced to their verified replacement. Source reconciliation is not proof of behavior acceptance.

The original register has 242 Web inventory entries, 273 native composables/supporting surfaces, 130 API routes, 141 actions, 234 services, 496 setting candidates, 53 permissions, 35 module entries and other overlapping records. These are not 4,567 distinct end-user workflows. Compared with the last source register, current main has **194 Web page files, 236 API route files and 178 SQL migrations**; eight page files and 23 route files were added. The delta register includes them; they were not silently omitted because the PDF is older.

All **358 original test-file entries** resolve: 346 JavaScript/SQL paths have current local execution; eight native unit-test paths have exact-commit Android CI job evidence (no per-file current JUnit retrieved); four browser files are included in the browser sweep. Historical individual acceptance labels are preserved rather than bulk-upgraded.

## Automated verification results

| Check | Result | Evidence / limit |
|---|---|---|
| Initial full Vitest run | 4,591 passed, 72 failed, 534 gated/skipped | `complete-vitest.json`; sandbox denied some child-process/socket operations |
| Failed-suite environment recheck | 133 passed, 63 failed, 0 skipped | `complete-failure-recheck.json`; 9 original failures resolved with permitted local process/network access |
| All 58 source integration files | 536 passed, 2 failed, 0 skipped | `complete-integration.json`; real disposable PostgreSQL and synthetic local SMTP |
| Backup/recovery integrity suite | 5 passed, 0 failed/skipped | `complete-recovery.json`; consistent dump, restore, content/type/CHECK verification |
| Combined unchanged-test case ledger | **5,132 passed, 65 failed, 0 skipped; 5,197 case instances** | File/fullName/occurrence key; later reruns supersede earlier outcomes; not one green full-suite run |
| Lint | Passed | `complete-lint.log` |
| Full TypeScript check | Passed serially with bounded heap | `serial-typecheck.log`; earlier default/concurrent attempts exhausted memory and remain archived |
| Strict production build | Passed | `serial-build.log`; all migration, history, schema, TypeScript and Next build stages retained |
| Browser analytics fixture build | Passed | Same strict source with local Analytics flags enabled; `browser-fixture-build.log` |
| Runtime schema | All generated-client scalar columns present | `complete-migrations.log`; all 178 migrations deployed only to fixture |
| Local production health | HTTP200, ready/database reachable | `local-health.json`; not a fresh public production check |
| Dependency policy and npm production audit | Passed; 0 reported vulnerabilities | `complete-dependencies.log`, `complete-npm-audit.json`; no dependency upgrades |
| Format gate | Failed on `e2e/analytics-consent.spec.ts` | `complete-format.log`; no formatter write performed |
| Current-commit Android CI | `testReleaseUnitTest lintRelease` passed | `main-targeted-ci.json`, `android-current-ci-excerpts.txt`; no installed-device or debug-variant current evidence claimed |
| Current-commit build CI | Strict production build/Lighthouse jobs passed | `main-build-ci.json`, safe excerpts; measurements apply to CI build, not live Hostinger |
| Full desktop/mobile-width browser sweep | RUNNING | Results will be attached after completion; interrupted development-server attempt is archived separately |

The 65 retained test failures comprise 63 unchanged-main unit/contract failures plus two fixed-calendar travel fixture failures. Their file/case records and triage are retained. Some fixtures omit new domain methods or authoritative selected role data; others assert old billing, registration, attendance or hidden-branch contracts. The OTP test-origin rejection leaks between cases. These failures are not waived or converted into passing feature acceptance.

## Fresh report and integrity probes

The earlier resumed batch had 57 audit probes and a further 330 bounded checks; these overlap permanent regression tests and are not added to the 5,197-case total. This pass adds real SQL reproducers and diagnostic copies, separately identified:

- **14 real financial probes passed**, reproducing A202 profit charges omission/query materialization, same-named party presentation, GST expense input-tax omission and Budget vs Actual output limitations within their stated scope.
- **2 retention probes passed**: an unlinked expired visit deletes, while the linked source-lead constraint failure rolls back and preserves rows. This reproduces SVC230-F01 rather than fixing retention.
- **11 real SQL access/purge probes passed**, reproducing both High findings, Field Manager Create Lead entry denial, and protected-attachment tenant purge rollback; own-project, branch and tenant controls were checked independently.
- **4 clock-controlled travel diagnostic cases passed**, including morning10km + evening10km -> one20km day and late/duplicate GPS behavior. Permanent date-sensitive fixtures remain failed.
- OTP reset-only diagnostic: 19/21 passed. After aligning only temporary fixtures with the current administrator-assigned-phone contract: 21/21 passed. Permanent tests and application remain unchanged. This confirms new test-reliability finding TST-OTP-ISOLATION-F01.

No modified diagnostic result supersedes a failed permanent test in the combined ledger. Mocked route/service/SSR probes do not prove installed Android behavior, provider delivery or a real financial transaction.

Five consent route probes passed, establishing **API-CONSENT-ERROR-MAPPING-F01 (Low)**: malformed/invalid mobile bearer requests and malformed authenticated JSON become503 rather than controlled401/400 responses. No access bypass or private-data exposure was established. Origin/auth rejection controls passed. Android session invalidation on401 is source-traced, not device-reproduced.

## Findings for later implementation

The newer reconciled register has **31 findings: 2 High, 20 Medium, 9 Low**. One existing branch-heading fix has source/SSR evidence but browser acceptance remains separate. **30 remaining implementation candidates** include the newly confirmed OTP test-isolation and consent API error-mapping issues. Not every candidate has a new runtime reproduction; each record preserves its actual evidence level.

The High findings remain:

1. **TELECALLING-SCOPE-F01:** search OR replaces the Manager team-scope OR. Company scope remains; same-company unauthorized team rows can become selectable. Related Web/mobile list evidence remains explicitly scoped.
2. **ACCOUNT-PROJECT-DOCUMENT-SCOPE-F01:** Project Manager commercial detail/attachment and related consumers omit assigned-project enforcement where other readers apply it. Same-tenant/branch context applies; no cross-tenant escape is claimed.

The Medium implementation queue includes financial report omissions, native destination/context issues, linked-visit retention, tenant purge marker ordering, telecalling lifecycle/assignment/notification behavior, Manager own-team lead creation and receipt discount/opening-balance consumer omissions. Low items include API error mapping and test/contract maintenance. See `../finding-reconciliation.json` for all IDs and their evidence.

**These 31 rows are not the global count of every historical unresolved acceptance item.** A001–A103's 333 original findings, A104–A117's 74 implementation records and A118–A201's 160 historical records retain their separate acceptance/implementation labels. The latter records154 implementations present with acceptance pending, three superseded requirements, two withdrawn corrections and one disclosed limitation. The old records are referenced, not represented as freshly certified fixes.

The master index retains **600 historical/current finding and withdrawal records**. This includes closed, implemented-but-unverified, superseded and withdrawn records; it is not600 unfixed defects. No earlier finding ID is silently treated as a new pending implementation.

The master index retains **600 historical/current finding and withdrawal records**. This includes closed, implemented-but-unverified, superseded and withdrawn records; it is not600 unfixed defects. No earlier finding ID is silently treated as a new pending implementation.

## Remaining acceptance boundaries

This report must not label the entire app universally accepted. Outstanding evidence includes installed Android UI/navigation, camera/GPS/background and OS permission persistence, real push delivery and Google/Firebase sign-in behavior; live Hostinger scheduler/storage/provider behavior; current production schema/data; and individual consumer/role/setting branches not exercised by retained checks. The selected machine has no connected Android device or installed Android SDK/compiler. Exact-commit release JVM/lint CI evidence does not fill those device gaps.

Production health/build job metadata for this exact commit was reviewed read-only. No new production business action or provider round trip was performed. Public-domain egress is absent from this environment's enforced policy; no proxy bypass was attempted. Log retrieval through the official GitHub connector supplied safe build/Android excerpts after CLI log redirects were blocked.

The interrupted development-server browser run ended when local memory pressure killed the server; its 43 expected,148 unexpected and287 not-run/skipped cases are diagnostic environment evidence, not a completed product result. A strict production-server rerun replaces that attempt for browser audit conclusions. No typecheck suppression, failing-test exclusion, relaxed assertion, security downgrade or source patch was used to obtain the production build.

## Implementation handoff

Implementation is deferred as instructed. Prioritize the two High access controls, then financial/data-integrity and lifecycle findings, then test reliability and remaining native/consumer issues. Preserve owner-approved scope: no personal field-work expansion for office-only workflows beyond current attendance policy, Manager own-team lead creation remains authorized, restore replaces the existing company snapshot, Account-only Billing remains hidden, and current UI is not rolled back merely to satisfy stale contracts.

An open audit item, a test-reliability issue, a superseded contract and an unexecuted acceptance gate are different dispositions. The evidence ledger preserves those distinctions for the later implementation phase.
