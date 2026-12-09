package com.salespunch360.mobile.ui.account.admin

import android.app.Application
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Close
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewModelScope
import androidx.lifecycle.viewmodel.compose.viewModel
import com.salespunch360.mobile.AccountAdministrationViewModel
import com.salespunch360.mobile.data.AccountMasterRecord
import com.salespunch360.mobile.data.ApiClient
import com.salespunch360.mobile.data.SecureSession
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import kotlinx.serialization.json.*

private val RefBlue=Color(0xFFE7F4FF)
private val RefText=Color(0xFF303342)

@Composable private fun RefSection(title:String){Box(Modifier.fillMaxWidth().background(RefBlue).padding(horizontal=16.dp,vertical=9.dp)){Text(title,fontSize=17.sp,fontWeight=FontWeight.Bold,color=Color(0xFF294C5D))}}
@Composable private fun RefSwitchRow(label:String,checked:Boolean,onChange:(Boolean)->Unit){Row(Modifier.fillMaxWidth().heightIn(min=62.dp).padding(horizontal=16.dp),verticalAlignment=Alignment.CenterVertically){Text(label,Modifier.weight(1f),fontSize=16.sp);Text("ⓘ",fontSize=13.sp,color=Color.Gray);Spacer(Modifier.width(8.dp));Switch(checked,onChange)}}
@Composable private fun RefNavRow(label:String,onClick:()->Unit){Row(Modifier.fillMaxWidth().heightIn(min=62.dp).clickable(onClick=onClick).padding(horizontal=16.dp),verticalAlignment=Alignment.CenterVertically){Text(label,Modifier.weight(1f),fontSize=16.sp);Text("›",fontSize=28.sp,color=Color.DarkGray)}}

@Composable fun ReminderLandingView(navigate:(String)->Unit){
 Column(Modifier.fillMaxSize().background(RefBlue).padding(14.dp)){
  Card(Modifier.fillMaxWidth().clickable{navigate("/workspace/account/settings/reminders/payment")},shape=RoundedCornerShape(14.dp)){RefNavRow("Payment Reminders"){navigate("/workspace/account/settings/reminders/payment")}}
  Spacer(Modifier.height(18.dp))
  Card(Modifier.fillMaxWidth(),shape=RoundedCornerShape(14.dp)){
   Column{RefNavRow("Service Reminders"){navigate("/workspace/account/settings/reminders/service")};HorizontalDivider();Text("Benefits of Service Reminders:",Modifier.padding(16.dp),fontSize=14.sp,fontWeight=FontWeight.SemiBold);Row(Modifier.fillMaxWidth().padding(bottom=16.dp),horizontalArrangement=Arrangement.SpaceEvenly){listOf("♧\nRemind your\nparties","♙\nDon't lose\ncustomers","↗\nGrow your\nbusiness").forEach{Text(it,textAlign=androidx.compose.ui.text.style.TextAlign.Center,fontSize=13.sp,lineHeight=18.sp)}};Surface(color=Color(0xFFF1F2F7)){Row(Modifier.fillMaxWidth().padding(14.dp),verticalAlignment=Alignment.CenterVertically){Box(Modifier.size(110.dp,60.dp).background(Color(0xFF263342),RoundedCornerShape(7.dp)),contentAlignment=Alignment.Center){Text("▶",color=Color.White,fontSize=22.sp)};Spacer(Modifier.width(14.dp));Column{Text("How do Service Reminders work?",fontWeight=FontWeight.Bold,fontSize=15.sp);Text("Select items and a service period. Saved sales activate reminders; prepare messages from Attention.",color=Color(0xFFE4203B),fontSize=15.sp)}}}}
  }
 }
}

