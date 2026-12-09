# Complete inventory and audit coverage reconciliation

27 November 2026. Read-only coverage reconciliation, not implementation or fresh runtime acceptance. Current local application baseline: `7ae78254574f101073e9bd0fb32cf71d53a5c30e`.

**The full audit is not complete at A242.** A001–A242 is only the web route/destination/mode register. Every web ID has a historical audit or implementation record, but evidence depth varies, and these records do not certify the complete application.

## Original inventory

Source: SalesPunch360 Inventory and Audit Status, 8 October 2026, revision `e975847a054362315027306740b4fff13aeb87b3`. Original PDF SHA256: `9c209c200a8c8bd4cfaf30a06249308516c4e473cfb15a39873ddf0e051a2613`.

| Register | Original rows | Reconciliation disposition |
| --- | ---: | --- |
| A: Web routes/destinations/modes | 242 | Historical records mapped; not universal browser/device acceptance |
| N: Android composables, including supporting UI | 273 | Per-symbol destination, role, API and device evidence still needs mapping |
| CMP: Web component symbols | 308 | Owning-page coverage cannot certify each component independently |
| API: API route files | 130 | Refresh against current 213 files; map handlers and authorization/tenant/branch behavior |
| ACT / INLINE: exported and inline server actions | 141 / 13 | Map callable entry points and mutation enforcement; files are not function counts |
| SVC: service/validator/policy files | 234 | Map actual call paths and side effects; filename presence is insufficient |
| BG: background/sync/push/storage records | 8 | Trace deployed scheduler/worker, retry and delivery behavior |
| PERM / MOD: permission/module entries | 53 / 35 | Verify UI and server enforcement, including disabled/unauthorized cases |
| SET: setting declaration candidates | 496 | Candidates, not 496 independent user settings; original has 247 distinct candidate keys |
| DB / ENUM: Prisma models/enums | 106 / 83 | Historical schema/security evidence exists; reconcile current model/constraint/transaction coverage |
| MIG: migration SQL files | 89 | Refresh against current 169; historical production execution is revision-specific |
| CFG: CI/build/deployment records | 23 | Match current configuration and deployed behavior; historic green CI is not live acceptance |
| TST: test-related files | 358 | Presence is not a passing run; map meaningful assertions and opt-in/skipped coverage |
| UI: form/dialog/menu/drawer/sheet occurrences | 284 | Associate with reachable owning flow and interaction checks |
| ST: conditional UI occurrences | 921 | Associate with actual role/module/setting branches |
| NAV: navigation/path occurrences | 770 | Associate with destination handling, access and parameter preservation |

These registers contain **4,567 overlapping inventory rows**, not 4,567 independent pages, workflows, defects or untested features. The 4,325 non-web-page rows are retained for item-level reconciliation; they are not all labeled “never audited.”

The original report also describes 111 native screen/editor/view candidates, 164 web page files, 89 migration SQL files, 32 distinct module keys and other discovery totals. These overlap the registers and must not be added as more independent tasks. SET IDs occur within consolidated-key rows: extracting only row-leading IDs would incorrectly retain 249 of the 496 declaration candidates. All 496 IDs are retained here.

## Current source has grown

Counts from tracked files and the current Prisma schema, not production:

| Comparable source category | October inventory | Current source |
| --- | ---: | ---: |
| API route files | 130 | 213 |
| Web page files | 164 | 186 |
| Prisma models | 106 | 123 |
| Prisma enums | 83 | 85 |
| Migration SQL files | 89 | 169 |

There are also 54 current non-test server-action source files. This cannot be compared directly with the original 141 exported functions. The current snapshot lists 842 files matching selected JS/TS test patterns or Android JVM test paths; its counting definition differs from the original test-related-file register. No claim of 842 freshly executed tests is made.

Net count changes do not identify individual additions/removals. The [current source register](current-source-register.json) preserves actual paths/names for the next mapping pass. Do not assign invented A243+ IDs merely because implementation added routes.

## What the saved records actually establish

