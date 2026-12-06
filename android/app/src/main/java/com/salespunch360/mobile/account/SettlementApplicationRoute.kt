package com.salespunch360.mobile.account

/** Resolve generic Web document links to the existing type-specific native detail routes. */
fun nativeSettlementApplicationHref(href: String, type: String?): String {
    val path = href.substringBefore('?')
    if (!path.startsWith("/workspace/account/transactions/")) return href
    val id = path.substringAfterLast('/').takeIf { it.isNotBlank() } ?: return href
    val query = href.substringAfter(path, "")
    return when (type) {
        "PURCHASE_BILL", "PURCHASE_ORDER", "DEBIT_NOTE" -> "/workspace/account/purchases/$id$query"
        "SALES_INVOICE", "PROFORMA_INVOICE", "SALES_ORDER", "DELIVERY_CHALLAN", "CREDIT_NOTE" -> "/workspace/account/sales/$id$query"
        else -> href
    }
}
