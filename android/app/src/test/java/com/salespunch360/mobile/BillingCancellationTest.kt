package com.salespunch360.mobile

import com.salespunch360.mobile.ui.billingCancellationError
import com.salespunch360.mobile.ui.billingCheckoutVisible
import com.salespunch360.mobile.ui.billingCancelEnabled
import org.junit.Assert.*
import org.junit.Test

class BillingCancellationTest {
    @Test fun capturedPaymentMustBeRecoveredRatherThanCancelledOrPaidAgain() {
        val message = billingCancellationError("PAYMENT_ALREADY_PAID")
        assertTrue(message.contains("cannot be cancelled"))
        assertTrue(message.contains("Recover"))
    }
    @Test fun unresolvedTerminationNeverClaimsCancellationSucceeded() {
        val message = billingCancellationError("PAYMENT_RECONCILIATION_REQUIRED")
        assertTrue(message.contains("not complete"))
        assertTrue(message.contains("before paying again"))
    }
    @Test fun historicalEnvironmentMismatchDoesNotImplyCancellation() {
        assertTrue(billingCancellationError("PAYMENT_ENVIRONMENT_MISMATCH").contains("has not been cancelled"))
    }
    @Test fun unexpectedFailureRemainsVisibleAndRetryable() {
        assertTrue(billingCancellationError(null).contains("could not be confirmed"))
    }
    @Test fun cancellationConfirmationAndProcessingNeverExposeCheckout() {
        assertFalse(billingCheckoutVisible("PENDING", true, false))
        assertFalse(billingCheckoutVisible("PENDING", false, true))
        assertTrue(billingCheckoutVisible("PENDING", false, false))
        assertFalse(billingCheckoutVisible("CANCELLED", false, false))
    }
    @Test fun inFlightPaymentPreventsStartingCancellation() {
        assertFalse(billingCancelEnabled("PENDING", true, false, true))
        assertTrue(billingCancelEnabled("PENDING", true, false, false))
        assertFalse(billingCancelEnabled("PAID", true, false, false))
    }
}
