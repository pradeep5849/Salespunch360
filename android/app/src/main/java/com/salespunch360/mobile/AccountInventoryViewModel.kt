package com.salespunch360.mobile
import com.salespunch360.mobile.ui.mirrorActionFeedback
import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.salespunch360.mobile.data.*
import java.io.IOException
import kotlinx.coroutines.flow.*
import kotlinx.coroutines.launch
import kotlinx.coroutines.Job
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.currentCoroutineContext
import kotlinx.coroutines.ensureActive
import kotlinx.serialization.json.*

data class InventoryState(
 val requestKey:String=java.util.UUID.randomUUID().toString(),
 val loading:Boolean=true,
 val saving:Boolean=false,
 val mode:String="stock",
 val query:String="",
 val rows:List<JsonObject> = emptyList(),
 val options:JsonObject=buildJsonObject{},
 val itemRecords:List<AccountMasterRecord> = emptyList(),
 val serviceRecords:List<AccountMasterRecord> = emptyList(),
 val categories:List<AccountOption> = emptyList(),
 val editing:String?=null,
 val error:String?=null,
 val message:String?=null
)

class AccountInventoryViewModel @JvmOverloads constructor(
 app: Application,
 private val api: ApiClient = ApiClient(SecureSession(app)),
):AndroidViewModel(app){
 private val _state=MutableStateFlow(InventoryState())
 val state:StateFlow<InventoryState> = _state;init{mirrorActionFeedback(_state,message={it.message},error={it.error})}
 private var loadJob:Job?=null
 private var generation=0L
 private var contextQuery = ""
 init{load()}
 fun context(query: String) {
  if (contextQuery == query) return
  contextQuery = query
  loadJob?.cancel()
  generation++
  _state.value = _state.value.copy(
   loading = true, rows = emptyList(), options = buildJsonObject {},
   itemRecords = emptyList(), serviceRecords = emptyList(), categories = emptyList(), error = null,
  )
 }
 fun show(mode:String){_state.value=_state.value.copy(mode=mode,editing=null);load()}
 fun search(q:String){_state.value=_state.value.copy(query=q)}
 fun create(kind:String){_state.value=_state.value.copy(editing=kind,requestKey=java.util.UUID.randomUUID().toString())}
 fun dismiss(){_state.value=_state.value.copy(editing=null)}
 fun load(){
 loadJob?.cancel();val request=++generation;val mode=_state.value.mode;val query=contextQuery
 loadJob=viewModelScope.launch{
  _state.value=_state.value.copy(loading=true,error=null)
  try{
   val o=api.inventoryOptions()
   currentCoroutineContext().ensureActive()
   val r=when(mode){
    "stock"->api.inventoryStock(contextQuery=query)
    "low-stock"->api.inventoryStock(true,query)
    "batches","serials","prices"->api.inventoryCatalog(mode)
    else->api.inventoryHistory(mode)
   }.map{it.jsonObject}
   currentCoroutineContext().ensureActive()
   if(mode=="stock"||mode=="low-stock")com.salespunch360.mobile.account.productStockTotals(r)
   val items=com.salespunch360.mobile.account.loadMasterPages { offset -> api.accountMasterList("items","", "true",offset=offset) }.distinctBy{it.id}
   val services=com.salespunch360.mobile.account.loadMasterPages { offset -> api.accountMasterList("services","", "true",offset=offset) }.distinctBy{it.id}
   val categoryRecords=com.salespunch360.mobile.account.loadMasterPages { offset -> api.accountMasterList("categories","", "true",offset=offset) }
   val categories=categoryRecords.distinctBy{it.id}.map{AccountOption(it.id,it.name)}
   currentCoroutineContext().ensureActive()
   if(request==generation)_state.value=_state.value.copy(loading=false,options=o,rows=r,itemRecords=items,serviceRecords=services,categories=categories)
  } catch (error: CancellationException) {
   throw error
  } catch (error: Exception) {
   if (request == generation) readFailed(error)
  }
 }}
 fun save(kind:String,payload:JsonObject)=viewModelScope.launch{
  if(_state.value.saving)return@launch
  val submitted=if(kind in setOf("opening","adjustments","transfers")) buildJsonObject{payload.forEach{(key,value)->put(key,value)};put("requestKey",_state.value.requestKey)} else payload
  _state.value=_state.value.copy(saving=true,error=null)
  try{
   api.inventoryMutation(kind,submitted)
   _state.value=_state.value.copy(saving=false,editing=null,message="Inventory movement confirmed by the server.")
   show(kind)
  }catch(e:Exception){fail(e)}
 }
 private fun readFailed(error: Exception) {
  val accessLost = error is ApiException && error.status in listOf(401, 403)
  if (accessLost) {
   _state.value = _state.value.copy(
    rows = emptyList(), options = buildJsonObject {}, itemRecords = emptyList(),
    serviceRecords = emptyList(), categories = emptyList(),
   )
  }
  val message = when {
   accessLost -> "Permission or subscription settings do not allow this inventory view."
   error is IOException -> "Inventory could not be refreshed offline. Reconnect and retry."
   else -> "Inventory could not be loaded. Retry to refresh the catalogue."
  }
  _state.value = _state.value.copy(loading = false, error = message)
 }

 private fun fail(e:Exception){
  _state.value=_state.value.copy(loading=false,saving=false,error=when{
   e is IOException->"You're offline. No inventory change was confirmed."
   e is ApiException&&e.code=="IDEMPOTENCY_CONFLICT"->"This request was already saved with different details. Refresh and review the movement before starting a new one."
   e is ApiException&&e.status==403->"Permission or subscription entitlement does not allow this action."
   else->"The server rejected the inventory action."
  })
 }
}
