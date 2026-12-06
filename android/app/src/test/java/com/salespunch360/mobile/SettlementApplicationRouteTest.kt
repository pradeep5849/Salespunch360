package com.salespunch360.mobile

import com.salespunch360.mobile.account.nativeSettlementApplicationHref
import org.junit.Assert.assertEquals
import org.junit.Test

class SettlementApplicationRouteTest {
    @Test fun `vendor payment purchase links use existing native purchase detail`() {
        assertEquals(
            "/workspace/account/purchases/abc-123",
            nativeSettlementApplicationHref("/workspace/account/transactions/abc-123", "PURCHASE_BILL"),
        )
    }

    @Test fun `generic sales links use existing native sales detail`() {
        assertEquals(
            "/workspace/account/sales/abc-123",
            nativeSettlementApplicationHref("/workspace/account/transactions/abc-123", "CREDIT_NOTE"),
        )
    }

    @Test fun `already specific and unsupported links remain unchanged`() {
        assertEquals(
            "/workspace/account/sales/abc-123",
            nativeSettlementApplicationHref("/workspace/account/sales/abc-123", "SALES_INVOICE"),
        )
        assertEquals(
            "/workspace/account/transactions/abc-123",
            nativeSettlementApplicationHref("/workspace/account/transactions/abc-123", "UNKNOWN"),
        )
    }
}
