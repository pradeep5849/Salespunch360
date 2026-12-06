# SET0236-F01 — custom line with Item-wise Tax disabled

The generic Web commercial editor now omits its default zero tax override for a new Custom line when Item-wise Tax is disabled. The tax override control is replaced with a short explanation for that Custom line. Nonzero supplied overrides remain present and the authoritative server policy rejects them; existing saved and source-document tax snapshots are not rewritten.

The change is limited to generic Custom lines in the commercial editor. It does not change tax behavior for master-backed lines, the specialized Sale Invoice editor, tax-enabled settings, or posting calculations. Regression tests compose the actual payload helper with the actual item-settings policy.
