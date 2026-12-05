# A202 — Bill Wise Profit

Audit only, 23 November2026, merged source7ae78254. Two open findings: document charges recorded in income are absent from report revenue/profit; invoice/line materialization has no cap or stable ordering. See register for exact evidence and scope limits. Shared item/party effects are linked, not duplicated.

Synthetic invoice100 + freight10 + other5 + roundOff0.25 posts income115.25 but reports100. Actual sale100/cost60 less physical return25/cost15 yields net revenue75, COGS45, profit30. Native credit-note navigation is valid through mobileSalesDetail; initial invoice-helper suspicion was rejected.

Shared A202–A203 verification: nine SQL,20 existing baseline,three SSR checks passed, zero failed/skipped. No production operation or installed-device/browser acceptance. Findings remain OPEN; no implementation. Next A203.
