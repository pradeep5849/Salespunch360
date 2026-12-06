# N263-F01 — preserve Vendor Advance native deep links

The native Account dispatcher now recognizes supported `VENDOR_PAYMENT` and `VENDOR_ADVANCE` route types and forwards the requested type into the existing Vendor Payment screen. The screen initializes only a type present in the server-provided `allowedTypes`; an unavailable explicit request remains unselected and shows the existing error treatment rather than silently changing transaction type. Selecting an available type remains supported.

The Customer Advance route was already honoring its requested type in current main and is unchanged. No screen layout, payment mutation, authorization, or posting policy changed. Regression tests cover supported/unsupported route parsing and allowlist-based initial type selection.
