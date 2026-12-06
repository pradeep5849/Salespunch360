# Audit implementation: standalone expense tax in GST / Tax report

Addresses finding `A204-F01`.

The GST / Tax report now adds standalone expenses to inward recorded tax when
their journal entry is effective at the report cutoff. Queries preserve the
company, authorized branch and transaction-date scope. Draft, unposted, voided,
and non-expense income rows do not contribute. Expense rows use the saved
transaction number and are labeled `Standalone expense`; no customer/vendor
identity or input-tax-credit eligibility is inferred. The report continues to
show saved component amounts and commercial credit/debit notes keep their
existing signed treatment.

Focused regression tests cover inclusion, effective-journal filtering,
company/branch/date query scope and inward/outward totals. No schema, ledger,
payment, or report layout changes are made. Test execution is pending GitHub CI;
local dependency installation is unavailable because the workspace disk limit
was reached during the prior installation attempt.
