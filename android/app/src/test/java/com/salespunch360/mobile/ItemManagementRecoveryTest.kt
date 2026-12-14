package com.salespunch360.mobile

import android.app.Application
import com.salespunch360.mobile.data.AccountMasterOptions
import com.salespunch360.mobile.data.AccountMasterRecord
import com.salespunch360.mobile.data.ApiClient
import com.salespunch360.mobile.data.ApiException
import java.io.IOException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.UnconfinedTestDispatcher
import kotlinx.coroutines.test.resetMain
import kotlinx.coroutines.test.runTest
import kotlinx.coroutines.test.setMain
import kotlinx.serialization.json.buildJsonArray
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import org.junit.Assert.*
import org.junit.Test
import org.mockito.Mockito.*

@OptIn(ExperimentalCoroutinesApi::class)
class ItemManagementRecoveryTest {
    @Test
    fun preservesReadableCatalogueDuringStockFailureAndClearsItOnAccessLoss() = runTest {
        Dispatchers.setMain(UnconfinedTestDispatcher(testScheduler))
        try {
            val api = fixtureApi()
            var failure: Exception? = IOException("offline")
            doAnswer { failure?.let { throw it }; buildJsonArray {} }
                .`when`(api).inventoryStock(false, "")
            val vm = ItemManagementViewModel(mock(Application::class.java), api)
            assertTrue(vm.state.value.catalogLoaded)
            assertFalse(vm.state.value.stockLoaded)
            assertEquals("item", vm.state.value.items.single().id)
            assertNotNull(vm.state.value.error)

            failure = ApiException(500)
            vm.refresh()
            assertEquals("item", vm.state.value.items.single().id)
            assertFalse(vm.state.value.stockLoaded)

            failure = null
            vm.refresh()
            assertTrue(vm.state.value.stockLoaded)
            assertNull(vm.state.value.error)

            var catalogueFailure: Exception? = null
            doAnswer {
                catalogueFailure?.let { throw it }
                listOf(AccountMasterRecord(id = "item", name = "Fixture item"))
            }.`when`(api).accountMasterList("items", "", "all", null, 0)
            for (error in listOf(IOException("offline catalogue"), ApiException(500))) {
                catalogueFailure = error
                vm.refresh()
                assertFalse(vm.state.value.catalogLoaded)
                assertFalse(vm.state.value.stockLoaded)
                assertEquals("item", vm.state.value.items.single().id)
                assertNotNull(vm.state.value.error)
            }
            catalogueFailure = ApiException(403)
            vm.refresh()
            assertTrue(vm.state.value.items.isEmpty())
            assertNotNull(vm.state.value.error)
            catalogueFailure = null
            vm.refresh()
            assertTrue(vm.state.value.catalogLoaded)
            assertNull(vm.state.value.error)

            failure = ApiException(403)
            vm.refresh()
            assertFalse(vm.state.value.catalogLoaded)
            assertFalse(vm.state.value.stockLoaded)
            assertTrue(vm.state.value.items.isEmpty())
            assertNotNull(vm.state.value.error)
        } finally {
            Dispatchers.resetMain()
        }
    }

    @Test
    fun failedActivationKeepsTheCallbackPendingUntilServerConfirmsRetry() = runTest {
        Dispatchers.setMain(UnconfinedTestDispatcher(testScheduler))
        try {
            val api = fixtureApi()
            var failure: Exception? = null
            doAnswer {
                failure?.let { throw it }
                buildJsonObject { put("count", 1) }
            }.`when`(api).setAccountItemsActive("items", listOf("item"), false)
            val vm = ItemManagementViewModel(mock(Application::class.java), api)
            var confirmed = 0
            for (error in listOf(IOException("offline"), ApiException(403), ApiException(500))) {
                failure = error
                vm.setActive("items", listOf("item"), false) { confirmed++ }
                assertEquals(0, confirmed)
                assertEquals("item", vm.state.value.items.single().id)
                assertNotNull(vm.state.value.error)
                assertFalse(vm.state.value.saving)
            }
            failure = null
            vm.setActive("items", listOf("item"), false) { confirmed++ }
            assertEquals(1, confirmed)
            assertNull(vm.state.value.error)
        } finally {
            Dispatchers.resetMain()
        }
    }

    private suspend fun fixtureApi(): ApiClient = mock(ApiClient::class.java).also { api ->
        `when`(api.accountMasterOptions("items")).thenReturn(AccountMasterOptions())
        `when`(api.inventoryStock(false, "")).thenReturn(buildJsonArray {})
        for (kind in listOf("units", "categories", "services")) {
            `when`(api.accountMasterList(kind, "", if (kind == "services") "all" else "true", null, 0))
                .thenReturn(emptyList())
        }
        `when`(api.accountMasterList("items", "", "all", null, 0))
            .thenReturn(listOf(AccountMasterRecord(id = "item", name = "Fixture item")))
    }
}
