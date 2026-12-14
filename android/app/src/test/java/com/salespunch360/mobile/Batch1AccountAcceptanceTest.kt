package com.salespunch360.mobile

import android.app.Application
import com.salespunch360.mobile.data.AccountMasterOptions
import com.salespunch360.mobile.data.AccountMasterRecord
import com.salespunch360.mobile.data.ApiClient
import com.salespunch360.mobile.data.ApiException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.UnconfinedTestDispatcher
import kotlinx.coroutines.test.resetMain
import kotlinx.coroutines.test.runTest
import kotlinx.coroutines.test.setMain
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import kotlinx.serialization.json.putJsonArray
import kotlinx.serialization.json.putJsonObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.mockito.Mockito.any
import org.mockito.Mockito.anyMap
import org.mockito.Mockito.anyString
import org.mockito.Mockito.eq
import org.mockito.Mockito.isNull
import org.mockito.Mockito.mock
import org.mockito.Mockito.never
import org.mockito.Mockito.times
import org.mockito.Mockito.verify
import org.mockito.Mockito.`when`

@OptIn(ExperimentalCoroutinesApi::class)
class Batch1AccountAcceptanceTest {
    @Test
    fun expenseSaveAndNewPreservesBranchReportsStatusAndRetainsDraftOnErrors() = runTest {
        Dispatchers.setMain(UnconfinedTestDispatcher(testScheduler))
        try {
            val api = mock(ApiClient::class.java)
            `when`(api.expenseOptions()).thenReturn(buildJsonObject { put("canCreateExpense", true) })
            `when`(api.expensePage("", null, null, null, 0, "", null))
                .thenReturn(buildJsonObject { put("total", 0); putJsonArray("rows") {} })

            val draftResponse = buildJsonObject {
                put("id", "exp-1")
                put("branchId", "branch-1")
                put("transactionNumber", "EXP-000010")
                put("type", "REIMBURSEMENT")
                put("status", "DRAFT")
            }
            val incomeResponse = buildJsonObject {
                put("id", "inc-1")
                put("branchId", "branch-1")
                put("transactionNumber", "OI-000002")
                put("type", "OTHER_INCOME")
                put("status", "DRAFT")
            }
            `when`(api.expense("inc-1")).thenReturn(incomeResponse)

            val vm = AccountExpenseViewModel(mock(Application::class.java), api)
            vm.edit(buildJsonObject { put("branchId", "branch-1") })
            val firstKey = vm.state.value.requestKey

            val payload = buildJsonObject { put("branchId", "branch-1"); put("taxableAmount", "150.00") }
            val firstPayload = JsonObject(payload + ("requestKey" to JsonPrimitive(firstKey)))

            `when`(api.saveExpense(isNull(), anyJsonObject()))
                .thenThrow(IllegalStateException("offline"))
                .thenAnswer { throw ApiException(400, serverMessage = "Enter a valid expense date (YYYY-MM-DD).") }
                .thenReturn(draftResponse)

            vm.save(payload, saveNew = true)
            assertEquals(firstKey, vm.state.value.requestKey)
            assertNotNull(vm.state.value.editing)
            assertNotNull(vm.state.value.error)

            vm.save(payload, saveNew = true)
            assertEquals(firstKey, vm.state.value.requestKey)
            assertEquals("Enter a valid expense date (YYYY-MM-DD).", vm.state.value.error)

            vm.save(payload, saveNew = true)
            assertNull(vm.state.value.error)
            assertEquals("branch-1", vm.state.value.editing?.get("branchId")?.toString()?.trim('"'))
            assertNotEquals(firstKey, vm.state.value.requestKey)
            assertEquals("EXP-000010 (Expense · DRAFT) saved by the server.", vm.state.value.message)

            val secondKey = vm.state.value.requestKey
            val secondPayload = JsonObject(payload + ("requestKey" to JsonPrimitive(secondKey)))
            `when`(api.saveExpense(null, secondPayload)).thenReturn(incomeResponse)
            vm.save(payload, saveNew = false)
            assertNull(vm.state.value.editing)
            assertEquals("OI-000002 (Other Income · DRAFT) saved by the server.", vm.state.value.message)
            assertEquals("inc-1", vm.state.value.detail?.get("id")?.toString()?.trim('"'))
        } finally {
            Dispatchers.resetMain()
        }
    }

