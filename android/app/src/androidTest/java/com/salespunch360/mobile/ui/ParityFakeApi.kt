package com.salespunch360.mobile.ui

import android.content.Context
import com.salespunch360.mobile.data.ApiClient
import com.salespunch360.mobile.data.SecureSession
import okhttp3.Interceptor
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.Protocol
import okhttp3.Response
import okhttp3.ResponseBody.Companion.toResponseBody

/**
 * Reusable offline OkHttp interceptor for Android parity screenshot and
 * ViewModel rendering tests across Sales, Accounts, and Plus demo workspaces.
 *
 * Installed strictly inside `androidTest` via [ApiClient.testInterceptor] and
 * always cleared in [uninstall]. Never touches production network or data.
 */
object ParityFakeApi {
    private val jsonMedia = "application/json; charset=utf-8".toMediaType()

    @Volatile
    var edition: String = "SALESPUNCH360_ACCOUNT"

    @Volatile
    var role: String = "ADMIN"

    fun install(
        context: Context,
        edition: String = "SALESPUNCH360_ACCOUNT",
        role: String = "ADMIN",
    ) {
        this.edition = edition
        this.role = role
        ApiClient.testInterceptor = Interceptor { chain ->
            val url = chain.request().url
            val path = url.encodedPath.trimStart('/')
            val body = route(path, url.query.orEmpty())
            Response.Builder()
                .request(chain.request())
                .protocol(Protocol.HTTP_1_1)
                .code(200)
                .message("OK")
                .header("Content-Type", "application/json")
                .body(body.toResponseBody(jsonMedia))
                .build()
        }
        SecureSession(context).save("parity-fake-token", "demo-user-1", rememberMe = false)
    }

    fun uninstall(context: Context) {
        ApiClient.testInterceptor = null
        runCatching { SecureSession(context).clear() }
    }

