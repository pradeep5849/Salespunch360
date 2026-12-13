package com.salespunch360.mobile

import android.app.Application
import com.salespunch360.mobile.data.ApiClient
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
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.mockito.Mockito.*

@OptIn(ExperimentalCoroutinesApi::class)
class QuotationSaveRefreshTest {
    @Test
    fun keepsConfirmedSaveAndRetriesOnlyTheFailedDetailRead() = runTest {
        Dispatchers.setMain(UnconfinedTestDispatcher(testScheduler))
        try {
            val api = mock(ApiClient::class.java)
            `when`(api.quotationOptions()).thenReturn(buildJsonObject {})
            `when`(api.quotations("", null)).thenReturn(buildJsonArray {})
            val draft = QuotationDraft(id = "quotation", branchId = "branch", customerId = "customer")
            val payload = quotationDraftPayload(draft)
            `when`(api.updateQuotation("quotation", payload)).thenReturn("{}")
            val refreshed = buildJsonObject { put("id", "quotation"); put("currentRevisionNumber", 2) }
            var detailReads = 0
            doAnswer {
                detailReads += 1
                if (detailReads == 1) throw IOException("fixture connection loss")
                refreshed
            }.`when`(api).quotation("quotation")

            val vm = QuotationViewModel(mock(Application::class.java), api)
            vm.editDraft(draft)
            vm.save()

            assertNull(vm.state.value.draft)
            assertNull(vm.state.value.detail)
            assertTrue(vm.state.value.error.orEmpty().startsWith("Quotation was saved."))
            verify(api).quotationOptions()

            vm.retry()
            assertNull(vm.state.value.error)
            assertEquals(refreshed, vm.state.value.detail)
            verify(api, times(2)).quotation("quotation")
            verify(api).updateQuotation("quotation", payload)

            vm.close()
            assertNull(vm.state.value.detail)
            verify(api, times(2)).quotationOptions()
        } finally {
            Dispatchers.resetMain()
        }
    }
}
