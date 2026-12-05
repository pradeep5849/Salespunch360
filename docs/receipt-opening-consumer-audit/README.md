# Customer opening-balance receipt consumer audit

28 November 2026, audit only at 7ae78254574f101073e9bd0fb32cf71d53a5c30e.

UI-RECEIPT-OPENING-F01 (Medium): the Money page loads scoped customer/vendor opening outstandings and passes them to MoneyForm. Customer receipt/advance dispatch now uses ReceiptEntry. Its link dialog filters only SALES_INVOICE documents, never consumes p.openings, and always serializes documentId. An outstanding customer opening balance therefore cannot be selected for direct receipt settlement through this current Payment-In path. The retained LegacyMoneyForm offers opening targets and the settlement service supports openingBalanceId with tenant-scoped locking. Vendor payments continue through the legacy form; this finding does not claim they are broken. Separate advance-to-opening service support does not restore this direct receipt UI capability.

Two fresh probes passed: actual legacy/current SSR comparison with a synthetic customer opening target, and CHEQUE draft-mode observation. Router/actions are mocked and SSR does not execute effects or open dialogs. Consumer/payload source tracing establishes the missing opening target; no receipt or real opening balance was mutated. The first probe initially used duplicate mode, whose legacy allocation list starts empty; it was corrected to a project-prefilled ordinary receipt before the saved passing run. This was a probe correction, not an application fix.

The second observation is not counted as an additional finding yet: ReceiptEntry derives CASH/BANK from the selected account even when initialDraft.paymentMode is CHEQUE, and exposes no cheque number control. A separate ChequeRecordForm exists, so this evidence alone does not establish that all cheque entry is unavailable. Further source tracing resolves the suspected duplicate regression: paymentDuplicateForActor explicitly normalizes CHEQUE to BANK before passing initialDraft, so the artificial CHEQUE draft probe is not representative of that current route. No cheque duplicate defect is recorded.

No UI/application changes, PR, merge, deployment or production data operations.