    private fun route(path: String, query: String): String = when {
        path == "api/analytics/consent" -> """{"consent":{"analytics":false,"advertising":false}}"""
        path == "api/v1/mobile/bootstrap" -> salesBootstrapJson()
        path == "api/v1/mobile/dashboard" -> salesDashboardJson()
        path == "api/v1/mobile/notifications" -> notificationsJson()
        path == "api/v1/mobile/attendance/overview" -> attendanceOverviewJson()
        path == "api/v1/mobile/employees" -> employeesJson()
        path == "api/v1/mobile/branches" -> branchesJson()
        path == "api/v1/mobile/customers" -> customerAdminJson()
        path == "api/v1/mobile/leads" && query.contains("view=options") -> leadOptionsJson()
        path == "api/v1/mobile/leads" && query.contains("view=pending") -> """{"count":0,"visits":[]}"""
        path == "api/v1/mobile/leads" && query.contains("view=page") -> leadsPageJson()
        path == "api/v1/mobile/leads" -> leadsArrayJson()
        path == "api/v1/mobile/follow-ups" && query.contains("view=telecallers") -> telecallersJson()
        path == "api/v1/mobile/follow-ups" -> followUpsJson()
        path == "api/v1/mobile/telecalling" && query.contains("view=queue") -> """[]"""
        path == "api/v1/mobile/telecalling" && query.contains("view=callbacks") -> """{"items":[],"page":1,"hasMore":false}"""
        path == "api/v1/mobile/telecalling" && query.contains("view=sales-actions") -> """[]"""
        path == "api/v1/mobile/telecalling" && query.contains("view=history") -> """[]"""
        path == "api/v1/mobile/telecalling" -> """{}"""
        path == "api/v1/mobile/reports/employees" -> reportEmployeesJson()
        path == "api/v1/mobile/reports" -> reportJson(query)
        path == "api/v1/mobile/targets" && query.contains("view=monthly") -> monthlyTargetsJson()
        path == "api/v1/mobile/targets" -> targetsJson()
        path == "api/v1/mobile/company" -> companyJson()
        path == "api/v1/mobile/billing" -> billingJson()

        path == "api/v1/mobile/account/bootstrap" -> accountBootstrapJson()
        path == "api/v1/mobile/account/dashboard" -> accountDashboardJson()
        path == "api/v1/mobile/account/home" -> accountHomeJson()
        path == "api/v1/mobile/account/transactions/options" -> salesOptionsJson()
        path == "api/v1/mobile/account/transactions" && query.contains("page=1") -> salesPageJson()
        path == "api/v1/mobile/account/transactions" -> salesArrayJson()
        path == "api/v1/mobile/account/purchases/options" -> purchaseOptionsJson()
        path == "api/v1/mobile/account/purchases" && query.contains("page=1") -> purchasesPageJson()
        path == "api/v1/mobile/account/purchases" -> purchasesArrayJson()
        path == "api/v1/mobile/account/expenses/options" -> expenseOptionsJson()
        path == "api/v1/mobile/account/expenses/recurring" -> """[]"""
        path == "api/v1/mobile/account/expenses" && query.contains("page=") -> expensesPageJson()
        path == "api/v1/mobile/account/expenses" -> expensesArrayJson()
        path == "api/v1/mobile/account/expense-categories" -> expenseCategoriesJson()
        path == "api/v1/mobile/account/inventory/options" -> inventoryOptionsJson()
        path == "api/v1/mobile/account/inventory/stock-summary" -> stockSummaryJson()
        path == "api/v1/mobile/account/inventory/low-stock" -> lowStockArrayJson()
        path == "api/v1/mobile/account/inventory/stock" -> stockArrayJson()
        path.startsWith("api/v1/mobile/account/inventory/") -> """[]"""
        path.startsWith("api/v1/mobile/account/master-data/") && query.contains("view=options") -> masterOptionsJson()
        path.startsWith("api/v1/mobile/account/master-data/") -> masterListJson(path, query)
        path == "api/v1/mobile/account/money/cheques/options" -> chequeOptionsJson()
        path == "api/v1/mobile/account/money/cheques" -> chequesPageJson()
        path == "api/v1/mobile/account/money/loans/overview" -> loansOverviewJson()
        path == "api/v1/mobile/account/money/owner-summary" -> ownerSummaryJson()
        path == "api/v1/mobile/account/money/asset-funding" -> """{"summary":[{"id":"as1","name":"Office Laptop Set","branchId":"b1","purchaseValue":"85000.00","ownerFunded":"0.00","companyFunded":"85000.00","fundingStatus":"CONFIRMED","fundings":[]}],"sources":[],"history":[]}"""
        path == "api/v1/mobile/account/money" -> moneyContextJson()
        path == "api/v1/mobile/account/projects/options" -> projectOptionsJson()
        path == "api/v1/mobile/account/projects" -> projectsJson()
        path == "api/v1/mobile/account/reports/options" -> accountReportOptionsJson()
        path.startsWith("api/v1/mobile/account/reports/") -> accountReportJson()
        path == "api/v1/mobile/account/accounting/journals" -> journalHistoryJson()
        path == "api/v1/mobile/account/accounting" -> accountingOverviewJson()
        path == "api/v1/mobile/account/assets/options" -> """{"branches":[{"id":"b1","name":"Main Branch"}],"categories":[{"id":"ac1","name":"Furniture"}],"moneyAccounts":[{"id":"m1","name":"HDFC Bank","branchId":"b1"}],"hasMore":false}"""
        path == "api/v1/mobile/account/assets" && query.contains("paged=1") -> assetsPageJson()
        path == "api/v1/mobile/account/assets" -> assetsArrayJson()
        path == "api/v1/mobile/account/users" -> accountUsersJson()
        path == "api/v1/mobile/account/tax" -> accountTaxJson()
        path == "api/v1/mobile/account/numbering-restart" -> """[]"""
        path == "api/v1/mobile/account/utilities/audit" -> """{"items":[],"page":1,"hasMore":false,"total":0}"""
        path.startsWith("api/v1/mobile/account/utilities/") -> """[]"""
        path == "api/v1/mobile/account/settings" -> """{"modules":["QUOTATIONS_BOQ","PROFORMA_INVOICE","SALES_ORDER","PURCHASE_ORDER","ASSETS","DELIVERY_CHALLAN"],"settings":{"appLanguage":"en","baseCurrency":"INR","displayDecimalPlaces":2,"dateFormat":"DD/MM/YYYY","warnUnsavedChanges":true,"enabledModules":["QUOTATIONS_BOQ","PROFORMA_INVOICE","SALES_ORDER","PURCHASE_ORDER","ASSETS","DELIVERY_CHALLAN"],"transactionDefaults":{"otherIncomeEnabled":true,"printAmountOnChallan":true}}}"""
        path == "api/v1/mobile/account/challan-returns" -> """{"sourceDocumentId":"dc1","documentNumber":"DC-0042","branchId":"b1","partyName":"Apex Trading Co.","warehouses":[{"id":"w1","name":"Main Godown","code":"MG","isDefault":true},{"id":"w2","name":"Secondary Warehouse","code":"SW","isDefault":false}],"lines":[{"sourceLineId":"dl1","productId":"it1","warehouseId":"w1","itemName":"Portland Cement 50kg","unitName":"Bag","unitSymbol":"bag","dispatchedQuantity":"20","alreadyReturnedQuantity":"4","alreadyInvoicedQuantity":"6","maxReturnableQuantity":"10","rate":"380.00","taxRate":"18.0000"},{"sourceLineId":"dl2","productId":"it2","warehouseId":"w1","itemName":"TMT Steel Bar 12mm","unitName":"Piece","unitSymbol":"pc","dispatchedQuantity":"50","alreadyReturnedQuantity":"0","alreadyInvoicedQuantity":"0","maxReturnableQuantity":"50","rate":"620.00","taxRate":"18.0000"}]}"""
        path.startsWith("api/v1/mobile/account/settings/") -> """{"ok":true}"""
        path == "api/v1/mobile/account/quotations" -> """[]"""
        else -> """{}"""
    }

