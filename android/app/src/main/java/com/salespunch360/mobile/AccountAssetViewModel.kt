package com.salespunch360.mobile
import com.salespunch360.mobile.ui.mirrorActionFeedback

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.salespunch360.mobile.account.*
import com.salespunch360.mobile.data.*
import java.io.IOException
import kotlinx.coroutines.*
import kotlinx.coroutines.flow.*
import kotlinx.serialization.json.*

data class AssetState(val capitalSummary:JsonObject?=null,val capitalLoading:Boolean=false,val capitalError:String?=null,val hasMore:Boolean=false,val loading:Boolean=false,val saving:Boolean=false,val query:String="",val status:String?=null,val rows:List<JsonObject> = emptyList(),val options:JsonObject=buildJsonObject{},val detail:JsonObject?=null,val editing:JsonObject?=null,val error:String?=null,val message:String?=null){
 val optionsNext: Int? get() = options["nextOffset"]?.jsonPrimitive?.intOrNull
 val canCreate: Boolean get() = options.isNotEmpty() && !saving
 val showEmpty: Boolean get() = options.isNotEmpty() && !loading && error == null && rows.isEmpty()
}
class AccountAssetViewModel @JvmOverloads constructor(
 app: Application,
 private val api: ApiClient = ApiClient(SecureSession(app)),
):AndroidViewModel(app){
 private val _state=MutableStateFlow(AssetState())
 val state:StateFlow<AssetState> = _state;init{mirrorActionFeedback(_state,message={it.message},error={it.error})}
 private var loadJob:Job?=null
 private var detailJob:Job?=null
 private var optionsJob:Job?=null
 init{load();loadCapital()}
 fun refresh(){optionsJob?.cancel();_state.value=_state.value.copy(options=buildJsonObject{});load();loadCapital()}
 private fun loadCapital()=viewModelScope.launch{
  _state.value=_state.value.copy(capitalLoading=true,capitalError=null)
  try{val summary=api.ownerCapitalSummary();_state.value=_state.value.copy(capitalLoading=false,capitalSummary=summary)}
  catch(e:CancellationException){throw e}
  catch(e:Exception){_state.value=_state.value.copy(capitalLoading=false,capitalSummary=null,capitalError=if(e is ApiException&&e.status==403)null else "Owner capital could not be loaded. Refresh to retry.")}
 }
 fun load(){loadJob?.cancel();loadJob=viewModelScope.launch{fetch()}}
 private suspend fun fetch(){
  _state.value=_state.value.copy(loading=true,error=null)
  try{
   if (_state.value.options.isEmpty()) {
    val options = api.assetOptions()
    currentCoroutineContext().ensureActive()
    _state.value = _state.value.copy(options = options)
   }
   val page=api.assetsPage(_state.value.query,_state.value.status)
   val rows=page.array("items").map{it.jsonObject}
   currentCoroutineContext().ensureActive()
   _state.value=_state.value.copy(loading=false,rows=rows,hasMore=page["hasMore"]?.jsonPrimitive?.booleanOrNull==true)
  }catch(e:CancellationException){throw e}catch(e:Exception){listFailed(e)}
 }
 fun more(){if(_state.value.loading||!_state.value.hasMore)return;loadJob?.cancel();loadJob=viewModelScope.launch{_state.value=_state.value.copy(loading=true,error=null);try{val page=api.assetsPage(_state.value.query,_state.value.status,_state.value.rows.size);currentCoroutineContext().ensureActive();_state.value=_state.value.copy(loading=false,rows=(_state.value.rows+page.array("items").map{it.jsonObject}).distinctBy{it.str("id")},hasMore=page["hasMore"]?.jsonPrimitive?.booleanOrNull==true)}catch(e:CancellationException){throw e}catch(e:Exception){listFailed(e)}}}
 fun moreOptions() {
  val offset = _state.value.optionsNext ?: return
  if (optionsJob?.isActive == true || _state.value.saving) return
  optionsJob = viewModelScope.launch {
   try {
    val page = api.assetOptionsPage(offset)
    currentCoroutineContext().ensureActive()
    val state = _state.value
    if (state.optionsNext == offset) {
     _state.value = state.copy(options = mergeAssetOptions(state.options, page), error = null)
    }
   } catch (error: CancellationException) {
    throw error
   } catch (error: Exception) {
    if (_state.value.optionsNext == offset) listFailed(error)
   }
  }
 }
 fun search(q:String){_state.value=_state.value.copy(query=q,loading=true);loadJob?.cancel();loadJob=viewModelScope.launch{delay(250);fetch()}}
 fun filter(s:String?){_state.value=_state.value.copy(status=s);load()}
 fun createForBranch(branch:String?){create();if(branch!=null&&_state.value.options.array("branches").any{it.str("id")==branch}){val entry=_state.value.editing?:return;_state.value=_state.value.copy(editing=JsonObject(entry+mapOf("branchId" to JsonPrimitive(branch))))}}
 fun create(){if(!_state.value.canCreate)return;_state.value=_state.value.copy(detail=null,editing=buildJsonObject{put("requestKey",java.util.UUID.randomUUID().toString())},error=null)}
 fun edit(){if(!_state.value.saving)_state.value=_state.value.copy(editing=_state.value.detail?.get("asset")?.jsonObject?.let{asset->JsonObject(asset+mapOf("customValues" to (_state.value.detail?.get("customValues")?:buildJsonObject{})))},error=null)}
 fun close(){if(!_state.value.saving){detailJob?.cancel();_state.value=_state.value.copy(detail=null,editing=null)}}
 fun open(id:String){detailJob?.cancel();_state.value=_state.value.copy(detail=null,editing=null,error=null);detailJob=viewModelScope.launch{try{val detail=api.asset(id);currentCoroutineContext().ensureActive();_state.value=_state.value.copy(detail=detail)}catch(e:CancellationException){throw e}catch(e:Exception){fail(e)}}}
 fun save(p:JsonObject,saveNew:Boolean=false)=viewModelScope.launch{
  if(_state.value.saving)return@launch
  _state.value=_state.value.copy(saving=true,error=null)
  try{
   val id=_state.value.editing?.get("id")?.jsonPrimitive?.contentOrNull
   val payload=if(id==null)JsonObject(p+mapOf("requestKey" to (_state.value.editing?.get("requestKey")?:JsonPrimitive(java.util.UUID.randomUUID().toString()))))else p
   val row=api.saveAsset(id,payload)
   _state.value=_state.value.copy(saving=false,editing=null,detail=null,message="Asset saved.")
   if(saveNew&&id==null)create() else open(row.str("id"))
   load()
  }catch(e:CancellationException){throw e}catch(e:Exception){fail(e)}
 }
 fun action(id:String,p:JsonObject)=viewModelScope.launch{
  if(_state.value.saving)return@launch
  _state.value=_state.value.copy(saving=true,error=null)
  try{api.assetAction(id,p);_state.value=_state.value.copy(saving=false,message="Asset action confirmed.");open(id);load()}catch(e:CancellationException){throw e}catch(e:Exception){fail(e)}
 }
 private fun listFailed(e: Exception) {
  if (e is ApiException && e.status == 403) {
   _state.value = _state.value.copy(options = buildJsonObject {}, rows = emptyList(), hasMore = false)
  }
  fail(e)
 }
 private fun fail(e:Exception){_state.value=_state.value.copy(loading=false,saving=false,error=when{e is IOException->"Offline. Your inputs were kept. Reconnect and retry.";e is ApiException&&e.status==403->"Permission or module settings do not allow this action.";e is ApiException&&e.serverMessage!=null->e.serverMessage;else->"The server rejected the request. Check the asset status and entered details, then retry."})}
}


internal fun mergeAssetOptions(current: JsonObject, page: JsonObject): JsonObject {
 val result = current.toMutableMap()
 for (key in listOf("vendors", "users", "ledgers")) {
  result[key] = JsonArray((current.array(key) + page.array(key)).distinctBy { it.jsonObject.str("id") })
 }
 val bills = linkedMapOf<String, JsonObject>()
 for (purchase in (current.array("purchases") + page.array("purchases")).map { it.jsonObject }) {
  val id = purchase.str("id")
  val lines = (bills[id]?.array("lines").orEmpty() + purchase.array("lines"))
   .distinctBy { it.jsonObject.str("id") }
  bills[id] = JsonObject(purchase + ("lines" to JsonArray(lines)))
 }
 result["purchases"] = JsonArray(bills.values.toList())
 result["nextOffset"] = page["nextOffset"] ?: JsonNull
 return JsonObject(result)
}
