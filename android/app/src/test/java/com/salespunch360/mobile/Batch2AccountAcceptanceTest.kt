package com.salespunch360.mobile

import android.app.Application
import com.salespunch360.mobile.account.PurchaseDraft
import com.salespunch360.mobile.account.SalesLineDraft
import com.salespunch360.mobile.account.SalesOption
import com.salespunch360.mobile.data.AccountBootstrap
import com.salespunch360.mobile.data.AccountBranchContext
import com.salespunch360.mobile.data.AccountDashboard
import com.salespunch360.mobile.data.AccountHome
import com.salespunch360.mobile.data.ApiClient
import com.salespunch360.mobile.data.ApiException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.UnconfinedTestDispatcher
import kotlinx.coroutines.test.resetMain
import kotlinx.coroutines.test.runTest
import kotlinx.coroutines.test.setMain
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import kotlinx.serialization.json.putJsonArray
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.mockito.Mockito.any
import org.mockito.Mockito.mock
import org.mockito.Mockito.`when`

@OptIn(ExperimentalCoroutinesApi::class)
class Batch2AccountAcceptanceTest {
    @Test
    fun accountViewModelSavesShareAsPreferenceAndUpdatesHomeState() = runTest {
        Dispatchers.setMain(UnconfinedTestDispatcher(testScheduler))
        try {
            val api = mock(ApiClient::class.java)
            val bootstrap = mock(AccountBootstrap::class.java)
            `when`(bootstrap.branch).thenReturn(
                AccountBranchContext(mode = "BRANCH", branchId = "b-1", branchName = "Main"),
            )
            `when`(api.accountBootstrap(null, false)).thenReturn(bootstrap)
            `when`(api.accountDashboard("b-1", false)).thenReturn(mock(AccountDashboard::class.java))
            `when`(api.accountHome("", emptySet(), "b-1", false)).thenReturn(AccountHome(shareAs = "ASK"))
            `when`(api.saveShareAsPreference("IMAGE"))
                .thenAnswer { throw ApiException(403, serverMessage = "Account Administrator required.") }
                .thenReturn(buildJsonObject { put("shareAs", "IMAGE") })

            val vm = AccountViewModel(mock(Application::class.java), api)
            var resultOk: Boolean? = null
            var resultMessage = ""

            vm.saveShareAsPreference("IMAGE") { ok, msg ->
                resultOk = ok
                resultMessage = msg
            }
            assertEquals(false, resultOk)
            assertEquals("Account Administrator required.", resultMessage)
            assertEquals("ASK", vm.state.value.home?.shareAs)

            vm.saveShareAsPreference("IMAGE") { ok, _ -> resultOk = ok }
            assertEquals(true, resultOk)
            assertEquals("IMAGE", vm.state.value.home?.shareAs)
        } finally {
            Dispatchers.resetMain()
        }
    }

    @Test
    fun purchaseViewModelSaveAndPreviewSetsPendingActionAndOpensSavedDraft() = runTest {
        Dispatchers.setMain(UnconfinedTestDispatcher(testScheduler))
        try {
            val api = mock(ApiClient::class.java)
            `when`(api.purchaseOptions()).thenReturn(
                buildJsonObject {
                    putJsonArray("types") { add(kotlinx.serialization.json.JsonPrimitive("PURCHASE_ORDER")) }
                    putJsonArray("branches") {
                        add(buildJsonObject { put("id", "b-1"); put("name", "Main") })
                    }
                    putJsonArray("vendors") {
                        add(buildJsonObject { put("id", "v-1"); put("name", "Acme Supplier") })
                    }
                    putJsonArray("products") {}
                    putJsonArray("services") {}
                    putJsonArray("workPackages") {}
                    putJsonArray("warehouses") {}
                    putJsonArray("projects") {}
                    putJsonArray("projectBudgetLines") {}
                    putJsonArray("batches") {}
                    putJsonArray("serials") {}
                    putJsonArray("sources") {}
                    putJsonArray("purchaseOrders") {}
                    putJsonArray("units") {}
                    putJsonArray("invoiceCustomFields") {}
                },
            )
            `when`(api.purchasesPage(null, "", null)).thenReturn(
                buildJsonObject { putJsonArray("rows") {} },
            )
            `when`(api.createPurchase(anyJsonObject())).thenReturn(
                buildJsonObject { put("id", "po-1"); put("documentNumber", "PO-001") },
            )
            `when`(api.purchase("po-1")).thenReturn(
                buildJsonObject { put("id", "po-1"); put("documentNumber", "PO-001"); put("type", "PURCHASE_ORDER") },
            )

            val vm = AccountPurchaseViewModel(mock(Application::class.java), api)
            vm.edit(
                PurchaseDraft(
                    type = "PURCHASE_ORDER",
                    branchId = "b-1",
                    vendorId = "v-1",
                    lines = listOf(SalesLineDraft(lineType = "CUSTOM", itemName = "Steel", quantity = "2", rate = "500")),
                ),
            )
            vm.saveAndPreview("SHARE")

            assertEquals("SHARE", vm.state.value.pendingPreviewAction)
            assertNull(vm.state.value.draft)
            assertEquals("po-1", vm.state.value.detail?.get("id")?.toString()?.trim('"'))
            assertTrue(vm.state.value.message?.contains("Purchase draft created") == true)

            vm.clearPendingPreviewAction()
            assertNull(vm.state.value.pendingPreviewAction)
        } finally {
            Dispatchers.resetMain()
        }
    }

    private fun anyJsonObject(): JsonObject {
        any(JsonObject::class.java)
        return buildJsonObject {}
    }
}