- **A001–A103:** [Historical verification register](../production-readiness/a001-a103-verification-register.json) preserves 333 finding IDs: 68 COMPLETE within their bounded scope, 264 NOT VERIFIED, one PARTIALLY COMPLETE. Whole-page statuses are 102 NOT VERIFIED and one PARTIALLY COMPLETE. This is historical acceptance status, not a fresh assertion that implementations are absent. [Historical production-readiness report](../production-readiness/final-report.md) documents substantial browser, CI and database verification with explicit limits and exact revisions; it must not be discarded or represented as current live verification.
- **A104–A117:** [Implementation register](../a104-a117-implementation/register.json) exists. Its recorded implementation/validation status remains distinct from complete live/browser/device acceptance. This reconciliation did not rerun those workflows.
- **A118–A201:** [Implementation reconciliation](../a118-a201-implementation/register.json) records retained fixes implemented with acceptance pending. Prior PR212 merge/regression evidence remains historical; no deployment or universal acceptance is inferred here.
- **A202–A242:** [Consolidated follow-up](../a202-a242-consolidated-findings.md) records eight distinct open findings and 312 passing cases with specific SQL/render/mock/source limitations. These findings are not implemented by the audit.
- **Native Account parity:** [Existing parity register](../account-native-parity.json) has 56 route records, 54 labeled PENDING_NATIVE and two NATIVE_COMPLETE at its saved revision. Many pending reasons concern validation rather than missing implementation. This is not a fresh count of 54 broken Android screens, and it does not cover all 273 original N IDs.

Historical documents can disagree because they describe different stages. Prefer dated execution results over earlier preparation instructions for the same operation; neither establishes current production state without a fresh check. Do not overwrite old evidence to make the summary appear green.

## Remaining audit work, in order

1. **Android route and interaction coverage:** map all original N IDs and current destinations to owning workflows, adapters, permissions and actual device/browser evidence. Start with the source-confirmed Job-work Purchase route gap and shared account navigation; preserve existing UI and separate unsupported capability from unverified behavior.
2. **API and mutation coverage:** reconcile the current 213 API route files with the 130 original API IDs. Map each method and associated server action/service to authentication, company/branch scope, role/module settings, mutation identity, validation, concurrency and effects. Retain denied and cross-tenant cases as separate evidence.
3. **Settings, modules and permissions:** trace each distinct setting/key and permission from current UI through API/service/database enforcement; declarations and UI switches alone cannot establish enforcement. Group shared functions without dropping distinct outcomes.
4. **Financial and data integrity:** map current models, constraints, posting/reversal behavior, stock, project costing and migration coverage to saved tests/fixtures. Use synthetic isolated fixtures; distinguish application tests from production schema or statutory acceptance.
5. **Background and deployment:** verify hosted scheduling, notification delivery/retry, mobile offline/reconnect, attachment lifecycle and release configuration. GitHub CI is not the deployed runtime. Do not modify hosting, secrets or real data during this read-only mapping task.
6. **Components and acceptance:** attach CMP/UI/ST/NAV records to owning flows; check desktop/mobile web interactions, installed Android, role differences, single/multiple branches, error paths and accessibility. Source/render checks do not replace those interactions.

The first step for each item is evidence reconciliation, not automatic reimplementation. Where existing evidence is adequate at the current revision, cite it; where it is stale or partial, state the exact remaining check. Product decisions can be deferred while independent audit continues.

### First native follow-up recorded

[Native follow-up 1](../native-inventory-followup-1/README.md) now maps a transaction-dispatch slice of nine original N IDs to partial source coverage. It records two new source-confirmed context/type findings and carries forward A236-F01 without duplication. Forty shared baseline checks passed; Kotlin UI/device execution remains pending. The original-item register reflects this partial progress, not completed symbol acceptance.

[Native follow-up 2](../native-inventory-followup-2/README.md) extends partial settings/utilities/report mapping and records two further source-confirmed findings: discarded saved import IDs and omitted report entity filters. Its 26 shared backend/contract checks do not establish Kotlin UI runtime acceptance. The register now links both follow-ups to affected original N IDs.

[Native follow-up 3](../native-inventory-followup-3/README.md) traces detail IDs and linked payment documents. One new finding joins mocked shared-producer evidence to an unhandled native purchase-document href. Final23 cases passed; an initial incorrect audit-role assumption is preserved and corrected in the evidence. Whole-screen and installed-device acceptance remain pending.

