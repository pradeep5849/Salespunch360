package com.salespunch360.mobile.account

private val transactionTypePattern = Regex("(?:\\?|&)type=([A-Z_]+)")
private val nativePurchaseTypes = setOf("PURCHASE_BILL", "PURCHASE_ORDER", "DEBIT_NOTE", "SUBCONTRACT_PURCHASE")

fun nativePurchaseType(path: String): String? {
    if (!path.startsWith("/workspace/account/transactions/new")) return null
    return transactionTypePattern.find(path)?.groupValues?.get(1)?.takeIf(nativePurchaseTypes::contains)
}

fun purchaseInitialLineType(type: String) = if (type == "SUBCONTRACT_PURCHASE") "SUBCONTRACT" else "MATERIAL"

internal fun purchaseInitialPurpose(type: String, hasProject: Boolean) = when {
    hasProject -> "PROJECT"
    type == "SUBCONTRACT_PURCHASE" -> "GENERAL_OFFICE"
    else -> "INVENTORY_SALES"
}
