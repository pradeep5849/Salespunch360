package com.salespunch360.mobile

import android.app.Application
import com.salespunch360.mobile.data.ApiClient
import com.salespunch360.mobile.data.ApiException
import java.io.IOException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.UnconfinedTestDispatcher
import kotlinx.coroutines.test.resetMain
import kotlinx.coroutines.test.runTest
import kotlinx.coroutines.test.setMain
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Test
import org.mockito.Mockito.doAnswer
import org.mockito.Mockito.doReturn
import org.mockito.Mockito.mock
import org.mockito.Mockito.times
import org.mockito.Mockito.verify

@OptIn(ExperimentalCoroutinesApi::class)
class ExpenseCategoryRecoveryTest {
    @Test
    fun keepsEditorOpenThroughDenialOfflineAndDomainFailureUntilRetrySucceeds() = runTest {
        Dispatchers.setMain(UnconfinedTestDispatcher(testScheduler))
        try {
            val api = mock(ApiClient::class.java)
            val options = buildJsonObject { put("canManage", true) }
            doReturn(options).`when`(api).expenseCategories("", "")
            val payload = buildJsonObject { put("name", "Recovery category") }
            var failure: Exception? = null
            doAnswer {
                failure?.let { throw it }
                buildJsonObject { put("id", "category") }
            }.`when`(api).saveExpenseCategory(null, payload)
            val vm = ExpenseCategoryViewModel(mock(Application::class.java), api)
            vm.context("")
            vm.edit()
            for (error in listOf(ApiException(403), IOException("offline"), ApiException(409))) {
                failure = error
                vm.save(payload)
                assertNotNull(vm.state.value.editing)
                assertNotNull(vm.state.value.error)
                assertFalse(vm.state.value.saving)
                assertNull(vm.state.value.message)
            }
            failure = null
            vm.save(payload)
            assertNull(vm.state.value.editing)
            assertNull(vm.state.value.error)
            assertEquals("Category saved.", vm.state.value.message)
            verify(api, times(4)).saveExpenseCategory(null, payload)
        } finally {
            Dispatchers.resetMain()
        }
    }
}
