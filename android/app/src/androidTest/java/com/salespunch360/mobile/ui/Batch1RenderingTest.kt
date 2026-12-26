package com.salespunch360.mobile.ui

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.width
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.mutableStateOf
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsEnabled
import androidx.compose.ui.test.assertIsNotEnabled
import androidx.compose.ui.test.hasScrollAction
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollToNode
import androidx.compose.ui.test.performTextClearance
import androidx.compose.ui.test.performTextInput
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.dp
import com.salespunch360.mobile.data.AccountBootstrap
import com.salespunch360.mobile.data.AccountBootstrapCompany
import com.salespunch360.mobile.data.AccountBootstrapUser
import com.salespunch360.mobile.data.AccountBranch
import com.salespunch360.mobile.data.AccountBranchContext
import com.salespunch360.mobile.data.AccountEntitlement
import com.salespunch360.mobile.data.AccountRole
import com.salespunch360.mobile.data.ProductEdition
import com.salespunch360.mobile.ui.account.AccountMenuScreen
import com.salespunch360.mobile.ui.account.expense.ExpenseEditor
import com.salespunch360.mobile.ui.account.money.MoneyEditor
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import kotlinx.serialization.json.putJsonArray
import kotlinx.serialization.json.putJsonObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test

class Batch1RenderingTest {
    @get:Rule
    val compose = createComposeRule()

    @Test
    fun accountMenuRendersMultiBranchSelectorAndAllBranchesByCapability() {
        val selected = mutableListOf<Pair<String?, Boolean>>()
        val canConsolidate = mutableStateOf(true)
        val switching = mutableStateOf(false)
        compose.setContent {
            MaterialTheme {
                val density = LocalDensity.current
                CompositionLocalProvider(
                    LocalDensity provides Density(density.density, 1.6f),
                    LocalBranchUiEnabled provides true,
                ) {
                    Box(Modifier.width(320.dp)) {
                        AccountMenuScreen(
                            groups = emptyList(),
                            padding = PaddingValues(0.dp),
                            account = AccountBootstrap(
                                user = AccountBootstrapUser("admin", "Fixture Admin", AccountRole.ACCOUNT_ADMIN),
                                company = AccountBootstrapCompany("Fixture Co"),
                                productEdition = ProductEdition.SALESPUNCH360_ACCOUNT,
                                branch = AccountBranchContext("BRANCH", "b1", "North Branch"),
                                availableBranches = listOf(
                                    AccountBranch("b1", "North Branch"),
                                    AccountBranch("b2", "South Branch"),
                                ),
                                canConsolidate = canConsolidate.value,
                                entitlement = AccountEntitlement("ACTIVE", true),
                            ),
                            switching = switching.value,
                            onBranch = { id, all -> selected.add(id to all) },
                            open = {},
                        )
                    }
                }
            }
        }
        compose.onNodeWithText("Branch").assertIsDisplayed()
        compose.onNodeWithText("South Branch").assertIsDisplayed().performClick()
        compose.onNodeWithText("All Branches").assertIsDisplayed().performClick()
        compose.runOnIdle {
            assertEquals(listOf("b2" to false, null to true), selected)
            canConsolidate.value = false
        }
        compose.onNodeWithText("All Branches").assertDoesNotExist()
        compose.runOnIdle { switching.value = true }
        compose.onNodeWithText("North Branch").assertIsNotEnabled()
    }

