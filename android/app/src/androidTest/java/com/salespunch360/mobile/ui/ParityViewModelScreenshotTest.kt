package com.salespunch360.mobile.ui

import android.content.ContentValues
import android.graphics.Bitmap
import android.provider.MediaStore
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asAndroidBitmap
import androidx.compose.ui.test.captureToImage
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.unit.dp
import androidx.test.platform.app.InstrumentationRegistry
import com.salespunch360.mobile.data.MobileRole
import com.salespunch360.mobile.ui.account.AccountMasterScreen
import com.salespunch360.mobile.ui.account.expense.ExpenseOverviewScreen
import com.salespunch360.mobile.ui.account.inventory.AccountItemsScreen
import com.salespunch360.mobile.ui.account.inventory.InventoryScreen
import com.salespunch360.mobile.ui.account.inventory.StockSummaryScreen
import com.salespunch360.mobile.ui.account.money.ChequeScreen
import com.salespunch360.mobile.ui.account.money.MoneyScreen
import com.salespunch360.mobile.ui.account.project.ProjectScreen
import com.salespunch360.mobile.ui.account.purchase.PurchaseScreen
import com.salespunch360.mobile.ui.account.reports.AccountReportsScreen
import com.salespunch360.mobile.ui.account.sales.AccountSalesScreen
import org.junit.After
import org.junit.Before
import org.junit.Rule
import org.junit.Test

/**
 * Renders real ViewModel-backed Android screens across Batches 2–9 using
 * [ParityFakeApi] so every screenshot uses production Compose trees,
 * production [AppTheme], and live JSON decoding without touching production.
 */
class ParityViewModelScreenshotTest {
    @get:Rule
    val compose = createComposeRule()

    @Before
    fun setUp() {
        val context = InstrumentationRegistry.getInstrumentation().targetContext
        ParityFakeApi.install(context, edition = "SALESPUNCH360_ACCOUNT", role = "ADMIN")
    }

    @After
    fun tearDown() {
        val context = InstrumentationRegistry.getInstrumentation().targetContext
        ParityFakeApi.uninstall(context)
    }

