# Audit implementation: Field Manager lead creation

Addresses `ACT077-F02` and the user's instruction that a Manager can create a
lead for their Sales team.

- The existing Create Lead entry point is visible to Field Managers and uses
  the existing form and styling.
- A Field Manager must assign the new prospect to an active Sales employee
  directly managed by that Manager. The server enforces the team relationship
  and branch access; Managers cannot create an unassigned lead or assign into
  another Manager's team.
- Admin creation and unassigned Admin-created prospects keep their existing
  behavior. Manager-only roles and Sales users remain denied.

No schema or layout redesign was added. Focused service regressions cover role,
assignment, missing-assignee and team-isolation behavior. CI is pending; local
tests were not run because workspace dependencies are unavailable after the
disk limit reached during dependency installation.
