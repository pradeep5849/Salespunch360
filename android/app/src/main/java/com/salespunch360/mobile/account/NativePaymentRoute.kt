package com.salespunch360.mobile.account

private fun nativeMoneyType(path: String): String? {
    if (path.substringBefore('?') != "/workspace/account/transactions/money") return null
    return Regex("(?:\\?|&)type=([A-Z_]+)(?:&|$)").find(path)?.groupValues?.get(1)
}

fun nativeVendorPaymentType(path: String): String? =
    nativeMoneyType(path)?.takeIf { it == "VENDOR_PAYMENT" || it == "VENDOR_ADVANCE" }

fun nativeCustomerPaymentType(path: String): String? =
    nativeMoneyType(path)?.takeIf {
        it == "CUSTOMER_RECEIPT" || it == "CUSTOMER_ADVANCE" || it == "APPLY_ADVANCE"
    }

internal fun initialCustomerPaymentType(
    requestedType: String?,
    allowedTypes: List<String>,
    currentType: String,
): String {
    if (requestedType != null) return requestedType.takeIf(allowedTypes::contains).orEmpty()
    return currentType.takeIf(allowedTypes::contains) ?: allowedTypes.firstOrNull().orEmpty()
}