    @Test
    fun expenseEditorSupportsGstToggleTaxSettingsValidationAndDirtyDiscardGuard() {
        var closed = 0
        val options = buildJsonObject {
            put("companyName", "Fixture Industries")
            put("defaultTaxMode", "EXCLUSIVE")
            put("compositionEnabled", false)
            putJsonArray("allowedTypes") {
                add(kotlinx.serialization.json.JsonPrimitive("OFFICE_EXPENSE"))
                add(kotlinx.serialization.json.JsonPrimitive("OTHER_INCOME"))
            }
            putJsonArray("branches") {
                add(buildJsonObject { put("id", "b1"); put("name", "North") })
            }
            putJsonArray("categories") {
                add(buildJsonObject { put("id", "c1"); put("name", "Office Rent"); put("scope", "EXPENSE") })
                add(buildJsonObject { put("id", "c2"); put("name", "Scrap Income"); put("scope", "INCOME") })
            }
            putJsonArray("moneyAccounts") {
                add(buildJsonObject { put("id", "m1"); put("name", "Cash"); put("branchId", "b1") })
            }
            putJsonArray("projects") {}
            putJsonArray("numbering") {
                add(buildJsonObject { put("branchId", "b1"); put("prefix", "EXP-"); put("nextSequence", "7"); put("padding", 6); put("suffix", "") })
            }
        }
        compose.setContent {
            MaterialTheme {
                val density = LocalDensity.current
                CompositionLocalProvider(LocalDensity provides Density(density.density, 1.6f)) {
                    ExpenseEditor(
                        existing = buildJsonObject { put("branchId", "b1"); put("categoryId", "c1"); put("moneyAccountId", "m1") },
                        options = options,
                        saving = false,
                        error = "Server validation error retained.",
                        newCategoryId = null,
                        onClose = { closed++ },
                        onSave = { _: JsonObject, _: Boolean -> },
                        addCategory = {},
                    )
                }
            }
        }
        // Clean back closes immediately without discard confirmation.
        compose.onNodeWithContentDescription("Back from expense").performClick()
        compose.runOnIdle { assertEquals(1, closed) }

        // Toggle GST ON and open Tax Settings dialog.
        compose.onNodeWithContentDescription("GST / tax").assertIsEnabled().performClick()
        compose.onNodeWithContentDescription("Open tax settings").performClick()
        compose.onNodeWithText("Tax settings").assertIsDisplayed()
        compose.onNodeWithText("GST rate (%)").assertIsDisplayed()
        compose.onNodeWithText("GST rate (%)").performTextClearance()
        compose.onNodeWithText("GST rate (%)").performTextInput("18")
        compose.onNodeWithText("CESS rate (%)").assertIsDisplayed()
        compose.onNodeWithText("State of supply code").assertIsDisplayed()
        compose.onNodeWithText("Done").performClick()

        // Calendar DateField is rendered instead of manual YYYY-MM-DD text entry, and Save stays disabled without valid lines.
        compose.onNodeWithText("Date").assertIsDisplayed()
        compose.onNodeWithContentDescription("Select date").assertExists()
        compose.onNodeWithText("Save").assertIsNotEnabled()

        // Dirty back now prompts discard confirmation.
        compose.onNodeWithContentDescription("Back from expense").performClick()
        compose.onNodeWithText("Discard unsaved changes?").assertIsDisplayed()
        compose.onNodeWithText("Keep editing").performClick()
        compose.runOnIdle { assertEquals(1, closed) }
    }

    @Test
    fun moneyEditorRendersAccessibleLoanLabelsLiveTotalAndRetainedError() {
        val data = buildJsonObject {
            putJsonArray("branches") {
                add(buildJsonObject { put("id", "b1"); put("name", "North") })
            }
            putJsonArray("accounts") {
                add(buildJsonObject { put("id", "a1"); put("name", "Bank"); put("branchId", "b1"); put("isActive", true); put("type", "BANK") })
            }
        }
        val kind = mutableStateOf("loans")
        compose.setContent {
            MaterialTheme {
                val density = LocalDensity.current
                CompositionLocalProvider(LocalDensity provides Density(density.density, 1.6f)) {
                    MoneyEditor(
                        kind = kind.value,
                        data = data,
                        selected = buildJsonObject { put("id", "loan-1"); put("branchId", "b1") },
                        saving = false,
                        error = "Principal exceeds remaining balance.",
                        close = {},
                        save = { _, _ -> },
                    )
                }
            }
        }
        val list = compose.onNode(hasScrollAction())
        list.performScrollToNode(hasText("Interest rate (%)"))
        compose.onNodeWithText("Interest rate (%)").assertIsDisplayed()
        list.performScrollToNode(hasText("Loan principal"))
        compose.onNodeWithText("Loan principal").assertIsDisplayed()
        list.performScrollToNode(hasText("Date"))
        compose.onNodeWithText("Date").assertIsDisplayed()
        list.performScrollToNode(hasText("Principal exceeds remaining balance."))
        compose.onNodeWithText("Principal exceeds remaining balance.").assertIsDisplayed()

        compose.runOnIdle { kind.value = "loan-payments" }
        val payList = compose.onNode(hasScrollAction())
        payList.performScrollToNode(hasText("Principal paid"))
        compose.onNodeWithText("Principal paid").assertIsDisplayed()
        payList.performScrollToNode(hasText("Payment total:", substring = true))
        compose.onNodeWithText("Payment total:", substring = true).assertIsDisplayed()
        assertTrue(true)
    }
}
