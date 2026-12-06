# N156-F01 — preserve native Sales shortcut context

The Android Account dispatcher now forwards `branchId` and `sourceDocumentId` into the existing Sales editor flow. For a source invoice, the app loads it through the authenticated, scope-checked mobile detail API, verifies the source type, branch, and customer against current allowed options, and initializes the existing draft with that branch, customer, and source. The source details are made available to the existing Credit Note source-line picker. A mismatch or inaccessible source fails with an error and does not open a different branch or document.

The existing screen layout and server-side validation remain unchanged. Regression tests cover authorized context selection and branch mismatch rejection. No document was saved or posted.
