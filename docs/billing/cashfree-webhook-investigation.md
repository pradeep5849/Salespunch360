# Cashfree webhook test investigation

## Evidence and limits

- Canonical endpoint: `https://www.salespunch360.com/api/billing/cashfree/webhook`.
- Configured dashboard version reported by the owner: `2023-08-01`; success, failed and user-dropped payment events selected.
- Hostinger inspection on 2026-11-28 UTC found the `CASHFREE_ENV`, `CASHFREE_APP_ID` and `CASHFREE_SECRET_KEY` keys present. Values are masked; this proves neither production mode nor validity/merchant matching of credentials. No credentials were read or changed.
- At initial inspection, the deployed app was the PR #262 build (last deployed `2026-11-28T21:12:10Z`); the automatic PR #263 deployment was running. PR #263 does not change the webhook.
- Hostinger runtime logs contained startup messages and unrelated stream-listener warnings, but no webhook outcomes. The old route did not log any response outcome, so absence of a log cannot establish that Cashfree was blocked before reaching the route.
- A direct unsigned diagnostic POST from this task was blocked at the task's outbound CONNECT proxy (`server: envoy`, HTTP 403), before reaching the website. This is NOT evidence that Hostinger rejected Cashfree. The network grant request did not complete; no network settings changed.
- No Cashfree test request headers/body, response status or exact test timestamp were available during initial investigation. The precise cause of the reported dashboard test failure remains unproven until a correlated retry is observed.

## Confirmed code defects repaired

Cashfree's official payment-webhook documentation includes a `2023-08-01` sample with a non-UUID order ID (`order_OFR_2`). The old route rejected this signed envelope with HTTP 400 because it required a UUID before determining whether the notification belonged to SalesPunch360. A signed UUID sample with no matching local order returned 404.

The route now validates the bounded Cashfree ID format, authenticates the unchanged raw body first, and acknowledges signed non-local/unknown orders with HTTP 200 without activation. Non-UUID IDs never reach the PostgreSQL UUID lookup. Known local orders still require a valid success payload, independent server-side gateway verification, exact payment ID/value/currency agreement, environment agreement and the existing transactional activation authority. Signed malformed JSON now returns 400 instead of a retryable 503.

Every handled POST response now has a server-generated `X-Request-ID`, no-store JSON response and a `CASHFREE_WEBHOOK` outcome log. Logs contain only time, fixed outcome code, generated correlation ID and elapsed duration. They exclude payloads, signatures, credentials, customer/order/payment IDs and exception messages.

## Response interpretation

| Status/code                                              | Meaning / next action                                                                                                                                                               |
| -------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 401 `SIGNATURE_HEADERS_MISSING`                          | Request reached the app without both signature headers. A dashboard connectivity probe is not exempt from verification.                                                             |
| 401 `SIGNATURE_INVALID`                                  | HMAC, timestamp format or five-minute replay window failed. Check the matching production PG secret, original raw body and synchronized clocks. Do not print secrets or signatures. |
| 400 `INVALID_JSON` / `INVALID_EVENT` / `INVALID_PAYMENT` | Authenticated request has an unsupported/malformed envelope or success payment. Obtain a redacted test shape for comparison.                                                        |
| 200 `NON_LOCAL_ORDER_IGNORED` / `UNKNOWN_ORDER_IGNORED`  | Authenticated sample/unrelated order acknowledged; no subscription/payment mutation or gateway verification occurred.                                                               |
| 200 `EVENT_IGNORED`                                      | Authenticated non-success event acknowledged; no activation. Failed/dropped attempts remain retryable.                                                                              |
| 200 `PAYMENT_PROCESSED`                                  | Known local order independently verified and passed to idempotent activation.                                                                                                       |
| 409 `PAYMENT_ENVIRONMENT_MISMATCH`                       | Never reinterpret a sandbox order as production.                                                                                                                                    |
| 503 `CONFIGURATION_UNAVAILABLE`                          | Cashfree mode/credentials absent or invalid locally. Configuration presence is not credential validation.                                                                           |
| 503 `PAYMENT_NOT_CONFIRMED` / `PROCESSING_FAILED`        | Retryable gateway/database/activation failure; no manufactured success.                                                                                                             |
| CDN 403, HTML/challenge, no application request ID       | Investigate edge/access logs for that timestamp and path. Lack of an application ID alone does not prove WAF filtering.                                                             |
| 421                                                      | Wrong apex API host. Use the canonical `www` URL; do not redirect signed POSTs.                                                                                                     |
| 405                                                      | Wrong method. Cashfree documents a POST connectivity test. GET/HEAD is not payment verification.                                                                                    |