    private fun renderAndCapture(
        name: String,
        edition: String = "SALESPUNCH360_ACCOUNT",
        role: String = "ADMIN",
        settleMs: Long = 900,
        content: @Composable () -> Unit,
    ) {
        ParityFakeApi.edition = edition
        ParityFakeApi.role = role
        compose.setContent {
            AppTheme {
                CompositionLocalProvider(LocalBranchUiEnabled provides true) {
                    Box(Modifier.fillMaxSize().background(Color.White)) {
                        content()
                    }
                }
            }
        }
        compose.waitForIdle()
        Thread.sleep(settleMs)
        compose.waitForIdle()
        val instrumentation = InstrumentationRegistry.getInstrumentation()
        val bitmap = instrumentation.uiAutomation.takeScreenshot()
            ?: compose.onRoot().captureToImage().asAndroidBitmap()
        val resolver = instrumentation.targetContext.contentResolver
        val values = ContentValues().apply {
            put(MediaStore.Downloads.DISPLAY_NAME, "$name.png")
            put(MediaStore.Downloads.MIME_TYPE, "image/png")
            put(MediaStore.Downloads.RELATIVE_PATH, "Download/parity-screenshots")
        }
        val uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values)
        if (uri != null) {
            resolver.openOutputStream(uri)?.use { out ->
                bitmap.compress(Bitmap.CompressFormat.PNG, 100, out)
            }
        }
    }

    // Batch 3: Sales & Purchases
    @Test fun captureSalesList() = renderAndCapture("b3_vm_sales_list") {
        AccountSalesScreen(initialType = null, padding = PaddingValues(0.dp))
    }

    @Test fun capturePurchasesList() = renderAndCapture("b3_vm_purchases_list") {
        PurchaseScreen(initialType = null, padding = PaddingValues(0.dp))
    }

    // Batch 4: Expenses Overview
    @Test fun captureExpensesOverview() = renderAndCapture("b4_vm_expenses_overview") {
        ExpenseOverviewScreen(padding = PaddingValues(0.dp), initialQuery = "", onNavigate = {})
    }

    // Batch 5: Inventory
    @Test fun captureInventoryStock() = renderAndCapture("b5_vm_inventory_stock") {
        InventoryScreen(initialMode = "stock", padding = PaddingValues(0.dp))
    }

    @Test fun captureStockSummary() = renderAndCapture("b5_vm_stock_summary") {
        StockSummaryScreen(padding = PaddingValues(0.dp))
    }

    @Test fun captureItemsList() = renderAndCapture("b5_vm_items_list") {
        AccountItemsScreen(padding = PaddingValues(0.dp), canSettings = true, navigate = {})
    }

    // Batch 6: Parties, Leads, Follow-Ups, Telecalling
    @Test fun captureCustomersMaster() = renderAndCapture("b6_vm_customers_master") {
        AccountMasterScreen(kind = "customers", contentPadding = PaddingValues(0.dp))
    }

    @Test fun captureLeads() = renderAndCapture("b6_vm_leads", edition = "SALESPUNCH360") {
        LeadsScreen()
    }

    @Test fun captureFollowUps() = renderAndCapture("b6_vm_followups", edition = "SALESPUNCH360") {
        FollowUpsScreen(startCheckIn = {}, viewLead = {})
    }

    @Test fun captureTelecalling() = renderAndCapture("b6_vm_telecalling", edition = "SALESPUNCH360") {
        TelecallingScreen()
    }

    // Batch 7: Attendance, Employees, Branches, Customer Admin
    @Test fun captureTeamAttendance() = renderAndCapture("b7_vm_team_attendance", edition = "SALESPUNCH360") {
        TeamAttendanceScreen(role = MobileRole.ADMIN)
    }

    @Test fun captureEmployees() = renderAndCapture("b7_vm_employees", edition = "SALESPUNCH360") {
        EmployeesScreen()
    }

    @Test fun captureBranches() = renderAndCapture("b7_vm_branches", edition = "SALESPUNCH360") {
        BranchesScreen()
    }

    @Test fun captureCustomerAdmin() = renderAndCapture("b7_vm_customer_admin", edition = "SALESPUNCH360") {
        CustomerAdminScreen()
    }

    // Batch 8: Money (Bank, Cash, Owners, Loans, Cheques)
    @Test fun captureMoneyBank() = renderAndCapture("b8_vm_money_bank") {
        MoneyScreen(initialMode = "bank-accounts", padding = PaddingValues(0.dp))
    }

    @Test fun captureMoneyCash() = renderAndCapture("b8_vm_money_cash") {
        MoneyScreen(initialMode = "cash-in-hand", padding = PaddingValues(0.dp))
    }

    @Test fun captureMoneyOwners() = renderAndCapture("b8_vm_money_owners") {
        MoneyScreen(initialMode = "owners", padding = PaddingValues(0.dp))
    }

    @Test fun captureMoneyLoans() = renderAndCapture("b8_vm_money_loans") {
        MoneyScreen(initialMode = "loans", padding = PaddingValues(0.dp))
    }

    @Test fun captureCheques() = renderAndCapture("b8_vm_cheques") {
        ChequeScreen(padding = PaddingValues(0.dp))
    }

    @Test fun captureAssetFunding() = renderAndCapture("b8_vm_asset_funding") {
        com.salespunch360.mobile.ui.account.money.AssetFundingScreen(padding = PaddingValues(0.dp), query = "", onBack = {})
    }

    // Batch 9: Projects, Reports, Targets, Company Profile, Subscription
    @Test fun captureProjects() = renderAndCapture("b9_vm_projects") {
        ProjectScreen(padding = PaddingValues(0.dp))
    }

    @Test fun captureAccountReports() = renderAndCapture("b9_vm_account_reports") {
        AccountReportsScreen(initial = null, padding = PaddingValues(0.dp))
    }

    @Test fun captureSalesReports() = renderAndCapture("b9_vm_sales_reports", edition = "SALESPUNCH360") {
        SalesReportScreen(type = "check-ins")
    }

    @Test fun captureTargets() = renderAndCapture("b9_vm_targets", edition = "SALESPUNCH360") {
        TargetsScreen(role = MobileRole.ADMIN)
    }

    @Test fun captureCompanyProfile() = renderAndCapture("b9_vm_company_profile", edition = "SALESPUNCH360") {
        CompanyProfileScreen()
    }

    @Test fun captureSubscription() = renderAndCapture("b9_vm_subscription", edition = "SALESPUNCH360_PLUS") {
        SubscriptionScreen()
    }

    @Test fun captureAccountDashboard() = renderAndCapture("b2_vm_account_dashboard") {
        com.salespunch360.mobile.ui.account.AccountDashboardScreen(
            data = com.salespunch360.mobile.data.AccountDashboard(
                title = "SalesPunch Demo Accounts",
                period = "Dec 2026",
                currentMonthSales = "485000.00",
                previousMonthSales = "412000.00",
                currentMonthExpenses = "92500.00",
                salesGrowthPercent = "17.7",
                salesTrend = listOf(
                    com.salespunch360.mobile.data.AccountSalesTrend("Jul", "280000"),
                    com.salespunch360.mobile.data.AccountSalesTrend("Aug", "345000"),
                    com.salespunch360.mobile.data.AccountSalesTrend("Sep", "310000"),
                    com.salespunch360.mobile.data.AccountSalesTrend("Oct", "398000"),
                    com.salespunch360.mobile.data.AccountSalesTrend("Nov", "412000"),
                    com.salespunch360.mobile.data.AccountSalesTrend("Dec", "485000"),
                ),
                metrics = listOf(
                    com.salespunch360.mobile.data.AccountDashboardMetric("cashBank", "Cash & Bank", "645000.00", "MONEY"),
                    com.salespunch360.mobile.data.AccountDashboardMetric("cash", "Cash", "45000.00", "MONEY"),
                    com.salespunch360.mobile.data.AccountDashboardMetric("bank", "Bank", "600000.00", "MONEY"),
                    com.salespunch360.mobile.data.AccountDashboardMetric("stockValue", "Stock Value", "820000.00", "MONEY"),
                ),
                itemCount = 42,
                lowStockItems = 3,
                openCheques = com.salespunch360.mobile.data.AccountDashboardCheques(
                    receivedCount = 2,
                    receivedAmount = "75000.00",
                    issuedCount = 1,
                    issuedAmount = "25000.00",
                ),
                activeLoans = com.salespunch360.mobile.data.AccountDashboardLoans(
                    count = 2,
                    principal = "1250000.00",
                ),
                visibility = com.salespunch360.mobile.data.AccountDashboardVisibility(
                    sales = true,
                    purchases = true,
                    expenses = true,
                    inventory = true,
                ),
                links = com.salespunch360.mobile.data.AccountDashboardLinks(
                    cashBank = "/workspace/account/money",
                    items = "/workspace/account/inventory",
                    lowStock = "/workspace/account/inventory/low-stock",
                ),
            ),
            branch = "Main Branch",
            refreshing = false,
            onRefresh = {},
            padding = PaddingValues(0.dp),
            navigate = {},
        )
    }

    @Test fun captureGeneralSettings() = renderAndCapture("b2_vm_general_settings") {
        com.salespunch360.mobile.ui.account.admin.AccountAdministrationScreen(
            mode = "general",
            padding = PaddingValues(0.dp),
        )
    }

    @Test fun captureGeneralSettingsMoreTransactions() = renderAndCapture("b2_vm_general_settings_more") {
        val vm: com.salespunch360.mobile.AccountAdministrationViewModel = androidx.lifecycle.viewmodel.compose.viewModel()
        val payload = kotlinx.serialization.json.Json.parseToJsonElement(
            """{"modules":["QUOTATIONS_BOQ","PROFORMA_INVOICE","SALES_ORDER","PURCHASE_ORDER","ASSETS","DELIVERY_CHALLAN"],"settings":{"appLanguage":"en","baseCurrency":"INR","displayDecimalPlaces":2,"dateFormat":"DD/MM/YYYY","warnUnsavedChanges":true,"transactionDefaults":{"otherIncomeEnabled":true,"printAmountOnChallan":true}}}"""
        )
        com.salespunch360.mobile.ui.account.admin.GeneralSettingsView(
            data = payload,
            vm = vm,
            navigate = {},
            initialScrollIndex = 12,
        )
    }

    @Test fun captureAccountDashboardLiquidity() = renderAndCapture("b2_vm_account_dashboard_liquidity") {
        com.salespunch360.mobile.ui.account.AccountDashboardScreen(
            data = com.salespunch360.mobile.data.AccountDashboard(
                title = "SalesPunch Demo Accounts",
                period = "Dec 2026",
                currentMonthExpenses = "92500.00",
                metrics = listOf(
                    com.salespunch360.mobile.data.AccountDashboardMetric("cashBank", "Cash & Bank", "645000.00", "MONEY"),
                    com.salespunch360.mobile.data.AccountDashboardMetric("cash", "Cash", "45000.00", "MONEY"),
                    com.salespunch360.mobile.data.AccountDashboardMetric("bank", "Bank", "600000.00", "MONEY"),
                    com.salespunch360.mobile.data.AccountDashboardMetric("stockValue", "Stock Value", "820000.00", "MONEY"),
                ),
                openCheques = com.salespunch360.mobile.data.AccountDashboardCheques(
                    receivedCount = 2,
                    receivedAmount = "75000.00",
                    issuedCount = 1,
                    issuedAmount = "25000.00",
                ),
                activeLoans = com.salespunch360.mobile.data.AccountDashboardLoans(
                    count = 2,
                    principal = "1250000.00",
                ),
                visibility = com.salespunch360.mobile.data.AccountDashboardVisibility(
                    sales = false,
                    purchases = true,
                    expenses = true,
                    inventory = true,
                ),
                links = com.salespunch360.mobile.data.AccountDashboardLinks(
                    cashBank = "/workspace/account/money",
                ),
            ),
            branch = "Main Branch",
            refreshing = false,
            onRefresh = {},
            padding = PaddingValues(0.dp),
            navigate = {},
        )
    }

    @Test fun captureChallanReturnDialog() = renderAndCapture("b3_vm_challan_return_dialog") {
        com.salespunch360.mobile.ui.account.sales.ChallanReturnDialog(
            sourceDocumentId = "dc1",
            documentNumber = "DC-0042",
            onDismiss = {},
            onPrintReturn = {},
        )
    }

    @Test fun captureRegistrationProductExplanation() = renderAndCapture("b1_vm_registration_product") {
        com.salespunch360.mobile.ui.NativeRegistrationScreen(
            onBack = {},
            onRegistered = {},
        )
    }

    @Test fun captureOnboardingRequiredScreen() = renderAndCapture("b1_vm_onboarding_required") {
        com.salespunch360.mobile.ui.OnboardingRequiredScreen(
            companyName = "Acme Trading Pvt Ltd",
            onboarding = com.salespunch360.mobile.data.OnboardingStatus(
                emailVerified = false,
                companySetupComplete = false,
                unlocked = false,
                missing = listOf("EMAIL_VERIFICATION", "COMPANY_SETUP"),
            ),
            onRefresh = {},
            onLogout = {},
        )
    }

    @Test fun captureCountryPhoneField() = renderAndCapture("b1_vm_country_phone_field") {
        Column(modifier = androidx.compose.ui.Modifier.fillMaxWidth().padding(16.dp)) {
            com.salespunch360.mobile.ui.CountryPhoneField(
                value = "+919876543210",
                onValueChange = {},
            )
        }
    }
}
