# Browser validation investigation

The original 54 unit failures are repaired separately in PR #303. Full workflow run 47359155155 passed unit tests, both unchanged coverage gates, formatting, dependency checks, environment validation, production build and Android release validation. Its browser step accumulated failures/retries for more than two hours; it was cancelled to finalize diagnostic logs. A cancelled run is not accepted as green validation.

The partial log contained 81 failed viewport cases (many repeated on mobile/desktop). The remaining browser scenarios still require a complete final run.

## Confirmed causes and corrections

- Full validation did not supply the isolated Analytics rollout flags used by the passing Analytics workflow, or its fake production-mode Cashfree browser fixture. Supply those only during the CI build/browser steps; preserve ordinary unit-test defaults and all production settings. No real credentials or payments are used.
- Tests selected branch controls while their fixtures had only one branch. The current approved single-branch presentation hides those controls. Explicit branch-selection scenarios now create a second empty branch. Role, tenant and branch selection assertions remain in place.
- Some timeout teardown paths then attempted to restore settings after fixture cleanup, producing secondary missing-record errors. Fix the absent-control setup rather than recreating rows during teardown or hiding the original assertions.
- Stock descriptions marked as branch UI hid the as-of date/help for single-branch companies. Keep only the branch caption inside the visibility marker; keep stock date and description visible. A single-branch dashboard test verifies the help/date stay visible and branch UI stays hidden. Stock queries/calculations are unchanged.
- Public footer tests expected removed unavailable-social placeholders; assert that no unconfigured social links are rendered, retaining keyboard/accessibility checks.
- Registration now preselects the supported Sales edition. Assert the selected valid radio while keeping recoverable field-error and accessibility assertions.
- The old tax alias now redirects to the party-level GST report. Verify its filter forwarding and initial no-export state; use the canonical document-level Tax report for the existing invoice date, currency and precision assertions, explicitly generating its selected date range.
- Backup assertions follow current format version 4 and the existing previous-server-archive label while preserving checksum, private-file integrity and tenant isolation checks. Verify auto backup stays disabled/rejected without a configured Google Drive connection; persist supported manual-reminder preferences without inventing server auto backup.
- The inclusive purchase fixture left document/accounting dates as today while asserting an October register. Set both dates explicitly to October; preserve report cutoff semantics and amount assertions.

No test is disabled or skipped, no coverage threshold is lowered, no security control is weakened, and no signing/Firebase/payment functionality is changed. Failure/cancellation traces are retained for seven days so further failures can be diagnosed without an unreadable long-running job.

Validation is in progress. Final comprehensive validation and explicit owner merge approval remain required; owner approval is already conditional on green checks. Neither PR #301 nor #303 has been merged.

## Separate decision pending

The Payment-In replacement screen no longer exposes the existing payment-discount option expected by A103, although the backend still supports it. Restoring this option in the current receipt layout requires a separate product decision; it is not silently removed from validation or changed by this patch. This blocks a green full suite and therefore merging.

Local strict production build (including migration/schema/type gates) passed. Scoped branch tests passed 45 cases; seven pre-existing opt-in database cases were skipped. Targeted browser replay is in progress. No final all-green claim is made.
