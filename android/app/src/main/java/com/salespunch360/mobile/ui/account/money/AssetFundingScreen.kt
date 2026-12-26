package com.salespunch360.mobile.ui.account.money

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import com.salespunch360.mobile.account.array
import com.salespunch360.mobile.account.str
import com.salespunch360.mobile.data.*
import com.salespunch360.mobile.ui.account.accountMoney
import kotlinx.coroutines.launch
import kotlinx.serialization.json.*

@Composable
fun AssetFundingScreen(padding:PaddingValues,query:String,onBack:()->Unit) {
    val context=LocalContext.current
    val api=remember(context){ApiClient(SecureSession(context))}
    val scope=rememberCoroutineScope()
    var data by remember(query){mutableStateOf<JsonObject?>(null)}
    var canWrite by remember(query){mutableStateOf(false)}
    var owners by remember(query){mutableStateOf<List<JsonElement>>(emptyList())}
    var branches by remember(query){mutableStateOf<List<JsonElement>>(emptyList())}
    var loading by remember{mutableStateOf(false)}
    var saving by remember{mutableStateOf(false)}
    var error by remember{mutableStateOf<String?>(null)}
    var search by rememberSaveable(query){mutableStateOf("")}
    var assetId by rememberSaveable(query){mutableStateOf("")}
    var contributionId by rememberSaveable(query){mutableStateOf("")}
    var amount by rememberSaveable(query){mutableStateOf("")}
    var date by rememberSaveable(query){mutableStateOf(java.time.LocalDate.now().toString())}
    var confirmed by rememberSaveable(query){mutableStateOf(false)}
    var reason by rememberSaveable(query){mutableStateOf("")}
    // Retain the exact request across retries and configuration changes.
    var pending by rememberSaveable(query){mutableStateOf<String?>(null)}
    fun load() { if(loading||saving)return;loading=true;error=null;scope.launch{try{val money=api.moneyContext(query);canWrite=money["capabilities"]?.jsonObject?.get("postMoneyEntries")?.jsonPrimitive?.booleanOrNull==true;owners=money.array("owners").filter{it.jsonObject["isActive"]?.jsonPrimitive?.booleanOrNull!=false};branches=money.array("branches");data=api.assetFundingOptions(query,search)}catch(e:kotlinx.coroutines.CancellationException){throw e}catch(e:Exception){error=(e as? ApiException)?.serverMessage?:"Funding could not be loaded. Reconnect and retry."}finally{loading=false}} }
    fun submit(request:JsonObject) { if(saving)return;pending=request.toString();saving=true;error=null;scope.launch{try{api.mutateAssetFunding(request);pending=null;amount="";confirmed=false;reason="";data=api.assetFundingOptions(query,search)}catch(e:kotlinx.coroutines.CancellationException){throw e}catch(e:Exception){error=(e as? ApiException)?.serverMessage?:"Result not confirmed. Retry the same request.";if(e is ApiException&&e.status in listOf(400,403,409))pending=null}finally{saving=false}} }
    LaunchedEffect(query){load()}
    val assets=data?.array("summary").orEmpty()
    val asset=assets.firstOrNull{it.jsonObject.str("id")==assetId}?.jsonObject
    val sources=data?.array("sources").orEmpty().filter{it.jsonObject.str("branchId")==asset?.str("branchId")}
    val source=sources.firstOrNull{it.jsonObject.str("id")==contributionId}?.jsonObject
    val editable=canWrite&&!saving&&!loading&&pending==null
    fun envelope(operation:String,payload:JsonObject)=buildJsonObject{put("operation",operation);put("payload",payload)}
    LazyColumn(Modifier.padding(padding).padding(16.dp),verticalArrangement=Arrangement.spacedBy(12.dp)){
        item{Text("Asset funding",style=MaterialTheme.typography.headlineSmall);TextButton(onBack,enabled=!saving){Text("Back to capital")}}
        item{Text("Funding attributes existing owner contributions. It does not add asset cost or post another cash entry.")}
        if(loading||saving)item{LinearProgressIndicator(Modifier.fillMaxWidth())}
        error?.let{message->item{Text(message,color=MaterialTheme.colorScheme.error)}}
        if(pending!=null)item{Button({submit(Json.parseToJsonElement(pending!!).jsonObject)},enabled=!saving){Text("Retry same request")};Text("Editing is locked until this request is confirmed.")}
        item{OutlinedTextField(search,{search=it},label={Text("Search posted contributions")},enabled=!loading&&!saving);TextButton({load()},enabled=!loading&&!saving){Text("Refresh / search")}}
        items(assets){entry->val row=entry.jsonObject
            ElevatedCard(Modifier.fillMaxWidth()){Column(Modifier.padding(12.dp)){
                Text(row.str("name"),style=MaterialTheme.typography.titleMedium)
                Text("Purchase cost: "+accountMoney(row.str("purchaseValue")))
                Text("Recorded owner funding: "+accountMoney(row.str("ownerFunded")))
                Text(if(row.str("fundingStatus")=="CONFIRMED")"Company funding: "+accountMoney(row.str("companyFunded"))else "Funding classification requires confirmation")
                TextButton({assetId=row.str("id");contributionId="";amount="";confirmed=false;reason=""},enabled=editable){Text(if(assetId==row.str("id"))"Selected"else "Select asset")}
            }}
        }
        if(asset!=null){
            item{Text("Selected: "+asset.str("name"));OutlinedTextField(reason,{reason=it},label={Text("Classification / correction reason")},enabled=editable)}
            item{Row{Checkbox(confirmed,{confirmed=it},enabled=editable);Text("Confirm the remaining purchase cost is company funded")}}
            item{Row{
                TextButton({submit(envelope("CONFIRM",buildJsonObject{put("assetId",assetId);put("branchId",asset.str("branchId"));put("expectedPurchaseValue",asset.str("purchaseValue"));put("confirmed",true);put("reason",reason);put("requestKey",java.util.UUID.randomUUID().toString())}))},enabled=editable&&confirmed&&reason.trim().length>=3){Text("Confirm funding")}
                TextButton({submit(envelope("CONFIRM",buildJsonObject{put("assetId",assetId);put("branchId",asset.str("branchId"));put("expectedPurchaseValue",asset.str("purchaseValue"));put("confirmed",false);put("reason",reason);put("requestKey",java.util.UUID.randomUUID().toString())}))},enabled=editable&&reason.trim().length>=3){Text("Clear classification")}
            }}
            item{FundingSourcePicker(contributionId,sources,editable){contributionId=it}}
            item{OutlinedTextField(amount,{amount=it},label={Text("Owner-funded amount")},enabled=editable);com.salespunch360.mobile.ui.DateField("Allocation date",date,{date=it},enabled=editable,modifier=Modifier.fillMaxWidth())}
            item{Button({submit(envelope("ALLOCATE",buildJsonObject{put("branchId",asset.str("branchId"));put("assetId",assetId);put("ownerFinancialAccountId",source!!.str("ownerFinancialAccountId"));put("contributionTransactionId",contributionId);put("amount",amount);put("allocationDate",date);put("expectedPurchaseValue",asset.str("purchaseValue"));put("confirmCompanyRemainder",true);put("requestKey",java.util.UUID.randomUUID().toString())}))},enabled=editable&&confirmed&&source!=null&&amount.toBigDecimalOrNull()?.signum()==1&&date.isNotBlank()){Text("Allocate existing contribution")}}
            items(asset.array("fundings")){entry->val row=entry.jsonObject
                Column{
                    Text(row.str("ownerName")+" · remaining "+accountMoney(row.str("remainingAmount")))
                    TextButton({submit(envelope("CANCEL",buildJsonObject{put("fundingId",row.str("id"));put("reason",reason);put("expectedPurchaseValue",asset.str("purchaseValue"));put("confirmCompanyRemainder",true);put("requestKey",java.util.UUID.randomUUID().toString())}))},enabled=editable&&confirmed&&reason.trim().length>=3){Text("Correct allocation")}
                }
            }
        }
        if (owners.isNotEmpty() && branches.isNotEmpty() && canWrite) {
            item {
                DirectOwnerAssetContributionCard(
                    owners = owners,
                    branches = branches,
                    saving = saving,
                    onSubmit = { payload, onSuccess ->
                        if (saving) return@DirectOwnerAssetContributionCard
                        saving = true
                        error = null
                        scope.launch {
                            try {
                                api.contributeOwnerAsset(payload)
                                onSuccess()
                                data = api.assetFundingOptions(query, search)
                            } catch (e: kotlinx.coroutines.CancellationException) {
                                throw e
                            } catch (e: Exception) {
                                error = (e as? ApiException)?.serverMessage ?: "Asset contribution could not be posted. Retry."
                            } finally {
                                saving = false
                            }
                        }
                    },
                )
            }
        }
        item{Text("Allocation history",style=MaterialTheme.typography.titleMedium)}
        items(data?.array("history").orEmpty()){entry->val row=entry.jsonObject;Text(row.str("assetName")+" · "+row.str("ownerName")+" · "+accountMoney(row.str("amount"))+if(row["cancellation"] is JsonObject)" · corrected"else "")}
    }
}
@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun DirectOwnerAssetContributionCard(
    owners: List<JsonElement>,
    branches: List<JsonElement>,
    saving: Boolean,
    onSubmit: (JsonObject, () -> Unit) -> Unit,
) {
    var expanded by rememberSaveable { mutableStateOf(false) }
    var ownerId by rememberSaveable { mutableStateOf(owners.firstOrNull()?.jsonObject?.str("id").orEmpty()) }
    var branchId by rememberSaveable { mutableStateOf(branches.firstOrNull()?.jsonObject?.str("id").orEmpty()) }
    var name by rememberSaveable { mutableStateOf("") }
    var assetType by rememberSaveable { mutableStateOf("EQUIPMENT") }
    var category by rememberSaveable { mutableStateOf("") }
    var agreedValue by rememberSaveable { mutableStateOf("") }
    var date by rememberSaveable { mutableStateOf(java.time.LocalDate.now().toString()) }
    var description by rememberSaveable { mutableStateOf("") }
    var status by rememberSaveable { mutableStateOf<String?>(null) }
    var requestKey by rememberSaveable { mutableStateOf(java.util.UUID.randomUUID().toString()) }
    var ownerOpen by remember { mutableStateOf(false) }
    var branchOpen by remember { mutableStateOf(false) }
    var typeOpen by remember { mutableStateOf(false) }
    val types = listOf("EQUIPMENT", "VEHICLE", "FURNITURE", "COMPUTER", "TOOL", "OTHER")

    ElevatedCard(Modifier.fillMaxWidth()) {
        Column(Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            TextButton({ expanded = !expanded }, Modifier.fillMaxWidth()) {
                Text(if (expanded) "Hide: Contribute Asset (Non-Cash)" else "Contribute Asset (Non-Cash)")
            }
            if (expanded) {
                Text("Records a direct owner asset contribution without creating a cash or bank entry (DR Fixed Assets / CR Owner Capital).", style = MaterialTheme.typography.bodySmall)
                ExposedDropdownMenuBox(ownerOpen, { if (!saving) ownerOpen = it }) {
                    val selected = owners.firstOrNull { it.jsonObject.str("id") == ownerId }?.jsonObject
                    OutlinedTextField(selected?.str("name").orEmpty(), {}, readOnly = true, label = { Text("Owner / Partner") }, trailingIcon = { ExposedDropdownMenuDefaults.TrailingIcon(expanded = ownerOpen) }, modifier = Modifier.fillMaxWidth().menuAnchor())
                    ExposedDropdownMenu(ownerOpen, { ownerOpen = false }) {
                        owners.forEach { el ->
                            val row = el.jsonObject
                            DropdownMenuItem({ Text(row.str("name")) }, { ownerId = row.str("id"); ownerOpen = false })
                        }
                    }
                }
                ExposedDropdownMenuBox(branchOpen, { if (!saving) branchOpen = it }) {
                    val selected = branches.firstOrNull { it.jsonObject.str("id") == branchId }?.jsonObject
                    OutlinedTextField(selected?.str("name").orEmpty(), {}, readOnly = true, label = { Text("Branch") }, trailingIcon = { ExposedDropdownMenuDefaults.TrailingIcon(expanded = branchOpen) }, modifier = Modifier.fillMaxWidth().menuAnchor())
                    ExposedDropdownMenu(branchOpen, { branchOpen = false }) {
                        branches.forEach { el ->
                            val row = el.jsonObject
                            DropdownMenuItem({ Text(row.str("name")) }, { branchId = row.str("id"); branchOpen = false })
                        }
                    }
                }
                OutlinedTextField(name, { name = it }, label = { Text("Asset Name") }, enabled = !saving, modifier = Modifier.fillMaxWidth())
                ExposedDropdownMenuBox(typeOpen, { if (!saving) typeOpen = it }) {
                    OutlinedTextField(assetType.lowercase().replaceFirstChar { it.uppercase() }, {}, readOnly = true, label = { Text("Asset Type") }, trailingIcon = { ExposedDropdownMenuDefaults.TrailingIcon(expanded = typeOpen) }, modifier = Modifier.fillMaxWidth().menuAnchor())
                    ExposedDropdownMenu(typeOpen, { typeOpen = false }) {
                        types.forEach { t -> DropdownMenuItem({ Text(t.lowercase().replaceFirstChar { it.uppercase() }) }, { assetType = t; typeOpen = false }) }
                    }
                }
                OutlinedTextField(category, { category = it }, label = { Text("Category (optional)") }, enabled = !saving, modifier = Modifier.fillMaxWidth())
                OutlinedTextField(agreedValue, { agreedValue = it }, label = { Text("Agreed Value") }, enabled = !saving, modifier = Modifier.fillMaxWidth())
                com.salespunch360.mobile.ui.DateField("Contribution Date", date, { date = it }, Modifier.fillMaxWidth())
                OutlinedTextField(description, { description = it }, label = { Text("Description (optional)") }, enabled = !saving, modifier = Modifier.fillMaxWidth())
                status?.let { Text(it, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.primary) }
                val valid = ownerId.isNotBlank() && branchId.isNotBlank() && name.trim().isNotEmpty() && agreedValue.toBigDecimalOrNull()?.signum() == 1 && date.isNotBlank()
                Button(
                    onClick = {
                        status = null
                        val payload = buildJsonObject {
                            put("idempotencyKey", requestKey)
                            put("branchId", branchId)
                            put("ownerFinancialAccountId", ownerId)
                            put("name", name.trim())
                            put("assetType", assetType)
                            if (category.isNotBlank()) put("category", category.trim())
                            put("agreedValue", agreedValue.trim())
                            put("contributionDate", date)
                            if (description.isNotBlank()) put("description", description.trim())
                        }
                        onSubmit(payload) {
                            name = ""
                            category = ""
                            agreedValue = ""
                            description = ""
                            requestKey = java.util.UUID.randomUUID().toString()
                            status = "Asset contribution posted."
                        }
                    },
                    enabled = !saving && valid,
                    modifier = Modifier.fillMaxWidth(),
                ) { Text(if (saving) "Posting…" else "Post Asset Contribution") }
            }
        }
    }
}
@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun FundingSourcePicker(value:String,rows:List<JsonElement>,enabled:Boolean,onSelect:(String)->Unit){
 var open by remember{mutableStateOf(false)}
 @Composable fun label(row:JsonObject)=row.str("ownerName")+" · "+row.str("number")+" · "+accountMoney(row.str("amount"))
 ExposedDropdownMenuBox(open,{if(enabled)open=it}){
  val selected=rows.firstOrNull{it.jsonObject.str("id")==value}?.jsonObject
  OutlinedTextField(if(selected!=null)label(selected)else "",{},readOnly=true,label={Text("Posted owner contribution")},trailingIcon={ExposedDropdownMenuDefaults.TrailingIcon(expanded=open)},enabled=enabled,modifier=Modifier.fillMaxWidth().menuAnchor())
  ExposedDropdownMenu(open,{open=false}){rows.forEach{entry->val row=entry.jsonObject;DropdownMenuItem({Text(label(row))},{onSelect(row.str("id"));open=false})}}
 }
}
