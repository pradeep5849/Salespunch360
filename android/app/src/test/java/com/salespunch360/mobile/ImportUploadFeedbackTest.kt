package com.salespunch360.mobile

import android.app.Application
import com.salespunch360.mobile.data.ApiClient
import com.salespunch360.mobile.data.ApiException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.UnconfinedTestDispatcher
import kotlinx.coroutines.test.resetMain
import kotlinx.coroutines.test.runTest
import kotlinx.coroutines.test.setMain
import kotlinx.serialization.json.buildJsonObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Test
import org.mockito.Mockito.doAnswer
import org.mockito.Mockito.mock
import org.mockito.Mockito.`when`

@OptIn(ExperimentalCoroutinesApi::class)
class ImportUploadFeedbackTest {
    @Test
    fun displaysTheServerUploadLimitAndAllowsAnotherSelection() = runTest {
        Dispatchers.setMain(UnconfinedTestDispatcher(testScheduler))
        try {
            val api = mock(ApiClient::class.java)
            val bytes = byteArrayOf(1)
            doAnswer { throw ApiException(413, "IMPORT_FILE_TOO_LARGE") }.`when`(api)
                .uploadAccountImport("ITEMS", "items.csv", "text/csv", bytes, false)
            val preview = buildJsonObject {}
            `when`(api.uploadAccountImport("ITEMS", "smaller.csv", "text/csv", bytes, false))
                .thenReturn(preview)
            val viewModel = AccountUtilityViewModel(mock(Application::class.java), api)

            viewModel.upload("ITEMS", "items.csv", "text/csv", bytes, false)

            assertFalse(viewModel.state.value.loading)
            assertEquals("Choose a file no larger than 10 MiB.", viewModel.state.value.error)

            viewModel.upload("ITEMS", "smaller.csv", "text/csv", bytes, false)
            assertNull(viewModel.state.value.error)
            assertEquals(preview, viewModel.state.value.preview)
        } finally {
            Dispatchers.resetMain()
        }
    }
}
