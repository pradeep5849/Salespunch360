package com.salespunch360.mobile.data

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class BillingSeatAdditionsTest {
    @Test fun allowsAnAdditionUpToTheRemainingCapacity() {
        assertEquals(9_992, addedBillingSeatCount("9992", 8))
        assertEquals(1, addedBillingSeatCount("1", 9_999))
        assertEquals(0, addedBillingSeatCount("", 10_000))
    }

    @Test fun rejectsTotalsAboveTheApiMaximum() {
        assertNull(addedBillingSeatCount("9993", 8))
        assertNull(addedBillingSeatCount("1", 10_000))
        assertNull(addedBillingSeatCount("0", 10_001))
    }

    @Test fun rejectsInvalidInputsInsteadOfQuotingAChangedSelection() {
        assertNull(addedBillingSeatCount("-1", 8))
        assertNull(addedBillingSeatCount("1.5", 8))
        assertNull(addedBillingSeatCount("2147483648", 8))
    }
}
