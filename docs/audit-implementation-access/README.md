# First audit implementation batch: access scope

Implements TELECALLING-SCOPE-F01 and ACCOUNT-PROJECT-DOCUMENT-SCOPE-F01. Current UI is preserved.

Search predicates can no longer overwrite a Field Manager's own/team predicate. Web and Android lead producers, telecalling search and stage counts retain independent visibility, company and branch restrictions. Existing Admin, Manager-only and Sales behavior is covered by real SQL controls.

Project Manager commercial detail and Sale attachment metadata/byte reads now intersect the existing company/branch predicates with the assigned project in that company. Unassigned/other-project reads fail closed; administrator and own-project access remain available. Print access already used the project restriction. No posting, settlement, attachment-write or receipt logic is changed.

The first 12 new regressions run against unchanged main had six expected failures reproducing both vulnerabilities; all six controls passed. Patched final checks: 41 passed, zero failed/skipped, including those regressions, two extra access controls, six helper cases and existing Sale attachment lifecycle integration. Existing lead/telecalling/commercial focused run: 76 passed, zero failed, 16 opt-in integration skips; those skips are not presented as acceptance. Full lint and typecheck passed locally. Required CI, full validation and release status remain tracked in the PR; these findings are implemented locally, not yet claimed deployed or universally accepted.

All database data is synthetic and confined to an isolated loopback *_ci fixture. No real payment, credential change, customer communication or production data mutation occurred.
