# Mobile API follow-up 2: write requests and multipart import

27 November 2026. Audit only at application revision `7ae78254574f101073e9bd0fb32cf71d53a5c30e`.

Continued without a per-page reference/decision pause. This batch invokes actual request handlers with mocked token/domain adapters; it cannot create business records.

## Tested slice

| Original API row or current path | Method and bounded checks |
| --- | --- |
| API093 transaction detail | PATCH replacement / DELETE: invalid token, verified actor/route ID forwarding and module denial; PATCH malformed JSON |
| API037 Expense detail | PATCH: invalid token, actor/ID/body forwarding, module denial and malformed JSON |
| API035 Expense action | POST: same JSON mutation-handler cases |
| API068 Project action | POST: same JSON mutation-handler cases |
| API043 saved import execute | POST: token gate, actor/route ID forwarding and module denial; no client company/body metadata is passed by this handler |
| API045 imports | Multipart POST: missing file response and valid authenticated file/type/update flag forwarding |
| Current Sales Order confirm route | Existing tests cover route-owned ID, entitlement gate, ignored forged metadata, safe missing/conflict responses and authorization/module denial |

Successful route forwarding of a body containing a forged company field does not certify rejection at the domain layer: the authoritative actor is passed separately, and the domain is mocked here. Source traces and existing domain tests remain separate evidence. No successful test is described as a real mutation.

## Open finding

**API045-F01 — Low:** multipart import with no file throws INVALID_IMPORT_FILE and returns generic500 SERVER_ERROR. The actual route reproduced it without calling auth or import preview. This is client validation misclassified as an outage, not an authorization bypass or proof of a denial-of-service attack. Recognize missing/invalid files as controlled client errors and keep parsing/upload limits explicit. Domain size failures use the same error code in source, but were not separately executed in this batch.

The shared missing-document API075-F01 finding remains open. The Sales Order confirm route already demonstrates explicit404 handling for recognized absence; its behavior must not be generalized to GET handlers that lack that mapping.

## Results and limits

**47 passed, zero failed/skipped:** 24 temporary request-handler cases plus23 existing confirmation, commercial request-identity and import runtime cases. Existing suites include pure/mocked checks. No real DB, network token validation, import confirmation, stock/journal effect, upload-size stress, device or production operation was executed. Probe source is archived as text and removed from application directories.

This extends partial method evidence for original API IDs; no row or route is promoted to full acceptance. The213-file/279-export discovery snapshot remains a discovery snapshot, not a security certificate. No application/UI change, hosting/secret change, merge, deployment or implementation PR.