@Composable fun PaymentReminderView(data:JsonElement,vm:AccountAdministrationViewModel,navigate:(String)->Unit){
 val saved=(data as? JsonObject)?.get("settings")?.jsonObject?.get("transactionDefaults")?.jsonObject?.get("reminderSettings")?.jsonObject?.get("payment")?.jsonObject
 var enabled by remember(saved){mutableStateOf(saved?.get("enabled")?.jsonPrimitive?.booleanOrNull?:false)}
 var days by remember(saved){mutableStateOf(saved?.get("overdueDays")?.jsonPrimitive?.intOrNull?:1)}
 var frequency by remember(saved){mutableStateOf(saved?.get("frequency")?.jsonPrimitive?.content?:"ONCE_DAILY")}
 fun save(){vm.save("reminders",buildJsonObject{putJsonObject("payment"){put("enabled",enabled);put("overdueDays",days);put("frequency",frequency)}})}
 Column(Modifier.fillMaxSize().background(Color.White)){
  RefSwitchRow("Self Payment Reminder",enabled){enabled=it;save()};HorizontalDivider()
  Row(Modifier.fillMaxWidth().heightIn(min=76.dp).padding(horizontal=16.dp),verticalAlignment=Alignment.CenterVertically){Text("Remind me for payment due\nmore than",Modifier.weight(1f),fontSize=16.sp);TextButton({if(days>0){days--;save()}}){Text("−",fontSize=22.sp)};Text(days.toString(),fontSize=17.sp,modifier=Modifier.padding(horizontal=6.dp));TextButton({if(days<365){days++;save()}}){Text("+",fontSize=22.sp)}}
  HorizontalDivider()
  var open by remember{mutableStateOf(false)}
  Box{Row(Modifier.fillMaxWidth().heightIn(min=76.dp).clickable{open=true}.padding(horizontal=16.dp),verticalAlignment=Alignment.CenterVertically){Text("Self Payment\nReminder",Modifier.weight(1f),fontSize=16.sp);Text(when(frequency){"ONCE_DAILY"->"1 Time a day";"THREE_DAILY"->"3 Times a day";"WEEKLY"->"Once a week";else->"2 Times a day"},color=Color.Gray,fontSize=16.sp);Text(" ▾",color=Color.Gray)};DropdownMenu(open,{open=false}){listOf("ONCE_DAILY" to "1 Time a day","TWICE_DAILY" to "2 Times a day","THREE_DAILY" to "3 Times a day","WEEKLY" to "Once a week").forEach{(v,l)->DropdownMenuItem({Text(l)},{frequency=v;open=false;save()})}}}
  RefSection("Payment Reminder For party")
  RefNavRow("Reminder message to party"){navigate("/workspace/account/settings/reminders/payment/message")}
 }
}

@Composable fun PaymentReminderMessageView(data:JsonElement,vm:AccountAdministrationViewModel){
 val saved=(data as? JsonObject)?.get("settings")?.jsonObject?.get("transactionDefaults")?.jsonObject?.get("reminderSettings")?.jsonObject?.get("payment")?.jsonObject
 var message by remember(saved){mutableStateOf(saved?.get("message")?.jsonPrimitive?.content?:"Dear {party}, payment of {amount} is overdue. Please arrange payment at the earliest.")}
 Column(Modifier.fillMaxSize().padding(16.dp)){OutlinedTextField(message,{message=it.take(2000)},label={Text("Reminder message to party")},modifier=Modifier.fillMaxWidth().heightIn(min=180.dp));Spacer(Modifier.height(12.dp));Button({vm.save("reminders",buildJsonObject{putJsonObject("payment"){put("message",message)}})},modifier=Modifier.fillMaxWidth()){Text("Save Reminder Message")}}
}