    @Test
    fun addItemViewModelScopesHsnSacTogglesQuickSettingsAndRetriesPhotoWithoutRecreating() = runTest {
        Dispatchers.setMain(UnconfinedTestDispatcher(testScheduler))
        try {
            val api = mock(ApiClient::class.java)
            `when`(api.accountMasterOptions("items")).thenReturn(
                AccountMasterOptions(
                    canManageItemSettings = true,
                    hsnCodes = listOf("4412", "9983"),
                    productHsnCodes = listOf("4412"),
                    serviceSacCodes = listOf("9983"),
                    itemSettings = buildJsonObject { put("wholesalePrice", true); put("hsnSac", true) },
                ),
            )
            `when`(api.accountMasterOptions("services")).thenReturn(
                AccountMasterOptions(
                    canManageItemSettings = true,
                    hsnCodes = listOf("4412", "9983"),
                    productHsnCodes = listOf("4412"),
                    serviceSacCodes = listOf("9983"),
                    itemSettings = buildJsonObject { put("wholesalePrice", true); put("hsnSac", true) },
                ),
            )
            `when`(api.saveQuickItemSetting("wholesalePrice", false))
                .thenAnswer { throw ApiException(403, serverMessage = "Administrator required") }
                .thenReturn(buildJsonObject { put("wholesalePrice", false); put("hsnSac", true) })

            val vm = AccountAddItemViewModel(mock(Application::class.java), api)
            assertEquals(listOf("4412"), vm.state.value.productHsnCodes)
            assertEquals(listOf("9983"), vm.state.value.serviceSacCodes)

            vm.toggleItemSetting("wholesalePrice", false)
            assertEquals("Administrator required", vm.state.value.error)

            vm.toggleItemSetting("wholesalePrice", false)
            assertNull(vm.state.value.error)
            assertEquals(false, vm.state.value.itemSettings["wholesalePrice"]?.toString()?.toBooleanStrictOrNull())

            val photo = byteArrayOf(1, 2, 3)
            `when`(api.saveAccountMaster(eqString("items"), isNull(), anyJsonObject()))
                .thenReturn(AccountMasterRecord(id = "item-1", name = "Widget"))
            `when`(api.uploadItemPhoto(eqString("products"), eqString("item-1"), eqString("image/jpeg"), anyByteArrayNonNull()))
                .thenThrow(IllegalStateException("offline"))
                .thenReturn("{}")

            var finished = 0
            vm.save(
                service = false,
                name = "Widget",
                unitId = null,
                categoryId = null,
                code = "W-1",
                description = "",
                sellingRate = "100",
                cost = "60",
                taxRate = "18",
                hsnSac = "4412",
                trackInventory = false,
                lowStockThreshold = "0",
                creationRequestKey = "req-1",
                photoBytes = photo,
                photoMime = "image/jpeg",
            ) { finished++ }

            assertTrue(vm.state.value.photoPending)
            assertEquals("item-1", vm.state.value.createdItemId)
            assertEquals(0, finished)

            vm.retryPhoto({ finished++ })
            assertFalse(vm.state.value.photoPending)
            assertEquals(1, finished)
            verify(api, times(1)).saveAccountMaster(eqString("items"), isNull(), anyJsonObject())
        } finally {
            Dispatchers.resetMain()
        }
    }

    @Test
    fun stockSummaryViewModelAppliesSheetFiltersResetsAndSharesViaWhatsappChannel() = runTest {
        Dispatchers.setMain(UnconfinedTestDispatcher(testScheduler))
        try {
            val api = mock(ApiClient::class.java)
            val response = buildJsonObject {
                putJsonObject("context") { put("mode", "COMPANY") }
                putJsonArray("rows") {}
                putJsonArray("filtered") {}
            }
            `when`(api.inventorySummary(anyMapNonNull())).thenReturn(response)
            `when`(api.inventorySummaryExport(anyStringNonNull(), anyMapNonNull())).thenReturn("%PDF-1.4".toByteArray())

            val vm = AccountStockSummaryViewModel(mock(Application::class.java), api)
            vm.applySheetFilters(category = "Uncategorized", level = "low", status = "true")
            assertEquals("Uncategorized", vm.state.value.filters["category"])
            assertEquals("low", vm.state.value.filters["level"])
            assertEquals("true", vm.state.value.filters["status"])

            vm.export("pdf", "whatsapp")
            assertEquals("whatsapp", vm.state.value.exportChannel)
            assertNotNull(vm.state.value.export)
            vm.consumed("Report handed to WhatsApp. Confirm sending inside WhatsApp.")
            assertNull(vm.state.value.export)
            assertEquals("Report handed to WhatsApp. Confirm sending inside WhatsApp.", vm.state.value.shareMessage)

            vm.clearFilter("level")
            assertNull(vm.state.value.filters["level"])
            vm.reset()
            assertNull(vm.state.value.filters["category"])
            assertNull(vm.state.value.filters["status"])
            assertNull(vm.state.value.shareMessage)
            verify(api, never()).inventorySummaryExport(eqString("xlsx"), anyMapNonNull())
        } finally {
            Dispatchers.resetMain()
        }
    }

    private fun anyJsonObject(): JsonObject {
        any(JsonObject::class.java)
        return buildJsonObject {}
    }

    private fun eqString(value: String): String {
        eq(value)
        return value
    }

    private fun anyStringNonNull(): String {
        anyString()
        return ""
    }

    private fun <K, V> anyMapNonNull(): Map<K, V> {
        anyMap<K, V>()
        return emptyMap()
    }

    private fun anyByteArrayNonNull(): ByteArray {
        any(ByteArray::class.java)
        return ByteArray(0)
    }
}
