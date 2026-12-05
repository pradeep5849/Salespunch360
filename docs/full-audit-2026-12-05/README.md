# Full application audit continuation — 5 December 2026

This is the consolidated **source and automated audit pass**, resumed from the interrupted full inventory review. It is audit-only: application code, existing tests, UI, permissions, pricing, payment state, database schemas, Firebase, signing and production configuration are not changed by this branch. Findings are prepared for later implementation.

**The entire application is not universally accepted or certified.** The executable continuation below is finished; device/provider acceptance and historical per-item acceptance gaps remain explicitly recorded. Mapping 4,567 inventory IDs or passing CI does not close those gaps. See the remaining verification table below before interpreting “complete.”

[Download PDF](findings-report.pdf) · [Current CSV findings](findings.csv) · [All historical/current records CSV](master-findings.csv) · [Historical scope summary](historical-scope-summary.json)

## Scope recovered and preserved

The original PDF SHA256 is `9c209c200a8c8bd4cfaf30a06249308516c4e473cfb15a39873ddf0e051a2613`. All **4,567 unique original IDs** match the supplied PDF with zero missing or extra IDs. This includes 242 Web destinations/modes, 273 native symbols, 130 original API entries, 141 exported actions, 234 services, 496 setting candidates, 53 permissions, 35 modules and other overlapping categories. These are not 4,567 independent user workflows.

The [current inventory ledger](inventory-ledger.json) preserves every ID, its historical coverage, exact current source identity, hash and change status. There are **4,555 source-anchored rows and 12 explicitly retired Cashfree-transition rows**; no original item was dropped. There are 273 original rows with changed source hashes since the December 3 pass; these include repeated references to shared report/auth/UI consumers, not 273 new defects.

Audited source baseline is main `159a2acc9ed27b7654616511a660a3706f0957ed`: **195 physical Web page files, 238 API route files, 245 route-handler files including seven outside /api, and 178 SQL migrations**. Physical page counts differ from the PDF's destination/mode register. New source is recorded in [current-source-delta.json](current-source-delta.json); no artificial A243 page is assigned.

The previously uncommitted December 3 evidence is preserved in [full-audit-resume-2026-12-03](../full-audit-resume-2026-12-03/README.md), including its historical failures and incomplete browser attempt. Its “running” and “pending” summaries are historical; this dated pass supersedes only the cases explicitly rechecked here. The prior declaration/native/schema registries are preserved in [full-inventory-reconciliation](../full-inventory-reconciliation/README.md).

## What was checked now

- Replayed the recovered mocked service/SSR/API audit probes against current source. Three initial receipt render harness failures were resolved by giving temporary probes the correct dependency resolution; no application or permanent test code changed. The final batch has **100 passed, zero failed/skipped**, including explicit positive checks for the restored discount control and five account-deletion request boundary checks. Passing defect probes reproduce undesirable behavior; their pass count is not a feature acceptance score.
- Ran **27 real PostgreSQL probes, all passed**, against a fully migrated task-owned local database. They reproduce both High findings, report omissions, Manager lead-creation denial, retention and purge failures, with own-project, branch and foreign-company controls retained. They do not claim cross-tenant exposure where only same-company team/project scope is missing.
- Ran the **unchanged daily-travel integration fixture** with its opt-in SQL variable enabled: **two passed, two failed**. Fixed November dates drift against December's clock (15 daily rows instead of one; stale GPS rejected). A separately archived Date-only controlled diagnostic passed **four of four**, including morning 10 km plus evening 10 km becoming one 20 km day. This is an open test reliability issue; the original failures are not replaced by diagnostic passes.
- Reviewed all newly changed report/receipt/auth/deletion entry points. The native report query now reaches `AccountReportViewModel.context`, which parses the previously lost financial dimensions; that implementation is recognized rather than listed as missing code. Device deep-link/export acceptance remains pending.
- Indexed all 245 current route handlers and their declared methods/direct tests. Manually classified the 33 handlers with no direct standard-auth token: eight public metadata/config endpoints, public testimonial image, three tokenized share readers, public read-only MCP, four auth flows, five secret-authenticated internal runners, ten delegated protected readers, and the raw-signature Cashfree webhook. Missing a direct token in a wrapper is not labeled a security defect when its delegated domain reader enforces authority.
- Reviewed Play review UUID-pair isolation, password/rate checks and unchanged tenant/role gates; public deletion remains an unverified support request with explicit acknowledgment, input/honeypot/origin/rate boundaries, and no direct deletion action. No real email was sent by audit probes.
- Reconciled the exact main release's **5,187 passing unit/integration cases, 484 unfiltered mobile/desktop browser cases, coverage, lint/typecheck/build, Android release tests/lint/compilation and isolated backup/restore** from [full CI](https://github.com/pradeep5849/Salespunch360/actions/runs/47405817906). There are 211 existing CI skips. The opt-in travel failures above demonstrate why a green configured CI run is not every possible integration test.

All temporary probe sources and machine-readable results are retained in [probes](probes/) and [evidence](evidence/). Their DB names, UUIDs, emails and credentials are synthetic local fixtures. No production business data was read or mutated.

