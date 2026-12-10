package com.salespunch360.mobile

import android.app.Application
import com.salespunch360.mobile.data.ApiClient
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.*
import kotlinx.serialization.json.*
import org.junit.Assert.*
import org.junit.Test
import org.mockito.Mockito.*

@OptIn(ExperimentalCoroutinesApi::class)
class ExpenseRefreshTest {
    @Test fun refreshClearsThePreviousLoadErrorAndDisplaysTheNewResult() = runTest {
        Dispatchers.setMain(UnconfinedTestDispatcher(testScheduler))
        try {
            val api = mock(ApiClient::class.java)
            `when`(api.expenseOptions()).thenThrow(IllegalStateException("fixture failure")).thenReturn(buildJsonObject {})
            `when`(api.expensePage("", null, null, null, 0, "", null)).thenReturn(page("POSTED"))

            val vm = AccountExpenseViewModel(mock(Application::class.java), api)
            assertNotNull(vm.state.value.error)
            vm.refresh()

            assertNull(vm.state.value.error)
            assertFalse(vm.state.value.loading)
            assertEquals("POSTED", vm.state.value.rows.single()["status"]?.jsonPrimitive?.content)
        } finally {
            Dispatchers.resetMain()
        }
    }

    @Test fun cancelledFilterRequestsAndDisplaysCancelledExpenses() = runTest {
        Dispatchers.setMain(UnconfinedTestDispatcher(testScheduler))
        try {
            val api = mock(ApiClient::class.java)
            `when`(api.expenseOptions()).thenReturn(buildJsonObject {})
            `when`(api.expensePage("", null, null, null, 0, "", null)).thenReturn(page("POSTED"))
            `when`(api.expensePage("", "CANCELLED", null, null, 0, "", null)).thenReturn(page("CANCELLED"))

            val vm = AccountExpenseViewModel(mock(Application::class.java), api)
            vm.filter("CANCELLED")

            verify(api).expensePage("", "CANCELLED", null, null, 0, "", null)
            assertEquals("CANCELLED", vm.state.value.status)
            assertEquals("CANCELLED", vm.state.value.rows.single()["status"]?.jsonPrimitive?.content)
        } finally {
            Dispatchers.resetMain()
        }
    }

    private fun page(status: String) = buildJsonObject {
        put("total", 1)
        putJsonArray("rows") {
            add(buildJsonObject {
                put("id", "expense")
                put("status", status)
            })
        }
    }
}