    private fun salesBootstrapJson() = """{
      "user":{"id":"demo-user-1","name":"Demo Admin","email":"play-review-sales.primary-admin@example.invalid","role":"$role","salesRole":"$role","accountRole":${if (edition == "SALESPUNCH360_PLUS") "\"ACCOUNT_ADMIN\"" else "null"}},
      "company":{"id":"c1","name":"${if (edition == "SALESPUNCH360_PLUS") "SalesPunch360 Plus Demo" else "SalesPunch360 Sales Demo"}","productEdition":"$edition"},
      "authorizedWorkspaces":${if (edition == "SALESPUNCH360_PLUS") """["SALES","ACCOUNT"]""" else """["SALES"]"""},
      "branches":[{"id":"b1","name":"Main Branch","code":"MAIN","isActive":true},{"id":"b2","name":"North Branch","code":"NORTH","isActive":true}],
      "entitlement":{"state":"ACTIVE","operationalWritesAllowed":true}
    }"""

    private fun salesDashboardJson() = """{
      "metrics":{"totalVisits":18,"activeEmployees":4,"openLeads":12,"followUpsDue":3},
      "employees":[
        {"id":"e1","name":"Sridhara K","role":"SALES"},
        {"id":"e2","name":"Sushmitha R","role":"SALES"},
        {"id":"e3","name":"Dungi P","role":"SALES","designation":"Telecaller"}
      ],
      "recentVisits":[]
    }"""

    private fun notificationsJson() = """{
      "items":[{"id":"n1","eventType":"FOLLOW_UP","title":"Follow-up due","body":"Call Demo Design Studio today","createdAt":"2026-12-20"}],
      "unreadCount":1
    }"""

    private fun attendanceOverviewJson() = """{
      "employees":[
        {"id":"e1","name":"Sridhara K","salesRole":"SALES","isActive":true,"working":true,"startedAt":"2026-12-21T03:30:00Z","gpsPointCount":48},
        {"id":"e2","name":"Sushmitha R","salesRole":"SALES","isActive":true,"working":true,"startedAt":"2026-12-21T03:45:00Z","gpsPointCount":32},
        {"id":"e3","name":"Dungi P","salesRole":"SALES","isActive":true,"working":true,"startedAt":"2026-12-21T04:00:00Z","gpsPointCount":0},
        {"id":"e4","name":"Ravi Sharma","salesRole":"MANAGER","isActive":true,"working":false,"gpsPointCount":0}
      ]
    }"""

    private fun employeesJson() = """{
      "employees":[
        {"id":"e1","name":"Sridhara K","email":"sridhara@example.invalid","role":"SALES","isActive":true,"branchAccessScope":"ALL_BRANCHES","designation":"Field Executive"},
        {"id":"e2","name":"Sushmitha R","email":"sushmitha@example.invalid","role":"SALES","isActive":true,"branchAccessScope":"ALL_BRANCHES","designation":"Field Executive"},
        {"id":"e3","name":"Dungi P","email":"dungi@example.invalid","role":"SALES","isActive":true,"branchAccessScope":"ALL_BRANCHES","designation":"Telecaller"},
        {"id":"e4","name":"Ravi Sharma","email":"ravi@example.invalid","role":"MANAGER","isActive":true,"branchAccessScope":"ALL_BRANCHES","designation":"Sales Manager"}
      ],
      "branches":[{"id":"b1","name":"Main Branch","code":"MAIN"},{"id":"b2","name":"North Branch","code":"NORTH"}],
      "canManage":true,
      "teamStructure":"MANAGER_LED",
      "entitlement":{"state":"ACTIVE","operationalWritesAllowed":true,"adminLimit":2,"managerLimit":5,"salesLimit":25,"adminUsage":1,"managerUsage":1,"salesUsage":3},
      "telecaller":{"limit":5,"usage":1}
    }"""

