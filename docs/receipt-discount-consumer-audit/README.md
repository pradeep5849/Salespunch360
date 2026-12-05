# Customer Receipt discount consumer audit

28 November2026. Audit only at application revision7ae78254574f101073e9bd0fb32cf71d53a5c30e.

UI-RECEIPT-DISCOUNT-F01 (Medium): the Money page passes the enabled discountDuringPayment setting as discountEnabled, but MoneyForm routes all CUSTOMER_* forms to ReceiptEntry. ReceiptEntry neither reads that setting nor renders a payment-discount control or submits a discount value. Its invoice-link budget counts received cash only. The supported90cash+10discount settlement of100 cannot be entered through this new receipt path.

Two fresh probes pass: actual rendered current component with discount enabled/disabled, and actual receipt allocation/payment-discount helpers. Router and Server Actions mocked; effects do not execute in SSR. No real receipt was posted, and this does not prove financial data was already misstated. Source tracing establishes the missing consumer/payload. Legacy discount control is conditional on allocation selection; an earlier probe wrongly expected it on initial render, was corrected, and was not an application fix.

Other receipt capability differences (opening targets, cheque/reference inputs) need separate impact/alternative-flow review and are not counted as additional findings here. UI/application code unchanged; no PR, merge or deployment.
