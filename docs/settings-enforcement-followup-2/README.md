# Settings enforcement follow-up 2: generic line payload consumer

27 November 2026. Audit only at application revision `7ae78254574f101073e9bd0fb32cf71d53a5c30e`.

## Open finding

**SET0236-F01 — Medium:** Item-wise Tax OFF conflicts with the generic web editor's default custom-line payload. The real `newCommercialLine("CUSTOM")` initializes taxRate to0, and real `commercialLinePayload` preserves it. The real shared `assertCommercialItemLine` rejects every explicit taxRate when itemWiseTax is false, including0. The authoritative document snapshot path calls that policy. The generic editor serializes through this helper and does not use itemWiseTax to omit that override.

The same custom-line intent passes policy if taxRate is blank and therefore omitted by the payload helper. The default0 payload passes when item-wise tax is enabled. These three actual helper/policy compositions confirm a consumer mismatch. No full form save, database transaction or installed Android behavior was executed. Do not generalize this to the specialized Sale Invoice editor, every master-backed item, or all tax behavior.

Future correction should align new generic-editor serialization with the disabled setting while preserving historical tax data and rejecting inappropriate nonzero overrides. Validate Sales Order and Purchase entry separately and distinguish retained source/return tax from new discretionary tax overrides. No implementation was made.

## Evidence

**40 passed, zero failed/skipped:** three new helper/policy composition cases plus37 existing item-master/settings/workflow, commercial pricing/stock and tax cases. Existing suites include pure/mocked behavior. Temporary probe is archived as text and removed from application source. No source-mirroring test or copied policy implementation was used in the new probe.

Original SET0236 and SET0392 describe the same candidate key in different declarations and receive partial shared evidence, not two separate findings. Source manifests retain the audited revision. No app/UI, production data, real financial entries, PR, merge or deployment changed.
