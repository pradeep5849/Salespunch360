package com.salespunch360.mobile

import android.app.Application
import com.salespunch360.mobile.data.ApiClient
import com.salespunch360.mobile.data.ApiException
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
            assertNotNull(vm.state.value.loadError)
            assertTrue(vm.state.value.rows.isEmpty())
            vm.refresh()

            assertNull(vm.state.value.loadError)
            assertFalse(vm.state.value.loading)
            assertEquals("POSTED", vm.state.value.rows.single()["status"]?.jsonPrimitive?.content)
        } finally {
            Dispatchers.resetMain()
        }
    }

    @Test fun transientFilteredRefreshKeepsOnlyMatchingRowsAndPreservesTheEdit() = runTest {
        Dispatchers.setMain(UnconfinedTestDispatcher(testScheduler))
        try {
            val api = mock(ApiClient::class.java)
            `when`(api.expenseOptions()).thenReturn(buildJsonObject {})
            `when`(api.expensePage("", null, null, null, 0, "", null)).thenReturn(page("POSTED"))
            `when`(api.expensePage("audit", "POSTED", null, null, 0, "", null))
                .thenReturn(page("POSTED"))
                .thenThrow(IllegalStateException("fixture failure"))
                .thenReturn(buildJsonObject { put("total", 0); putJsonArray("rows") {} })

            val vm = AccountExpenseViewModel(mock(Application::class.java), api)
            vm.search("audit")
            vm.filter("POSTED")
            val row = vm.state.value.rows.single()
            vm.edit(row)
            val requestKey = vm.state.value.requestKey
            vm.refresh()

            assertNotNull(vm.state.value.loadError)
            assertEquals(listOf(row), vm.state.value.rows)
            assertEquals(row, vm.state.value.editing)
            assertEquals(requestKey, vm.state.value.requestKey)
            assertEquals("audit", vm.state.value.query)
            assertEquals("POSTED", vm.state.value.status)

            vm.refresh()
            assertNull(vm.state.value.loadError)
            assertTrue(vm.state.value.rows.isEmpty())
            assertEquals(row, vm.state.value.editing)
            assertEquals(requestKey, vm.state.value.requestKey)
        } finally {
            Dispatchers.resetMain()
        }
    }

    @Test fun accessDenialAndChangedScopeClearPreviouslyLoadedRows() = runTest {
        Dispatchers.setMain(UnconfinedTestDispatcher(testScheduler))
        try {
            val api = mock(ApiClient::class.java)
            `when`(api.expenseOptions()).thenReturn(buildJsonObject {})
            `when`(api.expensePage("", null, null, null, 0, "", null))
                .thenReturn(page("POSTED"))
                .thenAnswer { throw ApiException(403) }
                .thenReturn(page("POSTED"))
            `when`(api.expensePage("", "CANCELLED", null, null, 0, "", null))
                .thenThrow(IllegalStateException("fixture failure"))

            val vm = AccountExpenseViewModel(mock(Application::class.java), api)
            vm.refresh()
            assertNotNull(vm.state.value.loadError)
            assertTrue(vm.state.value.rows.isEmpty())
            assertNull(vm.state.value.summary)
            vm.refresh()
            assertEquals(1, vm.state.value.rows.size)
            vm.filter("CANCELLED")

            assertNotNull(vm.state.value.loadError)
            assertTrue(vm.state.value.rows.isEmpty())
            assertEquals("CANCELLED", vm.state.value.status)
        } finally {
            Dispatchers.resetMain()
        }
    }

    @Test fun cancelledFilterRequestsAndDisplaysCancelledExpenses() = runTest {
        Dispatchers.setMain(UnconfinedTestDispatcher(testScheduler))
        try {
            val api = mock(ApiClient::class.java)
            `when`(api.expenseOptions()).thenReturn(buildJsonObject {})
            `when`(api.expensePage("", null, null, null, 0, "", null)).thenReturn(page("POSTED", "CANCELLED"))
            `when`(api.expensePage("", "CANCELLED", null, null, 0, "", null)).thenReturn(page("CANCELLED"))
            `when`(api.expensePage("", "POSTED", null, null, 0, "", null)).thenReturn(page("POSTED"))
            `when`(api.expense("expense-CANCELLED")).thenReturn(buildJsonObject {
                put("id", "expense-CANCELLED")
                put("status", "CANCELLED")
            })

            val vm = AccountExpenseViewModel(mock(Application::class.java), api)
            assertEquals(
                listOf("POSTED", "CANCELLED"),
                vm.state.value.rows.map { it["status"]?.jsonPrimitive?.content },
            )
            vm.filter("CANCELLED")

            verify(api).expensePage("", "CANCELLED", null, null, 0, "", null)
            assertEquals("CANCELLED", vm.state.value.status)
            assertEquals("CANCELLED", vm.state.value.rows.single()["status"]?.jsonPrimitive?.content)
            vm.open("expense-CANCELLED")
            assertEquals("CANCELLED", vm.state.value.detail?.get("status")?.jsonPrimitive?.content)
            vm.filter("POSTED")
            assertEquals("POSTED", vm.state.value.rows.single()["status"]?.jsonPrimitive?.content)
        } finally {
            Dispatchers.resetMain()
        }
    }

    private fun page(vararg statuses: String) = buildJsonObject {
        put("total", statuses.size)
        putJsonArray("rows") {
            statuses.forEach { status ->
                add(buildJsonObject {
                    put("id", "expense-$status")
                    put("status", status)
                })
            }
        }
    }
}