    private fun branchesJson() = """[
      {"id":"b1","name":"Main Branch","code":"MAIN","city":"Bengaluru","state":"Karnataka","country":"India","isActive":true},
      {"id":"b2","name":"North Branch","code":"NORTH","city":"Mysuru","state":"Karnataka","country":"India","isActive":true}
    ]"""

    private fun customerAdminJson() = """{
      "customers":[
        {"id":"cu1","name":"Apex Trading Co.","phone":"9876543210","assignedUserName":"Sridhara K","branchName":"Main Branch"},
        {"id":"cu2","name":"Metro Supplies Pvt Ltd","phone":"9876543211","assignedUserName":"Sushmitha R","branchName":"Main Branch"}
      ],
      "assignees":[{"id":"e1","name":"Sridhara K"},{"id":"e2","name":"Sushmitha R"}],
      "branches":[{"id":"b1","name":"Main Branch","code":"MAIN"}],
      "page":1,"hasMore":false,"q":""
    }"""

    private fun leadOptionsJson() = """[
      {"id":"e1","name":"Sridhara K","role":"SALES"},
      {"id":"e2","name":"Sushmitha R","role":"SALES"},
      {"id":"e3","name":"Dungi P","role":"SALES"}
    ]"""

    private fun leadsArrayJson() = """[
      {"id":"l1","title":"Demo Design Studio – Bulk Order","stage":"QUALIFIED","source":"FIELD_VISIT","version":1,"companyName":"Demo Design Studio","contactName":"Arjun Mehta","phone":"9876500001","assignedUserId":"e1","assignedUser":{"id":"e1","name":"Sridhara K"},"estimatedValue":"45000","currencyCode":"INR","visitCount":2,"updatedAt":"2026-12-20","canDelete":true,"canAddCheckIn":true},
      {"id":"l2","title":"Sunrise Hardware Annual Supply","stage":"NEW","source":"MANUAL","version":1,"companyName":"Sunrise Hardware","contactName":"Priya Nair","phone":"9876500002","assignedUserId":"e2","assignedUser":{"id":"e2","name":"Sushmitha R"},"estimatedValue":"120000","currencyCode":"INR","visitCount":1,"updatedAt":"2026-12-19","canDelete":true,"canAddCheckIn":true},
      {"id":"l3","title":"Greenline Electricals Inquiry","stage":"PROPOSAL","source":"TELECALLING","version":1,"companyName":"Greenline Electricals","contactName":"Kiran Rao","phone":"9876500003","assignedUserId":"e3","assignedUser":{"id":"e3","name":"Dungi P"},"estimatedValue":"78000","currencyCode":"INR","visitCount":0,"updatedAt":"2026-12-18","canDelete":true,"canAddCheckIn":true}
    ]"""

    private fun leadsPageJson() = """{"leads":${leadsArrayJson()},"page":1,"hasMore":false}"""

    private fun telecallersJson() = """[{"id":"e3","name":"Dungi P"}]"""

    private fun followUpsJson() = """{
      "page":1,"hasMore":false,"status":"DUE_TODAY",
      "tasks":[
        {"id":"f1","status":"PENDING","dueDate":"2026-12-21","notes":"Share updated price list","leadId":"l1","leadTitle":"Demo Design Studio – Bulk Order","subjectName":"Demo Design Studio","assignedUserId":"e3","assignedUserName":"Dungi P","canCancel":true,"canStartCheckIn":true},
        {"id":"f2","status":"PENDING","dueDate":"2026-12-22","notes":"Confirm delivery schedule","leadId":"l2","leadTitle":"Sunrise Hardware Annual Supply","subjectName":"Sunrise Hardware","assignedUserId":"e1","assignedUserName":"Sridhara K","canCancel":true,"canStartCheckIn":false}
      ],
      "employees":[{"id":"e1","name":"Sridhara K","salesRole":"SALES"},{"id":"e3","name":"Dungi P","salesRole":"SALES"}]
    }"""

    private fun reportEmployeesJson() = """{"employees":[{"id":"e1","name":"Sridhara K"},{"id":"e2","name":"Sushmitha R"},{"id":"e3","name":"Dungi P"}]}"""