[Mobile API follow-up 1](../mobile-api-followup-1/README.md) adds50 passing handler/shared-error cases, partial coverage for five original API IDs and one shared controlled-not-found error finding. Its current discovery register lists213 route files/279 method exports; discovery is not acceptance.

[Native follow-up 4](../native-inventory-followup-4/README.md) adds32 notification/verification baseline cases and11 hosted scheduler cases. Verification document links share existing N156-F02; no duplicate finding is added. Deployed scheduling and actual device/push behavior remain pending.

[Background follow-up 1](../background-inventory-followup-1/README.md) explicitly maps BG001–BG008 to source/partial shared coverage. Thirty-seven JS/TS checks passed; Kotlin test sources were inspected, not rerun. No new defect was established, and Room/device/offline/push acceptance remains pending.

[Mobile API follow-up 2](../mobile-api-followup-2/README.md) adds47 passing mutation-handler/shared cases and one missing-import-file validation finding. Domain services are mocked in new handler probes, so no real financial or import mutation is claimed. Selected original API method mappings are updated; remaining method-level acceptance stays pending.

[Settings enforcement follow-up 1](../settings-enforcement-followup-1/README.md) adds90 passing cases, including12 real actor/permission-boundary cases with mocked save/entitlement providers. Selected permission/module/setting IDs receive partial evidence; no new defect established. The wider declaration/consumer and browser/device audit remains incomplete.

[Settings consumer follow-up 2](../settings-enforcement-followup-2/README.md) adds40 passing cases and one actual helper/policy composition finding for Item-wise Tax OFF with generic custom lines. A [done-versus-pending progress report](progress-2026-11-27.md) distinguishes numbered-page records, partial new inventory coverage and16 open findings in the newer follow-up scope.

[Inventory enforcement follow-up 1](../inventory-enforcement-followup-1/README.md) adds56 passing cases for selected stock/unit/scoped-option and real mobile permission-boundary behavior with mocked stock producers. No new finding established; source-only retry safeguards are distinguished from fresh SQL replay/concurrency and device acceptance.

[Comprehensive local verification](../comprehensive-audit-verification/README.md) records the broad725-file run (4,346 pass/3 fail/525 skip),26 separately passing real PostgreSQL cases, successful lint/schema/type checks and one diagnosed permanent-test fixture finding.303 original test rows now have exact execution mappings. The combined newer follow-up has17 open findings; the full audit remains incomplete for the explicitly listed gates and remaining item-level scope.

[Owner-approved dependency lookup](../dependency-advisory-followup/README.md) subsequently completed with zero npm-reported vulnerabilities. It resolves that external-check approval block only; no dependency/app changes or other finding closures are implied.

[Retention follow-up 1](../retention-enforcement-followup-1/README.md) adds60 passing cases, including two real PostgreSQL cases that confirm a new expired-visit/source-lead constraint conflict. This application finding is distinct from the permanent cleanup-test mock defect. The newer follow-up scope now has18 open findings; no fixes or production actions were made.

[Lead lifecycle follow-up 1](../lead-lifecycle-followup-1/README.md) adds38 passing cases and a role-policy mismatch in the legacy shared standalone lead action. Mocked action/domain checks permit Manager creation despite the agreed Admin-only direct-entry policy; network/device execution was not performed. The newer follow-up scope now has19 open findings.

**Owner clarification supersedes that assessment:** Managers may create leads for Sales in their own team. ACT077-F01 is withdrawn with evidence retained; no permission fix is required for intended Manager creation. [Manager scope follow-up](../manager-scope-followup-1/README.md) records42 passing cases, including other-team/inactive/Sales-disabled rejections. Current newer-scope open count returns to18.

[Follow-up completion audit](../followup-completion-audit-1/README.md) adds36 passing cases for selected cancellation, assignment, outcome and status synchronization behavior with mocked dependencies. No new finding established. Web/Android adapter source is traced; real concurrency, device and notification acceptance remain pending.

## Artifacts and method

- [Summary](summary.json): original/current counts and historical status summaries.
- [Original item register](original-item-register.json): every original ID, source-text line and coverage disposition; A IDs map to historical registers.
- [Original extracted inventory](original-inventory-extracted.txt): reference text retained for split PDF rows and original labels.
- [Current source register](current-source-register.json): current tracked API/page/action/migration/test files and schema names.

