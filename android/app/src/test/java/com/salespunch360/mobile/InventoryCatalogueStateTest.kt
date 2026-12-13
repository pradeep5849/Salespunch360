package com.salespunch360.mobile

import android.app.Application
import com.salespunch360.mobile.data.AccountMasterRecord
import com.salespunch360.mobile.data.ApiClient
import com.salespunch360.mobile.data.ApiException
import java.io.IOException
import kotlin.coroutines.Continuation
import kotlin.coroutines.intrinsics.COROUTINE_SUSPENDED
import kotlin.coroutines.resume
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.UnconfinedTestDispatcher
import kotlinx.coroutines.test.resetMain
import kotlinx.coroutines.test.runCurrent
import kotlinx.coroutines.test.runTest
import kotlinx.coroutines.test.setMain
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.buildJsonArray
import kotlinx.serialization.json.buildJsonObject
import org.junit.Assert.*
import org.junit.Test
import org.mockito.Mockito.*

@OptIn(ExperimentalCoroutinesApi::class)
class InventoryCatalogueStateTest {
    @Test
    fun retainsSameScopeOnTransientFailureAndClearsUnauthorizedRows() = runTest {
        Dispatchers.setMain(UnconfinedTestDispatcher(testScheduler))
        try {
            val api = catalogApi()
            val product = AccountMasterRecord(id = "fixture", name = "Fixture product")
            var failure: Exception? = null
            doAnswer { failure?.let { throw it }; listOf(product) }
                .`when`(api).accountMasterList("items", "", "true", null, 0)
            val vm = AccountInventoryViewModel(mock(Application::class.java), api)
            assertEquals(listOf(product), vm.state.value.itemRecords)

            for (transient in listOf(IOException("offline"), ApiException(500))) {
                failure = transient
                vm.load()
                runCurrent()
                assertEquals(listOf(product), vm.state.value.itemRecords)
                assertNotNull(vm.state.value.error)
                assertFalse(vm.state.value.loading)
            }

            failure = ApiException(403, "FORBIDDEN")
            vm.load()
            runCurrent()
            assertTrue(vm.state.value.itemRecords.isEmpty())
            assertTrue(vm.state.value.rows.isEmpty())
            assertNotNull(vm.state.value.error)

            failure = null
            `when`(api.accountMasterList("items", "", "true", null, 0)).thenReturn(emptyList())
            vm.load()
            runCurrent()
            assertTrue(vm.state.value.itemRecords.isEmpty())
            assertNull(vm.state.value.error)
            assertFalse(vm.state.value.loading)
        } finally {
            Dispatchers.resetMain()
        }
    }

    @Test
    fun discardsAnObsoleteReadWhenBranchContextChanges() = runTest {
        Dispatchers.setMain(UnconfinedTestDispatcher(testScheduler))
        try {
            val api = catalogApi()
            var deferred: Continuation<JsonArray>? = null
            doAnswer { call ->
                @Suppress("UNCHECKED_CAST")
                val continuation = call.rawArguments.last() as Continuation<JsonArray>
                deferred = continuation
                COROUTINE_SUSPENDED
            }.`when`(api).inventoryStock(false, "")
            `when`(api.inventoryStock(false, "branchId=next")).thenReturn(buildJsonArray {})
            val product = AccountMasterRecord(id = "next", name = "Current product")
            `when`(api.accountMasterList("items", "", "true", null, 0)).thenReturn(listOf(product))
            val vm = AccountInventoryViewModel(mock(Application::class.java), api)

            vm.context("branchId=next")
            vm.show("stock")
            runCurrent()
            requireNotNull(deferred).resume(buildJsonArray {})
            runCurrent()

            assertEquals(listOf(product), vm.state.value.itemRecords)
            assertNull(vm.state.value.error)
            verify(api).accountMasterList("items", "", "true", null, 0)
        } finally {
            Dispatchers.resetMain()
        }
    }

    private suspend fun catalogApi(): ApiClient = mock(ApiClient::class.java).also { api ->
        `when`(api.inventoryOptions()).thenReturn(buildJsonObject {})
        `when`(api.inventoryStock(false, "")).thenReturn(buildJsonArray {})
        for (kind in listOf("items", "services", "categories")) {
            `when`(api.accountMasterList(kind, "", "true", null, 0)).thenReturn(emptyList())
        }
    }
}
