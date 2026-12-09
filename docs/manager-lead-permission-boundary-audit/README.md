# Manager own-team lead mutation boundary

28 November2026. ACT077-F02 (Medium): Manager Only own-team lead creation is blocked at the Web shared mutation-permission boundary even though the domain assignment policy permits that Manager to assign their team Sales users. The owner clarified Managers may create leads for their Sales team. FIELD_MANAGER passes the same lead permission; MANAGER_ONLY can read leads but requirePermissionForMutation(SALES_LEADS) rejects before createLead reaches validation/transaction.

Three fresh checks execute actual shared authorization, permission policy, canAssign and createLead wrapper with mocked authenticated session/company lookup. Manager Only personal check-in mutations remain denied as intended. No real lead creation, browser interaction or native role acceptance is claimed. A narrowly scoped lead-management permission change would need to preserve team assignment and personal-field restrictions; no change is implemented.

This is distinct from withdrawn ACT077-F01, which incorrectly treated authorized Manager team creation as a defect. That finding remains withdrawn. Earlier Manager positive probes mocked the authorization adapter and therefore did not establish this upstream boundary. No UI/application code, PR or deployment changes.
