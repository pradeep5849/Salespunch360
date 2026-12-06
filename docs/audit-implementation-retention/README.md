# Audit implementation: retention and tenant purge safeguards

This focused backend change addresses two reproduced audit findings:

- `SVC230-F01`: when six-month retention deletes a customer visit, any lead sourced from that visit now changes its source to `OTHER` in the same update that clears `sourceVisitId`. This keeps retained lead history consistent with the database source/reference constraint. The lead and its follow-up history are preserved.
- `TENANT-PURGE-ACCOUNT-GUARD-F01`: the transaction-scoped `app.account_cleanup_company_id` guard is set before the explicit additional-tenant-table deletion loop, which includes protected commercial attachments. It is cleared after account-table cleanup; transaction rollback restores state if cleanup fails.

Focused regressions were added to the existing retention service and tenant cleanup database suites. Local execution is blocked in this environment because npm dependencies could not be installed: the default cache path was invalid, and a task-specific install exhausted the remaining workspace disk before completion. The partial install/cache was removed. CI is the validation gate; no test result is claimed until its checks finish.

No production data, UI, schema, payment, or customer state was changed.
