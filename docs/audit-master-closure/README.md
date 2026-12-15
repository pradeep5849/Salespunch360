# Master audit reconciliation

The [master register](master-register.json) records the disposition of all 601 findings and decisions from the original 242-page audit. Every original ID links to its acceptance criteria and existing evidence. The December 5 snapshot remains available as the historical record.

## Master status

| Disposition | Count |
| --- | ---: |
| Complete — verified | 579 |
| Implemented, acceptance evidence pending | 2 |
| Implementation incomplete | 1 |
| Confirmed defect or regression | 0 |
| Physical-device certification deferred | 11 |
| Blocked | 0 |
| Superseded | 4 |
| Withdrawn | 4 |
| **Total** | **601** |

## Consolidated acceptance batches

The [batch index](acceptance-batches.json) assigns all 466 findings to 16 groups by shared behavior, APIs, permissions, platform and existing suites. The [regression record](final-regression.md) links the passing checks to the application revision. The consolidated passes verified 462 of the 466 findings. The remaining 2 (`A052-F01` and `A118-F01`) require authenticated production Account Admin verification. Two additional findings moved to installed Android certification.

| Module | Verified in these passes | Evidence pending | Physical-device only |
| --- | ---: | ---: | ---: |
| Identity, registration and public discovery | 8 | 0 | 1 |
| Account masters, assets and custom fields | 35 | 0 | 0 |
| Journals, financial years, and period locks | 20 | 1 | 0 |
| Account dashboard, transaction discovery and launch | 27 | 0 | 0 |
| Expenses, recurring schedules and reminders | 51 | 1 | 0 |
| Catalogue, units, warehouses and stock | 57 | 0 | 0 |
| Money accounts, transfers, owner funds and loans | 45 | 0 | 0 |
| Project access, costing and materials | 10 | 0 | 0 |
| Quotations, sales, purchases, receipts and printing | 42 | 0 | 0 |
| Account reports, report access and taxes | 28 | 0 | 0 |
| Audit history, backups, imports, exports and data verification | 29 | 0 | 1 |
| Subscriptions, checkout and payment history | 26 | 0 | 0 |
| Company and branch management | 8 | 0 | 0 |
| Attendance, tracking, check-ins and travel | 29 | 0 | 0 |
| Sales, Account and Telecaller employees | 16 | 0 | 0 |
| Sales customers, leads, follow-ups and targets | 31 | 0 | 0 |


A shared test is credited when its assertions satisfy the original criterion. The batch register distinguishes archived passing results, current PostgreSQL and Chromium results, source checks and the Android release workflow. The physical-device queue includes PUB-F01, whose original criteria require an installed Android Custom Tab session to certify navigation, forms and Back behavior. A113-F06 also retains installed chooser and receiving-app checks for CSV, XLSX and JSON deliveries. The owner-approved A090-F01 Hindi deferral and English fallback remain in place.

## Reconciliation of the 480 previously pending findings

| Category | Count |
| --- | ---: |
| Implemented and verified with historical evidence | 12 |
| Implemented with outstanding acceptance evidence | 466 |
| Incomplete implementation | 1 |
| Confirmed defect or regression | 0 |
| Physical-device certification only | 1 |
| **Total** | **480** |

The reconciliation joined the 480 finding IDs to their original criteria, historical implementation records and archived passing case ledgers. The register records the classification on each row. Exact-ID cases are evidence leads until their assertions satisfy the finding's criteria. Historical runs were reused for the 12 upgraded rows, alongside source or commit review where needed.

The old pending total combined 260 rows marked fixed with test limitations, 67 implemented with final validation pending, 152 implemented with acceptance pending, and one partial finding. Earlier records frequently tracked merged implementation and passing suites at the module level. The original acceptance criteria can require narrower evidence such as a particular role and branch combination, a browser recovery path, export parity, or an installed Android interaction. Those 466 form the consolidated acceptance cohort above.

A090-F01 is the partial finding. It retains the owner's decision to defer complete Hindi coverage and use English fallback where needed. A049-F04 moves to physical-device certification. The Android attachment path, provider mapping and scoped URI grant are in source, and historical JVM tests cover file containment and uniqueness. Installed PDF, JPEG and PNG sharing remains to be certified. Android implementation and non-device evidence remain in scope.

