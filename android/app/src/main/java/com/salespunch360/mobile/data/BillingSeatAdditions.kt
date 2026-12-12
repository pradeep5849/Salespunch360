package com.salespunch360.mobile.data

internal const val MAX_BILLING_SEATS = 10_000

/** Matches the maximum total for each role in the billing order API. */
internal fun addedBillingSeatCount(input: String, current: Int): Int? {
    if (current !in 0..MAX_BILLING_SEATS) return null
    val addition = if (input.isEmpty()) 0 else input.toIntOrNull() ?: return null
    return addition.takeIf { it in 0..(MAX_BILLING_SEATS - current) }
}