data class ServiceReminderState(val enabled:Boolean=true,val allowSalePeriodOverride:Boolean=false,val loading:Boolean=false,val items:List<AccountMasterRecord> = emptyList(),val services:List<AccountMasterRecord> = emptyList(),val selected:Set<String> = emptySet(),val error:String?=null,val periodDays:String="60",val message:String="Hi {Party name}, your next service for {Item name} is due on {reminder date}. Please contact us to book an appointment. Regards, {Company name}.",val saving:Boolean=false,val saved:Boolean=false)
class ServiceReminderViewModel(app:Application):AndroidViewModel(app){
 private val api=ApiClient(SecureSession(app));private val _state=MutableStateFlow(ServiceReminderState());val state=_state.asStateFlow()
 init{load()}
 fun load()=viewModelScope.launch{_state.value=_state.value.copy(loading=true,error=null);runCatching{
 val settings=api.accountAdministration("settings");val config=settings.jsonObject["settings"]?.jsonObject?.get("transactionDefaults")?.jsonObject?.get("reminderSettings")?.jsonObject?.get("service")?.jsonObject
 ServiceReminderState(enabled=config?.get("enabled")?.jsonPrimitive?.booleanOrNull?:true,allowSalePeriodOverride=config?.get("allowSalePeriodOverride")?.jsonPrimitive?.booleanOrNull?:false,items=api.accountMasterList("items","","true"),services=api.accountMasterList("services","","true"),selected=config?.get("selectedItemIds")?.jsonArray?.mapNotNull{it.jsonPrimitive.contentOrNull}?.toSet().orEmpty(),periodDays=config?.get("periodDays")?.jsonPrimitive?.content?:"60",message=config?.get("message")?.jsonPrimitive?.content?:_state.value.message)
 }.onSuccess{_state.value=it}.onFailure{_state.value=_state.value.copy(loading=false,error=it.message)}}
 fun enabled(value:Boolean){_state.value=_state.value.copy(enabled=value,saved=false)}
 fun allowOverride(value:Boolean){_state.value=_state.value.copy(allowSalePeriodOverride=value,saved=false)}
 fun period(value:String){_state.value=_state.value.copy(periodDays=value,saved=false)}
 fun message(value:String){_state.value=_state.value.copy(message=value.take(2000),saved=false)}
 fun toggle(id:String){_state.value=_state.value.copy(selected=_state.value.selected.toMutableSet().apply{if(!add(id))remove(id)},saved=false)}
 fun setAll(ids:List<String>,checked:Boolean){_state.value=_state.value.copy(selected=_state.value.selected.toMutableSet().apply{if(checked)addAll(ids)else removeAll(ids.toSet())},saved=false)}
 fun save() {val snapshot=_state.value;val days=snapshot.periodDays.toIntOrNull();if(snapshot.saving)return;if(days==null||days !in 1..3650||snapshot.message.isBlank()){_state.value=snapshot.copy(error="Enter a service period from 1 to 3650 days and a message");return};_state.value=snapshot.copy(saving=true,error=null,saved=false);viewModelScope.launch{runCatching{api.saveAccountAdministration("settings","reminders",buildJsonObject{putJsonObject("service"){put("enabled",snapshot.enabled);put("allowSalePeriodOverride",snapshot.allowSalePeriodOverride);put("periodDays",days);put("message",snapshot.message);putJsonArray("selectedItemIds"){snapshot.selected.forEach{add(it)}}}})}.onSuccess{_state.value=_state.value.copy(saving=false,saved=true)}.onFailure{_state.value=_state.value.copy(saving=false,error=it.message)}}}

}

