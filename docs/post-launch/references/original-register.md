# SalesPunch360 — Post-launch UI/UX register
Status: requirements collection; no implementation or release authorized.

| ID | Requirement | Android | Web | Status |
|---|---|---|---|---|
| PL-001 | System safe areas | All screens | N/A for Android system bars | Pending |
| PL-002 | Collapsible section headings | Applicable screens | Applicable screens | Pending |
| PL-003 | Standard dropdown selectors | Applicable fields | Applicable fields | Pending |
| PL-004 | Calendar date pickers | Applicable fields | Applicable fields | Pending |

## Design references and acceptance criteria
Open `SalesPunch360_UI_Reference.html` in a browser for interactive reference controls. These are illustrative, not production code. Use existing SalesPunch360 design tokens and accessibility conventions.

### PL-001
Keep system status and navigation bars visible. Respect dynamic window insets centrally; no immersive mode or fixed device-specific padding. Fixed action bars must remain above system navigation, including Edit/Delete. Test gesture and three-button navigation, keyboard, rotation, dialogs and resume. Avoid double insets and obscured scrolling content.

### PL-002
Heading row with right-aligned chevron down when collapsed and up when expanded. Tap heading or arrow to toggle in place. Preserve permissions and existing links. Independent sections; initial expansion policy remains to be confirmed.

### PL-003
Label above outlined rounded field; selected value left, downward chevron right. Open anchored dropdown on tap, not a new screen or cycling values. Employee multi-select uses checkboxes and Done; All Employees is mutually exclusive with individual selections. Customer single-select closes after selection. Search and bounded scrolling for long lists; keyboard and screen-reader support. Preserve selection and filter semantics. Apply to all appropriate selectors, not only reports.

### PL-004
Compact outlined date fields with calendar affordance; From and To side by side when space permits. Open calendar directly on tap, show selected date, enforce valid ranges and preserve existing date semantics. Use consistent controls for all applicable single-date and range fields. Responsive layout and accessible keyboard operation.

## Global rules
Audit all modules on Android and Web; use shared components wherever feasible. Preserve permissions, validation, business logic and existing functionality. Verify mobile, tablet and desktop layouts. Record exceptions and evidence. Future modules follow these standards.

## Release tracking
Maintain linked master requirement, Android release and Web deployment trackers. Each requirement records PR, commit, platform test evidence and release status. Android: version name/code, signed AAB, internal testing, submission/review, rollout and installed production verification. Web: merge, Hostinger automated deployment and production verification. Merge only after green checks. No manual deployment or Play Store upload without authorization. Do not mark fully released until all applicable platforms are verified.
