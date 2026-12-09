# Retention enforcement follow-up 1

27 November 2026. Audit only at application revision `7ae78254574f101073e9bd0fb32cf71d53a5c30e`. No implementation, real tenant purge, real private-file deletion or production action.

## New finding: SVC230-F01

Medium, open, confirmed using the real expired-visit cleanup producer on isolated PostgreSQL. An expired unlinked visit is deleted successfully. An expired visit referenced by a lead with source CUSTOMER_VISIT causes cleanup to fail on `leads_source_visit_check`.

The constraint requires source CUSTOMER_VISIT exactly when sourceVisitId is nonnull. Retention clears sourceVisitId without changing source in the same update. PostgreSQL rejects that update; the transaction rolls back, preserving the linked lead and visit. The cleanup CLI reports failure rather than completing that selected batch. Production occurrence, affected volumes and schedules were not inspected.

This is **different from TST326-F01**, the missing mock method in permanent tenant-cleanup tests. Those three historical broad-suite failures remain unresolved. Here, actual application retention SQL fails with a valid persisted source-lead fixture; passing this audit probe confirms the defect rather than fixing it.

Choose a history-preserving retention policy for linked source visits before implementation: retain/skip appropriate linked records or perform a constraint-consistent atomic detach with explicit provenance semantics. Do not merely relax the constraint or erase lead-source history. Add later-batch, follow-up-linked, photo-queue and rollback cases when correcting it. No product decision is needed merely to record the finding, and no policy/code was changed.

## Checks and scope

**60 passed, zero failed/skipped:** two new real database producer cases and58 existing cutoff, mocked retention/tenant cleanup/recycle list/retention/maintenance-route checks. The new fixture applied all169 repository migration SQL files in order to an owned localhost-only PostgreSQL16 *_ci database. Generated fixture company/user/branch/visits/lead were the only business data present. File-deletion retry was mocked, so no private object was removed. The container was removed after checks.

Source review also traced:

- Tenant purge dry-run/confirmation and Super Admin protection, locked re-inventory and residue checking; storage removals occur after database commit with retry recording. No real tenant deletion executed.
- Account Recycle Bin activation grace/cutoff, bounded candidate selection, locked record checks, inbound FK/logical-reference retention and error counters. Existing mock checks are not proof of every real linked history.
- Protected recycle maintenance route returns no-store and an error status on failed work; deployment/activation remains unverified.

Original SVC197 storage retry, SVC208 cleanup database, SVC209 tenant purge and SVC230 visit retention receive partial evidence. These paths have different evidence levels; do not generalize the two real SQL cases to all of them.

No browser/device, live scheduler, real storage, historical production cleanup, or full-suite rerun occurred in this slice. Temporary probe is archived as text and removed from application directories. The newer follow-up scope now has18 distinct open findings; that excludes historical unresolved A001–A201 acceptance/findings.
