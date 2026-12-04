# Filter-first report implementation inventory

Existing branch work preserved: ten commits ending at `d4acd720`. Matching checkout initially clean; other audit/demo checkout edits are untouched. No duplicate report implementation or PR is to be created.

## Scope

Employee selection applies to employee-attributed Sales reports. Account reports retain their existing branch/project/customer/vendor/owner/ledger/item scopes; inventing an employee attribution for accounting balances would change financial business logic. All account reports receive explicit generation, blank applicable dates, reset and stale-export protection.

## Sales report surfaces

Attendance, Check-ins, Advanced Check-ins, Leads/Pipeline, GPS/Travel, Geofence Breaches, Targets/Performance, Travel Expenses. Cover Web, native shared screens, administrator-specific screens, personal Sales cards, pagination and Excel endpoints.

## Account report destinations (60)

| Key | Report | Group |
|---|---|---|
| gstr-1 | GSTR-1 Working Report | GST working reports |
| gstr-2 | GSTR-2 Working Report | GST working reports |
| gstr-3b | GSTR-3B Working Report | GST working reports |
| gstr-9 | GSTR-9 Working Report | GST working reports |
| form-27eq | Form No. 27EQ Working Report | GST working reports |
| item-detail | Item Detail Report | Item/Stock reports |
| all-transactions | All Transactions | Transaction |
| all-parties | All Parties Report | Party reports |
| category-trade | Sale/Purchase by Item Category | Item/Stock reports |
| party-items | Party Report by Items | Party reports |
| item-party | Item Report by Party | Item/Stock reports |
| day-book | Day Book | Transaction |
| hsn-sales | Sale Summary by HSN | Tax |
| sac-sales | SAC Report | Tax |
| order-transactions | Order Transaction Report | Order reports |
| order-items | Order Item Report | Order reports |
| expense-transactions | Expense Transactions | Expense reports |
| expense-category | Expense Category Report | Expense reports |
| expense-items | Expense Item Report | Expense reports |
| sale-report | Sale Report | Transaction |
| purchase-report | Purchase Report | Transaction |
| purchase-register | Purchase Register | Transaction |
| profit-loss | Profit & Loss | Business |
| balance-sheet | Balance Sheet | Business |
| trial-balance | Trial Balance | Business |
| cash-flow | Cash Flow | Cash & Bank |
| general-ledger | General Ledger | Accounting |
| customer-ledger | Customer Ledger | Parties |
| vendor-ledger | Vendor Ledger | Parties |
| receivable-aging | Receivable Aging | Parties |
| payable-aging | Payable Aging | Parties |
| loan-statement | Loan Statement | Business status |
| bank-statement | Bank Statement | Business status |
| cash-bank | Cash & Bank | Cash & Bank |
| owner-capital | Owner / Partner Capital | Owners & Partners |
| profit-withdrawal | Profit Withdrawal | Owners & Partners |
| projects | Project Report | Projects |
| material-consumption | Material Consumption | Projects |
| project-transfer | Project Transfer | Projects |
| branches | Branch Report | Business |
| items | Item Wise Profit & Loss | Item/Stock reports |
| stock-category | Stock Summary by Item Category | Item/Stock reports |
| stock-summary | Stock Summary Report | Item/Stock reports |
| low-stock-summary | Low Stock Summary Report | Item/Stock reports |
| stock-detail | Stock Detail Report | Item/Stock reports |
| item-batch | Item Batch Report | Item/Stock reports |
| item-serial | Item Serial Report | Item/Stock reports |
| invoices | Bill Wise Profit | Transaction |
| sale-purchase-party | Sale/Purchase by Party | Party reports |
| discount-party | Discount Report | Business status |
| item-discount | Item Wise Discount Report | Item/Stock reports |
| customers | Party Wise Profit & Loss | Party reports |
| tax | GST / Tax Report | Tax |
| gst-party | GST Report | Business status |
| tds-receivable | TDS Receivable | Tax |
| tds-payable | TDS Payable | Tax |
| tcs-collected | TCS Collected Report | Tax |
| tcs-receivable | TCS Receivable | Tax |
| gst-rate | GST Rate Report | Business status |
| budget-vs-actual | Budget vs Actual | Projects |

## Validation plan

Finish implementation before final comprehensive validation. Then test initial zero-dataset loading, independent employee metadata, date validation, single/multiple/all authorized employee scope, generation/reset, stale requests/exports, every catalogue key, calculations and role/tenant boundaries. Run Web lint/typecheck/unit/integration/build and Android unit/lint/release compilation. Preserve baseline failures with matching evidence; do not disable tests.

No merge without explicit owner approval after the final report.
