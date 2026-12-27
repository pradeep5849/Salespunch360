package com.salespunch360.mobile
import com.salespunch360.mobile.ui.mirrorActionFeedback

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.salespunch360.mobile.data.*
import java.io.IOException
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.launch
import kotlinx.coroutines.Job
import kotlinx.coroutines.CancellationException
import kotlinx.serialization.json.*

data class ItemManagementState(
    val assignmentKind:String?=null,
    val assignmentQuery:String="",
    val assignmentOffset:Int=0,
    val assignmentItems:List<AccountMasterRecord> = emptyList(),
    val assignmentLoading:Boolean=false,
    val assignmentNext:Int?=null,
    val assignmentError:String?=null,
    val message:String?=null,
    val loading:Boolean=false,
    val saving:Boolean=false,
    val units:List<AccountMasterRecord> = emptyList(),
    val unitConversions:List<JsonObject> = emptyList(),
    val unitMode:Boolean=false,
    val categories:List<AccountMasterRecord> = emptyList(),
    val items:List<AccountMasterRecord> = emptyList(),
    val services:List<AccountMasterRecord> = emptyList(),
    val stock:List<JsonObject> = emptyList(),
    val stockLoaded:Boolean=false,
    val catalogLoaded:Boolean=false,
    val error:String?=null
)

