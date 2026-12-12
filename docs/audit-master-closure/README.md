# Master audit reconciliation

The [master register](master-register.json) records the disposition of all 601 findings and decisions from the original 242-page audit. Every original ID links to its acceptance criteria and existing evidence. The December 5 snapshot remains available as the historical record.

| Disposition | Count |
| --- | ---: |
| Complete — verified | 105 |
| Acceptance evidence pending | 480 |
| Device certification deferred | 8 |
| Blocked | 0 |
| Superseded | 4 |
| Withdrawn | 4 |
| **Total** | **601** |

The verified total includes 68 previously accepted findings, 11 bounded verifications and resolutions from December 5, and 26 findings accepted against later merged evidence. The 480 pending rows retain the available implementation and tests. They need evidence that satisfies their individual criteria before they can be closed.

## Recent fixes

The register links the eight merged follow-up PRs in the recent fix window to their exact reviewed heads and passing workflows.

| PR | Implementation and existing evidence |
| --- | --- |
| [#334](https://github.com/pradeep5849/Salespunch360/pull/334) | Project material report catalogue and favorites respect cost permissions. A084-F17 retains its original browser and native acceptance criteria. |
| [#335](https://github.com/pradeep5849/Salespunch360/pull/335) | Invoice, item and customer profitability uses the correction posting period and reconciles with the ledger. |
| [#336](https://github.com/pradeep5849/Salespunch360/pull/336) | GST working reports include the dated reversal and replacement in the correct periods. |
| [#337](https://github.com/pradeep5849/Salespunch360/pull/337) | Web and mobile expense continuation stays stable when new transactions arrive. The browser fixture also verifies older-row search and branch filtering. |
| [#338](https://github.com/pradeep5849/Salespunch360/pull/338) | Compact profitability cards identify same-named parties. Native payment links honor the authorized type. |
| [#339](https://github.com/pradeep5849/Salespunch360/pull/339) | Both Manager roles can create leads for their own team. Web tax validation and cheque receipt behavior retain the established rules. |
| [#340](https://github.com/pradeep5849/Salespunch360/pull/340) | Saved import navigation, report filters and export parity, and authorized nonfinancial subcontract drafts have Kotlin and isolated backend evidence. |
| [#341](https://github.com/pradeep5849/Salespunch360/pull/341) | Tax dialog focus restores after dismissal and save. Android tests established recovery after a failed refresh and use of the cancelled filter. |

This reconciliation addresses a remaining Android expense gap in A052-F09. A failed refresh keeps the last result for the same filters and route. Changed scope and access denial clear the rows. The initial error, stale results, and successful empty result render distinctly. An in-progress edit and its request identity survive refresh. The expanded Kotlin regression also checks the A052-F10 All, Cancelled, detail and Posted paths. Installed interactions remain in the device certification queue.

The consolidated local regression passed 85 tests across nine expense, reporting, tax, authorization and receipt suites. The reconciliation PR uses the existing mandatory Android, Web, migration and Lighthouse jobs. Deployment follows Hostinger's automatic workflow.

## Resolved low-stock blocker

A186-F01 now uses explicit warehouse assignments for never-stocked products. Previously stocked zero-balance positions remain eligible, and unassigned never-stocked combinations stay excluded. The shared eligibility powers Web and the Android API. The A186 PR introduced a new business table, which the restore guard correctly refused until it was reviewed. The follow-up includes assignments in backups and recreated the saved assignment while removing a later one in an isolated restore. The existing backup schema-version policy still applies. A combined 21 focused tests passed. [A186 PR](https://github.com/pradeep5849/Salespunch360/pull/342)

Both PRs hit the same new dependency gate when the advisory range for unzipper expanded to include 0.12.4. The ExcelJS-scoped override now pins 0.12.5. Full and production-only npm audits reported zero findings, and the four XLSX compatibility regressions passed. [GHSA-2756-j7rr-9464](https://github.com/advisories/GHSA-2756-j7rr-9464)

The register records exact progress. Audit closure remains open for the acceptance gaps listed there.
