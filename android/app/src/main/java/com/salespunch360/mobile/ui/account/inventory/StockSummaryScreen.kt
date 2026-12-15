package com.salespunch360.mobile.ui.account.inventory

import android.content.ActivityNotFoundException
import android.content.ClipData
import android.content.Intent
import java.io.File
import java.math.RoundingMode
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.MoreVert
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import androidx.core.content.FileProvider
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import com.salespunch360.mobile.AccountStockSummaryViewModel
import com.salespunch360.mobile.account.str
import com.salespunch360.mobile.account.array
import com.salespunch360.mobile.ui.account.accountMoney
import com.salespunch360.mobile.ui.account.LocalAccountDisplayPreferences
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.serialization.json.*

@OptIn(ExperimentalMaterial3Api::class, ExperimentalLayoutApi::class)
@Composable fun StockSummaryScreen(padding:PaddingValues,initialQuery:String="",vm:AccountStockSummaryViewModel=viewModel()){
 val state=vm.state.collectAsStateWithLifecycle().value
 val context=LocalContext.current;val display=LocalAccountDisplayPreferences.current
 var filterSheetOpen by remember{mutableStateOf(false)}
 var moreMenuOpen by remember{mutableStateOf(false)}
 var draftCategory by remember{mutableStateOf("")}
 var draftLevel by remember{mutableStateOf("")}
 var draftStatus by remember{mutableStateOf("")}
 LaunchedEffect(initialQuery){vm.context(initialQuery)}
 LaunchedEffect(state.export){state.export?.let{export->
  try{
   val file=withContext(Dispatchers.IO){File(context.cacheDir,export.first).apply{writeBytes(export.second)}}
   val uri=FileProvider.getUriForFile(context,"${context.packageName}.files",file)
   val mime=if(export.first.endsWith(".pdf"))"application/pdf" else "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
   val baseIntent=Intent(Intent.ACTION_SEND).setType(mime).putExtra(Intent.EXTRA_STREAM,uri).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION).apply{
    clipData=ClipData.newUri(context.contentResolver,"Stock Summary",uri)
   }
   if(state.exportChannel=="whatsapp"){
    val waIntent=Intent(baseIntent).setPackage("com.whatsapp")
    if(waIntent.resolveActivity(context.packageManager)!=null){
     context.startActivity(waIntent)
     vm.consumed("Report handed to WhatsApp. Confirm sending inside WhatsApp.")
    }else{
     context.startActivity(Intent.createChooser(baseIntent,"Share stock summary"))
     vm.consumed("WhatsApp is not installed. Opened the system share sheet instead.")
    }
   }else{
    context.startActivity(Intent.createChooser(baseIntent,"Share stock summary"))
    vm.consumed("Report handed to the sharing app.")
   }
  }catch(e:kotlinx.coroutines.CancellationException){throw e}catch(_:ActivityNotFoundException){vm.shareFailed("No sharing app is available on this device.")}catch(_:Exception){vm.shareFailed()}
 }}
 val rows=state.data?.array("filtered").orEmpty()
 val categories=state.data?.array("rows").orEmpty().map{it.str("category")}.distinct().sorted()
 val metrics=com.salespunch360.mobile.account.stockSummaryMetrics(rows)
 val activeChips=buildList{
  state.filters["category"]?.takeIf{it.isNotBlank()}?.let{add("category" to it)}
  state.filters["level"]?.takeIf{it.isNotBlank()}?.let{add("level" to when(it){"available"->"Available";"low"->"Low stock";"negative"->"Negative";else->it})}
  state.filters["status"]?.takeIf{it.isNotBlank()}?.let{add("status" to when(it){"true"->"Active";"false"->"Inactive";else->it})}
 }
 LazyColumn(Modifier.fillMaxSize().padding(padding),contentPadding=PaddingValues(16.dp),verticalArrangement=Arrangement.spacedBy(12.dp)){
  item{
   Row(Modifier.fillMaxWidth(),verticalAlignment=Alignment.CenterVertically){
    Text("Stock Summary",style=MaterialTheme.typography.headlineSmall,modifier=Modifier.weight(1f))
    Box{
     IconButton(onClick={moreMenuOpen=true},enabled=state.appliedFilters!=null&&!state.loading&&!state.exporting){Icon(Icons.Default.MoreVert,"More stock summary actions")}
     DropdownMenu(expanded=moreMenuOpen,onDismissRequest={moreMenuOpen=false}){
      DropdownMenuItem(text={Text("Share on WhatsApp")},onClick={moreMenuOpen=false;vm.export("pdf","whatsapp")})
      DropdownMenuItem(text={Text("Share PDF")},onClick={moreMenuOpen=false;vm.export("pdf","system")})
      DropdownMenuItem(text={Text("Export Excel (XLSX)")},onClick={moreMenuOpen=false;vm.export("xlsx","system")})
     }
    }
   }
  }
  item{OutlinedTextField(state.filters["q"].orEmpty(),{vm.filter("q",it)},label={Text("Search stock")},modifier=Modifier.fillMaxWidth())}
  item{OutlinedTextField(state.filters["asOf"].orEmpty(),{vm.filter("asOf",it)},label={Text("Stock as-of date (YYYY-MM-DD)")},supportingText={Text("Leave blank for current stock.")},modifier=Modifier.fillMaxWidth())}
  item{
   FlowRow(horizontalArrangement=Arrangement.spacedBy(8.dp),verticalArrangement=Arrangement.spacedBy(8.dp)){
    OutlinedButton(onClick={
     draftCategory=state.filters["category"].orEmpty()
     draftLevel=state.filters["level"].orEmpty()
     draftStatus=state.filters["status"].orEmpty()
     filterSheetOpen=true
    },enabled=!state.loading){Text("Filters")}
    Button(vm::run,enabled=!state.loading){Text("Apply")}
    TextButton(vm::reset,enabled=!state.loading){Text("Reset filters")}
    listOf("pdf","xlsx").forEach{format->TextButton({vm.export(format,"system")},enabled=state.appliedFilters!=null&&!state.loading&&!state.exporting){Text(format.uppercase())}}
   }
  }
  item{
   FlowRow(horizontalArrangement=Arrangement.spacedBy(8.dp),verticalArrangement=Arrangement.spacedBy(8.dp)){
    if(activeChips.isEmpty()){
     AssistChip(onClick={
      draftCategory="";draftLevel="";draftStatus="";filterSheetOpen=true
     },label={Text("All categories · All stock levels · All statuses")})
    }else{
     activeChips.forEach{(key,label)->
      InputChip(selected=true,onClick={vm.clearFilter(key)},label={Text("$label ×")})
     }
    }
   }
  }
  if(state.loading||state.exporting)item{LinearProgressIndicator(Modifier.fillMaxWidth())}
  state.shareMessage?.let{msg->item{Text(msg,modifier=Modifier.semantics{liveRegion=LiveRegionMode.Polite})}}
  state.error?.let{error->item{Text(error,color=MaterialTheme.colorScheme.error,modifier=Modifier.semantics{liveRegion=LiveRegionMode.Polite});TextButton(vm::run){Text("Retry")}}}
  state.appliedFilters?.let{filters->item{Text(if(com.salespunch360.mobile.ui.LocalBranchUiEnabled.current)"Showing ${filters["asOf"]?:"current stock"} · ${state.data?.get("context")?.jsonObject?.str("branchName")?.ifBlank{null}?:"All authorized branches"}" else "Showing ${filters["asOf"]?:"current stock"}",style=MaterialTheme.typography.bodySmall)}}
  if(state.data!=null){
   item{ElevatedCard{Column(Modifier.padding(12.dp)){Text("Number of Items: ${metrics.itemCount}");Text("Low Stock Items: ${metrics.lowStockCount}");Text("Total Stock Value: ${accountMoney(metrics.value)}")}}}
   if(rows.isEmpty())item{Text(if(state.data?.array("rows").isNullOrEmpty())"No inventory items are available in this branch." else "No stock items match these filters.")}
  }
  items(rows,key={it.str("id")}){row->
   val qtyNum=row.str("quantity").toBigDecimalOrNull()
   val level=row.str("level").ifBlank{if(qtyNum!=null&&qtyNum.signum()<0)"negative" else if(row["isLowStock"]?.jsonPrimitive?.booleanOrNull==true)"low" else "available"}
   val (badgeBg,badgeFg,badgeText)=when(level){
    "negative"->Triple(androidx.compose.ui.graphics.Color(0xFFFEF3F2),androidx.compose.ui.graphics.Color(0xFFB42318),"Negative")
    "low"->Triple(androidx.compose.ui.graphics.Color(0xFFFFFAEB),androidx.compose.ui.graphics.Color(0xFFB54708),"Low stock")
    else->Triple(androidx.compose.ui.graphics.Color(0xFFECFDF3),androidx.compose.ui.graphics.Color(0xFF067647),"Available")
   }
   ElevatedCard{
    Column(Modifier.fillMaxWidth().padding(12.dp),verticalArrangement=Arrangement.spacedBy(4.dp)){
     Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.SpaceBetween,verticalAlignment=Alignment.CenterVertically){
      Text(row.str("name"),style=MaterialTheme.typography.titleMedium,modifier=Modifier.weight(1f))
      Surface(shape=androidx.compose.foundation.shape.RoundedCornerShape(10.dp),color=badgeBg){
       Text(badgeText,style=MaterialTheme.typography.labelSmall,color=badgeFg,modifier=Modifier.padding(horizontal=8.dp,vertical=2.dp))
      }
     }
     Text(row.str("category"))
     if(row["active"]?.jsonPrimitive?.booleanOrNull==false)Text("Inactive")
     Text("Stock quantity: ${qtyNum?.setScale(display.decimals,RoundingMode.HALF_UP)?.toPlainString()?:row.str("quantity")}")
     Text("Stock value: ${accountMoney(row.str("value"))}")
    }
   }
  }
 }
 if(filterSheetOpen){
  ModalBottomSheet(onDismissRequest={filterSheetOpen=false}){
   Column(Modifier.fillMaxWidth().padding(20.dp),verticalArrangement=Arrangement.spacedBy(12.dp)){
    Row(Modifier.fillMaxWidth(),verticalAlignment=Alignment.CenterVertically){
     Text("Filter By",style=MaterialTheme.typography.titleLarge,modifier=Modifier.weight(1f))
     TextButton(onClick={filterSheetOpen=false}){Text("Close")}
    }
    StockChoice("Item category",draftCategory,listOf("" to "All categories")+categories.map{it to it},Modifier.fillMaxWidth()){draftCategory=it}
    StockChoice("Stock level",draftLevel,listOf("" to "All stock levels","available" to "Available","low" to "Low stock","negative" to "Negative"),Modifier.fillMaxWidth()){draftLevel=it}
    StockChoice("Item status",draftStatus,listOf("" to "All statuses","true" to "Active","false" to "Inactive"),Modifier.fillMaxWidth()){draftStatus=it}
    Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.spacedBy(12.dp)){
     OutlinedButton(onClick={draftCategory="";draftLevel="";draftStatus=""},modifier=Modifier.weight(1f)){Text("Reset")}
     Button(onClick={filterSheetOpen=false;vm.applySheetFilters(draftCategory,draftLevel,draftStatus)},modifier=Modifier.weight(1f)){Text("Apply filters")}
    }
   }
  }
 }
}
@OptIn(ExperimentalMaterial3Api::class)
@Composable private fun StockChoice(label:String,value:String,options:List<Pair<String,String>>,modifier:Modifier,onSelect:(String)->Unit){
 var open by remember{mutableStateOf(false)}
 ExposedDropdownMenuBox(open,{open=it},modifier){OutlinedTextField(options.firstOrNull{it.first==value}?.second.orEmpty(),{},readOnly=true,label={Text(label)},modifier=Modifier.menuAnchor().fillMaxWidth());ExposedDropdownMenu(open,{open=false}){options.forEach{option->DropdownMenuItem({Text(option.second)},{onSelect(option.first);open=false})}}}
}
