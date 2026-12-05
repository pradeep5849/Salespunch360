# Native inventory follow-up 3: detail destinations

27 November 2026. Audit only at application revision `7ae78254574f101073e9bd0fb32cf71d53a5c30e`. Current UI and application code unchanged; no PR or deployment.

## Scope

This slice traces existing detail paths and ID consumers for Account Sales, Purchase, Project, Expense and Payment, plus their shared mobile adapters. Partial evidence is attached to original N156, N215, N249, N256, N259, N260 and N262. PaymentDetailScreen is a current source symbol outside those original named screen rows; it is recorded by path rather than assigned an invented original ID.

| Path or transition | Observation |
| --- | --- |
| `/account/sales/{id}` | Dispatcher passes last path segment to Sales screen; actual mobile adapter explicitly supports non-invoice Sales types, including credit notes |
| `/account/purchases/{id}` | Dispatcher passes last segment to Purchase screen; detail adapter supplies separate confirm/post capabilities |
| `/account/projects/{id}` | Path segment is passed to Project screen's initial route; this is not whole Project workflow acceptance |
| `/account/expenses/{id}` | ID reaches Expense ViewModel open path, with branch query context separately passed |
| `/account/settlements/{id}` | ID reaches PaymentDetailScreen and authenticated settlement GET; shared detail applies ledger-role, company, branch, project-manager and module policies |
| Payment → Sales invoice | Application href uses handled `/account/sales/{id}` route |
| Payment → Purchase bill | Application href uses generic `/account/transactions/{id}`, which has no native detail handler |

Paths above use `/workspace` as their prefix. Table observations are partial source traces unless explicitly described as mocked producer execution. A passed ID is not proof that the requested record loads successfully on a device.

## New open finding

**N156-F02 — Medium: Vendor Payment linked purchase document has an unhandled native destination.** The real shared detail producer, called with a mocked vendor-payment allocation, returns `/workspace/account/transactions/{purchaseBillId}`. Mobile GET returns that link unchanged, and PaymentDetailScreen navigates to it. NativeAccountApp handles Sales/Purchase detail prefixes but lacks a generic transaction-detail handler, so this link reaches its destination notice. The customer-receipt invoice path is different and handled.

See the [register](audit-register.json). Fix later with a type-aware native destination or authorized generic-detail dispatcher. Do not widen access or change shared web href behavior accidentally. No real ledger mutation or device click was used to demonstrate the gap.

## Validation and correction

Final run: **23 passed, zero failed/skipped**. Four new temporary mocked-producer cases cover vendor application href, customer invoice href, missing-record null result and rejection of an actor without an Account role. They also inspect company/assigned-branch query constraints. Nineteen existing cases cover shared purchase capability/scope behavior, Project/money and Expense contracts, and item-reference validation. These include source/mocked checks, not real database or Kotlin runtime acceptance.

Initial run: 22 passed, one failed because the audit test incorrectly assumed Data Entry has no ledger read permission. Current role policy allows it. The corrected test uses an actor without an Account role; no application permissions were changed, and no Data Entry security defect is recorded. Both initial and final outputs are preserved. The four-case probe is archived as text and removed from application source directories.

No installed Android, emulator, production login, actual payment, journal/stock mutation or browser acceptance occurred. Earlier native context/type/import/report findings remain open. Continue next with method-level API authorization and error behavior for the mapped native flows, then remaining native symbols and cross-platform acceptance.