    private fun reportJson(query: String): String = when {
        query.contains("type=gps") -> """{
          "type":"gps","employeeName":"Sridhara K","date":"2026-12-18",
          "summary":{"distanceKm":61.53,"acceptedPoints":355,"visits":2,"durationMinutes":420},
          "points":[
            {"latitude":12.9716,"longitude":77.5946,"capturedAt":"2026-12-18T04:00:00Z","accuracyMeters":12.0},
            {"latitude":12.9820,"longitude":77.6050,"capturedAt":"2026-12-18T05:00:00Z","accuracyMeters":14.0}
          ],
          "events":[],
          "visits":[{"id":"v1","customerName":"Apex Trading Co.","checkedInAt":"2026-12-18T04:30:00Z","latitude":12.9750,"longitude":77.5980}]
        }"""
        else -> """{
          "rows":[
            {"id":"r1","employeeName":"Sridhara K","customerName":"Apex Trading Co.","checkedInAt":"2026-12-20T05:10:00Z","sentiment":"POSITIVE","status":"COMPLETED"},
            {"id":"r2","employeeName":"Sushmitha R","customerName":"Metro Supplies Pvt Ltd","checkedInAt":"2026-12-20T06:20:00Z","sentiment":"NEUTRAL","status":"COMPLETED"}
          ],
          "summary":{"total":2,"completed":2,"positive":1},
          "page":1,"hasMore":false,"total":2
        }"""
    }

    private fun targetsJson() = """{
      "targets":[
        {
          "id":"t1",
          "assignedUserId":"e1",
          "assignedUser":{"id":"e1","name":"Sridhara K","role":"SALES"},
          "metric":"REVENUE",
          "periodType":"MONTHLY",
          "startDate":"2026-12-01",
          "endDate":"2026-12-31",
          "targetValue":"250000.00",
          "currencyCode":"INR",
          "version":1,
          "actual":"185000.00",
          "remaining":"65000.00",
          "percentage":74.0,
          "status":"IN_PROGRESS",
          "targetScope":"BRANCH",
          "actualScope":"BRANCH",
          "comparisonAvailable":true,
          "branchActuals":[{"branchId":"b1","branchName":"Main Branch","actual":"185000.00"}]
        }
      ],
      "options":[
        {"id":"e1","name":"Sridhara K","role":"SALES"},
        {"id":"e2","name":"Sushmitha R","role":"MANAGER"}
      ]
    }"""
    private fun monthlyTargetsJson() = """{
      "month":{"startText":"2026-12-01","endText":"2026-12-31"},
      "rows":[
        {"id":"e1","name":"Sridhara K","salesRole":"SALES","leadTarget":15,"wonTarget":5,"created":11,"won":3,"hasTarget":true,"revision":"1","targetScope":"COMPANY","actualScope":"COMPANY","branchActuals":[]}
      ],
      "targetScope":"COMPANY",
      "actualScope":"COMPANY"
    }"""
    private fun companyJson() = """{
      "company":{"id":"c1","name":"SalesPunch360 Sales Demo","addressLine1":"42 MG Road","city":"Pune","state":"Maharashtra","postalCode":"411001","country":"India","primaryContactName":"Aarav Sharma","primaryPhone":"+919876543210","primaryPhoneVerified":true,"contactEmail":"owner@salespunch360.com","timezone":"Asia/Kolkata","currencyCode":"INR","profileComplete":true},
      "entitlement":{"state":"ACTIVE","operationalWritesAllowed":true},
      "prices":[],
      "paymentProvider":"CASHFREE",
      "paymentMessage":"Subscription active."
    }"""
    private fun billingJson() = """{
      "hasSales":true,"hasAccount":true,"isPlus":true,
      "teamStructure":"MANAGER_LED",
      "prices":[],
      "orders":[],
      "onlinePaymentAvailable":true,
      "orderPage":1,"orderTotalPages":1,"hasMoreOrders":false,"firstPurchase":false
    }"""

    private fun accountBootstrapJson() = """{
      "user":{"id":"demo-user-1","name":"Account Admin","role":"ACCOUNT_ADMIN"},
      "company":{"name":"${if (edition == "SALESPUNCH360_PLUS") "SalesPunch360 Plus Demo" else "SalesPunch360 Accounts Demo"}"},
      "productEdition":"$edition",
      "branch":{"scope":"BRANCH","branchId":"b1","branchName":"Main Branch"},
      "availableBranches":[{"id":"b1","name":"Main Branch"},{"id":"b2","name":"North Branch"}],
      "canConsolidate":true,
      "entitlement":{"state":"ACTIVE","operationalWritesAllowed":true}
    }"""

