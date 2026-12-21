package com.salespunch360.mobile.ui

import android.content.ContentValues
import android.graphics.Bitmap
import android.provider.MediaStore
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asAndroidBitmap
import androidx.compose.ui.test.captureToImage
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.unit.dp
import androidx.test.platform.app.InstrumentationRegistry
import com.salespunch360.mobile.SalesNotificationsState
import com.salespunch360.mobile.data.AccountBootstrap
import com.salespunch360.mobile.data.AccountBootstrapCompany
import com.salespunch360.mobile.data.AccountBootstrapUser
import com.salespunch360.mobile.data.AccountBranch
import com.salespunch360.mobile.data.AccountBranchContext
import com.salespunch360.mobile.data.AccountEntitlement
import com.salespunch360.mobile.data.AccountHomeParty
import com.salespunch360.mobile.data.AccountRole
import com.salespunch360.mobile.data.ProductEdition
import com.salespunch360.mobile.data.SalesNotification
import com.salespunch360.mobile.data.SalesNotificationsContext
import com.salespunch360.mobile.ui.account.AccountHomeParties
import com.salespunch360.mobile.ui.account.AccountMenuScreen
import com.salespunch360.mobile.ui.account.expense.ExpenseEditor
import com.salespunch360.mobile.ui.account.inventory.InventoryManagementTabs
import com.salespunch360.mobile.ui.account.money.MoneyEditor
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import kotlinx.serialization.json.putJsonArray
import org.junit.Rule
import org.junit.Test

class ParityScreenshotTest {
    @get:Rule
    val compose = createComposeRule()