class ItemManagementViewModel @JvmOverloads constructor(
    app: Application,
    private val api: ApiClient = ApiClient(SecureSession(app)),
): AndroidViewModel(app) {
    private val _state=MutableStateFlow(ItemManagementState())
    val state:StateFlow<ItemManagementState> = _state;init{mirrorActionFeedback(_state,message={it.message},error={it.error})}
    private var assignmentJob:Job?=null
    private var assignmentGeneration=0L
    private var loadJob:Job?=null
    private var loadGeneration=0L
    init{refresh()}

    fun refresh(){
        loadJob?.cancel();val generation=++loadGeneration
        _state.value=_state.value.copy(loading=true,error=null,stockLoaded=false,catalogLoaded=false,unitMode=false)
        loadJob=viewModelScope.launch{try{
            val options=api.accountMasterOptions("items")
            val units=if(options.itemSettings["itemUnits"]?.jsonPrimitive?.booleanOrNull!=false)loadAll("units","true")else emptyList()
            val categories=loadAll("categories","true")
            val items=loadAll("items","all")
            val services=loadAll("services","all")
            if(generation!=loadGeneration)return@launch
            _state.value=_state.value.copy(units=units,categories=categories,items=items,services=services,catalogLoaded=true)
            val stock=api.inventoryStock().map{it.jsonObject}
            com.salespunch360.mobile.account.productStockTotals(stock)
            if(generation==loadGeneration)_state.value=_state.value.copy(loading=false,stock=stock,stockLoaded=true,error=null)
        }catch(e:CancellationException){throw e}catch(e:Exception){if(generation==loadGeneration)readFailed(e)}}
    }
    fun refreshUnits(){
        loadJob?.cancel();val generation=++loadGeneration
        _state.value=_state.value.copy(loading=true,error=null,unitMode=true)
        loadJob=viewModelScope.launch{try{
            val options=api.accountMasterOptions("units")
            val units=loadAll("units","true")
            if(generation==loadGeneration)_state.value=_state.value.copy(loading=false,units=units,unitConversions=options.unitConversions,error=null)
        }catch(e:CancellationException){throw e}catch(e:Exception){if(generation==loadGeneration)readFailed(e)}}
    }
    fun loadAssignment(kind:String,q:String,offset:Int){assignmentJob?.cancel();val generation=++assignmentGeneration;_state.value=_state.value.copy(assignmentLoading=true,assignmentError=null,assignmentKind=kind,assignmentQuery=q,assignmentOffset=offset);assignmentJob=viewModelScope.launch{try{val page=api.unitAssignmentOptions(kind,q,offset);val rows=page.items;if(generation==assignmentGeneration)_state.value=_state.value.copy(assignmentItems=rows,assignmentLoading=false,assignmentNext=page.nextOffset)}catch(e:CancellationException){throw e}catch(e:Exception){if(generation==assignmentGeneration)_state.value=_state.value.copy(assignmentLoading=false,assignmentItems=emptyList(),assignmentNext=null,assignmentError=(e as? ApiException)?.serverMessage?:"Items could not be loaded. Reconnect and retry.")}}}
    fun closeAssignment(){assignmentJob?.cancel();assignmentGeneration++;_state.value=_state.value.copy(assignmentKind=null,assignmentItems=emptyList(),assignmentLoading=false,assignmentError=null)}
    fun assignUnits(payload:JsonObject,done:()->Unit)=viewModelScope.launch{if(_state.value.saving)return@launch;_state.value=_state.value.copy(saving=true,assignmentError=null);try{val result=api.assignUnits(payload);val expected=payload["itemIds"]?.jsonArray?.size?:0;require(result["count"]?.jsonPrimitive?.intOrNull==expected){"Assignment could not be confirmed"};_state.value=_state.value.copy(saving=false,message="Assigned unit to $expected items.");refreshUnits();done()}catch(e:CancellationException){throw e}catch(e:Exception){_state.value=_state.value.copy(saving=false,assignmentError=(e as? ApiException)?.serverMessage?:"Assignment could not be saved. Reconnect and retry.")}}

    fun clearError(){_state.value=_state.value.copy(error=null)}

    private suspend fun loadAll(kind:String,active:String):List<AccountMasterRecord>{
        return com.salespunch360.mobile.account.loadMasterPages { offset->api.accountMasterList(kind,"",active,offset=offset) }.distinctBy{it.id}
    }

    fun saveUnit(id:String?,name:String,symbol:String,done:()->Unit)=viewModelScope.launch{
        if(_state.value.saving)return@launch
        if(name.trim().length !in 1..80||symbol.trim().length !in 1..20){_state.value=_state.value.copy(error="Enter a unit name from 1 to 80 characters and short name from 1 to 20 characters.");return@launch}
        _state.value=_state.value.copy(saving=true,error=null)
        runCatching{
            api.saveAccountMaster("units",id,buildJsonObject{put("name",name.trim());put("symbol",symbol.trim())})
        }.onSuccess{_state.value=_state.value.copy(saving=false);refreshUnits();done()}.onFailure{fail(it as Exception)}
    }

    fun saveCategory(name:String,done:()->Unit)=viewModelScope.launch{
        if(_state.value.saving)return@launch
        if(name.trim().isEmpty()||name.trim().length>100){
            _state.value=_state.value.copy(error="Enter a category name from 1 to 100 characters.")
            return@launch
        }
        _state.value=_state.value.copy(saving=true,error=null)
        runCatching{
            api.saveAccountMaster("categories",null,buildJsonObject{put("name",name.trim());put("scope","BOTH")})
        }.onSuccess{_state.value=_state.value.copy(saving=false);refresh();done()}.onFailure{fail(it as Exception)}
    }

    fun setActive(kind:String,ids:List<String>,active:Boolean,done:()->Unit)=viewModelScope.launch{
        if(_state.value.saving)return@launch
        _state.value=_state.value.copy(saving=true,error=null)
        runCatching{api.setAccountItemsActive(kind,ids,active).also{require(it["count"]?.jsonPrimitive?.intOrNull==ids.distinct().size){"Incomplete item update"}}}
            .onSuccess{_state.value=_state.value.copy(saving=false);refresh();done()}
            .onFailure{fail(it as Exception)}
    }

    fun saveConversion(base:String,secondary:String,rate:String,done:()->Unit)=viewModelScope.launch{
        if(_state.value.saving)return@launch
        if(base.isBlank()||secondary.isBlank()||base==secondary||!com.salespunch360.mobile.account.validUnitConversionRate(rate)){_state.value=_state.value.copy(error="Choose different units and a positive rate with at most four decimal places.");return@launch}
        _state.value=_state.value.copy(saving=true,error=null)
        runCatching{api.saveUnitConversion(base,secondary,rate)}
            .onSuccess{_state.value=_state.value.copy(saving=false);refreshUnits();done()}
            .onFailure{fail(it as Exception)}
    }

    private fun readFailed(error: Exception) {
        if (error is ApiException && error.status in listOf(401, 403)) {
            _state.value = _state.value.copy(
                units = emptyList(), unitConversions = emptyList(), categories = emptyList(),
                items = emptyList(), services = emptyList(), stock = emptyList(),
                catalogLoaded = false, stockLoaded = false,
            )
        }
        fail(error)
    }

    private fun fail(e:Exception){
        _state.value=_state.value.copy(loading=false,saving=false,error=when{
            e is IOException->"You're offline. Reconnect and try again."
            e is ApiException&&e.serverMessage!=null->e.serverMessage
            e is ApiException&&e.status==403->"You don't have permission for this item action."
            else->"Unable to complete the item action."
        })
    }
}
