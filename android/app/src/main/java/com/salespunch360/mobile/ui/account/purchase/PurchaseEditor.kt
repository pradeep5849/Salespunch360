package com.salespunch360.mobile.ui.account.purchase

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import com.salespunch360.mobile.AccountPurchaseViewModel
import com.salespunch360.mobile.account.*
import com.salespunch360.mobile.ui.account.sales.InvoiceCustomFields
import com.salespunch360.mobile.ui.account.sales.invoiceCustomFieldsValid
import com.salespunch360.mobile.ui.account.sales.SelectField
import kotlinx.serialization.json.JsonObject
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import androidx.lifecycle.viewmodel.compose.viewModel
import com.salespunch360.mobile.AccountAddItemViewModel
import com.salespunch360.mobile.ui.account.inventory.AddItemScreen

@OptIn(ExperimentalLayoutApi::class, ExperimentalMaterial3Api::class)
@Composable
fun PurchaseEditor(draft: PurchaseDraft, state: PurchaseState, vm: AccountPurchaseViewModel) {
    var moreOptions by remember{mutableStateOf(false)}
    var itemDialog by remember { mutableStateOf<Pair<Int,String>?>(null) }
    var queries by remember { mutableStateOf<Map<Int,String>>(emptyMap()) }
    val canSave = !state.saving && draft.lines.none{it.quotationUnitReviewRequired} && invoiceCustomFieldsValid(state.invoiceCustomFields,draft.type,draft.customFields)
    val orderPrepared=draft.lines.any{it.sourceOrderLineId.isNotBlank()}
    val sources = state.sources.filter {
        it.str("type") == "PURCHASE_BILL" && it.str("branchId") == draft.branchId && it.str("vendorId") == draft.vendorId
    }
    val sourceLines = sources.firstOrNull { it.str("id") == draft.sourceDocumentId }?.array("lines").orEmpty()

    Dialog(
        onDismissRequest = vm::closeDraft,
        properties = com.salespunch360.mobile.ui.components.safeFullScreenDialogProperties(dismissOnBackPress = true)
    ) {
        Scaffold(
            modifier = Modifier.fillMaxSize(),
            topBar = {
                TopAppBar(
                    title = { Text("New ${draft.type.replace('_', ' ')}") },
                    navigationIcon = {
                        TextButton(enabled = !state.saving, onClick = vm::closeDraft) { Text("Close") }
                    }
                )
            },
            bottomBar = {
                Surface(tonalElevation = 3.dp, shadowElevation = 4.dp) {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .navigationBarsPadding()
                            .padding(horizontal = 16.dp, vertical = 12.dp),
                        verticalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            Button(enabled = canSave, onClick = vm::save) {
                                Text(if (state.saving) "Saving…" else "Create draft")
                            }
                            OutlinedButton(enabled = canSave, onClick = vm::saveAndNew) {
                                Text("Save & New")
                            }
                            Box {
                                TextButton(enabled = canSave, onClick = { moreOptions = true }) {
                                    Text("⋮ More options")
                                }
                                DropdownMenu(expanded = moreOptions, onDismissRequest = { moreOptions = false }) {
                                    DropdownMenuItem(
                                        text = { Text("Share (save draft first)") },
                                        enabled = canSave,
                                        onClick = { moreOptions = false; vm.saveAndPreview("SHARE") }
                                    )
                                    DropdownMenuItem(
                                        text = { Text("Print (save draft first)") },
                                        enabled = canSave,
                                        onClick = { moreOptions = false; vm.saveAndPreview("PRINT") }
                                    )
                                }
                            }
                            TextButton(enabled = !state.saving, onClick = vm::closeDraft) { Text("Cancel") }
                        }
                        Text(
                            "Share and Print save a draft, then open its authorized preview. No posting.",
                            style = MaterialTheme.typography.bodySmall
                        )
                    }
                }
            }
        ) { pad ->
            LazyColumn(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(pad)
                    .padding(horizontal = 16.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                state.error?.let { error -> item { Text(error, color = MaterialTheme.colorScheme.error) } }
                if (state.saving) item { LinearProgressIndicator(Modifier.fillMaxWidth()) }
                item { if(orderPrepared)Text("Type: ${draft.type}")else SelectField("Type", draft.type, state.types.map { it to it.replace('_', ' ') }) { vm.edit(draft.copy(type = it, sourceDocumentId = "", sourcePurchaseOrderId = "", projectId = "", projectBudgetLineId = "", materialTreatment = "", purpose = "INVENTORY_SALES", lines = listOf(SalesLineDraft(lineType = purchaseInitialLineType(it))))) } }
                item { if(orderPrepared)com.salespunch360.mobile.ui.BranchOnly{Text("Branch: ${state.branches.firstOrNull{it.id==draft.branchId}?.name.orEmpty()}")}else SelectField("Branch", draft.branchId, state.branches.map { it.id to it.name }) { vm.edit(draft.copy(branchId = it, vendorId = "", projectId = "", projectBudgetLineId = "", sourceDocumentId = "", sourcePurchaseOrderId = "", lines = draft.lines.map { line -> line.copy(warehouseId = "", sourceCommercialLineId = "", purchaseAllocations = emptyList()) })) } }
                item { if(orderPrepared)Text("Vendor: ${state.vendors.firstOrNull{it.id==draft.vendorId}?.name.orEmpty()}")else SelectField("Vendor", draft.vendorId, state.vendors.map { it.id to it.name }) { vm.edit(draft.copy(vendorId = it, sourceDocumentId = "", sourcePurchaseOrderId = "", lines = draft.lines.map { line -> line.copy(sourceCommercialLineId = "") })) } }
                if (draft.type == "DEBIT_NOTE") item {
                    SelectField("Source purchase bill", draft.sourceDocumentId, sources.map { it.str("id") to it.str("documentNumber") }) { vm.edit(draft.copy(sourceDocumentId = it, projectId = "", projectBudgetLineId = "", materialTreatment = "", lines = listOf(SalesLineDraft(lineType = "MATERIAL")))) }
                }
                if (draft.type == "PURCHASE_BILL") item {
                    if(orderPrepared)Text("From purchase order: ${state.purchaseOrders.firstOrNull{it.str("id")==draft.sourcePurchaseOrderId}?.str("documentNumber").orEmpty()}")else SelectField(
                        "Source purchase order",
                        draft.sourcePurchaseOrderId,
                        state.purchaseOrders.filter { it.str("branchId") == draft.branchId && it.str("vendorId") == draft.vendorId }.map { it.str("id") to it.str("documentNumber") }
                    ) { if(it.isNotBlank())vm.prepareOrder(it)else vm.edit(draft.copy(sourcePurchaseOrderId="")) }
                }
                if(draft.type=="PURCHASE_BILL") { item { OutlinedTextField(draft.vendorInvoiceNumber,{vm.edit(draft.copy(vendorInvoiceNumber=it))},label={Text("Vendor invoice number")}) }; item { com.salespunch360.mobile.ui.DateField("Vendor invoice date",draft.vendorInvoiceDate,{vm.edit(draft.copy(vendorInvoiceDate=it))}) } }
                item { com.salespunch360.mobile.ui.DateField("Issue date", draft.issueDate, { vm.edit(draft.copy(issueDate = it)) }) }
                item { com.salespunch360.mobile.ui.DateField("Accounting date", draft.postingDate, { vm.edit(draft.copy(postingDate = it)) }) }
                item { OutlinedTextField(draft.paymentTerms, { vm.edit(draft.copy(paymentTerms = it)) }, label = { Text("Payment terms") }) }
                item { OutlinedTextField(draft.grnReference, { vm.edit(draft.copy(grnReference = it)) }, label = { Text("GRN / challan reference") }) }
                item { com.salespunch360.mobile.ui.DateField("Due date", draft.dueDate, { vm.edit(draft.copy(dueDate = it)) }) }
                if(draft.type=="PURCHASE_BILL"&&!orderPrepared&&state.projects.isNotEmpty())item{Column{Text("Purchase For");SingleChoiceSegmentedButtonRow{SegmentedButton(selected=draft.purpose!="PROJECT",onClick={vm.edit(draft.copy(purpose="INVENTORY_SALES",projectId="",projectBudgetLineId="",materialTreatment=""))},shape=SegmentedButtonDefaults.itemShape(0,2)){Text("Regular")};SegmentedButton(selected=draft.purpose=="PROJECT",onClick={vm.edit(draft.copy(purpose="PROJECT",materialTreatment=""))},shape=SegmentedButtonDefaults.itemShape(1,2)){Text("Project")}}}}
                if (draft.type != "DEBIT_NOTE") {
                    if (draft.purpose == "PROJECT") {
                        item { if(orderPrepared)Text("Project: ${state.projects.firstOrNull{it.id==draft.projectId}?.name.orEmpty()}")else SelectField("Project", draft.projectId, state.projects.filter { it.branchId == draft.branchId }.map { it.id to it.name }) { vm.edit(draft.copy(projectId = it, projectBudgetLineId = "")) } }
                        item { SelectField("Budget line (optional)", draft.projectBudgetLineId, state.projectBudgetLines.filter { it.str("projectId") == draft.projectId }.map { it.str("id") to it.str("title") }) { vm.edit(draft.copy(projectBudgetLineId = it)) } }
                        item { SelectField("Material treatment", draft.materialTreatment, listOf("" to "Direct to Project (default)", "RECEIVE_IN_INVENTORY" to "Receive in inventory", "DIRECT_TO_PROJECT" to "Direct to Project")) { vm.edit(draft.copy(materialTreatment = it)) } }
                    } else item { if(orderPrepared)Text("Purpose: ${draft.purpose.replace('_',' ')}")else SelectField("Advanced purchase purpose", draft.purpose, listOf("INVENTORY_SALES" to "Inventory / Sales", "GENERAL_OFFICE" to "General / Office", "FIXED_ASSET" to "Fixed Asset", "MIXED" to "Mixed Allocation")) { vm.edit(draft.copy(purpose = it, projectId = "", projectBudgetLineId = "", materialTreatment = "")) } }
                }

                item {
                    SelectField("Classification", draft.classification, listOf("PURCHASE_COST" to "Purchase cost", "GENERAL_EXPENSES" to "General expenses", "FIXED_ASSET" to "Fixed asset")) { vm.edit(draft.copy(classification = it)) }
                }
                item { SelectField("Tax mode", draft.taxMode, listOf("EXCLUSIVE" to "Exclusive", "INCLUSIVE" to "Inclusive")) { vm.edit(draft.copy(taxMode = it)) } }
                itemsIndexed(draft.lines) { index, line -> PurchaseLine(index, line, draft, state, sourceLines, vm, queries[index].orEmpty(), { queries = queries + (index to it) }, { itemDialog = index to queries[index].orEmpty() }) }
                if(!orderPrepared)item { OutlinedButton(enabled = !state.saving, onClick = vm::addLine) { Text("Add line") } }
                item { InvoiceCustomFields(state.invoiceCustomFields,draft.type,draft.customFields,state.saving){vm.edit(draft.copy(customFields=it))} }
                item { OutlinedTextField(draft.notes, { vm.edit(draft.copy(notes = it)) }, label = { Text("Notes") }) }
                item { Text("Totals, GST, stock valuation, and postings are authoritative only after the server response.", style = MaterialTheme.typography.bodySmall) }
            }
        }
    }
    itemDialog?.let{(index,name)->
        val itemVm:AccountAddItemViewModel=viewModel(key="purchase-item-$index-$name")
        LaunchedEffect(itemDialog){itemVm.beginCreate()}
        Dialog(onDismissRequest={if(!itemVm.state.value.saving&&!state.itemReturnPending)itemDialog=null},properties=DialogProperties(usePlatformDefaultWidth=false,dismissOnBackPress=false)){
            Surface(Modifier.fillMaxSize()){AddItemScreen(back={if(!itemVm.state.value.saving)itemDialog=null},navigate={},vm=itemVm,initialService=draft.lines.getOrNull(index)?.lineType=="SERVICE",initialName=name,returnLabel="purchase",returnPending=state.itemReturnPending,returnError=state.itemReturnError,onCreated={id,kind->vm.selectCreatedPurchaseItem(index,id,kind){itemDialog=null}})}
        }
    }
}

