# A208–A211 Account-user creation audit follow-up

27 November 2026. AUDIT ONLY, merged application source7ae78254574f101073e9bd0fb32cf71d53a5c30e. Four actual server-render checks with mocked authorized management context +49 existing user/role/additional-admin/readiness tests passed:53 total, zero failed/skipped. No new employees, seats, credentials or subscriptions created. No production data or application/UI changes. No browser CSS execution or installed Android acceptance.

One carried-forward shared issue, not four new findings: single-location branch controls are tagged data-branch-ui and hidden by the shared CSS rule, but their fieldset/Selected Branches legend is untagged. All four route renderings retain that heading. Existing historical A208–A211 branch finding is narrowed to this residual heading, not a claim that the tagged controls remain visible. No authorization bypass established. Future fix: hide the entire branch fieldset with the same presentation policy, preserving backend branch scope.

A212–A214 also reviewed: web dedicated creation route, primary-only Additional Admin service with company-scoped locked seat enforcement, Manager/Sales readiness, team structure, manager/branch validation and mobile dispatch to the same producers. Another23 existing service/mobile/authorization tests passed (76 total in this batch, no failures/skips; no tests counted twice). Manager/Sales web forms also leave an unmarked Selected Branches fieldset (source confirmed, not browser executed); same shared A208-F01 residual, not new findings. Android BranchAccessEditor returns before all branch UI when LocalBranchUiEnabled is false. No real email, employee, authentication session, paid seat or device acceptance.

Next A215 — public Field Sales feature page.