@OptIn(ExperimentalMaterial3Api::class)
@Composable fun ServiceReminderView(back:()->Unit,vm:ServiceReminderViewModel=viewModel()){
 val s=vm.state.collectAsStateWithLifecycle().value;var preview by remember{mutableStateOf(false)};var tab by remember{mutableStateOf("ALL")};var query by remember{mutableStateOf("")};val rows=(if(tab=="PRODUCT")s.items else if(tab=="SERVICE")s.services else s.items+s.services).filter{it.name.contains(query,true)};val all=rows.isNotEmpty()&&rows.all{it.id in s.selected}
 Column(Modifier.fillMaxSize().background(RefBlue)){
  Row(Modifier.fillMaxWidth().padding(10.dp),horizontalArrangement=Arrangement.spacedBy(8.dp)){listOf("ALL" to "All Items","PRODUCT" to "Products","SERVICE" to "Services").forEach{(v,l)->FilterChip(tab==v,{tab=v},{Text(l)})}}
  OutlinedTextField(query,{query=it},placeholder={Text("Search Items")},modifier=Modifier.fillMaxWidth().padding(horizontal=14.dp),singleLine=true)
  Spacer(Modifier.height(12.dp));Card(Modifier.weight(1f).fillMaxWidth().padding(horizontal=14.dp),shape=RoundedCornerShape(12.dp)){LazyColumn{item{Row(Modifier.fillMaxWidth().heightIn(min=62.dp).padding(horizontal=16.dp),verticalAlignment=Alignment.CenterVertically){Text("Select All",Modifier.weight(1f),fontSize=16.sp);Checkbox(all,{vm.setAll(rows.map{x->x.id},it)},enabled=!s.saving)};HorizontalDivider()};items(rows){x->Row(Modifier.fillMaxWidth().heightIn(min=62.dp).padding(horizontal=16.dp),verticalAlignment=Alignment.CenterVertically){Text(x.name,Modifier.weight(1f),fontSize=16.sp);Checkbox(x.id in s.selected,{vm.toggle(x.id)},enabled=!s.saving)};HorizontalDivider()}}}
  Row(Modifier.fillMaxWidth().padding(horizontal=14.dp),verticalAlignment=Alignment.CenterVertically){Text("Enable Service Reminders",Modifier.weight(1f));Switch(s.enabled,vm::enabled,enabled=!s.saving)}
  Row(Modifier.fillMaxWidth().padding(horizontal=14.dp),verticalAlignment=Alignment.CenterVertically){Text("Edit service period for a party while making a sale",Modifier.weight(1f));Switch(s.allowSalePeriodOverride,vm::allowOverride,enabled=!s.saving)}
  OutlinedTextField(s.periodDays,vm::period,enabled=!s.saving,label={Text("Service Period (No. of Days)")},modifier=Modifier.fillMaxWidth().padding(horizontal=14.dp))
  OutlinedTextField(s.message,vm::message,enabled=!s.saving,label={Text("Reminder Message")},modifier=Modifier.fillMaxWidth().padding(horizontal=14.dp))
  TextButton(onClick={preview=true},modifier=Modifier.fillMaxWidth()){Text("Preview Reminder Message")}
  s.error?.let{Text(it,color=MaterialTheme.colorScheme.error)};if(s.saved)Text("Reminder settings saved. Messages are prepared for manual sending.")
  Button(onClick={vm.save()},enabled=!s.saving&&s.periodDays.toIntOrNull()?.let{it in 1..3650}==true&&s.message.isNotBlank(),colors=ButtonDefaults.buttonColors(containerColor=Color(0xffed103b)),modifier=Modifier.fillMaxWidth().height(62.dp),shape=RoundedCornerShape(0.dp)){Text(if(s.saving)"Saving…" else "Add Reminder",fontSize=17.sp)}
 }
 if(preview)ModalBottomSheet(onDismissRequest={preview=false},sheetState=rememberModalBottomSheetState(skipPartiallyExpanded=true),containerColor=Color.White,dragHandle=null){Column(Modifier.fillMaxWidth().padding(22.dp),verticalArrangement=Arrangement.spacedBy(20.dp)){
  Row(verticalAlignment=Alignment.CenterVertically){Text("Reminder Message",Modifier.weight(1f),fontSize=22.sp);IconButton({preview=false}){Icon(Icons.Default.Close,"Close reminder preview")}}
  Card(shape=RoundedCornerShape(12.dp),colors=CardDefaults.cardColors(containerColor=Color(0xfff3f4fa))){Text(s.message,Modifier.fillMaxWidth().padding(20.dp),color=Color(0xff777b90))}
 }}
}

