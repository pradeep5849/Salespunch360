package com.salespunch360.mobile

import com.salespunch360.mobile.account.SalesOption
import com.salespunch360.mobile.account.SalesOptions
import com.salespunch360.mobile.account.SalesEditorDraft
import com.salespunch360.mobile.account.salesDraftPayload
import com.salespunch360.mobile.account.salesShortcutContext
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import kotlinx.serialization.json.jsonPrimitive
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class SalesShortcutContextTest {
    private val invoice = buildJsonObject {
        put("id", "invoice-1")
        put("type", "SALES_INVOICE")
        put("branchId", "branch-1")
        put("partyId", "customer-1")
    }
    private val options = SalesOptions(
        branches = listOf(SalesOption("branch-1", "Main"), SalesOption("branch-2", "Other")),
        customers = listOf(SalesOption("customer-1", "Customer", "branch-1")),
    )

    @Test fun `source invoice supplies its authorized branch and customer`() {
        assertEquals("branch-1", salesShortcutContext(options, null, "invoice-1", invoice)?.branchId)
        assertEquals("customer-1", salesShortcutContext(options, null, "invoice-1", invoice)?.customerId)
        assertEquals("invoice-1", salesShortcutContext(options, null, "invoice-1", invoice)?.sourceDocumentId)
    }

    @Test fun `explicit branch must match the source and be authorized`() {
        assertNull(salesShortcutContext(options, "branch-2", "invoice-1", invoice))
        assertNull(salesShortcutContext(options, "unknown", null))
    }

    @Test fun `ordinary shortcut preserves an authorized requested branch`() {
        assertEquals("branch-2", salesShortcutContext(options, "branch-2", null)?.branchId)
    }

    @Test fun `initialized source context is carried into the saved draft payload`() {
        val context = salesShortcutContext(options, null, "invoice-1", invoice)!!
        val payload = salesDraftPayload(SalesEditorDraft(type="CREDIT_NOTE",branchId=context.branchId,customerId=context.customerId,sourceDocumentId=context.sourceDocumentId))
        assertEquals("branch-1", payload["branchId"]?.jsonPrimitive?.content)
        assertEquals("customer-1", payload["partyId"]?.jsonPrimitive?.content)
        assertEquals("invoice-1", payload["sourceDocumentId"]?.jsonPrimitive?.content)
    }
}