    private fun saveScreenshot(name: String) {
        compose.waitForIdle()
        Thread.sleep(350)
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

    @Test
    fun captureWelcomeScreen() {
        compose.setContent {
            AppTheme {
                Box(Modifier.fillMaxSize().background(Color.White)) {
                    PublicWelcomeScreen(onSignIn = {}, onRegister = {})
                }
            }
        }
        saveScreenshot("b1_welcome")
    }

    @Test
    fun captureLoginScreen() {
        compose.setContent {
            AppTheme {
                Box(Modifier.fillMaxSize().background(Color.White)) {
                    LoginScreen(null, false, {}, { _, _, _ -> }, {})
                }
            }
        }
        saveScreenshot("b1_login")
    }

    @Test
    fun captureAccountMenuScreen() {
        compose.setContent {
            AppTheme {
                CompositionLocalProvider(LocalBranchUiEnabled provides true) {
                    Box(Modifier.fillMaxSize().background(Color.White)) {
                        AccountMenuScreen(
                            groups = emptyList(),
                            padding = PaddingValues(0.dp),
                            account = AccountBootstrap(
                                user = AccountBootstrapUser("admin", "Account Admin", AccountRole.ACCOUNT_ADMIN),
                                company = AccountBootstrapCompany("SalesPunch360 Accounts Demo"),
                                productEdition = ProductEdition.SALESPUNCH360_ACCOUNT,
                                branch = AccountBranchContext("BRANCH", "b1", "Main Branch"),
                                availableBranches = listOf(
                                    AccountBranch("b1", "Main Branch"),
                                    AccountBranch("b2", "Secondary Branch"),
                                ),
                                canConsolidate = true,
                                entitlement = AccountEntitlement("ACTIVE", true),
                            ),
                            switching = false,
                            onBranch = { _, _ -> },
                            open = {},
                        )
                    }
                }
            }
        }
        saveScreenshot("b2_account_menu")
    }

    @Test
    fun captureSalesNotificationsScreen() {
        compose.setContent {
            AppTheme {
                Box(Modifier.fillMaxSize().background(Color.White)) {
                    SalesNotificationsScreen(
                        state = SalesNotificationsState(
                            loading = false,
                            data = SalesNotificationsContext(
                                items = listOf(
                                    SalesNotification(
                                        id = "n-1",
                                        eventType = "FOLLOW_UP",
                                        title = "Follow-up due",
                                        body = "Call Demo Design Studio today",
                                        createdAt = "2026-12-20",
                                    ),
                                ),
                                unreadCount = 1,
                            ),
                        ),
                        refresh = {},
                        read = {},
                        open = {},
                    )
                }
            }
        }
        saveScreenshot("b2_sales_notifications")
    }

    @Test
    fun captureSalesNotificationsEmptyScreen() {
        compose.setContent {
            AppTheme {
                Box(Modifier.fillMaxSize().background(Color.White)) {
                    SalesNotificationsScreen(
                        state = SalesNotificationsState(
                            loading = false,
                            data = SalesNotificationsContext(items = emptyList(), unreadCount = 0),
                        ),
                        refresh = {},
                        read = {},
                        open = {},
                    )
                }
            }
        }
        saveScreenshot("b2_sales_notifications_empty")
    }

    @Test
    fun captureExpenseEditorScreen() {
        val options = buildJsonObject {
            put("companyName", "SalesPunch360 Accounts Demo")
            put("defaultTaxMode", "EXCLUSIVE")
            put("compositionEnabled", false)
            putJsonArray("allowedTypes") {
                add(JsonPrimitive("OFFICE_EXPENSE"))
                add(JsonPrimitive("OTHER_INCOME"))
            }
            putJsonArray("branches") {
                add(buildJsonObject { put("id", "b1"); put("name", "Main Branch") })
            }
            putJsonArray("categories") {
                add(buildJsonObject { put("id", "c1"); put("name", "Office Rent"); put("scope", "EXPENSE") })
            }
            putJsonArray("moneyAccounts") {
                add(buildJsonObject { put("id", "m1"); put("name", "Cash In-Hand"); put("branchId", "b1") })
            }
            putJsonArray("projects") {}
            putJsonArray("numbering") {
                add(buildJsonObject { put("branchId", "b1"); put("prefix", "EXP-"); put("nextSequence", "7"); put("padding", 6); put("suffix", "") })
            }
        }
        compose.setContent {
            AppTheme {
                Box(Modifier.fillMaxSize().background(Color.White)) {
                    ExpenseEditor(
                        existing = buildJsonObject { put("branchId", "b1"); put("categoryId", "c1"); put("moneyAccountId", "m1") },
                        options = options,
                        saving = false,
                        error = null,
                        newCategoryId = null,
                        onClose = {},
                        onSave = { _, _ -> },
                        addCategory = {},
                    )
                }
            }
        }
        saveScreenshot("b4_expense_editor")
    }

    @Test
    fun captureInventoryTabsScreen() {
        compose.setContent {
            AppTheme {
                Box(Modifier.fillMaxSize().background(Color.White)) {
                    InventoryManagementTabs(0) {}
                }
            }
        }
        saveScreenshot("b5_inventory_tabs")
    }

    @Test
    fun capturePartiesHomeScreen() {
        val parties = listOf(
            AccountHomeParty("a", "Apex Trading Co.", "2026-12-18", "12450.00"),
            AccountHomeParty("b", "Metro Supplies Pvt Ltd", "2026-12-15", "0.00"),
            AccountHomeParty("c", "Sri Lakshmi Enterprises", "2026-12-10", "4800.50"),
        )
        compose.setContent {
            AppTheme {
                Box(Modifier.fillMaxSize().background(Color.White)) {
                    AccountHomeParties(parties) {}
                }
            }
        }
        saveScreenshot("b6_parties_home")
    }

    @Test
    fun captureMoneyLoansEditorScreen() {
        val data = buildJsonObject {
            putJsonArray("branches") {
                add(buildJsonObject { put("id", "b1"); put("name", "Main Branch") })
            }
            putJsonArray("accounts") {
                add(buildJsonObject { put("id", "a1"); put("name", "HDFC Bank"); put("branchId", "b1"); put("isActive", true); put("type", "BANK") })
            }
        }
        compose.setContent {
            AppTheme {
                Box(Modifier.fillMaxSize().background(Color.White)) {
                    MoneyEditor(
                        kind = "loans",
                        data = data,
                        selected = buildJsonObject { put("id", "loan-1"); put("branchId", "b1") },
                        saving = false,
                        error = null,
                        close = {},
                        save = { _, _ -> },
                    )
                }
            }
        }
        saveScreenshot("b8_money_loans_editor")
    }

    @Test
    fun captureMoneyOwnersEditorScreen() {
        val data = buildJsonObject {
            putJsonArray("branches") {
                add(buildJsonObject { put("id", "b1"); put("name", "Main Branch") })
            }
            putJsonArray("accounts") {
                add(buildJsonObject { put("id", "a1"); put("name", "HDFC Bank"); put("branchId", "b1"); put("isActive", true); put("type", "BANK") })
            }
            putJsonArray("owners") {
                add(buildJsonObject { put("id", "o1"); put("name", "Partner A"); put("isActive", true) })
            }
        }
        compose.setContent {
            AppTheme {
                Box(Modifier.fillMaxSize().background(Color.White)) {
                    MoneyEditor(
                        kind = "owners",
                        data = data,
                        selected = null,
                        saving = false,
                        error = null,
                        close = {},
                        save = { _, _ -> },
                    )
                }
            }
        }
        saveScreenshot("b8_money_owners_editor")
    }

    @Test
    fun captureMoneyAccountsEditorScreen() {
        val data = buildJsonObject {
            putJsonArray("branches") {
                add(buildJsonObject { put("id", "b1"); put("name", "Main Branch") })
            }
        }
        compose.setContent {
            AppTheme {
                Box(Modifier.fillMaxSize().background(Color.White)) {
                    MoneyEditor(
                        kind = "accounts",
                        data = data,
                        selected = null,
                        saving = false,
                        error = null,
                        close = {},
                        save = { _, _ -> },
                        initialAccountType = "BANK",
                    )
                }
            }
        }
        saveScreenshot("b8_money_accounts_editor")
    }

    @Test
    fun captureMoneyTransfersEditorScreen() {
        val data = buildJsonObject {
            putJsonArray("branches") {
                add(buildJsonObject { put("id", "b1"); put("name", "Main Branch") })
            }
            putJsonArray("accounts") {
                add(buildJsonObject { put("id", "a1"); put("name", "HDFC Bank"); put("branchId", "b1"); put("isActive", true); put("type", "BANK") })
                add(buildJsonObject { put("id", "a2"); put("name", "Cash In-Hand"); put("branchId", "b1"); put("isActive", true); put("type", "CASH") })
            }
        }
        compose.setContent {
            AppTheme {
                Box(Modifier.fillMaxSize().background(Color.White)) {
                    MoneyEditor(
                        kind = "transfers",
                        data = data,
                        selected = null,
                        saving = false,
                        error = null,
                        close = {},
                        save = { _, _ -> },
                    )
                }
            }
        }
        saveScreenshot("b8_money_transfers_editor")
    }
}
