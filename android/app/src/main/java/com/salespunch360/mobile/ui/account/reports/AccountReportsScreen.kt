package com.salespunch360.mobile.ui.account.reports

import android.content.Intent
import java.io.File
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.clickable
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.core.content.FileProvider
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import com.salespunch360.mobile.AccountReportViewModel
import com.salespunch360.mobile.account.accountUnavailableReportCatalogue
import com.salespunch360.mobile.account.accountReportCatalogue
import com.salespunch360.mobile.account.accountReportFavourites
import com.salespunch360.mobile.account.accountReportColumns
import com.salespunch360.mobile.account.accountReportRows
import com.salespunch360.mobile.account.accountReportLinks
import com.salespunch360.mobile.account.array
import com.salespunch360.mobile.account.str
import com.salespunch360.mobile.ui.account.accounting.Option
import kotlinx.serialization.json.*

@Composable
fun AccountReportsScreen(initial: String?, padding: PaddingValues, vm: AccountReportViewModel = viewModel(), initialQuery:String="", onNavigate:(String)->Unit={}) {
    val state = vm.state.collectAsStateWithLifecycle().value
    val context = LocalContext.current
    LaunchedEffect(initial,initialQuery) { vm.choose(initial); vm.context(initialQuery) }
    var shareMessage by remember { mutableStateOf<String?>(null) }
    var shareChannel by remember { mutableStateOf("share") }
    LaunchedEffect(state.export) {
        state.export?.let { export ->
            try {
                val file = com.salespunch360.mobile.account.safeAttachmentFile(context.cacheDir, export.first)
                file.writeBytes(export.second)
                val uri = FileProvider.getUriForFile(context, "${context.packageName}.files", file)
                val mime = when (export.first.substringAfterLast('.')) {
                    "pdf" -> "application/pdf"
                    "xlsx" -> "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                    else -> "text/csv"
                }
                val send = Intent(Intent.ACTION_SEND)
                    .setType(mime)
                    .putExtra(Intent.EXTRA_STREAM, uri)
                    .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                    .apply { clipData = android.content.ClipData.newRawUri("report", uri) }
                if (shareChannel == "whatsapp") {
                    try {
                        context.startActivity(Intent(send).setPackage("com.whatsapp"))
                        shareMessage = "Report handed to WhatsApp. Confirm sending inside WhatsApp."
                    } catch (_: android.content.ActivityNotFoundException) {
                        context.startActivity(Intent.createChooser(send, "Share report"))
                        shareMessage = "WhatsApp is not installed; opened the system share sheet instead."
                    }
                } else {
                    context.startActivity(Intent.createChooser(send, "Share report"))
                    shareMessage = "Sharing opens your selected app; sending and delivery are not confirmed here."
                }
            } catch (_: Exception) {
                shareMessage = "Could not share this report. Please retry."
            } finally {
                shareChannel = "share"
                vm.consumed()
            }
        }
    }

    BackHandler(enabled=state.report!=null){vm.choose(null)}

    if (state.report == null) {
        var search by remember{mutableStateOf("")}
        val entries=accountReportCatalogue(state.options,search)
        val unavailable=accountUnavailableReportCatalogue(state.options,search)
        val favourites=accountReportFavourites(state.options)
        LazyColumn(Modifier.fillMaxSize().padding(padding), contentPadding = PaddingValues(16.dp)) {
            item { Text("Account reports", style = MaterialTheme.typography.headlineSmall) }
            item {OutlinedTextField(search,{search=it},label={Text("Search reports")},modifier=Modifier.fillMaxWidth())}
            state.error?.let{message->item{Text(message,color=MaterialTheme.colorScheme.error)}}
            val sections=buildList{val saved=entries.filter{it.key in favourites};if(saved.isNotEmpty())add("Favourites" to saved);addAll(entries.groupBy{it.group}.toList())}
            sections.forEach{(group,reports)->
                item(key="heading:$group"){Text(group,style=MaterialTheme.typography.titleMedium,modifier=Modifier.padding(vertical=12.dp))}
                items(reports,key={"$group:${it.key}"}) { report ->
                    ListItem(headlineContent={Text(report.name)},modifier=Modifier.clickable{vm.choose(report.key)},trailingContent={TextButton(onClick={vm.favourite(report.key,report.key !in favourites)},enabled=!state.favouriteSaving,modifier=Modifier.sizeIn(minWidth=48.dp,minHeight=48.dp).semantics{contentDescription="${if(report.key in favourites)"Remove"else"Add"} ${report.name} ${if(report.key in favourites)"from"else"to"} favourites"}){Text(if(report.key in favourites)"★"else"☆")}})
                }
            }
            if(unavailable.isNotEmpty()){
                item{Text("Unavailable reports",style=MaterialTheme.typography.titleMedium,modifier=Modifier.padding(vertical=12.dp))}
                items(unavailable,key={"unavailable:${it.name}"}){ report -> ListItem(headlineContent={Text(report.name)},supportingContent={Text(report.reason)}) }
            }
            if(entries.isEmpty()&&unavailable.isEmpty())item{Text("No reports match your search.")}
        }
        return
    }

    val applicable=com.salespunch360.mobile.account.accountReportSpecificFilters(state.options,state.report.orEmpty())
    Column(Modifier.fillMaxSize().padding(padding).padding(16.dp).verticalScroll(rememberScrollState())) {
        TextButton(onClick = { vm.choose(null) }) { Text("‹ Reports hub") }
        if(state.report=="day-book"){
            OutlinedTextField(state.to,{vm.dates(it,it)},label={Text("Date (YYYY-MM-DD)")},modifier=Modifier.fillMaxWidth())
        }else if(state.report in setOf("stock-category","stock-summary","low-stock-summary","item-serial","item-batch")){
            OutlinedTextField(state.to,{vm.dates(it,it)},label={Text("As of (YYYY-MM-DD)")},modifier=Modifier.fillMaxWidth())
        }else if(state.report !in listOf("projects","budget-vs-actual")){
        var periodOpen by remember{mutableStateOf(false)}
        Box{TextButton(onClick={periodOpen=true}){Text("Choose report period")};DropdownMenu(expanded=periodOpen,onDismissRequest={periodOpen=false}){listOf("TODAY" to "Today","THIS_MONTH" to "This month","LAST_MONTH" to "Last month","FINANCIAL_YEAR" to "Financial year").forEach{(key,label)->DropdownMenuItem(text={Text(label)},onClick={val range=com.salespunch360.mobile.account.accountReportPeriodBounds(key);vm.dates(range.first.toString(),range.second.toString());periodOpen=false})}}}
        Row {
            OutlinedTextField(state.from, { vm.dates(it, state.to) }, label = { Text("From") }, modifier = Modifier.weight(1f))
            OutlinedTextField(state.to, { vm.dates(state.from, it) }, label = { Text("To / as of") }, modifier = Modifier.weight(1f))
        }
        }else Text("Lifetime to date; date filters do not apply.")
        Row {
            Option("Branch", state.branchId, state.options.array("branches")) { vm.filter("branch", it) }
            if(applicable?.contains("projectId")!=false)Option("Project", state.projectId, state.options.array("projects")) { vm.filter("project", it) }
        }
        if (applicable != null) {
            if ("ownerId" in applicable) Option("Owner / Partner", state.ownerId, state.options.array("owners")) { vm.filter("owner", it) }
            if ("ledgerId" in applicable) Option("Ledger", state.ledgerId, state.options.array("ledgers")) { vm.filter("ledger", it) }
            if ("customerId" in applicable) Option("Customer", state.customerId, state.options.array("customers")) { vm.filter("customer", it) }
            if ("vendorId" in applicable) Option("Vendor", state.vendorId, state.options.array("vendors")) { vm.filter("vendor", it) }
            if ("productId" in applicable) Option("Product", state.productId, state.options.array("products")) { vm.filter("product", it) }
        } else when (state.report) {
            "owner-capital", "profit-withdrawal" -> Option("Owner / Partner", state.ownerId, state.options.array("owners")) { vm.filter("owner", it) }
            "general-ledger" -> Option("Ledger", state.ledgerId, state.options.array("ledgers")) { vm.filter("ledger", it) }
            "customer-ledger" -> Option("Customer", state.customerId, state.options.array("customers")) { vm.filter("customer", it) }
            "vendor-ledger" -> Option("Vendor", state.vendorId, state.options.array("vendors")) { vm.filter("vendor", it) }
            "sale-report", "tds-receivable", "tcs-collected" -> Option("Customer",state.customerId,state.options.array("customers")){vm.filter("customer",it)}
            "purchase-report", "purchase-register", "tds-payable", "tcs-receivable" -> Option("Vendor",state.vendorId,state.options.array("vendors")){vm.filter("vendor",it)}
            "items", "invoices", "customers" -> {
                Option("Customer", state.customerId, state.options.array("customers")) { vm.filter("customer", it) }
                Option("Product", state.productId, state.options.array("products")) { vm.filter("product", it) }
            }
        }
        if(state.report=="loan-statement"){
            val choose=buildJsonObject{put("id", "");put("name", "Select loan account")}
            Option("Loan account",state.loanId,listOf(choose)+state.options.array("loanAccounts")){vm.filter("loanId",it)}
        }
        if (state.report=="bank-statement") {
            val choose = buildJsonObject { put("id", "");put("name", "Select bank account") }
            Option("Bank account",state.moneyAccountId,listOf(choose)+state.options.array("bankAccounts")){vm.filter("moneyAccountId",it)}
        }
        if (com.salespunch360.mobile.account.accountReportAllowsItemSearch(state.options,state.report.orEmpty())) {
            OutlinedTextField(state.itemSearch,{vm.filter("itemSearch",it.take(240))},label={Text(if(state.report=="item-discount")"Item name" else "Search items")},singleLine=true,trailingIcon={if(state.itemSearch.isNotEmpty())TextButton(onClick={vm.filter("itemSearch","")}){Text("Clear")}})
        }
        if(state.report=="item-discount"){
            val all=buildJsonObject{put("id","");put("name","All")}
            Option("Item category",state.categoryId,listOf(all)+state.options.array("itemCategories")){vm.filter("categoryId",it)}
        }
        if (state.report in setOf("stock-detail","stock-summary","low-stock-summary")) {
            val all = buildJsonObject { put("id", ""); put("name", "All") }
            Option("Item category",state.categoryId,listOf(all)+state.options.array("stockCategories")){vm.filter("categoryId",it)}
            val statuses = listOf(all)+listOf("ACTIVE" to "Active", "INACTIVE" to "Inactive").map { (id,name) -> buildJsonObject { put("id",id);put("name",name) } }
            Option("Item status",state.itemStatus,statuses){vm.filter("itemStatus",it)}
        }
        if (state.report=="stock-summary") {
            val levels = listOf("" to "All", "AVAILABLE" to "Available", "LOW" to "Low", "NEGATIVE" to "Negative").map { (id,name) -> buildJsonObject { put("id",id);put("name",name) } }
            Option("Stock level",state.stockLevel,levels){vm.filter("stockLevel",it)}
        }
        if(state.report=="sac-sales"){
            val types=listOf("SALES" to "Sales","PURCHASES" to "Purchases").map{(id,name)->buildJsonObject{put("id",id);put("name",name)}}
            Option("Transaction type",state.classificationSide.ifBlank{"SALES"},types){vm.filter("classificationSide",it)}
        }
        if(state.report in setOf("order-transactions","order-items")){
            val types=listOf("SALES_ORDER" to "Sale Orders","PURCHASE_ORDER" to "Purchase Orders").map{(id,name)->buildJsonObject{put("id",id);put("name",name)}}
            val statuses=listOf("" to "All","OPEN" to "Open orders","CLOSED" to "Closed orders","DRAFT" to "Draft orders","CANCELLED" to "Cancelled orders","UNRESOLVED" to "Unresolved orders").map{(id,name)->buildJsonObject{put("id",id);put("name",name)}}
            Option("Order type",state.orderType.ifBlank{"SALES_ORDER"},types){vm.filter("orderType",it)}
            Option("Order status",state.orderStatus,statuses){vm.filter("orderStatus",it)}
        }
        if (state.report=="cash-bank" && applicable?.contains("accountType")==true) {
            LazyRow { items(listOf("" to "All accounts", "CASH" to "Cash", "BANK" to "Bank", "PETTY_CASH" to "Petty cash")) { (value,label) ->
                FilterChip(selected=state.accountType==value,onClick={vm.filter("accountType",value)},label={Text(label)})
            } }
        }
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Button(onClick = vm::run,enabled=!state.loading) { Text("Generate Report") }
            TextButton(onClick=vm::reset){Text("Reset")}
            listOf("csv", "xlsx", "pdf").forEach { format -> TextButton(onClick = { shareChannel = "share"; vm.export(format) },enabled=state.data!=null&&!state.loading) { Text(format.uppercase()) } }
        }
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            TextButton(onClick = { shareChannel = "whatsapp"; vm.export("pdf") }, enabled = state.data != null && !state.loading) {
                Text("Share on WhatsApp")
            }
        }
        shareMessage?.let { Text(it, style = MaterialTheme.typography.bodySmall) }
        if (state.loading) LinearProgressIndicator(Modifier.fillMaxWidth())
        state.error?.let { Text(it, color = MaterialTheme.colorScheme.error) }
        state.data?.let { data ->
            val activeFilters = listOfNotNull(
                state.branchId.takeIf { it.isNotBlank() }?.let { "branch" to "Branch filtered" },
                state.projectId.takeIf { it.isNotBlank() }?.let { "project" to "Project filtered" },
                state.customerId.takeIf { it.isNotBlank() }?.let { "customer" to "Customer filtered" },
                state.vendorId.takeIf { it.isNotBlank() }?.let { "vendor" to "Vendor filtered" },
                state.productId.takeIf { it.isNotBlank() }?.let { "product" to "Product filtered" },
                state.itemSearch.takeIf { it.isNotBlank() }?.let { "itemSearch" to "Search: $it" },
                state.stockLevel.takeIf { it.isNotBlank() }?.let { "stockLevel" to "Stock: $it" },
                state.itemStatus.takeIf { it.isNotBlank() }?.let { "itemStatus" to "Status: $it" },
                state.orderStatus.takeIf { it.isNotBlank() }?.let { "orderStatus" to "Order: $it" },
                state.accountType.takeIf { it.isNotBlank() }?.let { "accountType" to "Account: $it" },
            )
            if (activeFilters.isNotEmpty()) {
                LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    items(activeFilters, key = { it.first }) { (key, label) ->
                        FilterChip(selected = true, onClick = { vm.filter(key, "") }, label = { Text("$label ×") })
                    }
                }
            }
            LazyRow(horizontalArrangement=Arrangement.spacedBy(8.dp)){items(data.array("summary")){summary->Card{Column(Modifier.padding(12.dp)){Text(summary.str("label"));Text(summary.str("displayValue").ifBlank{summary.str("value")},fontWeight=FontWeight.Bold)}}}}
            Text(data.str("title"), style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
            data.str("note").takeIf { it.isNotBlank() }?.let { Text(it) }
            state.appliedFilters["from"]?.let { Text("Showing $it to ${state.appliedFilters["to"].orEmpty()}", style = MaterialTheme.typography.bodySmall) }
            var hideZeroBalances by remember(state.report) { mutableStateOf(false) }
            if (state.report == "all-parties") {
                Row(verticalAlignment = androidx.compose.ui.Alignment.CenterVertically) {
                    Checkbox(checked = hideZeroBalances, onCheckedChange = { hideZeroBalances = it })
                    Text("Hide zero-balance parties")
                }
            }
            var balanceSheetTab by remember(state.report) { mutableStateOf(0) }
            if (state.report == "balance-sheet" && data.array("breakdown").isNotEmpty()) {
                TabRow(selectedTabIndex = balanceSheetTab) {
                    listOf("All", "Assets", "Liabilities & Equity").forEachIndexed { index, label ->
                        Tab(selected = balanceSheetTab == index, onClick = { balanceSheetTab = index }, text = { Text(label) })
                    }
                }
            }
            if(state.report=="stock-detail") {
                val rows=accountReportRows(data)
                if(rows.isEmpty()) Text("No stock items match the selected filters.")
                if(rows.isNotEmpty()) LazyColumn(Modifier.fillMaxWidth().heightIn(max=600.dp),verticalArrangement=Arrangement.spacedBy(12.dp)) {
                    items(rows) { row -> Card(Modifier.fillMaxWidth()) { Column(Modifier.padding(16.dp)) {
                        Text(row.getOrNull(0).orEmpty(),style=MaterialTheme.typography.titleMedium,modifier=Modifier.semantics{heading()})
                        Text(row.getOrNull(1).orEmpty(),style=MaterialTheme.typography.bodySmall)
                        val unit=row.getOrNull(2).orEmpty()
                        Text("Closing Quantity: ${row.getOrNull(6).orEmpty()} $unit",fontWeight=FontWeight.Bold)
                        Row(horizontalArrangement=Arrangement.spacedBy(8.dp)) {
                            listOf("Beginning Qty" to 3,"Quantity In" to 4,"Quantity Out" to 5).forEach { (label,index) -> Column(Modifier.weight(1f)) {Text(label,style=MaterialTheme.typography.bodySmall);Text("${row.getOrNull(index).orEmpty()} $unit")} }
                        }
                    } } }
                }
            } else if(state.report in setOf("stock-summary","low-stock-summary")) {
                val rows=accountReportRows(data)
                if(rows.isEmpty()) Text("No stock items match the selected filters.")
                if(rows.isNotEmpty()) LazyColumn(Modifier.fillMaxWidth().heightIn(max=600.dp),verticalArrangement=Arrangement.spacedBy(12.dp)) {
                    items(rows) { row -> Card(Modifier.fillMaxWidth()) { Column(Modifier.padding(16.dp)) {
                        Text(row.getOrNull(0).orEmpty(),style=MaterialTheme.typography.titleMedium,modifier=Modifier.semantics{heading()})
                        Text(row.getOrNull(1).orEmpty(),style=MaterialTheme.typography.bodySmall)
                        Text("Stock Quantity: ${row.getOrNull(3).orEmpty()} ${row.getOrNull(2).orEmpty()}",fontWeight=FontWeight.Bold)
                        Text("Stock Value: ${row.getOrNull(4).orEmpty()}")
                    } } }
                }
            } else if(state.report in setOf("invoices","customers")) {
                val rows=accountReportRows(data)
                val partyIdColumn=accountReportColumns(data).indexOf("Party ID")
                if(rows.isEmpty()) Text("No profit records match the selected filters.")
                if(rows.isNotEmpty()) LazyColumn(Modifier.fillMaxWidth().heightIn(max=600.dp),verticalArrangement=Arrangement.spacedBy(12.dp)) {
                    itemsIndexed(rows) { index,row ->
                        val link=accountReportLinks(data).getOrNull(index)?.let{com.salespunch360.mobile.account.accountReportDestination(it)}
                        Card(Modifier.fillMaxWidth().clickable(enabled=link!=null){link?.let(onNavigate)}) { Column(Modifier.padding(16.dp)) {
                            Text(row.getOrNull(0).orEmpty(),style=MaterialTheme.typography.titleMedium,modifier=Modifier.semantics{heading()})
                            if(state.report=="invoices") {Text(row.getOrNull(7).orEmpty());Text(row.getOrNull(6).orEmpty());Text(row.getOrNull(8).orEmpty().replace('_',' '))}
                            if(state.report=="customers") row.getOrNull(partyIdColumn)?.takeIf{it.isNotBlank()}?.let {
                                Text("Party ID: $it",style=MaterialTheme.typography.bodySmall)
                            }
                            Text("Revenue (excluding tax): ${row.getOrNull(2).orEmpty()}")
                            Text("Profit / Loss: ${row.getOrNull(4).orEmpty()}",fontWeight=FontWeight.Bold)
                            Text("Quantity: ${row.getOrNull(1).orEmpty()}",style=MaterialTheme.typography.bodySmall)
                            Text("Inventory cost: ${row.getOrNull(3).orEmpty()} · Margin: ${row.getOrNull(5).orEmpty()}%",style=MaterialTheme.typography.bodySmall)
                        } }
                    }
                }
            } else if(state.report=="item-discount") {
                val rows=accountReportRows(data)
                if(rows.isEmpty())Text("No Items")
                if(rows.isNotEmpty())LazyColumn(Modifier.fillMaxWidth().heightIn(max=600.dp),verticalArrangement=Arrangement.spacedBy(12.dp)){
                    items(rows){row->Card(Modifier.fillMaxWidth()){Column(Modifier.padding(16.dp)){
                        Text(row.getOrNull(0).orEmpty(),style=MaterialTheme.typography.titleMedium,modifier=Modifier.semantics{heading()})
                        Text(row.getOrNull(1).orEmpty(),style=MaterialTheme.typography.bodySmall)
                        Text("Quantity: ${row.getOrNull(3).orEmpty()} ${row.getOrNull(2).orEmpty()}")
                        Text("Sale Amount: ${row.getOrNull(4).orEmpty()}")
                        Text("Discount Amount: ${row.getOrNull(5).orEmpty()}")
                    }}}
                }
            } else if(state.report=="item-serial") {
                val rows=accountReportRows(data)
                if(rows.isEmpty())Text("No serial records match the selected items and branch scope.")
                if(rows.isNotEmpty())LazyColumn(Modifier.fillMaxWidth().heightIn(max=600.dp),verticalArrangement=Arrangement.spacedBy(12.dp)){
                    items(rows){row->Card(Modifier.fillMaxWidth()){Column(Modifier.padding(16.dp)){
                        Text(row.getOrNull(1).orEmpty(),style=MaterialTheme.typography.titleMedium,modifier=Modifier.semantics{heading()})
                        Text(row.getOrNull(0).orEmpty())
                        Text("Quantity: ${row.getOrNull(3).orEmpty()} ${row.getOrNull(2).orEmpty()}")
                        row.getOrNull(4)?.takeIf{it.isNotBlank()}?.let{Text("Expiry: $it")}
                        Text(row.getOrNull(5).orEmpty(),style=MaterialTheme.typography.bodySmall)
                    }}}
                }
            } else if(state.report=="gst-rate") {
                val rows=accountReportRows(data)
                if(rows.isEmpty())Text("No recorded GST matches the selected filters.")
                if(rows.isNotEmpty())LazyColumn(Modifier.fillMaxWidth().heightIn(max=600.dp),verticalArrangement=Arrangement.spacedBy(12.dp)) {
                    items(rows){row->Card(Modifier.fillMaxWidth()){Column(Modifier.padding(16.dp)){
                        Text(row.getOrNull(0).orEmpty(),style=MaterialTheme.typography.titleMedium,modifier=Modifier.semantics{heading()})
                        row.getOrNull(1)?.takeIf{it.isNotBlank()}?.let{Text("Tax Percent: $it")}
                        Text("Tax In: ${row.getOrNull(2).orEmpty()}")
                        Text("Tax Out: ${row.getOrNull(3).orEmpty()}")
                    }}}
                }
            } else if(state.report in setOf("sale-purchase-party","discount-party","gst-party")) {
                val rows=accountReportRows(data)
                if(rows.isEmpty()) Text("No party transactions match the selected filters.")
                if(rows.isNotEmpty()) LazyColumn(Modifier.fillMaxWidth().heightIn(max=600.dp),verticalArrangement=Arrangement.spacedBy(12.dp)) {
                    items(rows) { row -> Card(Modifier.fillMaxWidth()) { Column(Modifier.padding(16.dp)) {
                        Text(row.getOrNull(0).orEmpty(),style=MaterialTheme.typography.titleMedium,modifier=Modifier.semantics{heading()})
                        Text(row.getOrNull(1).orEmpty(),style=MaterialTheme.typography.bodySmall)
                        Text("${if(state.report=="gst-party") "Sale Tax" else if(state.report=="discount-party") "Sale Discount" else "Sales"}: ${row.getOrNull(2).orEmpty()}")
                        Text("${if(state.report=="gst-party") "Purchase/Expense Tax" else if(state.report=="discount-party") "Purchase/Expense Discount" else "Purchases"}: ${row.getOrNull(3).orEmpty()}")
                    } } }
                }
            } else LazyRow {
                val allRows = accountReportRows(data)
                val visibleRows = if (state.report == "all-parties" && hideZeroBalances) {
                    allRows.filter { row ->
                        val nums = row.drop(1).mapNotNull { it.replace(",", "").toDoubleOrNull() }
                        nums.isEmpty() || nums.any { kotlin.math.abs(it) > 0.0001 }
                    }
                } else allRows
                item { Column { accountReportColumns(data).forEach { Text(it, fontWeight = FontWeight.Bold) } } }
                itemsIndexed(visibleRows) { index, row -> val link=accountReportLinks(data).getOrNull(index)?.let{com.salespunch360.mobile.account.accountReportDestination(it)};Column(Modifier.clickable(enabled=link!=null){link?.let(onNavigate)}) { row.forEach { Text(it) } } }
                data["totals"]?.jsonArray?.let { totals -> item { Column { totals.forEach { Text(it.jsonPrimitive.content, fontWeight = FontWeight.Bold) } } } }
            }
            val breakdown = data.array("breakdown").filter { group ->
                if (state.report != "balance-sheet" || balanceSheetTab == 0) true
                else if (balanceSheetTab == 1) group.str("title").contains("Asset", ignoreCase = true)
                else !group.str("title").contains("Asset", ignoreCase = true)
            }
            breakdown.forEach { group -> ReportLedgerGroup(group) }
        }
    }
}

@Composable
private fun ReportLedgerGroup(group: JsonObject) {
    var expanded by remember(group) { mutableStateOf(false) }
    Card(Modifier.fillMaxWidth()) {
        Column(Modifier.padding(12.dp)) {
            TextButton(onClick = { expanded = !expanded }) {
                Text("${if (expanded) "Hide" else "Show"} ${group.str("title")} — ${group.str("total")}")
            }
            if (expanded) {
                val rows = group.array("rows")
                if (rows.isEmpty()) Text("No ledger balances in this section.")
                if (rows.isNotEmpty()) LazyColumn(Modifier.fillMaxWidth().heightIn(max = 360.dp)) { items(rows) { row -> Text("${row.str("code")} ${row.str("name")} — ${row.str("amount")}") } }
            }
        }
    }
}