    private fun accountDashboardJson() = """{
      "visibility":{"sales":true,"purchases":true,"expenses":true,"projects":true,"inventory":true},
      "links":{"reports":"reports","expenseReport":"expenses","cashBank":"money","items":"inventory","lowStock":"inventory/low-stock"},
      "receivables":"148500.00",
      "payables":"62300.00",
      "cashBalance":"45000.00",
      "bankBalance":"312500.00",
      "salesMonth":"284000.00",
      "expensesMonth":"54200.00",
      "stockValue":"425000.00",
      "itemCount":42,
      "lowStockCount":3
    }"""

    private fun accountHomeJson() = """{
      "parties":[
        {"id":"p1","name":"Apex Trading Co.","lastActivity":"2026-12-18","balance":"12450.00"},
        {"id":"p2","name":"Metro Supplies Pvt Ltd","lastActivity":"2026-12-15","balance":"0.00"},
        {"id":"p3","name":"Sri Lakshmi Enterprises","lastActivity":"2026-12-10","balance":"4800.50"}
      ],
      "transactions":[
        {"id":"t1","type":"SALES_INVOICE","documentNumber":"INV-000104","partyName":"Apex Trading Co.","issueDate":"2026-12-18","grandTotal":"24800.00","status":"POSTED"},
        {"id":"t2","type":"PURCHASE_BILL","documentNumber":"PUR-000042","partyName":"Metro Supplies Pvt Ltd","issueDate":"2026-12-16","grandTotal":"18500.00","status":"POSTED"}
      ]
    }"""

    private fun salesOptionsJson() = """{
      "allowedDocumentTypes":["SALES_INVOICE","CREDIT_NOTE","SALES_ORDER","PROFORMA_INVOICE","DELIVERY_CHALLAN"],
      "branches":[{"id":"b1","name":"Main Branch"}],
      "customers":[{"id":"p1","name":"Apex Trading Co.","phone":"9876543210","state":"Karnataka"}],
      "products":[{"id":"pr1","name":"LED Flood Light 100W","sku":"LED-100","salePrice":"1250.00","gstRate":"18","unit":"PCS"}],
      "moneyAccounts":[{"id":"m1","name":"HDFC Bank","branchId":"b1","type":"BANK"},{"id":"m2","name":"Cash In-Hand","branchId":"b1","type":"CASH"}],
      "taxMode":"EXCLUSIVE"
    }"""

    private fun salesArrayJson() = """[
      {"id":"s1","type":"SALES_INVOICE","documentNumber":"INV-000104","partyName":"Apex Trading Co.","issueDate":"2026-12-18","grandTotal":"24800.00","outstanding":"12450.00","paymentStatus":"PARTIAL","status":"POSTED"},
      {"id":"s2","type":"SALES_INVOICE","documentNumber":"INV-000103","partyName":"Sri Lakshmi Enterprises","issueDate":"2026-12-15","grandTotal":"14200.00","outstanding":"0.00","paymentStatus":"PAID","status":"POSTED"}
    ]"""

    private fun salesPageJson() = """{"items":${salesArrayJson()},"rows":${salesArrayJson()},"nextCursor":null}"""

    private fun purchaseOptionsJson() = """{
      "allowedDocumentTypes":["PURCHASE_BILL","PURCHASE_ORDER","DEBIT_NOTE"],
      "branches":[{"id":"b1","name":"Main Branch"}],
      "vendors":[{"id":"v1","name":"Metro Supplies Pvt Ltd","phone":"9876543211","state":"Karnataka"}],
      "products":[{"id":"pr1","name":"LED Flood Light 100W","sku":"LED-100","purchasePrice":"820.00","gstRate":"18","unit":"PCS"}],
      "moneyAccounts":[{"id":"m1","name":"HDFC Bank","branchId":"b1","type":"BANK"}]
    }"""

    private fun purchasesArrayJson() = """[
      {"id":"pu1","type":"PURCHASE_BILL","documentNumber":"PUR-000042","partyName":"Metro Supplies Pvt Ltd","issueDate":"2026-12-16","grandTotal":"18500.00","outstanding":"8500.00","paymentStatus":"PARTIAL","status":"POSTED"}
    ]"""

    private fun purchasesPageJson() = """{"items":${purchasesArrayJson()},"rows":${purchasesArrayJson()},"nextCursor":null}"""

