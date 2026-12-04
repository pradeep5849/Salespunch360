# Play review demo accounts — PR #300

## Secure production operation

Provision only after the PR is merged and Hostinger deploys that commit. No production provisioning is implied by unit or local integration tests.

Use a private operations checkout of that deployed commit, Node 22 and `npm ci` followed by `npm run prisma:generate`. Do not install development tools into the running application directory. The scripts use `tsx`, an existing development dependency.

Supply `DATABASE_URL` and `AUTH_SECRET` from the authorized production environment, without copying them into chat or repository files. Set `PLAY_REVIEW_PASSWORD` to the owner-approved password through the secure execution environment. Keep shell tracing disabled. Never place a password in a command argument or shell history.

```sh
set +x
umask 077
export PLAY_REVIEW_PROVISION=true
export PLAY_REVIEW_REPORT_PATH="$HOME/private-play-review/report.json"
node --import tsx scripts/provision-play-review-demos.ts
```

The three companies are committed in one transaction. Reserved slugs or emails belonging to unrecognized records stop the entire operation. A signed ownership receipt permits safe reruns of previously provisioned, unchanged identities; reruns preserve reviewer edits and do not renew terms or reset passwords/sessions. Rotation of AUTH_SECRET, changed roles/passwords, missing receipts or expired subscriptions requires explicit operator review; the script fails closed rather than adopting/resetting records.

The JSON report is private (0600), outside the checkout, and contains UUIDs and emails but no passwords or password hashes. Read `environment.PLAY_REVIEW_PRINCIPALS` from this file and configure that **server-only** variable in Hostinger. Do not add a NEXT_PUBLIC prefix. Preserve all other environment values and redeploy/restart. The allowlist contains exactly twenty company:user UUID pairs, never email/domain/role patterns.

If necessary, merge these company IDs into an existing internal analytics exclusion list without replacing other exclusions. Reviewers must use fictional data only. No external email/SMS/WhatsApp providers or payment gateways are invoked by provisioning.

After restart, from the same secure operations environment:

```sh
node --import tsx scripts/verify-play-review-logins.ts
```

This checks all twenty Android API logins, OTP exemption, token rotation across different device IDs, logout, fourteen permitted Web logins, six expected mobile-only Web denials and Plus Primary Admin workspace switching. Playwright Chromium must be installed in the private operations environment (`npx playwright install chromium`), or set `PLAY_REVIEW_CHROMIUM_PATH` to an approved installed Chromium executable. It sends credentials only to the canonical production origin and does not print tokens/response bodies or capture browser traces. This is not a physical Android UI/device test; perform that separately with the signed release APK. Repeated smoke checks remain subject to ordinary login rate limits (wait fifteen minutes if exceeded).

## Subscription and data

Each company receives an active one-year term starting when provisioning runs. Sales/Plus include five admin, five manager and ten sales seats plus a separate active two-seat Telecaller term. Accounts/Plus include five account packages. Accounts-only has one base admin slot for the existing shared operational-write gate; Sales access remains denied by edition and user access flags. These are free review entitlements with no billing orders, receipts or fake payments. Exact UTC expiration is in the private report.

Only fictional customers, leads/tasks, suppliers/products/projects, ledgers and manager assignments are seeded where applicable. No invoices, quotations, purchases, expenses or attendance history. No Super Admin is created. Normal record creation/edit/deletion remains subject to existing role and tenant permissions; reviewers are not read-only.

## Google Play Console → App access

Select “All or some functionality is restricted.” Provide the applicable email below and the approved shared password **privately in Play Console**, not this document. Explain: no OTP or device approval is required for these exact accounts after the production UUID allowlist is installed. Ordinary customer security is unchanged. Do not request account signup, payment or real customer data.

Use the Sales Demo to review Sales-only functionality, Accounts Demo for accounting, and Plus Demo for both. Plus Primary Admin can use the profile-menu “Switch to Accounts” / “Switch to Sales” controls. Six field roles are intentionally Android-only; their Web login is denied by existing policy. All twenty are Android eligible. Reviewers can use additional accounts to test normal role permissions.

| Company | Role | Login email | Web |
|---|---|---|---|
| Sales | Primary Admin | play-review-sales.primary-admin@example.invalid | Yes |
| Sales | Additional Admin | play-review-sales.additional-admin@example.invalid | Yes |
| Sales | Sales Manager | play-review-sales.sales-manager@example.invalid | Android only |
| Sales | Office Manager | play-review-sales.office-manager@example.invalid | Yes |
| Sales | Sales Employee | play-review-sales.sales-employee@example.invalid | Android only |
| Sales | Telecaller | play-review-sales.telecaller@example.invalid | Android only |
| Accounts | Account Admin | play-review-accounts.account-admin@example.invalid | Yes |
| Accounts | Accountant | play-review-accounts.accountant@example.invalid | Yes |
| Accounts | Project Manager | play-review-accounts.project-manager@example.invalid | Yes |
| Accounts | Data Entry | play-review-accounts.data-entry@example.invalid | Yes |
| Plus | Primary Admin | play-review-plus.primary-admin@example.invalid | Yes |
| Plus | Additional Admin | play-review-plus.additional-admin@example.invalid | Yes |
| Plus | Sales Manager | play-review-plus.sales-manager@example.invalid | Android only |
| Plus | Office Manager | play-review-plus.office-manager@example.invalid | Yes |
| Plus | Sales Employee | play-review-plus.sales-employee@example.invalid | Android only |
| Plus | Telecaller | play-review-plus.telecaller@example.invalid | Android only |
| Plus | Account Admin | play-review-plus.account-admin@example.invalid | Yes |
| Plus | Accountant | play-review-plus.accountant@example.invalid | Yes |
| Plus | Project Manager | play-review-plus.project-manager@example.invalid | Yes |
| Plus | Data Entry | play-review-plus.data-entry@example.invalid | Yes |

Company names: SalesPunch360 Sales Demo (SALESPUNCH360), SalesPunch360 Accounts Demo (SALESPUNCH360_ACCOUNT), SalesPunch360 Plus Demo (SALESPUNCH360_PLUS).
