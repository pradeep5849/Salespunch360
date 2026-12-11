package com.salespunch360.mobile

import android.app.Application
import com.salespunch360.mobile.data.ApiClient
import kotlin.coroutines.Continuation
import kotlin.coroutines.intrinsics.COROUTINE_SUSPENDED
import kotlin.coroutines.resume
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.launch
import kotlinx.coroutines.test.*
import kotlinx.serialization.json.*
import org.junit.Assert.*
import org.junit.Test
import org.mockito.Mockito.*

@OptIn(ExperimentalCoroutinesApi::class)
class ImportNavigationTest {
    @Test fun openingASecondSavedImportWaitsForTheFirstAndShowsTheSecondJob() = runTest {
        Dispatchers.setMain(UnconfinedTestDispatcher(testScheduler))
        try {
            val api = mock(ApiClient::class.java)
            `when`(api.accountImports()).thenReturn(buildJsonArray {})
            var firstPending: Continuation<JsonObject>? = null
            doAnswer { invocation ->
                @Suppress("UNCHECKED_CAST")
                val continuation = invocation.rawArguments.last() as Continuation<JsonObject>
                firstPending = continuation
                COROUTINE_SUSPENDED
            }.`when`(api).accountImport("first")
            `when`(api.accountImport("second")).thenReturn(job("second"))

            val vm = AccountUtilityViewModel(mock(Application::class.java), api)
            vm.openRoute("import", "first")
            assertTrue(vm.state.value.loading)
            val openSecond = launch { vm.openRoute("import", "second") }
            runCurrent()
            verify(api, never()).accountImport("second")
            requireNotNull(firstPending).resume(job("first"))
            openSecond.join()
            runCurrent()
            verify(api).accountImport("second")
            assertEquals("second", vm.state.value.preview?.get("job")?.jsonObject?.get("id")?.jsonPrimitive?.content)
            assertFalse(vm.state.value.loading)
        } finally {
            Dispatchers.resetMain()
        }
    }

    private fun job(id: String) = buildJsonObject {
        put("id", id)
        putJsonObject("metadata") { put("validCount", 1) }
    }
}
