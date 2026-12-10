package com.salespunch360.mobile

import com.salespunch360.mobile.account.initialCustomerPaymentType
import com.salespunch360.mobile.account.nativeCustomerPaymentType
import com.salespunch360.mobile.account.nativePurchaseType
import com.salespunch360.mobile.account.nativeVendorPaymentType
import com.salespunch360.mobile.account.purchaseInitialLineType
import com.salespunch360.mobile.account.purchaseInitialPurpose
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

    @Test fun `subcontract drafts default to a non-stock purpose and preserve a selected project`() {
        assertEquals("GENERAL_OFFICE", purchaseInitialPurpose("SUBCONTRACT_PURCHASE", false))
        assertEquals("PROJECT", purchaseInitialPurpose("SUBCONTRACT_PURCHASE", true))
        assertEquals("INVENTORY_SALES", purchaseInitialPurpose("PURCHASE_BILL", false))
    }

    @Test fun `vendor payment deep link preserves an allowed advance type`() {
        assertEquals("VENDOR_ADVANCE", nativeVendorPaymentType("/workspace/account/transactions/money?type=VENDOR_ADVANCE&branchId=branch"))
        assertEquals("VENDOR_PAYMENT", nativeVendorPaymentType("/workspace/account/transactions/money?branchId=branch&type=VENDOR_PAYMENT"))
        assertNull(nativeVendorPaymentType("/workspace/account/transactions/money?type=CUSTOMER_ADVANCE"))
        assertNull(nativeVendorPaymentType("/workspace/account/transactions/money/new?type=VENDOR_ADVANCE"))
    }
    @Test fun `customer payment links accept type after branch and reject unrelated paths`() {
        assertEquals("CUSTOMER_ADVANCE", nativeCustomerPaymentType("/workspace/account/transactions/money?branchId=branch&type=CUSTOMER_ADVANCE"))
        assertEquals("APPLY_ADVANCE", nativeCustomerPaymentType("/workspace/account/transactions/money?type=APPLY_ADVANCE"))
        assertNull(nativeCustomerPaymentType("/workspace/account/transactions/money/new?type=CUSTOMER_ADVANCE"))
        assertNull(nativeCustomerPaymentType("/workspace/account/transactions/money?type=CUSTOMER_ADVANCE1"))
    }

    @Test fun `customer payment starts with the allowed requested type`() {
        val allowed = listOf("CUSTOMER_RECEIPT", "CUSTOMER_ADVANCE", "APPLY_ADVANCE")
        assertEquals("CUSTOMER_ADVANCE", initialCustomerPaymentType("CUSTOMER_ADVANCE", allowed, "CUSTOMER_RECEIPT"))
        assertEquals("APPLY_ADVANCE", initialCustomerPaymentType("APPLY_ADVANCE", allowed, "CUSTOMER_RECEIPT"))
        assertEquals("CUSTOMER_RECEIPT", initialCustomerPaymentType(null, allowed, "CUSTOMER_RECEIPT"))
        assertEquals("", initialCustomerPaymentType("CUSTOMER_ADVANCE", listOf("CUSTOMER_RECEIPT"), "CUSTOMER_RECEIPT"))
    }
}
