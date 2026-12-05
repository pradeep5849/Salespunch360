# Telecalling handoff status transitions

27 November 2026. Audit only at app revision `7ae78254574f101073e9bd0fb32cf71d53a5c30e`.

## TELECALLING-STATE-F01 — Completed handoffs can regress through stale updates (Medium)

Both web `updateSalesAction` and native `mobileUpdateSalesAction` authorize the actor, but do not select current status or constrain UPDATE by an expected status. A delayed Acknowledge request therefore sets ACTION_TAKEN back to ACKNOWLEDGED while retaining actionedAt. A second completion also overwrites actionedAt with NOW rather than preserving first completion. This is one shared transition/idempotency finding, not an authorization bypass.

The web page only offers Acknowledge for PENDING and completion for non-ACTION_TAKEN; Android SalesHandoffCard filters completed actions out. Server acceptance of a stale valid request defeats those UI lifecycle guards: completed work can reappear as open after a second tab/device response. No special request or changed permission is required beyond an authorized stale submission.

Four focused probes passed: actual web and mobile mutation services accept the terminal→acknowledged sequence and issue repeated completion writes. A stateful mocked SQL adapter records generated queries and applies requested status; this is not real PostgreSQL execution or an actual concurrent-device race. Source SQL independently establishes missing status predicate and NOW timestamp behavior. Company and assignee/supervisor scope remain intact.

Suggested future repair: atomic allowed-transition predicates and idempotent completion timestamps, tested with real concurrent updates. No repair implemented. Callback reconciliation uses a separate lead lock and transaction; its existing SQL integration tests were previously read, not rerun here. Do not infer that callback races have fresh acceptance from these handoff probes.

Newer-scope total20 open, excluding historical unresolved findings. No UI/app changes, production writes, PR, merge or deployment. Probe archived as text and removed.
