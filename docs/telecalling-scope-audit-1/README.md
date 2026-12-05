# Telecalling search and callback audit

27 November 2026. Audit only at app revision `7ae78254574f101073e9bd0fb32cf71d53a5c30e`.

## TELECALLING-SCOPE-F01 — Field Manager search drops team visibility (High)

Actual `listTelecallingLeads` composes `{companyId, ...actorLeadWhere(actor), ...searchWhere}`. Field Manager visibility uses an OR for self/team; nonblank search supplies another OR and overwrites it. The resulting Prisma query retains company scope but no Manager/team restriction. Matching leads belonging to other teams in the same company can therefore enter the returned list (up to250, including name/phone/owner). MANAGER_ONLY uses a separate assignedUser key and retains its restriction. No cross-company exposure established.

Two new probes invoke the actual service with mocked auth/database and capture the precise query. They reproduce loss of the Manager restriction and preserve the Manager-only control. This establishes query construction; no real unauthorized database retrieval, HTTP/browser or Android device acceptance was performed. Suggested future fix: combine visibility and search with AND, with a real scoped-query regression. No fix is implemented in this audit.

Existing callback date, permission and UI contract tests also execute in this batch; see results.json for counts. Source trace confirms callback tasks are reconciled in the call transaction, scoped by caller, and lead follow-up cache is synchronized. Existing gated database integration tests were read but not executed here; no new atomicity/concurrency acceptance is claimed.

Newer-scope findings:19 open (previous18 plus this finding). Historical unresolved findings remain separate. Manager own-team lead creation remains expected behavior; withdrawn ACT077-F01 stays withdrawn.

Temporary probe removed after archiving. Application/UI and production data unchanged. No PR, merge or deployment.

Mobile extension: [follow-up evidence](../telecalling-scope-audit-2/README.md) confirms the same query-composition defect in Android API queue search. It is the same finding.
