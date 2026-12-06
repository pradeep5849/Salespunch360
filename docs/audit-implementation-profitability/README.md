# Audit implementation: profitability report accuracy and bounds

Addresses the two reproduced A202 findings, shared with item and party profitability:

- Invoice and party report revenue now includes the same posted document-level freight, other charges and round-off credited/debited by the commercial posting service. Credit notes reverse these amounts. Item rows remain line-only; no header charge is fabricated as item revenue. When a product filter narrows a document to selected lines, charges are explicitly excluded because the app has no saved allocation policy for those lines. Report notes disclose that policy.
- Profitability source documents are selected in stable issue-date/id order and bounded to 5,000 documents and 100,000 matching lines. Over-limit reports fail with a clear message and HTTP 422 for exports/mobile; they do not return partial financial totals. Existing filters, branch/tenant scope, cost movements, credit-note handling and export projections are retained.

Regression coverage now includes posted charge addition/reversal, multi-line documents (charges counted once), party aggregation, line-only/product-filter behavior, stable ordering, explicit bounds and rejection rather than truncation. Local tests could not run in this environment because npm dependencies were unavailable and the workspace disk limit stopped dependency installation. CI is the validation gate; results are pending.

No UI layout, schema, payment behavior, production data, or Android source code was changed. The shared report service and native report error contract are covered; device rendering is not claimed.
