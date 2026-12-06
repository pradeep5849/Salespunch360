package com.salespunch360.mobile

import com.salespunch360.mobile.account.nativePurchaseType
import com.salespunch360.mobile.account.nativeVendorPaymentType
import com.salespunch360.mobile.account.purchaseInitialLineType
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class TransactionRouteTypesTest {
    @Test fun `job work purchase selects the native purchase editor`() {
        assertEquals("SUBCONTRACT_PURCHASE", nativePurchaseType("/workspace/account/transactions/new?type=SUBCONTRACT_PURCHASE"))
    }

    @Test fun `purchase editor ignores other and unavailable routes`() {
        assertEquals("PURCHASE_BILL", nativePurchaseType("/workspace/account/transactions/new?branchId=1&type=PURCHASE_BILL"))
        assertNull(nativePurchaseType("/workspace/account/transactions/new?type=UNKNOWN"))
        assertNull(nativePurchaseType("/workspace/account/transactions?type=SUBCONTRACT_PURCHASE"))
    }

    @Test fun `job work purchase starts with a subcontract line`() {
        assertEquals("SUBCONTRACT", purchaseInitialLineType("SUBCONTRACT_PURCHASE"))
        assertEquals("MATERIAL", purchaseInitialLineType("PURCHASE_BILL"))
    }

    @Test fun `vendor payment deep link preserves an allowed advance type`() {
        assertEquals("VENDOR_ADVANCE", nativeVendorPaymentType("/workspace/account/transactions/money?type=VENDOR_ADVANCE&branchId=branch"))
        assertEquals("VENDOR_PAYMENT", nativeVendorPaymentType("/workspace/account/transactions/money?branchId=branch&type=VENDOR_PAYMENT"))
        assertNull(nativeVendorPaymentType("/workspace/account/transactions/money?type=CUSTOMER_ADVANCE"))
        assertNull(nativeVendorPaymentType("/workspace/account/transactions/money/new?type=VENDOR_ADVANCE"))
    }
}