For non-page items, exact extant source-path mentions in historical documents are recorded only as **evidence candidates**. PDF rows can wrap; the short context may include a neighboring row, and a file may contain multiple symbols. Manually verify symbol/endpoint, revision, assertions and acceptance scope before upgrading coverage. A missing exact path match is not proof that the item was never audited. No item is promoted to complete by filename matching.

Validation here checked inventory ID counts, original PDF identity, current tracked-source counts and historical register totals. No application tests, production operations, deployment, UI changes or PR creation were performed for this document reconciliation.

## 28 November path and build reconciliation

All 358 original test-file rows now have unique current source-path identities: 319 exact original paths and 27 paths recovered from PDF whitespace/duplicated-l OCR damage map to retained JavaScript/SQL case execution. Eight Android test files are located but not executed because no SDK/device is available; four original browser files are part of the fresh 446-case run. See test-source-reconciliation.json. Path recovery is not extra testing or feature acceptance.

The default strict Turbopack build passed in a fresh temporary source copy, with only its filesystem root widened for shared dependency symlink resolution. CFG-BUILD-EXPORT-F01 is withdrawn as an application release finding; the earlier Webpack-only failure does not establish default release failure. No build/app fix was made. The independent Payment-In opening-balance omission is recorded in UI-RECEIPT-OPENING-F01. Current newer-scope open total remains 27; older historical unresolved acceptance is separate.

All189 original model/enum symbols now link to exact current definition hashes; all141 original action entries link to current exported async declarations and direct calls; all130 original API entries map to current route files/method declarations (including three wrapped PDF paths). AST discovery lists198 current exported async action declarations and279 HTTP function declarations. These indices improve review traceability; they do not add passing tests or certify every delegated boundary/effect. Current source has additions beyond the old inventory.

The fresh browser run completed446 cases:396 passed/50 failed/0 skipped. Four original browser files passed24 cases across both viewports. Together with346 original JavaScript/SQL file mappings,350 of358 original test-file rows now have bounded execution evidence; eight Android files remain unexecuted. The complete failed run remains failed, with per-case classifications and blocked remaining assertions retained in ../full-audit-runtime-2026-11-28/final-report.md.

## Continued boundary audit after the browser checkpoint

Administrator lifecycle:64 selected checks pass; the Additional Admin readiness exemption is explicit in the dedicated page and is not recorded as a defect. Attachment/document scope:51 checks pass, including six new real Web/mobile permission/producer probes with mocked providers; new High ACCOUNT-PROJECT-DOCUMENT-SCOPE-F01 records other-project reads admitted for Project Managers despite the print boundary. Reminder consumers:44 checks pass; three new probes extend that same finding to branch-only payment/service lists and service completion. No extra finding count for each adapter/consumer. Current newer-scope open total is28. All tests retain their stated mock/SQL/device limits; no code/UI changes.

Android SDK dependency installation succeeded in temporary storage using official packages and a verified archive checksum; current native unit/lint execution is in progress. Earlier records of unavailable SDK describe their earlier environment and are not treated as final native test results.

Android validation subsequently completed with427 debug and427 release JVM test passes,0 failures/skips, and successful release lint (0 errors;6 warnings;9 informational items). All eight original native unit-test files now map to execution in both variants, bringing original test-file mapping to358/358. This does not certify the273 native screens/functions or device-only persistence/location/push. Two SecureSession instrumentation cases remain unexecuted.

The real PostgreSQL project-scope proof has four access-case passes but an overall failed fixture hook. Its cleanup failure is a new separate Medium TENANT-PURGE-ACCOUNT-GUARD-F01: immutable attachments are deleted before their tenant account purge marker is enabled. A marker-gated rollback diagnostic confirms the guard/order mismatch; no fix is applied. Current newer-scope total29 open findings; historical unresolved A001–A201 acceptance remains separate.

Six real-SQL lead checks extend two existing findings: main Web/mobile search also overwrites Field Manager team scope (TELECALLING-SCOPE-F01), and normal Create Lead entry points deny permitted Field Managers (ACT077-F02). Name and phone requirements pass. No new count: 29 newer-scope findings remain open. The public cancelled-invoice test is retained as a policy observation rather than a proven defect; its zero balance and tampered-token rejection are recorded separately.
