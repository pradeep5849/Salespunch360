# Unpaid order cancellation

## Confirmed problems

Web Payment History linked Cancel unpaid order to the general pending-payment page, which also displays Cashfree checkout. The pending page hid cancellation once a gateway-start marker existed. The shared backend refused every started gateway order without reconciling it; Android therefore hid Cancel for those orders too.

## Resulting flow

- Web Cancel links open `/workspace/billing/cancel?order=…`. This page has explicit confirmation and no Cashfree component or launch/recovery query handling. Successful server action returns to Payment History; cancellation errors stay on the cancellation-only page. Payment History shows the persisted `CANCELLED` status.
- The existing Recover pending payment link and checkout/status/receipt flows are unchanged.
- Android retains a dedicated confirmation dialog. Payment controls are hidden during confirmation/cancellation, and an in-flight checkout/status action disables Cancel. Successful cancellation explicitly reloads Payment History rather than resetting navigation to the billing hub.
- Android and Web use the same authorized company-scoped cancellation service. Account-only billing restrictions remain intact.

## Safety boundary

The service takes the existing company lock and the same order row lock used by activation, then checks local pending/captured state. The row lock also serializes with checkout's atomic start marker: a checkout that loses cancellation cannot create a remote session. A checkout already creating an order leaves a marker, and a gateway 404/timeout is treated as uncertain rather than safely absent.

For a gateway-started order, the configured sandbox/production environment must match the persisted order environment (legacy null means sandbox). Historical sandbox orders are never sent to production credentials. No new credentials, fallback credentials or environment switching is introduced. Unstarted local orders can be cancelled without gateway access.

Gateway reconciliation checks order identity, exact stored INR amount, order status and payment attempts. Captured/successful attempts prevent cancellation. Pending, on-hold, unknown, malformed or unavailable states fail closed. Eligible ACTIVE orders use authenticated `PATCH /orders/{id}` with `order_status: TERMINATED`, retaining API version 2023-08-01. The order and payment list are independently read again afterward. `TERMINATION_REQUESTED` is not sufficient: only final TERMINATED/EXPIRED with safely resolved unsuccessful attempts permits local cancellation.

Network work remains under the locks to exclude concurrent checkout/activation mutations. Five bounded 15-second gateway calls fit within a 90-second transaction timeout. If termination succeeds remotely but the transaction fails, the local order stays pending and a later explicit retry safely reconciles the terminal remote state. A remote side effect is never assumed rolled back. Paid-order errors direct users to existing recovery rather than another checkout; cancellation does not activate subscriptions or manufacture receipts.

Repeated successful cancellation is idempotent and produces one cancellation audit. Existing payment advisory locks, unique provider-payment IDs and transactional subscription activation are unchanged. Gateway termination success is authoritative only after independent reads; local expiry alone does not prove an in-flight payment ended.

## Validation

Regression tests cover dedicated Web confirmation and history routing, server-action confirmation/errors/redirects, mobile authorization and error mapping, native confirmation/checkout exclusion and navigation, both gateway environments, PATCH method/auth/version, asynchronous termination, successful/pending/unknown attempts, malformed responses, environment mismatches, timeouts/404s, and real PostgreSQL races with checkout and duplicate activation/cancellation.

The existing analytics activation fixture now explicitly mocks an uncertain gateway response for its cancellation assertion so tests never call real Cashfree. No analytics implementation or webhook signature verification is modified. No production order is cancelled and no real payment is initiated by automated tests.

References:

- https://www.cashfree.com/docs/api-reference/payments/latest/orders/terminate-order
- https://www.cashfree.com/blog/late-payment-authorisation/
