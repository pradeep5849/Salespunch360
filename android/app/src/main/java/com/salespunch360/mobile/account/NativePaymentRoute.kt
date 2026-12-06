package com.salespunch360.mobile.account

/** Return only supported vendor settlement types from a native deep-link path. */
fun nativeVendorPaymentType(path: String): String? {
    if (path.substringBefore('?') != "/workspace/account/transactions/money") return null
    val requested = Regex("(?:\\?|&)type=([A-Z_]+)").find(path)?.groupValues?.get(1)
    return requested?.takeIf { it == "VENDOR_PAYMENT" || it == "VENDOR_ADVANCE" }
}
