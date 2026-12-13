# Historical finding inventory reconciliation

The current master register, December 5 master JSON index, master CSV export and original criteria register contain exactly the same 601 unique IDs. The original PDF inventory ledger contains each page ID from A001 through A242 once.

The comparison covered 337 available historical or derived registers, checkpoint documents and CSV exports. It used the union of all 166 original criteria source pointers and tracked finding registers, reconciliation ledgers and audit checkpoints. A second pass over explicit finding IDs in all tracked documentation JSON files found the same six page aliases. The comparison covered IDs and shared-issue attribution only. No application result was upgraded by this comparison.

## Page-level aliases

Six additional finding labels are preserved below as aliases of two canonical findings. The three user-creation registers carry the same title and A134 branch-policy reference as A208-F01. The three payment registers explicitly name A237-F01 as their shared issue. Each page is counted in the 242-page inventory.

| Page-level finding | Canonical finding | Historical source |
| --- | --- | --- |
| A209-F01 | A208-F01 | [Audit register](../a209/audit-register.json) |
| A210-F01 | A208-F01 | [Audit register](../a210/audit-register.json) |
| A211-F01 | A208-F01 | [Audit register](../a211/audit-register.json) |
| A238-F01 | A237-F01 | [Audit register](../a238/audit-register.json) |
| A239-F01 | A237-F01 | [Audit register](../a239/audit-register.json) |
| A240-F01 | A237-F01 | [Audit register](../a240/audit-register.json) |

A049-R01 and A051-R01 are reference identifiers. A112-D01, A114-D01 and A116-D01 are decision records. These identifiers do not add independent findings.

## Historical source copies

Six original file paths are unavailable in the current repository. Their historical records survive inline in the original criteria register. This verifies represented IDs, while file-level provenance remains limited to those retained snapshots.

| Original path | Findings with retained snapshots |
| --- | --- |
| `docs/runtime-native-followup-6/audit-register.json` | A199-F01 |
| `docs/runtime-native-followup-7/audit-register.json` | A200-F01 |
| `docs/runtime-native-followup/a150/audit-register.json` | A150-F04 |
| `docs/runtime-native-followup/a154/audit-register.json` | A154-F04, A154-F05 |
| `docs/runtime-native-followup/a155/audit-register.json` | A154-F05 |
| `docs/runtime-native-followup/audit-register.json` | A150-F04, A154-F04, A154-F05 |

There are no unmatched finding IDs in the reviewed records. The six aliases make the consolidation explicit.
