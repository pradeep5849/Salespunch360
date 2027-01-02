# Dependency Security Register

Repository: `pradeep5849/Salespunch360` · Production: `https://www.salespunch360.com` · Runtime: Node.js `22.x` (`engines.node: "22.x"`)

## Baseline vs Post-Remediation Summary (2026-12-26)

| Source | Critical | High | Moderate | Low | Unknown | Total |
|---|---|---|---|---|---|---|
| Hostinger Security Scan (Before — `965ce75`) | 0 | 3 | 4 | 1 | 7 | **15** |
| `npm audit` — All dependencies (Before) | 0 | 0 | 0 | 0 | 0 | **0** *(newly published repo advisories not yet indexed in npm/GHSA global DB)* |
| `npm audit --omit=dev` — Production (Before) | 0 | 0 | 0 | 0 | 0 | **0** |
| `npm audit` — All dependencies (After — PR #437) | 0 | 0 | 0 | 0 | 0 | **0** |
| `npm audit --omit=dev` — Production (After — PR #437) | 0 | 0 | 0 | 0 | 0 | **0** |
| Hostinger Security Scan (After) | Pending next Hostinger scanner refresh after auto-deploy | — | — | — | — | **Pending scan refresh** |

## Remediated Advisories (All 15 Hostinger Findings)

| Advisory ID | Package | Severity (Hostinger / Maintainer) | Previous Version | Patched Version | Dependency Type | Exposure | Remediation Method | Verification Evidence | PR / Commit | Remaining Risks |
|---|---|---|---|---|---|---|---|---|---|---|
| `GHSA-ppgq-hq5v-jvjg` | `nodemailer` | High | `10.6.7` | `11.3.0` | Direct | Production | Upgraded `dependencies.nodemailer` to `11.3.0` (+ `@types/nodemailer` `^8.0.2`) | `npm ls nodemailer` = `11.3.0`; `mailer.integration.test.ts` (11/11); `npm audit` = 0 | PR #437 | None (awaiting Hostinger re-scan) |
| `GHSA-88gx-fmgj-xx9h` | `nodemailer` | High | `10.6.7` | `11.3.0` | Direct | Production | Upgraded `dependencies.nodemailer` to `11.3.0` | `npm ls nodemailer` = `11.3.0`; `mailer.integration.test.ts` regression test | PR #437 | None |
| `GHSA-3p5m-c923-8vwg` | `nodemailer` | Moderate / Unknown | `10.6.7` | `11.3.0` | Direct | Production | Upgraded `dependencies.nodemailer` to `11.3.0` | `npm ls nodemailer` = `11.3.0`; `mailer.integration.test.ts` | PR #437 | None |
| `GHSA-6jq5-7362-344c` | `nodemailer` | Moderate / Unknown | `10.6.7` | `11.3.0` | Direct | Production | Upgraded `dependencies.nodemailer` to `11.3.0` (CRAM-MD5 DoS fixed in `11.2.0`) | `npm ls nodemailer` = `11.3.0`; `mailer.integration.test.ts` | PR #437 | None |
| `GHSA-x4pp-6hmm-9gm8` | `nodemailer` | Moderate | `10.6.7` | `11.3.0` | Direct | Production | Upgraded `dependencies.nodemailer` to `11.3.0` (fixed in `10.6.9`) | `npm ls nodemailer` = `11.3.0`; `mailer.integration.test.ts` | PR #437 | None |
| `GHSA-cmwp-c7pw-77gh` | `nodemailer` | Unknown | `10.6.7` | `11.3.0` | Direct | Production | Upgraded `dependencies.nodemailer` to `11.3.0` | `npm ls nodemailer` = `11.3.0`; `mailer.integration.test.ts` | PR #437 | None |
| `GHSA-wwx8-gmvg-m95h` | `nodemailer` | Low / Moderate | `10.6.7` | `11.3.0` | Direct | Production | Upgraded `dependencies.nodemailer` to `11.3.0` (fixed in `10.6.8`) | `npm ls nodemailer` = `11.3.0`; `mailer.integration.test.ts` regression test | PR #437 | None |
| `GHSA-f2c2-38w6-2hm2` | `nodemailer` | Low | `10.6.7` | `11.3.0` | Direct | Production | Upgraded `dependencies.nodemailer` to `11.3.0` (fixed in `10.6.8`) | `npm ls nodemailer` = `11.3.0`; `mailer.integration.test.ts` | PR #437 | None |
| `GHSA-9f37-r769-8qmh` | `re2js` | Moderate / Unknown | `2.10.0` | `2.13.1` | Transitive (`firebase` → `@firebase/firestore`) | Production | Added narrowly scoped `overrides.re2js = "2.13.1"` (satisfies `^2.8.3`; fixed in `2.13.0`) | `npm ls re2js --all` = `2.13.1`; `npm ci` + CI `web`/`migration` | PR #437 | None |
| `GHSA-frmr-2xh4-93x3` | `re2js` | Moderate | `2.10.0` | `2.13.1` | Transitive (`firebase` → `@firebase/firestore`) | Production | Added narrowly scoped `overrides.re2js = "2.13.1"` (fixed in `2.12.0`) | `npm ls re2js --all` = `2.13.1`; `npm ci` + CI `web`/`migration` | PR #437 | None |
| `GHSA-w4g8-mp59-hhc3` | `glob` | Unknown | `14.0.6` | `15.0.15` | Transitive (`exceljs` → `archiver`/`zip-stream` → `archiver-utils`; `firebase-admin` → `@google-cloud/firestore-api` → `google-gax` → `rimraf`) | Production | Updated scoped `glob` overrides to `15.0.15` and paired `minimatch` overrides to `11.0.27` (`glob@15.0.15` requires `minimatch@^11.0.27`) | `npm ls glob --all` = `15.0.15` (all instances deduped); `npm ci` + CI | PR #437 | None |
| `GHSA-ph72-6qx5-m2gq` | `glob` | Unknown | `14.0.6` | `15.0.15` | Transitive (same paths as above) | Production | Updated scoped `glob` overrides to `15.0.15` (fixed in `15.0.5`) | `npm ls glob --all` = `15.0.15`; `npm ci` + CI | PR #437 | None |
| `GHSA-c2rc-mfgr-7g6v` | `glob` | Low | `14.0.6` | `15.0.15` | Transitive (same paths as above) | Production | Updated scoped `glob` overrides to `15.0.15` (fixed in `14.0.9` / `15.0.3`) | `npm ls glob --all` = `15.0.15`; `npm ci` + CI | PR #437 | None |
| `GHSA-hp5p-9wvv-f553` | `glob` | Low | `14.0.6` | `15.0.15` | Transitive (same paths as above) | Production | Updated scoped `glob` overrides to `15.0.15` | `npm ls glob --all` = `15.0.15`; `npm ci` + CI | PR #437 | None |
| `GHSA-w3xw-5r53-33f3` | `flatted` | Low / Moderate | `3.5.0` | `3.6.1` | Transitive (`eslint` → `file-entry-cache` → `flat-cache`) | Development-only | Updated `overrides.flatted` from `3.5.0` to `3.6.1` (fixed in `3.6.1`) | `npm ls flatted --all` = `3.6.1`; `npm run lint` passed | PR #437 | None (dev-only; not shipped to production runtime) |

## Additional Core Package Audit (2026-12-26)

| Package | Installed Version | GitHub Advisory DB / `npm audit` Status | Action |
|---|---|---|---|
| `next` | `16.5.2` | 0 advisories (all `16.4.x` advisories already patched) | Retained |
| `react` / `react-dom` | `19.2.0` / `19.3.1` | 0 advisories | Retained |
| `prisma` / `@prisma/client` | `6.12.0` | 0 advisories | Retained |
| `firebase` / `firebase-admin` | `12.19.0` / `14.5.1` | 0 advisories (transitive `re2js` & `glob` patched via overrides) | Retained |
| `minimatch` | `11.0.27` (upgraded from `11.0.10` in overrides) | 0 advisories; required by `glob@15.0.15` (`^11.0.27`) | Updated alongside `glob` |
| Node.js runtime | `22.x` (`v22.23.5` VM / `v22.24.0` CI) | Active LTS; satisfies all patched package engines (`>=20.0.0`, `20 \|\| >=22`) | Retained |


## Post-Launch Corrections Dependency Impact Check (2026-12-26 — PRs #438, #439, #440)

- **New npm / Gradle Dependencies Introduced:** **0** (all 11 corrections C01–C11 were implemented using existing framework primitives, Material 3 Compose components, Prisma, Zod, and native browser/Android APIs).
- **Security Posture:** Zero new advisories introduced; all 15 remediated Hostinger advisories from PR #437 (`7530d5b`) remain patched (`nodemailer@11.3.0`, `re2js@2.13.1`, `glob@15.0.15`, `minimatch@11.0.27`, `flatted@3.6.1`).
- **Auth & Tenant Security Controls Added (PR #438):** C01 `PRIMARY_EMAIL_LOCKED` server-side enforcement; C02 SHA-256 `(userId, newEmail, code)` bound verification token with rate limiting, advisory lock, replay prevention, and Serializable atomic update; C08 no password logging/analytics exposure.

## Nodemailer 11.3.1 Follow-Up Security Patch (2026-12-27 — PR #441)

| Advisory ID | Package | Severity | Previous Version | Patched Version | Dependency Type | Exposure | Remediation Method | Verification Evidence | PR / Commit | Remaining Risks |
|---|---|---|---|---|---|---|---|---|---|---|
| `GHSA-7pv9-32cg-2c45` | `nodemailer` | High | `11.3.0` | `11.3.1` | Direct | Production | Upgraded `dependencies.nodemailer` to exact `11.3.1` (`npm install nodemailer@11.3.1 --save-exact`) | `npm ls nodemailer` = `11.3.1`; `npm audit` = 0 (all & prod); 31/31 email regression tests passed (`mailer.integration.test.ts`, `change-email.test.ts`, `email-verification.test.ts`, `actions/email-verification.test.ts`) | PR #441 | Hostinger dashboard re-scan refresh pending |
| `GHSA-hx48-g5f7-gf47` | `nodemailer` | Moderate | `11.3.0` | `11.3.1` | Direct | Production | Upgraded `dependencies.nodemailer` to exact `11.3.1` (`npm install nodemailer@11.3.1 --save-exact`) | Same as above | PR #441 | Hostinger dashboard re-scan refresh pending |

## 2026-12-30 — Hostinger remediation candidate

- Direct Nodemailer 11.3.1 → 11.4.1 for GHSA-vjpc-3v99-w874 and GHSA-66j7-cqp9-q65m (moderate).
- Transitive glob 15.0.15 → 15.0.20 for GHSA-c239-qjhw-c3qg (low). Updated glob-specific minimatch overrides to 11.0.31 to satisfy the new dependency range.
- Node 24 scratch checks: clean install with lifecycle scripts disabled, npm ls, 15 passing mailer and ExcelJS regression tests. Node 22 CI and post-deploy Hostinger rescan pending.

## 2026-12-31 · PR #443 deployment verification

Hostinger completed main 6e01015. Repository manifest, lock and deployed source lock confirm Nodemailer 11.4.1. Hostinger returned an empty Node vulnerability list. No additional upgrade applied. Production configuration tests enforce implicit TLS on port 465. Mail regression tests used local fixtures. Live delivery was not tested.

## 2027-01-02 · Hostinger glob security patch

Hostinger reported low-severity [GHSA-wrmj-w8jm-xw4g](https://github.com/isaacs/node-glob/security/advisories/GHSA-wrmj-w8jm-xw4g) in transitive production glob 15.0.20. Updated overrides to the maintainer's first patched version 15.0.21 and required minimatch 11.0.33. The lock also resolves @isaacs/nonrecursive-glob-match 1.1.15. Node 22 is supported.

Local clean install with scripts disabled resolved one glob version for ExcelJS and Firebase Admin. All four ExcelJS archive compatibility tests passed. With includeChildMatches disabled and the current directory matched, the old version omitted a requested sibling file. The patched version retained it and excluded descendants. Production clearance requires a post-merge Hostinger scan.