@Composable fun TaxPreferencesView(data:JsonElement,vm:AccountAdministrationViewModel,navigate:(String)->Unit){
 val settings=(data as? JsonObject)?.get("settings")?.jsonObject
 val stored=settings?.get("transactionDefaults")?.jsonObject?.get("taxPreferences")?.jsonObject
 val fields=listOf("gst" to "GST","hsnSac" to "HSN/SAC Code","additionalCess" to "Additional CESS","reverseCharge" to "Reverse Charge","stateOfSupply" to "State of Supply","ewayBillNumber" to "E-Way Bill No.","compositeScheme" to "Composite Scheme","enableTcs" to "Enable TCS","enableTds" to "Enable TDS")
 var prefs by remember(stored){mutableStateOf(fields.associate{(key,_)->key to (stored?.get(key)?.jsonPrimitive?.booleanOrNull ?: when(key){"hsnSac","stateOfSupply"->true;"gst"->settings?.get("gstRegistrationType")?.jsonPrimitive?.content!="UNREGISTERED";else->false})})}
 var category by remember(stored){mutableStateOf(stored?.get("compositionCategory")?.jsonPrimitive?.contentOrNull?:"")}
 var query by remember{mutableStateOf("")};var info by remember{mutableStateOf<String?>(null)}
 LazyColumn(Modifier.fillMaxSize()){
  item{RefNavRow("Tax List"){navigate("/workspace/account/tax/list")}}
  item{OutlinedTextField(query,{query=it},label={Text("Search tax settings")})}
  items(fields.filter{it.second.contains(query,true)}){(key,label)->Row(verticalAlignment=Alignment.CenterVertically){Column(Modifier.weight(1f)){RefSwitchRow(label,prefs[key]?:false){prefs=prefs+(key to it)}};TextButton(onClick={info=label}){Text("ⓘ")}}}
  if(prefs["compositeScheme"]==true)item{Text("Composition business category");listOf("MANUFACTURING" to "Manufacturing","TRADER_GOODS" to "Trader Goods","RESTAURANT" to "Restaurant").forEach{(value,label)->Row(verticalAlignment=Alignment.CenterVertically){RadioButton(category==value,{category=value});Text(label)}}}
  if(prefs["enableTcs"]==true)item{RefNavRow("Manage TCS rates"){navigate("/workspace/account/tax/list")}}
  item{Button(enabled=prefs["compositeScheme"]!=true||category.isNotBlank(),onClick={vm.save("tax-preferences",buildJsonObject{prefs.forEach{(key,value)->put(key,value)};if(category.isNotBlank())put("compositionCategory",category)})}){Text("Save tax settings")}}
 }
 info?.let{label->AlertDialog(onDismissRequest={info=null},title={Text(label)},text={Text("Controls $label for new entries. Apply the treatment required for your business. Posted transactions and saved tax history remain unchanged.")},confirmButton={TextButton(onClick={info=null}){Text("OK")}})}
}