## Expanded integration and Web acceptance

All **60 current integration files** were exercised with opt-in local database variables enabled. The first run produced 558 passing cases, two known travel-clock failures and nine cases blocked by two guards requiring the exact `/analytics_ci` database name. After supplying that exact isolated fixture, those nine cases passed without test changes. The combined per-case ledger has **567 passed, two failed, zero unexecuted across 569 cases**. This combines runs and does not claim a single all-green integration suite. It includes recovery, migration-upgrade, review-account provisioning, concurrency and SMTP cases beyond the configured CI skips. See `evidence/all-integration-case-ledger.json` and both original JSON outputs.

## Implementation queue after reconciliation

[32 newer records](finding-register.json) now comprise **five resolved records and 27 active records: two High, 20 Medium and five Low**. Of the active records, one already has implementation present with acceptance pending (N261-F01). The other **26 are implementation candidates**, including test reliability issues. These are not 27 confirmed missing screens or 27 security vulnerabilities.

The five resolved records are UI-RECEIPT-DISCOUNT-F01, TST326-F01, TST-BROWSER-CONTRACT-F01, TST-OTP-ISOLATION-F01 and A208-F01, with bounded source/CI/browser evidence. A208-F01 now has eight current-component SSR renders and 16 real Chromium cases covering four target role-editor forms under an authorized synthetic creator, two branch modes and mobile/desktop widths; the Branch fieldset and legend hide in single-location mode and remain visible for multiple branches. This is component/browser evidence, not full application navigation or native-device acceptance. A new, separately reproduced Medium record, **UI-RECEIPT-CHEQUE-F01**, records the current Web receipt converting a CHEQUE draft to BANK without cheque fields. Android's existing cheque controls are not accused of that Web-specific omission.

Priority remains:

1. **TELECALLING-SCOPE-F01 (High):** Manager search OR overwrites the team predicate in affected readers; foreign-company controls still apply.
2. **ACCOUNT-PROJECT-DOCUMENT-SCOPE-F01 (High):** Project Manager commercial detail/attachment consumers omit the assigned-project restriction enforced by other readers; no cross-tenant escape is claimed.
3. Financial report omissions and display ambiguity, retention and tenant purge, telecalling transitions/reassignment/notifications, Manager Create Lead, opening-balance receipt allocation and cheque-mode preservation.
4. Native navigation/import/context acceptance, custom item tax enforcement, controlled API errors and remaining test reliability.

The [master index](master-finding-index.json) retains **601 historical/current finding and withdrawal records**, including the new cheque record. It preserves historical A001–A201 implementation/acceptance labels. This is not 601 unfixed defects, and this continuation does not bulk-upgrade earlier per-ID acceptance to COMPLETE.

## Remaining verification that cannot be inferred here

| Verification | Current disposition |
| --- | --- |
| Installed Android camera/GPS/background/OS permission persistence and navigation | No connected test device/emulator; JVM and compile results are not device acceptance. |
| Real Firebase sign-in, SMS and push delivery | Not exercised against live user/provider accounts; mocked/source/JVM evidence retained. |
| Live Cashfree payment and activation | Not initiated; owner has explicitly prohibited real payments without separate approval. |
| Hostinger scheduler execution, remote storage and provider recovery | Production deployment/health does not prove every scheduled or storage/provider operation. |
| Individual historical role/setting/consumer branches not exercised by retained tests | Historical disposition remains pending; source anchors and shared tests are not substituted for per-case evidence. |
| Statutory accuracy or integrity of existing production financial books | Isolated synthetic ledger probes only; no production-data certification. |

These are recorded acceptance gaps, not hidden passes. Completing the whole device/provider and historical per-item acceptance scope requires additional execution capability and, for live payment, separate owner authorization. No source/UI finding from this audit was implemented, merged or deployed.

## Separate security work

PR307 addresses dependency advisories separately from this audit-only branch. Its final candidate uses patched cross-spawn, Nodemailer and modern minimatch, replaces the obsolete unzipper chain, and scopes patched glob to inspected synchronous archive-utils consumers while retaining the existing writer. Buffered/streaming XLSX, glob ignore and SMTP checks pass; npm audit reports zero vulnerabilities. Full release validation and deployment are tracked in that PR, not counted as audit implementation.

## Verified security release

PR307 merged as `9658bc0c8745a8057bd56ec4cea3bc0a95666be7`. Hostinger deployed that exact commit on 5 December 2026 at 08:31:44 India time. Final full security CI passed 5,190 configured cases and all 484 browser cases, plus Android, build, coverage and recovery gates. Fresh all/production npm audits are zero; the post-deployment Hostinger vulnerability endpoint returned an empty list. [Production readiness passed](https://github.com/pradeep5849/Salespunch360/actions/runs/47470979751); post-merge checks passed. The security diff is only two dependency files and an archive compatibility test, so the audited application source remains unchanged. See `evidence/production-security-release.json` and `post-security-source-reconciliation.json`. This does not close the separate High application access-scope findings.