## Middleware, CDN and delivery overlap

The route does not require session authentication, cookies or a browser origin. The proxy passes canonical `www` API requests through; apex API requests deliberately return 421. CSP and browser CORS do not authenticate or govern Cashfree's server-to-server POST. No middleware, CDN/WAF setting or signature/replay safeguard was changed.

Current `createCashfreeOrder` sends only `order_meta.return_url`, not `notify_url`. No `NOTIFY_URL`/`notify_url` setting or sender exists elsewhere in the repository or in the Hostinger key list. Thus current code adds no second webhook delivery path alongside the dashboard configuration. Older remote orders or duplicate dashboard registrations cannot be enumerated through the available integrations. Inspect those in Cashfree if duplicate delivery is observed.

Repeated deliveries still use `activateVerifiedPayment`'s advisory locks, unique provider-payment identity and existing payment/subscription/job/conversion deduplication. No second webhook sender or fulfilment path was added.

## Safe next verification

1. Wait for the merged fix's Hostinger deployment to complete; record its commit/build ID.
2. In the production Merchant Dashboard (matching the configured merchant credentials), click Test once on the saved canonical endpoint. Record exact UTC time, response HTTP status, request ID and redacted test envelope/header names. Do not initiate a real payment.
3. Match `X-Request-ID` to the `CASHFREE_WEBHOOK` runtime outcome. If there is no correlated app request, ask Hostinger for POST access/WAF logs for the canonical path and timestamp.
4. If the probe is unsigned, it must remain 401. Cashfree's troubleshooting documentation permits continuing endpoint setup after a failed connectivity test and selecting events manually. A failed unsigned probe is not proof that signed deliveries fail; a provider-signed test delivery is needed to verify that separately.
5. Do not run broad historical batch resends without reviewing their payment effects. No payment, subscription activation, campaign launch or production credential mutation was performed in this investigation.

Official references:

- https://www.cashfree.com/docs/payments/online/webhooks/configure
- https://www.cashfree.com/docs/payments/online/webhooks/troubleshooting
- https://www.cashfree.com/docs/payments/online/webhooks/signature-verification
- https://www.cashfree.com/docs/api-reference/payments/latest/payments/webhooks

## Follow-up: signature rejection diagnostics (29 November 2026 IST)

Hostinger logs confirm two requests reached the deployed handler at 03:47:44 and 03:49:49 IST (2026-11-28 22:17:44 and 22:19:49 UTC). Both returned the old generic `SIGNATURE_INVALID`. These requests therefore were not blocked before the app by CDN or session authentication. The historical logs do not contain enough data to reclassify them retrospectively.

The verifier now reports the first failed guard in order: timestamp format, timestamp window, signature format, then HMAC mismatch. All four return 401 and stop before database, gateway verification and subscription activation. The boolean `verifyCashfreeWebhook` wrapper remains compatible for existing callers. Only failure classification changes; timestamp bounds, signature format, raw-body concatenation, SHA-256, Base64 decoding and constant-time comparison remain the same.

Official Cashfree documentation specifies Base64(HMAC-SHA256(PG merchant secret, exact timestamp header + exact raw body)). The implementation follows this formula, with signature verification before JSON parsing. A synthetic fixed vector independently calculated using Python verifies decimal formatting and UTF-8 byte preservation. The application's five-minute freshness check is an additional retained replay/clock control, not an inference from the payload's `event_time`.

The official configuration/troubleshooting documentation describes a dashboard POST connectivity test but does not establish whether that test always generates a fresh timestamp. Static timestamps in documentation examples are not evidence of live dashboard behavior. Do not assume dashboard probes are fresh, unsigned, or exempt: use the new outcome on the next test. A stale/future dashboard timestamp must still be rejected, even with valid HMAC. No window extension, timestamp substitution, test-marker exception or signature bypass is added.

The owner confirmed that `CASHFREE_ENV=production` and the App ID/secret are a matching pair from the same production Payment Gateway merchant account as the configured webhook. A metadata-only Hostinger check independently confirmed the three keys are present and values are masked. Credential values were not retrieved, compared, printed, changed or regenerated; merchant consistency is owner-confirmed rather than independently proven by the masked API. No real payment was initiated.

After deploying this follow-up, click Test once and correlate its response/request ID and exact time with the `CASHFREE_WEBHOOK` log. Historical `SIGNATURE_INVALID` outcomes alone cannot prove HMAC mismatch or expiry. No checkout, pricing, activation, Android, analytics or CDN change is part of this follow-up.
