# PDF inventory check and continued audit

3 December 2026 (India). Read-only audit against main `65aa22cd3d80fc498cc4a15643700986240c1ebc`.

## PDF reconciliation

Reviewed the uploaded **SalesPunch360_Inventory_and_Audit_Status.pdf**, prepared 8 October 2026 from revision `e975847a054362315027306740b4fff13aeb87b3`. It is expressly an initial discovery inventory, not a completed audit or present-day implementation report.

Extracted text with `pdftotext -layout` and matched all recognized inventory identifiers against the saved original-item register. **4,567 unique IDs match exactly; zero missing and zero extra.** Settings identifiers appear in different PDF columns, so matching only the beginning of each line misses 247 settings entries; the complete text match includes them. This verifies identifier coverage, not correctness of every label/path or completion of each item. The dated reconciliation JSON records the PDF hash, category counts and all per-ID matches.

## Continued current-main verification

- **294 existing report tests in 36 files passed**, zero failed/skipped. Included report calculation, filtering, display/export and PDF tests. Two report integration files were deliberately excluded because this batch has no isolated SQL fixture. No full-ledger or visual PDF acceptance is claimed.
- **28 mobile API detail probes passed**, zero failed/skipped. The real GET route handlers with mocked authentication/domain services still map missing Sales/Purchase documents (`NOT_FOUND`) to generic HTTP 500: **API075-F01 remains open**. Authentication rejection, controlled forbidden/module errors, safe unexpected-error output and malformed Expense PATCH cases passed within this mock boundary.
- **8 profit service probes passed**, zero failed/skipped: six current baseline cases plus two fresh defect probes. **A202-F02 remains open**: document materialization has neither `take` nor stable `orderBy`; production-scale performance impact is not measured. **A203-F01 remains open**: distinct same-named parties with equal values have indistinguishable rows and no detail links. This does not claim the party identities are merged internally.

This continuation adds **330 passing checks** in three batches; it is separate from the earlier 57-check batch. A202-F01 remains supported by earlier financial-producer evidence and current source comparison; it was not rerun with a real SQL producer here. Green baseline tests do not close the reproduced findings.

The 29-finding queue is preserved: 28 implementation candidates, one existing branch fix awaiting browser acceptance. Further full-inventory acceptance is still pending; 4,567 rows must not be presented as 4,567 completed workflows. No application/UI code, repository tests, database, production configuration, OTP or payments were changed. No PR, merge or deployment occurred.
