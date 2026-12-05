# API error boundary repairs

Implements API075-F01, API045-F01 and API-CONSENT-ERROR-MAPPING-F01 without UI changes.

Missing scoped purchase/sale detail returns opaque 404 instead of an unexpected-error 500. Only the explicit detail categories and NOT_FOUND code are mapped; unexpected failures retain safe correlation IDs and logging.

Import preview authenticates before parsing the upload. Missing, empty, oversized or malformed multipart files return 400 without running preview; failed authentication remains 401/403. Existing parsing, permissions, import matching and confirmation behavior remain unchanged.

Consent requests preserve authentication failures as 401/403 and malformed JSON as 400. Infrastructure/storage failures remain sanitized 503. Strict payload, origin, privacy-signal, consent and no-store rules remain enforced. No consent banner or analytics event behavior changed.

New regressions against unchanged main: 55 passed and 13 expected failures. Patched with existing mobile contracts: 82 passed, zero failed/skipped. Changed-source lint and full typecheck passed locally. CI remains required before merge. Mocks use synthetic identity only; no live provider or consent mutation occurred.
