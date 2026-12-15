# Consolidated acceptance regression

Verification used the application tree from `c6bf7f658aaba3c692b70f4f1ee4be310f77cd6a`. The consolidated evidence passes use the unchanged application tree. The targeted checkout fix below has its own verification. Database work used owned, disposable PostgreSQL databases on localhost.

| Evidence | Result |
| --- | --- |
| Shared Vitest batch | 604 passed, 38 environment-gated skips, 0 failed. 84 test files passed. |
| Isolated PostgreSQL acceptance | 46 passed in seven suites. Includes unified billing, large-scope verification links, expense aggregation, item opening, stock request replay, report dates and competing target writes. |
| Isolated PostgreSQL close, tax, import and Account workflows | 43 passed across four suites. Includes accounting permissions and history, concurrent changes, role/company/branch boundaries and import replay. |
| Production-build Chromium | 42 passed, 0 skipped, 0 failed. Two batches ran 21 scenarios each in desktop and mobile Chromium. |
| Targeted costed-report PostgreSQL | 2 passed, 8 excluded by the case filter. Confirms cost-role, module and saved favorite behavior. |
| TypeScript and ESLint | Both passed. |
| Prisma | Schema valid. All 179 migrations applied to the fresh fixture. |
| Production build | Passed deployment-history and runtime-schema checks and built on Node 22.23.5. |
| Main GitHub checks | Web, Android release unit tests/lint/unsigned APK, migration and both build Lighthouse profiles passed. |

The local shared Vitest run used Node 24.22.3. The isolated SQL and production-build Chromium runs used Node 22.23.5. The first local build rejected the development URL and SMTP settings as designed. The successful build used the production environment contract and synthetic credentials. No live payments, email delivery, customer data, or production deployment were used as acceptance evidence.