@Composable
private fun PurchaseLine(index: Int, line: SalesLineDraft, draft: PurchaseDraft, state: PurchaseState, sourceLines: List<JsonObject>, vm: AccountPurchaseViewModel, query: String, onQueryChange: (String) -> Unit, onAddNewItem: () -> Unit) {

    val masters = when (line.lineType) {
        "MATERIAL" -> state.products
        "SERVICE" -> state.services
        "SUBCONTRACT" -> state.workPackages
        else -> emptyList()
    }
    var unitError by remember(line.sourceId){mutableStateOf<String?>(null)}
    ElevatedCard {
        Column(Modifier.padding(10.dp)) {
            if (draft.purpose == "MIXED" && draft.type != "DEBIT_NOTE") {
                Text("Line allocations", style = MaterialTheme.typography.titleSmall)
                line.purchaseAllocations.forEachIndexed { ai, allocation ->
                    fun change(value: PurchaseAllocationDraft) = vm.line(index, line.copy(purchaseAllocations = line.purchaseAllocations.mapIndexed { i, current -> if (i == ai) value else current }))
                    SelectField("Allocation ${ai + 1}", allocation.allocationType, listOf("INVENTORY" to "Inventory", "GENERAL_EXPENSE" to "General expense", "FIXED_ASSET" to "Fixed asset") + if (state.projects.isNotEmpty()) listOf("PROJECT" to "Project") else emptyList()) { change(allocation.copy(allocationType = it, projectId = "", projectBudgetLineId = "", warehouseId = "")) }
                    OutlinedTextField(allocation.quantity, { change(allocation.copy(quantity = it)) }, label = { Text("Allocated quantity") })
                    if (allocation.allocationType == "PROJECT") {
                        SelectField("Allocated Project", allocation.projectId, state.projects.filter { it.branchId == draft.branchId }.map { it.id to it.name }) { change(allocation.copy(projectId = it, projectBudgetLineId = "")) }
                        SelectField("Allocated budget line (optional)", allocation.projectBudgetLineId, state.projectBudgetLines.filter { it.str("projectId") == allocation.projectId }.map { it.str("id") to it.str("title") }) { change(allocation.copy(projectBudgetLineId = it)) }
                        SelectField("Allocated material treatment", allocation.materialTreatment, listOf("DIRECT_TO_PROJECT" to "Direct to Project", "RECEIVE_IN_INVENTORY" to "Receive in inventory")) { change(allocation.copy(materialTreatment = it)) }
                    }
                    if (allocation.allocationType in listOf("INVENTORY", "PROJECT") && masters.firstOrNull { it.id == line.sourceId }?.trackInventory == true) {
                        SelectField("Allocation warehouse", allocation.warehouseId, state.warehouses.filter { it.branchId == draft.branchId }.map { it.id to it.name }) { change(allocation.copy(warehouseId = it)) }
                    }
                    TextButton(enabled = !state.saving, onClick = { vm.line(index, line.copy(purchaseAllocations = line.purchaseAllocations.filterIndexed { i, _ -> i != ai })) }) { Text("Remove allocation") }
                }
                OutlinedButton(enabled = !state.saving, onClick = { vm.line(index, line.copy(purchaseAllocations = line.purchaseAllocations + PurchaseAllocationDraft(quantity = line.quantity, warehouseId = line.warehouseId))) }) { Text("Add allocation") }
            }

            if (draft.type == "DEBIT_NOTE") {
                SelectField("Original line", line.sourceCommercialLineId, sourceLines.map { it.str("id") to "${it.str("itemName")} · ${it.str("quantity")}" }) { id ->
                    val source = sourceLines.first { it.str("id") == id }
                    vm.line(index, purchaseSourceLine(source))
                }
            }
            if(line.sourceOrderLineId.isBlank())SelectField("Line type", line.lineType, listOf("MATERIAL" to "Material", "SERVICE" to "Service", "SUBCONTRACT" to "Subcontract", "CUSTOM" to "Custom")) { vm.line(index, SalesLineDraft(lineType = it)) }
            if(line.sourceOrderLineId.isNotBlank())Text("Order item: ${line.itemName}")else if (line.lineType == "CUSTOM") {
                OutlinedTextField(line.itemName, { vm.line(index, line.copy(itemName = it)) }, label = { Text("Name") })
            } else {
                OutlinedTextField(query, onQueryChange, label={Text("Search company items")})
                SelectField("Item", line.sourceId, masters.filter{it.id==line.sourceId||it.name.contains(query,true)}.map { it.id to it.name }) { id ->
                    val master = masters.first { it.id == id }
                    vm.line(index, purchaseMasterLine(line,master,draft.taxMode))
                }
                if(state.canCreateItems&&line.sourceOrderLineId.isBlank()&&line.lineType in listOf("MATERIAL","PRODUCT","SERVICE"))TextButton(onClick=onAddNewItem){Text("Add New Item")}
            }
            val master=masters.firstOrNull{it.id==line.sourceId}
            if((draft.type=="DEBIT_NOTE"&&line.sourceCommercialLineId.isNotBlank())||line.sourceOrderLineId.isNotBlank())Text("Original unit: "+line.unitName.ifBlank{"Primary unit"})
            else if(master?.unitId?.isNotBlank()==true){
                SelectField("Unit",line.unitSelection,listOf("PRIMARY" to (state.units.firstOrNull{it.id==master.unitId}?.name?:"Primary unit"))+(if(master.secondaryUnitId.isNotBlank()&&master.secondaryUnitsPerBase.isNotBlank()&&state.units.any{it.id==master.secondaryUnitId})listOf("SECONDARY" to (state.units.firstOrNull{it.id==master.secondaryUnitId}?.name?:"Secondary unit"))else emptyList())){selection->
                    try{val unit=state.units.firstOrNull{it.id==if(selection=="SECONDARY")master.secondaryUnitId else master.unitId};vm.line(index,purchaseUnitLine(line,master,draft.taxMode,selection,unit));unitError=null}catch(e:IllegalArgumentException){unitError=e.message}
                }
            }
            unitError?.let{Text(it,color=MaterialTheme.colorScheme.error)}
            if(line.quotationUnitReviewRequired)Row{Checkbox(false,{vm.line(index,line.copy(quotationUnitReviewRequired=false))});Text("I confirm this quantity and rate use the current item unit.")}
            Row {
                OutlinedTextField(line.quantity, { vm.line(index, line.copy(quantity = it)) }, label = { Text("Qty") }, modifier = Modifier.weight(1f))
                OutlinedTextField(line.rate, { vm.line(index, line.copy(rate = it)) }, label = { Text("Rate") }, modifier = Modifier.weight(1f))
            }
            OutlinedTextField(line.taxRate, { vm.line(index, line.copy(taxRate = it)) }, label = { Text("GST %") })
            if (line.sourceId.isNotBlank() && masters.firstOrNull { it.id == line.sourceId }?.trackInventory == true) {
                SelectField("Warehouse", line.warehouseId, state.warehouses.filter { it.branchId == draft.branchId }.map { it.id to it.name }) { vm.line(index, line.copy(warehouseId = it)) }
                val mode = masters.first { it.id == line.sourceId }.trackingMode
                if (mode == "BATCH") SelectField("Batch", line.batchId, state.batches.filter { it.str("productId") == line.sourceId }.map { it.str("id") to it.str("batchNumber") }) { vm.line(index, line.copy(batchId = it, serialNumberId = "")) }
                if (mode == "SERIAL") SelectField("Serial number", line.serialNumberId, state.serials.filter { it.str("productId") == line.sourceId }.map { it.str("id") to it.str("serialNumber") }) { vm.line(index, line.copy(serialNumberId = it, batchId = "", quantity = "1")) }
            }
            if (draft.type == "DEBIT_NOTE") OutlinedTextField(line.stockReturnQuantity, { vm.line(index, line.copy(stockReturnQuantity = it)) }, label = { Text("Physical return quantity") })
            if (draft.lines.size > 1) TextButton(onClick = { vm.remove(index) }) { Text("Remove") }
        }
    }
}
