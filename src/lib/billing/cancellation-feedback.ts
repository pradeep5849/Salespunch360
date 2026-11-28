export const cancellationMessages: Record<string, string> = {
  CONFIRMATION_REQUIRED: "Confirm that you want to cancel this unpaid order.",
  PAYMENT_ALREADY_PAID:
    "A payment has been captured. This order cannot be cancelled. Return to Payment History and recover the payment status.",
  ORDER_NOT_PENDING:
    "This order is no longer pending. Refresh Payment History.",
  PAYMENT_RECONCILIATION_REQUIRED:
    "Cashfree has not confirmed a safely unpaid, terminated order. Cancellation is not complete. Keep this order and recover its payment status before paying again, or retry cancellation after its pending attempt resolves.",
  PAYMENT_ENVIRONMENT_MISMATCH:
    "This order belongs to a different payment environment. It has not been cancelled. Gateway reconciliation requires the matching sandbox or production configuration.",
  NOT_FOUND: "This order is no longer available.",
  CANCELLATION_UNAVAILABLE:
    "Cancellation could not be confirmed. No new checkout was opened. Refresh Payment History and check the order before trying again.",
};