## Disposition of the eight previously pending fixes

The [master register](master-register.json) records the merged heads and passing workflows used for these dispositions.

| Merged PR | Disposition |
| --- | --- |
| [#334](https://github.com/pradeep5849/Salespunch360/pull/334) | **Verified.** A084-F17 costed project report catalogue, favorites and authorization are covered by archived desktop/mobile and Android API cases and the targeted live-fixture SQL role/module cases. |
| [#335](https://github.com/pradeep5849/Salespunch360/pull/335) | **Verified.** A084-F15, A202-F01 and A202-F02 cover dated profitability corrections and ledger reconciliation. |
| [#336](https://github.com/pradeep5849/Salespunch360/pull/336) | **Verified.** Completes the GST reversal and replacement criterion for A084-F15 and closes A204-F01. |
| [#337](https://github.com/pradeep5849/Salespunch360/pull/337) | **Verified.** A052-F04 covers stable pagination with inserted transactions, older-row search and branch filtering. |
| [#338](https://github.com/pradeep5849/Salespunch360/pull/338) | **Verified** for A203-F01 and A237-F01. **Device certification deferred** for N263-F01 after the authorized native payment routing was verified. |
| [#339](https://github.com/pradeep5849/Salespunch360/pull/339) | **Verified.** ACT077-F02, A105-F05 and UI-RECEIPT-CHEQUE-F01 cover manager lead creation, tax validation and cheque receipts. |
| [#340](https://github.com/pradeep5849/Salespunch360/pull/340) | **Device certification deferred.** A236-F01, N197-F01 and N261-F01 have existing Android code and isolated backend/JVM evidence for import navigation, report filters and export parity, and authorized subcontract drafts. |
| [#341](https://github.com/pradeep5849/Salespunch360/pull/341) | **Verified** for A105-F06. **Device certification deferred** for A052-F09/F10 after the expense refresh and filter follow-up in [#343](https://github.com/pradeep5849/Salespunch360/pull/343). |

## Resolved low-stock blocker

A186-F01 now uses explicit warehouse assignments for never-stocked products. Previously stocked zero-balance positions remain eligible, and unassigned never-stocked combinations stay excluded. The shared eligibility powers Web and the Android API. The A186 PR introduced a new business table, which the restore guard correctly refused until it was reviewed. The follow-up includes assignments in backups and recreated the saved assignment while removing a later one in an isolated restore. The existing backup schema-version policy still applies. A combined 21 focused tests passed. [A186 PR](https://github.com/pradeep5849/Salespunch360/pull/342)

Both PRs hit the same new dependency gate when the advisory range for unzipper expanded to include 0.12.4. The ExcelJS-scoped override now pins 0.12.5. Full and production-only npm audits reported zero findings, and the four XLSX compatibility regressions passed. [GHSA-2756-j7rr-9464](https://github.com/advisories/GHSA-2756-j7rr-9464)

The register records exact progress. All independently executable audit findings (579/579) are now verified on `main` (`ddf4db1`) across PR #375, PR #376, [PR #377](https://github.com/pradeep5849/Salespunch360/pull/377) (11 findings: `A051-F06`, `A051-F07`, `A051-F13`, `A052-F11`, `A057-F04`, `A058-F04`, `A061-F04`, `A063-F02`, `A064-F13`, `A066-F10`, `A067-F10`), and [PR #378](https://github.com/pradeep5849/Salespunch360/pull/378) (10 findings: `A001-F03`, `A048-F08`, `A070-F01`, `A071-F01`, `A071-F03`, `A084-F03`, `A104-F04`, `A107-F04`, `A109-F05`, `A109-F06`).

Only two findings remain in `ACCEPTANCE EVIDENCE PENDING`, both requiring authenticated Account Admin production access (no authorized production credentials are available in the environment):
- `A052-F01` — Production Expenses route verification.
- `A118-F01` — Production Utilities to Period Locks navigation verification.

The 11 physical-device certification deferrals and the `A090-F01` Hindi translation deferral remain preserved as approved.
