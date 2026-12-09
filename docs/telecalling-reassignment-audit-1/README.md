# Lead handover and Sales handoff consistency audit

27 November 2026. Audit only at unchanged app revision `7ae78254574f101073e9bd0fb32cf71d53a5c30e`.

## TELECALLING-ASSIGN-F01 — Pending Sales handoffs remain with former lead owner (Medium)

`editLeadForActor` locks/updates the lead and transfers unstarted pending follow-up tasks to the new Sales owner, but performs no transfer of pending/acknowledged `lead_sales_actions`. Handoff listing/update services authorize from the stored handoff assignedUserId, not the current lead owner. After handover, the new owner cannot action that handoff; the former owner still can. This can strand work in the former employee queue and expose its lead title/phone/call notes to a former assignee, subject to continued workspace access. Company scope remains; no cross-company exposure established.

Nine passing checks: two new probes execute actual lead edit plus mobile handoff update with stateful mocked adapters, and seven existing follow-up reassignment controls. The probes observe the lead/task transfer, absence of a handoff write, rejection of new owner and acceptance of old handoff owner. Mock persistence deliberately retains the existing handoff until explicitly updated; it does not emulate database triggers. Source search found the relevant handoff schema migrations and no handover trigger/cascade for assignment; list/update code explicitly reads handoff ownership. No real SQL, concurrent handover, HTTP route, browser or device acceptance is claimed.

Web and native handoff queries share the stored-owner model. Distinct from stale status regression (TELECALLING-STATE-F01) and Manager search scope (TELECALLING-SCOPE-F01). Suggested future repair: reconcile open handoffs atomically during lead transfer and test old/new access and notifications, while keeping completed history intact. No repair performed.

Newer-scope open findings total21. Historical findings remain separate. No application/UI or production changes, PR, merge or deployment. Temporary probe archived as text and removed.
