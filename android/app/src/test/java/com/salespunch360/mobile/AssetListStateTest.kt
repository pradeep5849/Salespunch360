package com.salespunch360.mobile

import android.app.Application
import com.salespunch360.mobile.data.ApiClient
import com.salespunch360.mobile.data.ApiException
import kotlin.coroutines.Continuation
import kotlin.coroutines.intrinsics.COROUTINE_SUSPENDED
import kotlin.coroutines.resume
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.*
import kotlinx.serialization.json.*
import org.junit.Assert.*
import org.junit.Test
import org.mockito.Mockito.*

@OptIn(ExperimentalCoroutinesApi::class)
class AssetListStateTest {
    @Test
    fun keepsTheLatestSearchAndReusesAuthorizedOptions() = runTest {
        Dispatchers.setMain(UnconfinedTestDispatcher(testScheduler))
        try {
            val api = mock(ApiClient::class.java)
            `when`(api.assetOptions()).thenReturn(options())
            `when`(api.ownerCapitalSummary()).thenReturn(buildJsonObject {})
            var deferred: Continuation<JsonObject>? = null
            doAnswer { call ->
                @Suppress("UNCHECKED_CAST")
                val continuation = call.rawArguments.last() as Continuation<JsonObject>
                deferred = continuation
                COROUTINE_SUSPENDED
            }.`when`(api).assetsPage("", null, 0)
            `when`(api.assetsPage("new", null, 0)).thenReturn(page("current"))

            val vm = AccountAssetViewModel(mock(Application::class.java), api)
            vm.search("new")
            advanceTimeBy(250)
            runCurrent()
            requireNotNull(deferred).resume(page("obsolete"))
            runCurrent()

            assertEquals("new", vm.state.value.query)
            assertEquals("current", vm.state.value.rows.single()["id"]?.jsonPrimitive?.content)
            assertFalse(vm.state.value.loading)
            assertNull(vm.state.value.error)
            verify(api).assetOptions()
        } finally {
            Dispatchers.resetMain()
        }
    }

    @Test
    fun separatesEmptyFromAccessFailureAndClosesCreationWhenAccessIsLost() = runTest {
        Dispatchers.setMain(UnconfinedTestDispatcher(testScheduler))
        try {
            val api = mock(ApiClient::class.java)
            `when`(api.assetOptions()).thenReturn(options())
            `when`(api.ownerCapitalSummary()).thenReturn(buildJsonObject {})
            `when`(api.assetsPage("", null, 0)).thenReturn(page())
            doAnswer { throw ApiException(403, "FORBIDDEN") }.`when`(api).assetsPage("new", null, 0)
            val vm = AccountAssetViewModel(mock(Application::class.java), api)
            assertTrue(vm.state.value.canCreate)
            assertTrue(vm.state.value.showEmpty)

            vm.search("new")
            assertFalse(vm.state.value.showEmpty)
            advanceTimeBy(250)
            runCurrent()

            assertFalse(vm.state.value.showEmpty)
            assertFalse(vm.state.value.canCreate)
            assertNotNull(vm.state.value.error)
            vm.create()
            assertNull(vm.state.value.editing)
        } finally {
            Dispatchers.resetMain()
        }
    }

    @Test
    fun mergesPurchaseLinesAcrossPagesWithoutDroppingOtherOptions() {
        val first = Json.parseToJsonElement("""{"purchases":[{"id":"bill","lines":[{"id":"first"}]}],"vendors":[{"id":"vendor"}],"nextOffset":50}""").jsonObject
        val second = Json.parseToJsonElement("""{"purchases":[{"id":"bill","lines":[{"id":"first"},{"id":"second"}]}],"vendors":[],"nextOffset":null}""").jsonObject
        val merged = mergeAssetOptions(first, second)
        val purchase = merged.getValue("purchases").jsonArray.single().jsonObject
        assertEquals(listOf("first", "second"), purchase.getValue("lines").jsonArray.map { it.jsonObject.getValue("id").jsonPrimitive.content })
        assertEquals(first["vendors"], merged["vendors"])
        assertEquals(JsonNull, merged["nextOffset"])
    }

    private fun options() = buildJsonObject { putJsonArray("branches") {} }

    private fun page(id: String? = null) = buildJsonObject {
        putJsonArray("items") {
            if (id != null) add(buildJsonObject { put("id", id) })
        }
        put("hasMore", false)
    }
}