    private fun expenseOptionsJson() = """{
      "companyName":"SalesPunch360 Accounts Demo",
      "defaultTaxMode":"EXCLUSIVE",
      "compositionEnabled":false,
      "allowedTypes":["OFFICE_EXPENSE","OTHER_INCOME"],
      "branches":[{"id":"b1","name":"Main Branch"}],
      "categories":[{"id":"c1","name":"Office Rent","scope":"EXPENSE"},{"id":"c2","name":"Electricity","scope":"EXPENSE"}],
      "moneyAccounts":[{"id":"m1","name":"Cash In-Hand","branchId":"b1"},{"id":"m2","name":"HDFC Bank","branchId":"b1"}],
      "projects":[],
      "numbering":[{"branchId":"b1","prefix":"EXP-","nextSequence":"7","padding":6,"suffix":""}]
    }"""

    private fun expensesArrayJson() = """[
      {"id":"ex1","number":"EXP-000006","categoryName":"Office Rent","date":"2026-12-05","total":"25000.00","status":"POSTED","paymentMode":"BANK"},
      {"id":"ex2","number":"EXP-000005","categoryName":"Electricity","date":"2026-12-02","total":"4200.00","status":"POSTED","paymentMode":"CASH"}
    ]"""

    private fun expensesPageJson() = """{"items":${expensesArrayJson()},"rows":${expensesArrayJson()},"hasMore":false,"nextOffset":2}"""

    private fun expenseCategoriesJson() = """{
      "categories":[
        {"id":"c1","name":"Office Rent","scope":"EXPENSE","total":"25000.00","count":1,"isActive":true},
        {"id":"c2","name":"Electricity","scope":"EXPENSE","total":"4200.00","count":1,"isActive":true}
      ],
      "totals":{"total":"29200.00","count":2}
    }"""

    private fun inventoryOptionsJson() = """{
      "branches":[{"id":"b1","name":"Main Branch"}],
      "warehouses":[{"id":"w1","name":"Main Warehouse","branchId":"b1"}],
      "categories":[{"id":"cat1","name":"Lighting"}]
    }"""

    private fun stockSummaryJson() = """{
      "summary":{"totalItems":42,"totalValue":"425000.00","lowStockItems":3},
      "rows":[
        {"id":"pr1","name":"LED Flood Light 100W","sku":"LED-100","quantity":"48","unit":"PCS","value":"39360.00","lowStock":false},
        {"id":"pr2","name":"Copper Cable 2.5mm","sku":"CAB-25","quantity":"2","unit":"COIL","value":"5400.00","lowStock":true}
      ]
    }"""

    private fun stockArrayJson() = """[
      {"id":"pr1","productId":"pr1","productName":"LED Flood Light 100W","name":"LED Flood Light 100W","sku":"LED-100","warehouseName":"Main Warehouse","quantity":"48","onHand":"48","unit":"PCS","reorderLevel":"10"},
      {"id":"pr2","productId":"pr2","productName":"Copper Cable 2.5mm","name":"Copper Cable 2.5mm","sku":"CAB-25","warehouseName":"Main Warehouse","quantity":"2","onHand":"2","unit":"COIL","reorderLevel":"5"}
    ]"""

    private fun lowStockArrayJson() = """[
      {"id":"pr2","productId":"pr2","productName":"Copper Cable 2.5mm","name":"Copper Cable 2.5mm","sku":"CAB-25","warehouseName":"Main Warehouse","quantity":"2","onHand":"2","unit":"COIL","reorderLevel":"5"}
    ]"""

    private fun masterOptionsJson() = """{"branches":[{"id":"b1","name":"Main Branch"}],"states":["Karnataka","Maharashtra","Tamil Nadu"]}"""

    private fun masterListJson(path: String, query: String): String {
        if (query.contains("offset=") && !query.contains("offset=0")) return """[]"""
        return when {
            path.endsWith("/items") -> """[
              {"id":"it1","name":"LED Flood Light 100W","sku":"LED-100","isActive":true,"salePrice":"1250.00"},
              {"id":"it2","name":"Copper Cable 2.5mm","sku":"CAB-25","isActive":true,"salePrice":"2700.00"}
            ]"""
            path.endsWith("/services") -> """[
              {"id":"sv1","name":"Site Installation","isActive":true,"sellingRate":"3500.00"}
            ]"""
            path.endsWith("/categories") -> """[
              {"id":"ct1","name":"Lighting","isActive":true}
            ]"""
            else -> """[
              {"id":"p1","name":"Apex Trading Co.","phone":"9876543210","isActive":true,"balance":"12450.00"},
              {"id":"p2","name":"Metro Supplies Pvt Ltd","phone":"9876543211","isActive":true,"balance":"0.00"}
            ]"""
        }
    }

