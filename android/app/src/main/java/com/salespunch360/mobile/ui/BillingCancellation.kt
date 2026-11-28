package com.salespunch360.mobile.ui

internal fun billingCancellationError(code: String?): String = when (code) {
    "PAYMENT_ALREADY_PAID" -> "Payment was captured. This order cannot be cancelled. Recover its status from Payment History."
    "PAYMENT_RECONCILIATION_REQUIRED" -> "Cancellation is not complete. Cashfree has an unresolved payment or termination. Recover its status before paying again, or retry cancellation after it resolves."
    "PAYMENT_ENVIRONMENT_MISMATCH" -> "This order requires its matching sandbox or production configuration. It has not been cancelled."
    "ORDER_NOT_PENDING" -> "This order is no longer pending. Refresh Payment History."
    "NOT_FOUND" -> "This order is no longer available."
    else -> "Cancellation could not be confirmed. Refresh Payment History before trying again."
}

internal fun billingCheckoutVisible(status: String, confirming: Boolean, cancelling: Boolean): Boolean =
    status == "PENDING" && !confirming && !cancelling

internal fun billingCancelEnabled(status: String, permitted: Boolean, cancelling: Boolean, paymentBusy: Boolean): Boolean =
    status == "PENDING" && permitted && !cancelling && !paymentBusy
