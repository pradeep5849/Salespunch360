# A236 — Android Job-work Purchase route

The native Account dispatcher now recognizes an explicitly requested `SUBCONTRACT_PURCHASE` and opens the existing permission-scoped Purchase editor. The editor starts with a Subcontract line for this type; switching document type continues to choose the appropriate default line. The server-provided `allowedDocumentTypes` and existing create validation remain authoritative.

This mirrors the existing Web draft workflow only. The shared commercial policy marks `SUBCONTRACT_PURCHASE` as nonfinancial, so this change does not add posting, journal, stock or project-cost behavior. No such backend financial behavior was inferred or changed.

Kotlin unit coverage checks the route allowlist, query parsing, and type-specific default line. Installed-device acceptance is still pending CI/device availability.