private val standardGroups=listOf("GST@0%" to "SGST@0%     CGST@0%","GST@0.25%" to "SGST@0.125%     CGST@0.125%","GST@3%" to "SGST@1.5%     CGST@1.5%","GST@5%" to "SGST@2.5%     CGST@2.5%","GST@12%" to "SGST@6%     CGST@6%","GST@18%" to "SGST@9%     CGST@9%","GST@28%" to "SGST@14%     CGST@14%","GST@40%" to "SGST@20%     CGST@20%")
private val standardRates=listOf("CGST@0%" to "0%","Exempt" to "0%","IGST@0%" to "0%","SGST@0%" to "0%","CGST@0.125%" to "0.125%","SGST@0.125%" to "0.125%","IGST@0.25%" to "0.25%","CGST@1.5%" to "1.5%","SGST@1.5%" to "1.5%","CGST@2.5%" to "2.5%","SGST@2.5%" to "2.5%","IGST@3%" to "3%","IGST@5%" to "5%","CGST@6%" to "6%","SGST@6%" to "6%","CGST@9%" to "9%","SGST@9%" to "9%","IGST@12%" to "12%","CGST@14%" to "14%","SGST@14%" to "14%","IGST@18%" to "18%","CGST@20%" to "20%","SGST@20%" to "20%","IGST@28%" to "28%","IGST@40%" to "40%")
@Composable fun TaxListView(data: JsonElement, vm: AccountAdministrationViewModel, saving: Boolean) {
 var saveError by remember { mutableStateOf<String?>(null) }
 var groups by remember{mutableStateOf(false)};var query by remember{mutableStateOf("")};var add by remember{mutableStateOf(false)}
 var name by remember{mutableStateOf("")};var rate by remember{mutableStateOf("")};var cgst by remember{mutableStateOf("")};var sgst by remember{mutableStateOf("")}
 val settings=(data as? JsonObject)?.get("settings")?.jsonObject
 val catalog=settings?.get("transactionDefaults")?.jsonObject?.get("taxCatalog")?.jsonObject
 val custom=(catalog?.get(if(groups)"customGroups" else "customRates") as? JsonArray)?.map{row->val x=row.jsonObject;(x["name"]?.jsonPrimitive?.content?:"") to if(groups)"SGST ${x["sgst"]?.jsonPrimitive?.content}% · CGST ${x["cgst"]?.jsonPrimitive?.content}%" else "${x["rate"]?.jsonPrimitive?.content}%"}.orEmpty()
 val rows=((if(groups)standardGroups else standardRates)+custom).filter{it.first.contains(query,true)}
 Column(Modifier.fillMaxSize()){
  Row{TextButton(onClick={vm.load("tax-list")}){Text("Refresh")};TextButton(enabled = !saving, onClick = { saveError = null; add = true }) { Text("Add or update custom tax") }}
  OutlinedTextField(query,{query=it},label={Text("Search taxes")})
  TabRow(if(groups)1 else 0){Tab(!groups,{groups=false}){Text("TAX RATES",Modifier.padding(18.dp))};Tab(groups,{groups=true}){Text("TAX GROUPS",Modifier.padding(18.dp))}}
  LazyColumn{items(rows){x->Column(Modifier.fillMaxWidth().padding(18.dp)){Text(x.first,fontWeight=FontWeight.SemiBold);Text(x.second)};HorizontalDivider()}}
 }
 if (add) AlertDialog(
     onDismissRequest = { if (!saving) add = false },
     title = { Text("Custom tax ${if (groups) "group" else "rate"}") },
     text = {
         Column {
             Text("An existing custom name replaces that entry. Built-in taxes stay unchanged.")
             saveError?.let { Text(it, color = MaterialTheme.colorScheme.error) }
             OutlinedTextField(name, { name = it }, enabled = !saving, label = { Text("Name") })
             OutlinedTextField(rate, { rate = it }, enabled = !saving, label = { Text("Rate %") })
             if (groups) {
                 OutlinedTextField(cgst, { cgst = it }, enabled = !saving, label = { Text("CGST %") })
                 OutlinedTextField(sgst, { sgst = it }, enabled = !saving, label = { Text("SGST %") })
             }
         }
     },
     confirmButton = {
         TextButton(
             enabled = !saving && name.isNotBlank() && rate.isNotBlank() &&
                 (!groups || (cgst.isNotBlank() && sgst.isNotBlank())),
             onClick = {
                 saveError = null
                 vm.save("tax-catalog", buildJsonObject {
                     put("kind", if (groups) "GROUP" else "RATE")
                     put("name", name)
                     put("rate", rate)
                     if (groups) {
                         put("cgst", cgst)
                         put("sgst", sgst)
                     }
                 }) { error ->
                     saveError = error
                     if (error == null) {
                         add = false
                         name = ""
                         rate = ""
                         cgst = ""
                         sgst = ""
                     }
                 }
             }
         ) { Text(if (saving) "Saving…" else "Save") }
     },
     dismissButton = {
         TextButton(enabled = !saving, onClick = { add = false }) { Text("Cancel") }
     }
 )
}
