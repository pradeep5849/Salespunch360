# Native inventory follow-up 2: settings, utilities and reports

27 November 2026. Audit only on application revision `7ae78254574f101073e9bd0fb32cf71d53a5c30e`. No application/UI changes, production operations or implementation PR.

## Coverage

Partial source call-path mapping extends N156 native Account root, N178 administration screen, N189 settings menu, N197 utilities screen, N198 JSON list, N211 tax preferences and N261 reports. This does not certify complete symbol interaction or installed-device behavior. Original IDs are preserved rather than inventing additional web A IDs.

| Flow | Source tracing result |
| --- | --- |
| Settings menu | Known destinations route to administration/settings screens; role/backend and actual UI acceptance remain separate |
| Tax settings | Current TaxPreferencesView uses the tax-preferences save flow; older form is not the active screen |
| Auto Backup | Connected Google Drive required for enabling automatic backup; connection management opens authenticated website in browser; no OAuth or real backup executed |
| Manual backup modes | phone/email/restore mode parameter reaches utility screen; file save/share and restore were not run |
| Import type | Known type parameter seeds new-upload preview flow |
| Saved import job | Job ID is discarded; import list is fetched but not rendered in the import branch; detail API exists but is not consumed here |
| Export type | Type parameter reaches export screen, with available types fetched from server; actual exported file not generated |
| Tax-report alias | Explicitly dispatches to gst-party with scoped query construction |
| Report query | Date/branch and several specialized filters are read, but supported entity filters are omitted by route initialization |
| Report row links | Links pass through a native destination allowlist; this is not verification of every linked destination |

## Open findings

**N197-F01 — Medium: Saved import detail/resume route loses the job ID.** Both `/workspace/account/utilities/import` and `/workspace/account/utilities/import/{id}` enter the same screen without an initial ID. ViewModel loads job rows, but the import UI only renders a fresh upload's preview. An authenticated mobile detail method already exists and verifies company/preview scope. Do not describe the whole import feature as missing: upload/preview/confirm exists. This finding concerns saved-job history and resume/review.

**N261-F01 — Medium: Report initialization drops supported entity filters.** `context(initialQuery)` does not read projectId, ledgerId, customerId, vendorId, ownerId or productId, although report state and request builder support them. A fresh customer-ledger link cannot initialize its requested customer through this path; omitted fields may also retain manually selected state on reuse. These are source-derived outcomes; actual report requests/results on an installed device were not captured. No tenant/role bypass established.

See the [register](audit-register.json) for evidence and recommended acceptance cases. Both findings remain open and unimplemented.

## Validation and limits

26 existing JS/TS cases passed, zero failed/skipped, across imports.runtime, exports.runtime, export-access, mobile accounting-report contracts and mobile administration contracts. These are mocked service/source checks, not Kotlin UI execution and not direct runtime reproduction of the two findings. No new mirrored source tests were added. Source hashes are retained in the [manifest](source-manifest.json).

No device/emulator, browser OAuth, real import confirmation, backup/restore, file export, notification delivery or production write occurred. Full context/ID handling for other utilities/settings destinations remains unverified. Earlier financial/report findings remain open and are not closed by these passing baselines.

Next continue native detail destinations and navigation parameters, then map their API methods/authorization and actual acceptance evidence. Preserve current UI while auditing.
