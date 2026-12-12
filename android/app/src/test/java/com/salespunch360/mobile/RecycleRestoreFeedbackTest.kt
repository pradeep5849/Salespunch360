package com.salespunch360.mobile

import android.app.Application
import com.salespunch360.mobile.data.ApiClient
import com.salespunch360.mobile.data.ApiException
import kotlin.coroutines.Continuation
import kotlin.coroutines.intrinsics.COROUTINE_SUSPENDED
import kotlin.coroutines.resumeWithException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.UnconfinedTestDispatcher
import kotlinx.coroutines.test.resetMain
import kotlinx.coroutines.test.runTest
import kotlinx.coroutines.test.setMain
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.mockito.Mockito.doAnswer
import org.mockito.Mockito.mock
import org.mockito.Mockito.verify

@OptIn(ExperimentalCoroutinesApi::class)
class RecycleRestoreFeedbackTest {
    @Test
    fun keepsTheSelectedRowPendingAndShowsTheConflictOnce() = runTest {
        Dispatchers.setMain(UnconfinedTestDispatcher(testScheduler))
        try {
            val api = mock(ApiClient::class.java)
            var pending: Continuation<String>? = null
            doAnswer { invocation ->
                @Suppress("UNCHECKED_CAST")
                val continuation = invocation.rawArguments.last() as Continuation<String>
                pending = continuation
                COROUTINE_SUSPENDED
            }.`when`(api).restoreAccountRecycle("archive")
            val vm = AccountUtilityViewModel(mock(Application::class.java), api)

            vm.restored("archive")
            vm.restored("archive")
            assertTrue(vm.state.value.loading)
            assertEquals("archive", vm.state.value.restoringRecycleId)
            verify(api).restoreAccountRecycle("archive")

            val message = "An active record already uses the same identifier."
            requireNotNull(pending).resumeWithException(
                ApiException(409, "RESTORE_BUSINESS_KEY_CONFLICT", serverMessage = message),
            )

            assertFalse(vm.state.value.loading)
            assertNull(vm.state.value.restoringRecycleId)
            assertEquals(message, vm.state.value.error)
        } finally {
            Dispatchers.resetMain()
        }
    }
}