    private fun moneyContextJson() = """{
      "capabilities":{"postMoneyEntries":true,"postOwnerTransactions":true,"manageOwners":true,"manageLoans":true},
      "dashboard":{
        "accounts":[
          {"id":"a1","name":"HDFC Bank","branchId":"b1","type":"BANK","balance":"312500.00","isActive":true,"accountNumber":"XXXX4821"},
          {"id":"a2","name":"Cash In-Hand","branchId":"b1","type":"CASH","balance":"45000.00","isActive":true}
        ]
      },
      "branches":[{"id":"b1","name":"Main Branch"}],
      "owners":[{"id":"o1","name":"Partner A","investedCapital":"1500000.00","isActive":true}],
      "ownerTransactions":[
        {"id":"ot1","ownerFinancialAccountId":"o1","type":"CAPITAL_CONTRIBUTION","amount":"1500000.00","transactionDate":"2026-04-01","description":"Initial partner capital"}
      ],
      "loans":[{"id":"ln1","lenderName":"ICICI Business Loan","principal":"500000.00","outstanding":"320000.00","branchId":"b1","status":"ACTIVE"}],
      "transfers":[]
    }"""

    private fun chequeOptionsJson() = """{"branches":[{"id":"b1","name":"Main Branch"}],"accounts":[{"id":"a1","name":"HDFC Bank","branchId":"b1","type":"BANK"}],"hasMore":false}"""

    private fun chequesPageJson() = """{
      "rows":[
        {"id":"ch1","chequeNumber":"482910","direction":"RECEIVED","status":"RECEIVED","partyName":"Apex Trading Co.","amount":"12450.00","chequeDate":"2026-12-22","bankName":"HDFC Bank"}
      ],
      "total":1,"canClose":true,"canCorrect":true,"hasMore":false,"offset":0,"counts":{"open":1,"closed":0,"all":1}
    }"""

    private fun loansOverviewJson() = """{
      "rows":[{"id":"ln1","lenderName":"ICICI Business Loan","principal":"500000.00","outstanding":"320000.00","status":"ACTIVE"}],
      "summary":{"activeCount":1,"totalOutstanding":"320000.00"},
      "hasMore":false
    }"""

    private fun ownerSummaryJson() = """{
      "owners":[{"id":"o1","name":"Partner A","investedCapital":"1500000.00","withdrawals":"120000.00","profitWithdrawals":"50000.00","isActive":true}],
      "totals":{"investedCapital":"1500000.00","profitWithdrawals":"50000.00"}
    }"""

    private fun projectOptionsJson() = """{"branches":[{"id":"b1","name":"Main Branch"}],"customers":[{"id":"p1","name":"Apex Trading Co."}]}"""
    private fun projectsJson() = """{"rows":[{"id":"pj1","name":"Warehouse Solar Retrofit","customerName":"Apex Trading Co.","status":"ACTIVE","budget":"250000.00","spent":"110000.00"}],"page":1,"hasMore":false}"""
    private fun accountReportOptionsJson() = """{"branches":[{"id":"b1","name":"Main Branch"}],"favourites":["profit-loss","sale-register"],"reports":[{"key":"profit-loss","label":"Profit & Loss","group":"Financial"},{"key":"sale-register","label":"Sale Register","group":"Transaction"},{"key":"gst-summary","label":"GST Summary","group":"GST"}]}"""
    private fun accountReportJson() = """{"title":"Profit & Loss","rows":[{"label":"Sales Revenue","amount":"284000.00"},{"label":"Operating Expenses","amount":"54200.00"},{"label":"Net Profit","amount":"229800.00"}],"summary":{"revenue":"284000.00","expenses":"54200.00","profit":"229800.00"}}"""
    private fun journalHistoryJson() = """{"rows":[],"page":1,"hasMore":false,"total":0}"""
    private fun accountingOverviewJson() = """{"financialYears":[{"id":"fy1","name":"FY 2026-27","isClosed":false}],"openPeriodLocks":0}"""
    private fun assetsPageJson() = """{"rows":[{"id":"as1","name":"Office Laptop Set","category":"Equipment","value":"85000.00","status":"ACTIVE"}],"hasMore":false,"offset":0}"""
    private fun assetsArrayJson() = """[{"id":"as1","name":"Office Laptop Set","category":"Equipment","value":"85000.00","status":"ACTIVE"}]"""
    private fun accountUsersJson() = """{"rows":[{"id":"u1","name":"Account Admin","email":"play-review-accounts.account-admin@example.invalid","role":"ACCOUNT_ADMIN","isActive":true}],"page":1,"hasMore":false}"""
    private fun accountTaxJson() = """{"summary":{"outputGst":"42500.00","inputGst":"18200.00","netPayable":"24300.00"},"rows":[]}"""
}
