# A202–A203 profitability audit follow-up

23 November 2026. AUDIT ONLY at merged revision 7ae78254574f101073e9bd0fb32cf71d53a5c30e. The prior web inventory ended at A242, but the deeper runtime/native follow-up stopped at A201. This resumes at A202; it does not invent A243 or repeat the old source-only pass as new runtime acceptance.

Three distinct open findings: A202-F01 posted charges missing from line-based profit; A202-F02 uncapped/unordered materialization (query confirmed, production-scale impact not measured); A203-F01 same-named parties have indistinguishable name-only output. The first two are shared across item/invoice/party profitability and are not counted again for A203.

Nine guarded real PostgreSQL probes, 20 existing baseline checks and three actual server-render probes passed: 32 total, zero failed/skipped. Shared counts are not per-page totals. The fixture applied all169 migrations to a new localhost-only database; synthetic producers posted invoices, purchases and credit notes only inside that isolated fixture. Saved tracked sale/return costs reconcile to posted COGS45 and net profit30. Scope expansion and restricted roles were rejected; foreign-party filtering returned empty results. Existing exact-cent formatting/export tests remain separate from real financial producer checks.

A suspected native credit-note link problem was rejected after checking the actual adapter: mobileSalesDetail explicitly accepts CREDIT_NOTE and returns its generic detail, even though the internal invoice-only saleDetailForActor rejects it. The real adapter probe passed. No broken native destination is recorded.

No application/UI implementation, PR, merge, deployment, production-data or real-accounting mutation. Temporary probes are archived as text and removed from application directories. These are service/query and SSR checks, not installed Android/browser visual acceptance, statutory validation or production ledger reconciliation. No reference image is required for this backend/shared-current-UI audit. Next A204 — GST / Tax report.
