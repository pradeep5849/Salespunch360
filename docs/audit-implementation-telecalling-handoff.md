# Telecalling handoff lifecycle

This change addresses the backend findings `TELECALLING-STATE-F01` and `TELECALLING-NOTIFY-F01` for both Web and Android API calls.

- Handoff status changes now use conditional updates. A stale acknowledgement cannot move completed work back to `ACKNOWLEDGED`.
- `actionedAt` and `acknowledgedAt` preserve their first recorded timestamps when requests are repeated.
- A newly created handoff sends an idempotent in-app notification to the lead's current Sales owner in the same database transaction, so the handoff and notice commit or roll back together.
- The existing lead owner, company, role checks and telecaller notification restrictions remain in place.

Regression coverage exercises both Web and Android call entry points and the concurrent/idempotent transition cases.

`TELECALLING-ASSIGN-F01` remains open for a product decision: when a lead changes owner, should an already acknowledged handoff transfer to the new owner or remain assigned to its original recipient? No reassignment behavior was changed here.
