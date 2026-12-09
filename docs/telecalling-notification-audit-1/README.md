# Telecalling handoff notification audit

27 November 2026. Audit only at unchanged application revision `7ae78254574f101073e9bd0fb32cf71d53a5c30e`.

## TELECALLING-NOTIFY-F01 — New Sales handoffs do not alert assigned Sales user (Medium)

Web and mobile record-call services insert lead_sales_actions for INTERESTED, WANTS_VISIT and WANTS_QUOTATION when caller differs from lead owner, but emit no corresponding Sales notification. The recipient must discover the new work by opening the handoff queue. Existing reminder generation scans follow_up_tasks, not lead_sales_actions, so it does not supply this missing immediate handoff event. This is application notification creation, not a demonstrated transport/push-provider failure.

17 cases passed: eight new actual record-call/callback reconciliation probes and nine existing notification-service cases. For each of three handoff results in both web/mobile, handoff insert is issued and notification spy remains untouched. Two callback controls do invoke the notification service for the caller with a follow-up navigation target, confirming the instrumentation reaches the actual callback producer. Auth/billing/database and notification persistence are mocked; no actual call, SQL write, email/push or device delivery occurred.

Existing notification tests cover recipient/company checks, deduplication, scoped unread/list behavior and follow-up reminder escalation. The successful callback route string was inspected; browser/native opening was not executed. Existing correct reminder behavior does not close the separate missing-handoff event.

Suggested future implementation: idempotent transactional handoff notification to current Sales owner, appropriate handoff/lead navigation, and reassign/history policy consistent with other handoff findings. No repair performed. Newer-scope total22 open; historical findings excluded from that count.

No application/UI changes, production writes, PR, merge or deployment. Temporary probe archived and removed.