The Android release workflow ran the unit test, lint and unsigned APK targets and checked the APK archive. Installed Android interactions remain subject to the original criterion. [Targeted validation](https://github.com/pradeep5849/Salespunch360/actions/runs/48935668446) · [Android release job](https://github.com/pradeep5849/Salespunch360/actions/runs/48935668446/job/150508265323) · [Build Lighthouse](https://github.com/pradeep5849/Salespunch360/actions/runs/48935668455)

The first documentation checkpoint merged after Web, Android, migration and both build Lighthouse jobs passed on the PR head. [PR #344](https://github.com/pradeep5849/Salespunch360/pull/344)

## Targeted Web checkout recovery

A127-F03 remained open because a rejected Web checkout quote could reach the generic error page even though Android already displayed recovery guidance. Two tests reproduced the failure. The focused checkout, purchase-intent and order-history run then passed 30 tests, including preserved selections, known and unexpected pricing errors, eligibility redirects and successful checkout. The fix leaves quote amounts and order creation rules intact. The changed files passed ESLint, and the production build passed its TypeScript, migration and runtime-schema gates on the isolated fixture.

## Browser scenarios

- Journal form, balanced multi-line posting and period-lock feedback.
- Other Income category, tax validation, posting and reversal.
- Recurring expense form, premature bill denial and replay.
- Stock totals and bulk activation.
- Inventory adjustment forms and accessible fields.
- Item setting defaults and saved conversion metadata.
- Accountant Add Item access and shared native creation configuration.
- Paid expense retry and exactly-once posting.
- Selected-branch balance parity across Web and the native API.
- Expense alert badge, paging, role and branch visibility.
- Offline sign-in retry and established-session recovery after an interrupted response.
- Read-only close-books preview and early-close validation recovery.
- Account report periods, party ledger, profitability filters, GST, HSN/SAC and Day Book across Web and Android API/export paths.

Each suite is evidence for the assertions it makes. The original acceptance criteria still govern open rows. Examples include authenticated production-only evidence for A052-F01, the missing login reference and installed interaction evidence for A001-F04, and the role/viewport combinations still open within the module batches. Physical-device-only findings remain documented separately in the [master register](master-register.json).


## Account, inventory, receipts and native billing continuation

The isolated run used the application tree from PR #346. With two test workers, four database suites hit PostgreSQL serialization conflicts. The other five suites passed. The four affected suites then passed all 97 cases with one test worker. The contention scenarios within each suite still ran concurrently. Taken together, the final per-suite results passed all 137 cases across nine suites.

Ten targeted acceptance cases passed against the production build, with five on desktop Chromium and five on mobile Chromium. They cover multi-line accounting and lock-field labels, audit-history redaction, private receipt evidence, interrupted receipt recovery and Save & New.

For A125-F01, the native Add Sales Team screen now validates each role against the same 10,000-seat total enforced by the Web form and order API. Invalid additions leave quote review disabled. The Android unit cases cover exact remaining capacity, overflow and malformed counts. Existing pricing, renewal and server checks remain authoritative.


## Shared platform presentation and permissions continuation

PR #347 merged after Android release (including the new seat-limit JVM checks), Web, migration and both Lighthouse jobs passed. The isolated PostgreSQL cases for that PR were reused here. [Targeted CI](https://github.com/pradeep5849/Salespunch360/actions/runs/48981472192)

This batch verifies 26 more findings using existing implementation, scoped SQL/browser archives, Android release evidence and 44 passing focused Vitest cases. The selected suites cover setup/owner presentation, notification scoping and paging, lead reports, warehouse authority, opening balances, saved master data and period-lock feedback. All application behavior in this batch was already present on the checked revision.

## Export policy, recycle presentation and scoped Sales acceptance

Eight export-access checks passed using the real module and item policy with mocked persistence. The two new cases verify discovery and authorization for enabled items, disabled items and unavailable Inventory. The changed test file passed ESLint. Older passing cases cover stable empty export headers and the scoped Sales workflows in this batch. The earlier PostgreSQL and browser results were reused.

The Android recycle list now reports loading and successful empty results. Archive details and selected-record confirmation continue to use the saved record. Installed chooser and receiver checks for A113-F06 remain deferred.


## Restore, scoped reports and recovery acceptance

PR #350 passed the Android release job, including the restore pending and conflict case, alongside Web, migrations, GitGuardian and both Lighthouse checks. Its four focused API tests and existing isolated restore and cleanup evidence close A119-F02 without another test run. [Android release evidence](https://github.com/pradeep5849/Salespunch360/actions/runs/49015871005/job/150765725970)

The follow-up reused passing report, import, document-list and close-books cases. Two new focused unit tests cover calendar boundary and serialized backup metadata. One new isolated PostgreSQL test covers linked visit row, aggregate and export classification by branch. No previous PostgreSQL cases were repeated.

A001-F04 is tied to original reference A001-R01. The historical PDF records the image dimensions and approved layout on page 211, and explains on page 19 that the source chat screenshots were not included in the export. The original image is still required for comparison. [Historical report export](https://github.com/pradeep5849/Salespunch360/tree/41be5934/audit-export)

A052-F01 retains its previous schema remediation and successful full ORM read. The live Expenses route redirected the current browser to sign-in. A read-only route check with the intended production Account Admin remains outstanding.


## Expense and import acceptance

Eight focused tests passed across upload and confirmation, opening journal context and Expenses empty states. The upload cases compare Web and mobile at the exact limit and one byte over. The opening cases reject mismatched branch, year and date before any allocation or posting. The rendered Expenses cases distinguish and recover from empty scope and empty filters. Existing SQL and browser runs were reused for the remaining criteria in this batch.

Web and Android now show an actionable oversized upload message. The import review also keeps a stale confirmation recoverable without marking it complete or consuming the original review. The mobile upload regression is included in the release workflow.


## Public content, dashboard, recovery and attendance acceptance

Eight new focused cases passed for public pagination, attendance location modes and successful-empty versus failed team snapshots. Existing Android, browser, recovery and scoped PostgreSQL evidence remains linked. The Web attendance change keeps the existing geofence authority, avoids requiring a new measurement to end tracking-only attendance, and reports GPS active after an accepted upload. The team overview now labels its last successful refresh. Native registration keeps distinct accessible password toggles and disables them while submitting.

PRs #351 and #352 passed Web, Android, migrations, GitGuardian and both Lighthouse checks. The authenticated production Expenses route remains gated by sign-in. The A001-R01 original image remains requested.


## Assets and financial workflow acceptance

Ten new focused asset cases passed for persisted asset types and fractional values, distinct acquisition/depreciation dates, exact linked purchase value, ledger-class scoping and bounded list reads. The Android release gate runs the new asynchronous search and empty/access regressions. Earlier passing accounting, owner, cheque and Android cases were reused. The asset editor option catalogue query remains open under A047-F04. The current fix caches authorized editor options during list requests, but does not cap or remove eligible choices.


## Commercial document and print acceptance

Two newly targeted Web tests passed for saved and changed quotation dates under different time zones. Archived report, payment, printing, owner and quotation evidence was reused. The Android release workflow exercises the new confirmed-save detail recovery and vendor opening-allocation cases. The quotation reload uses a detail-only retry after a confirmed write, and refreshes the list on leaving the saved detail.


## Recurring expense acceptance

The desktop and mobile Chromium profiles passed the same isolated PostgreSQL scenario. Concurrent schedule and occurrence requests replayed their original records. A different payload under the same identity remained a conflict, and independent schedule keys and due dates remained distinct. Approval-dependent guidance matched the generated state, and generation did not write a journal. The audit event retained one actor-linked record with before and after metadata across concurrent requests. A targeted audit-write rollback case is still pending for A053-F10.


## Recurring audit rollback and transaction chooser

A new isolated PostgreSQL case reused the existing audit-failure fixture. The rejected audit insert left no recurring schedule, and the next valid request and its replay retained one schedule and one operational audit event. This completes A053-F10 together with the previous metadata and concurrency evidence.

Desktop and mobile Chromium exercised the shared transaction chooser. Both passed initial focus, forward and backward tab containment, Escape dismissal, and focus restoration. Source review retained the existing native modal behavior for A109-F04.

A second targeted PostgreSQL case covered both expense entry eligibility and recurring generation. The permission matrix exercises Admin, Accountant and assigned/unassigned Project Manager behavior and validates that module denial leaves the schedule and next sequence intact.


## Expense accessibility, validation and private downloads

Five targeted Chromium profile runs passed for the recurring form and Expenses list. They cover empty and populated list landmarks, keyboard access and 320 CSS pixel reflow, and recurring form field descriptions with retained input during interrupted and retried submission. The first new keyboard scenario assumed the Branch selector was visible in a single-branch fixture. Corrected expectations cover the approved hidden selector and focus on the first visible field.

The isolated PostgreSQL validation case rejected invalid amount/date/category and unauthorized branch inputs without a schedule write. Five focused Web and mobile route tests passed, covering original file bytes, Unicode filename encoding, private cache headers and controlled download errors. Historical browser upload, scope, audit and posted aggregate evidence was retained.


## Inventory catalogue paging and failure recovery

One isolated PostgreSQL and Chromium scenario verified 205 products, services, categories and units, including active-only paging beyond 200, late record name/code and unit short-name search, activation via the Android API, other-company isolation, and exact active category totals. Existing Android page-boundary and partial-read cases were reused. The new Android release cases exercise stale branch completion, recoverable connection and server failures, authorization loss, and successful empty retry through the production view model.


## Bounded Android asset options and historical login reference

The Android asset editor requests the paged mobile response. Vendor, employee, ledger and purchase-line queries fetch at most 51 records each and return up to 50, with deterministic ordering and authorized branch scope. Purchase lines are paged independently of document size and merged by bill and line ID in Android. The existing mobile response remains available to installed versions that do not send an offset. TypeScript and a focused local PostgreSQL regression passed. Android compilation and the new page-merge test require the release gate. Representative asset query-plan and latency evidence is still open.

The historical A001–A051 export at commit `41be5934` identifies A001-R01 on PDF page 211, records the ten original sign-in requirements, and describes the omitted source on page 19. The companion DOCX has no embedded media. The Android Compose source implements the page background, white card, centered logo and copy, labelled fields, visibility action, initially unchecked Remember me, full-width submit, registration prompt and footer. Matching placeholders were added to both native inputs. The source also shows IME actions, scrolling, loading state and error feedback. The original image is unavailable for direct visual comparison. Font scaling and rendered platform interaction remain open.


## A047 performance and rendered A001 evidence

PR #361 passed every required check and merged. The local PostgreSQL performance fixture populated 10,000 vendors and sampled initial, middle and final picker pages. Each returned 50 vendors. Across 15 measured service calls after warm-up, median latency was 13.34 ms and maximum latency was 24.61 ms. Maximum serialized response was 4,117 bytes. Five captured option queries had a PostgreSQL Limit root. At the deepest measured vendor offset, the query returned 50 rows in 8.46 ms and incurred deeper offset scan work. The remaining catalogue tables were sparsely populated in this fixture. These timings are local rather than production measurements.

Desktop and mobile Chromium passed a narrow 320 CSS pixel rendering of the sign-in page with a 200 percent root font size. Both checked keyboard order, the password toggle, Remember me, registration visibility and horizontal reflow. Android release checks compiled the native sign-in and its labels. Native rendered font and keyboard evidence remains pending. The missing original A001-R01 image is recorded separately from these checks.


## Inventory keyboard and sales draft copy

Desktop and mobile Chromium pass the active and inactive product and service keyboard and Axe scenario. They also pass the authorized draft copy scenario. Opening and editing the copy leaves the source, document count and journal count unchanged. Archived posted-copy evidence was reused.


## Activation recovery and shared numeric inputs

Desktop and mobile Chromium passed the interrupted activation followed by successful retry. The page announced the failure, retained the selection and left the record active until the successful retry. A055-F03 remains pending for the remaining catalogue and mutation failure matrix.

Seven targeted schema checks passed for A042-F03. They preserve decimal rate, cost and tax for master items and work packages and reject the negative and out-of-range boundaries. The existing desktop and mobile rendered evidence was reused.


## Historical inventory and account navigation

The master JSON, historical JSON and CSV and the criteria register each contain the same 601 unique findings. The reconciliation documents the six page-level aliases and six unavailable source files with retained snapshots.

Both desktop and mobile Chromium passed the purchase Transaction Settings shortcut, selected branch and return path. The same authenticated local scenario opened Period Locks through Utilities. It did not change a lock. The deployed Period Locks navigation verification remains pending.


## Expense relations and production demo authentication

The shared service now intersects the selected project branch with the actor’s authorized project scope. Previously, a spread of the scope filter overwrote the requested branch constraint. The focused isolated PostgreSQL cases verified compatible category and company-wide cash behavior, same-branch project use, wrong-branch denial and the existing recurring permission matrix.

The workspace has demo provisioning code, with no configured demo credential variables available to this session. The GitHub integration returned 403 for the Actions secrets listing. The production Expenses and Utilities to Period Locks checks remain pending authenticated demo access. No production data was changed.


## Expense detail and lifecycle acceptance

Four targeted desktop and mobile Chromium runs passed against isolated PostgreSQL. They covered the shared Android API and Web detail fields, same-branch scope, zero and absent fields, cancellation before posting, locked-date rejection and the same reversal date in both journal paths.

PR #366 passed all mandatory checks, including Android release unit tests, lint, unsigned APK assembly and CI archive verification with SHA-256. The CI job retained the verification artifact. A separate workspace download of the artifact was blocked by the artifact server, so CI remains the source of APK integrity evidence. Native installation and rendered interactions are separate remaining verification.


## Account notification tabs and load states

Both Chromium profiles passed tab selection, reload, branch preservation and empty state navigation. The affected populated desktop paging and scoped Android API regression also passed. Two focused route-state cases passed. Android now suppresses the empty caption when the load failed, while retaining the header retry and error feedback. The original native tab policy and current release gate provide code evidence. Native rendered verification remains open.

Four targeted browser profile runs passed the changed expense detail controls. Interrupted rejection retains the reason and confirms exactly one retry event. Both Web and Android API reversal date cases also passed.


## Inventory recovery and Android rendering

Four focused unit cases and three Chromium profile runs passed. They cover category and unit draft recovery, visible load failures, input bounds and narrow tabs. The added Android release tests cover failed activation, retained selection, retry and clearing unauthorized reads. A separate emulator job exercises native login at 320 dp and 1.6× font scale, using synthetic input. Its result is required before using that run as acceptance evidence.


## Default unit, item pricing and owner drawings

Both Chromium profiles and the mobile settings endpoint verified the default unit round trip and invalid options. Nine focused Vitest cases covered settings writes and owner reporting. Existing browser and shared pricing evidence establishes the separate sale and purchase price modes, discounts, wholesale and document snapshots. The Party Home Android test awaits emulator evidence.


## Expense and inventory recovery follow-up

The focused expense runs covered stale and denied financial operations, category pending state and one successful retry. The mobile error contract retained actionable errors and sanitized unexpected failures. The inventory Android release job passed its catalogue and activation recovery tests and APK validation. [Android release evidence](https://github.com/pradeep5849/Salespunch360/actions/runs/49116860591/job/151088999070)


## Expense and inventory recovery follow-up

The focused expense runs covered stale and denied financial operations, category pending state and one successful retry. Both Chromium profiles also verified item-editor recovery after the feedback moved above the footer actions. The mobile error contract retained actionable errors and sanitized unexpected failures. The inventory Android release job passed its catalogue and activation recovery tests and APK validation. [Android release evidence](https://github.com/pradeep5849/Salespunch360/actions/runs/49116860591/job/151088999070)


## Android rendering and targeted final acceptance

PRs #369 and #370 passed all six mandatory checks and their Android API 35 emulator jobs. The merged #370 head passed all five instrumentation cases, including narrow large-text login, inventory tabs and Party Home. Android release unit tests, lint, APK assembly, archive integrity and SHA-256 also passed. [Native rendering](https://github.com/pradeep5849/Salespunch360/actions/runs/49119188502/job/151096333531) [Release validation](https://github.com/pradeep5849/Salespunch360/actions/runs/49119188577/job/151096333709)

The missing original A001-R01 screenshot remains recorded separately. The isolated inventory accessibility run passed after applying the existing warehouse assignment migration to the local fixture. The recurring test covered denial and rollback on a locked payment date before a successful late-payment replay.


## Document and inventory acceptance

Focused isolated browser runs verified item share payloads, clipboard recovery, separate Other Income and schedule outcomes, and a styled saved payment preview with read-only duplicate preparation. Retained desktop/mobile and PostgreSQL evidence verifies Sale snapshots, detail actions, permissions and native inventory editor data parity.


## Final closure batches and consolidated regression (`main` `ddf4db1`)

All 21 remaining independently executable findings were completed and merged into `main` (`ddf4db1`) across two consolidated PRs:

- **PR #377 (`audit/expenses-catalogue-money-closure`)**: Closed 11 findings (`A051-F06`, `A051-F07`, `A051-F13`, `A052-F11`, `A057-F04`, `A058-F04`, `A061-F04`, `A063-F02`, `A064-F13`, `A066-F10`, `A067-F10`). All 7 CI checks passed: `web`, `android` (497 release JVM unit tests, lint, unsigned release APK), `migration`, `Build Lighthouse desktop`, `Build Lighthouse mobile`, `GitGuardian Security Checks`, and `native-rendering` (API 35 Android emulator).
- **PR #378 (`audit/identity-home-reports-commerce-closure`)**: Closed 10 findings (`A001-F03`, `A048-F08`, `A070-F01`, `A071-F01`, `A071-F03`, `A084-F03`, `A104-F04`, `A107-F04`, `A109-F05`, `A109-F06`). All 7 CI checks passed: `web`, `android` (499 release JVM unit tests, lint, unsigned release APK), `migration`, `Build Lighthouse desktop`, `Build Lighthouse mobile`, `GitGuardian Security Checks`, and `native-rendering` (API 35 Android emulator).

### Consolidated verification on `ddf4db1`

| Check | Result | Notes |
| --- | --- | --- |
| TypeScript (`tsc --noEmit`) | Passed (0 errors) | Run with 4 GB Node heap on `ddf4db1`. |
| ESLint (`--max-warnings=0`) | Passed (0 warnings) | Verified on all Batch 1 & Batch 2 modified TS/TSX files. |
| Production dependency audit (`npm audit --omit=dev`) | Passed (0 vulnerabilities) | Verified on `ddf4db1`. |
| Full Vitest suite (parallel) | 740 files / 5,112 tests passed; 56 files skipped; 4 failed | Parallel isolated PostgreSQL suites hit `40001` serialization conflicts; 2 unit tests had outdated assertions. |
| Isolated PostgreSQL suites (`--fileParallelism=false`) | 4 files / 86 tests passed (0 failed) | `implementation.integration.test.ts` (38), `project-workflow.integration.test.ts` (41), `dashboard.integration.test.ts` (5), `batch1-tax-and-branch.integration.test.ts` (2). |
| Reconciled Vitest unit/route tests | 2 files / 31 tests passed (0 failed) | `inventory-options.runtime.test.ts` (4/4; expects `accountProduct.findMany` for `A186-F01` warehouse assignments), `mutation-errors.routes.test.ts` (27/27; expects `error: "INVALID_IMPORT_FILE"` with actionable `message`). |
| Playwright acceptance (`e2e/audit-batch1-acceptance.spec.ts`, `e2e/audit-batch2-acceptance.spec.ts`) | 16/16 passed (8 mobile-chromium + 8 desktop-chromium) | All Batch 1 & Batch 2 Web acceptance scenarios passed on isolated `*_ci` PostgreSQL. |
| Playwright historical regression (`e2e/a001-login-recovery.spec.ts`, `e2e/a048-dashboard.spec.ts`) | 6/6 passed (3 mobile-chromium + 3 desktop-chromium) | `a001-login-recovery` uses 25s cold-compile redirect timeout after offline retry; `a048-dashboard` asserts approved `A186-F01` low-stock copy (`Previously stocked or explicitly assigned products in active warehouses`). |

### Final master register totals

- **Complete — verified:** 581
- **Implemented, acceptance evidence pending:** 0 (`A052-F01` Production Expenses and `A118-F01` Production Utilities -> Period Locks verified read-only on `https://www.salespunch360.com` as `play-review-accounts.account-admin@example.invalid`)
- **Implementation incomplete:** 1 (`A090-F01` approved Hindi translation deferral, English fallback preserved)
- **Physical-device certification deferred:** 11
- **Superseded:** 4
- **Withdrawn:** 4
- **Total:** 601

