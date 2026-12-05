# Pre-existing CI failure repair

Dependent on reports PR #301. Changes are isolated in `fix/full-validation-baseline` and its own PR, targeting the reports branch so the complete combined suite can pass before either change reaches main.

## Investigation

The original reports comparison found 54 failures also present on unchanged main (63 before the nine report-test repairs). These 54 failures span 18 test files. The services were reviewed against their current contracts; none required a production-code change.

| Cause | Repair and retained protection |
|---|---|
| OTP origin mock retained a rejected implementation after the untrusted-origin test | Restore the trusted-origin mock for each test. Keep missing/untrusted-origin, quota, authentication, malformed-proof and identity-conflict rejection assertions. |
| OTP fixtures no longer matched the admin-assigned-phone requirement | Use an assigned phone for the valid path, assert assignment mismatch before recovery, and independently assert UID recovery rejection. Add first-use absent/mismatched phone rejection cases. No Firebase or OTP implementation changed. |
| Office-attendance policy introduced in PR #247 contradicted older role tests | Office Managers/Telecallers can mark office attendance; field visits, travel and other forbidden operations remain denied. Exercise geofence rejection with office staff, GPS rejection with field staff. |
| Attendance/push fixtures omitted authoritative Sales roles | Populate the locked user fixture with the role used by the scenario so GPS and post-commit push assertions actually execute. |
| Overview queries now include paid Telecaller office attendance | Assert the complete tenant/hierarchy/active-identity predicate, including the narrow Telecaller alternative. |
| Employee/device/Telecaller and tenant-cleanup transaction mocks lacked current methods | Supply read-only device and billing metadata mocks and the constraint-deferral transaction method; retain tenant, atomicity, rollback and failure-stage assertions. |
| Travel mutations moved inside transactions and reconcile snapshots under Primary Admin settings authority | Mock the transaction methods and reconciliation collaborator, assert current SALES_SETTINGS authority and history reconciliation; keep denied roles/ineligible targets rejected. |
| Account user creation now requires a phone; native registration is Sales-only | Correct valid fixtures; retain strict schemas and add unsupported Account mobile-registration rejection. |
| UI components were extracted and renewal labels now depend on trial state | Assert the actual PriceEditor role/period submission and Buy Subscription/Renewal conditional labels, retaining route/navigation checks. |
| Security-header per-file branch coverage | Add executable nonce and Cashfree destination-isolation tests for sandbox, production, disabled and legacy boolean modes; keep the existing 80% branch threshold and production policy unchanged. |
| Global formatting gate | Apply Prettier to the previously failing Analytics browser test; formatting only, no analytics behavior change. |

## Validation

- Focused run of the 18 previously failing files: **181 passed, zero failed, zero skipped**.
- Comprehensive regression and CI results will be recorded after completion.

No test was skipped or disabled, no assertion was replaced with a permissive production fallback, and no coverage threshold, workflow gate, branch protection, production policy, signing configuration, Firebase configuration or payment functionality was changed.
