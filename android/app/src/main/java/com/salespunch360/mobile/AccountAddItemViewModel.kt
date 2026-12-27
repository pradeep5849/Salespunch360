package com.salespunch360.mobile
import com.salespunch360.mobile.ui.mirrorActionFeedback
import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.salespunch360.mobile.data.*
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import kotlinx.serialization.json.*

data class AddItemState(
    val photoPending:Boolean=false,
    val createdItemId:String?=null,
    val createdItemKind:String?=null,
    val loading:Boolean=true,
    val saving:Boolean=false,
    val configLoaded:Boolean=false,
    val canManageItemSettings:Boolean=false,
    val hsnCodes:List<String> = emptyList(),
    val productHsnCodes:List<String> = emptyList(),
    val serviceSacCodes:List<String> = emptyList(),
    val warehouses:List<AccountOption> = emptyList(),
    val units:List<AccountOption> = emptyList(),
    val categories:List<AccountOption> = emptyList(),
    val serviceCategories:List<AccountOption> = emptyList(),
    val productFields:List<AccountCustomField> = emptyList(),
    val serviceFields:List<AccountCustomField> = emptyList(),
    val itemSettings:JsonObject=JsonObject(emptyMap()),
    val error:String?=null
)

class AccountAddItemViewModel @JvmOverloads constructor(
    app:Application,
    private val api:ApiClient=ApiClient(SecureSession(app)),
):AndroidViewModel(app){
    private val _state=MutableStateFlow(AddItemState())
    val state=_state.asStateFlow();init{mirrorActionFeedback(_state,error={it.error},saving={it.saving},defaultSuccess="Saved successfully.")}

    private var pendingPhoto:Triple<String,String,Pair<String,ByteArray>>?=null
    fun retryPhoto(done:()->Unit,replacement:Pair<String,ByteArray>?=null)=viewModelScope.launch{
        if(replacement!=null)pendingPhoto=pendingPhoto?.copy(third=replacement)
        val pending=pendingPhoto?:return@launch
        if(_state.value.saving)return@launch
        _state.value=_state.value.copy(saving=true,error=null)
        runCatching{api.uploadItemPhoto(pending.first,pending.second,pending.third.first,pending.third.second)}.onSuccess{pendingPhoto=null;_state.value=_state.value.copy(saving=false,photoPending=false);done()}.onFailure{_state.value=_state.value.copy(saving=false,error="Item saved. Photo upload failed. Retry or continue without photo.")}
    }
    fun beginCreate(){if(!_state.value.saving){pendingPhoto=null;_state.value=_state.value.copy(createdItemId=null,createdItemKind=null,photoPending=false,error=null)}}
    init{load()}

    fun load()=viewModelScope.launch{
        _state.value=_state.value.copy(loading=true,configLoaded=false,error=null)
        runCatching{api.accountMasterOptions("items") to api.accountMasterOptions("services")}.onSuccess{(products,services)->
            val mergedHsn=(products.hsnCodes+services.hsnCodes).distinct().sorted()
            val prodCodes=products.productHsnCodes.ifEmpty{mergedHsn}
            val servCodes=services.serviceSacCodes.ifEmpty{mergedHsn}
            _state.value=_state.value.copy(loading=false,configLoaded=true,canManageItemSettings=products.canManageItemSettings,warehouses=products.warehouses,hsnCodes=mergedHsn,productHsnCodes=prodCodes,serviceSacCodes=servCodes,units=products.units,categories=products.categories,serviceCategories=services.categories,itemSettings=products.itemSettings,error=null,productFields=products.partyCustomFields,serviceFields=services.partyCustomFields)
        }.onFailure{_state.value=_state.value.copy(loading=false,error="Unable to load item options.")}
    }

    fun toggleItemSetting(key:String,value:Boolean)=viewModelScope.launch{
        if(_state.value.saving || !_state.value.canManageItemSettings)return@launch
        _state.value=_state.value.copy(saving=true,error=null)
        runCatching{api.saveQuickItemSetting(key,value)}.onSuccess{
            _state.value=_state.value.copy(saving=false,itemSettings=it)
        }.onFailure{_state.value=_state.value.copy(saving=false,error=(it as? ApiException)?.serverMessage?:"Item setting could not be saved.")}
    }

    fun createUnit(name:String,symbol:String,done:(AccountOption)->Unit)=viewModelScope.launch{
        _state.value=_state.value.copy(saving=true,error=null)
        runCatching{
            api.saveAccountMaster("units",null,buildJsonObject{put("name",name.trim());put("symbol",symbol.trim())})
        }.onSuccess{row->
            val option=AccountOption(row.id,row.name,row.code ?: symbol.trim())
            _state.value=_state.value.copy(saving=false,units=(_state.value.units+option).distinctBy{it.id})
            done(option)
        }.onFailure{_state.value=_state.value.copy(saving=false,error="Unit could not be saved.")}
    }

    fun createCategory(name:String,service:Boolean,done:(AccountOption)->Unit)=viewModelScope.launch{
        _state.value=_state.value.copy(saving=true,error=null)
        runCatching{
            api.saveAccountMaster("categories",null,buildJsonObject{put("name",name.trim());put("scope",if(service)"SERVICE" else "PRODUCT")})
        }.onSuccess{row->
            val option=AccountOption(row.id,row.name)
            _state.value=if(service)_state.value.copy(saving=false,serviceCategories=(_state.value.serviceCategories+option).distinctBy{it.id})else _state.value.copy(saving=false,categories=(_state.value.categories+option).distinctBy{it.id})
            done(option)
        }.onFailure{_state.value=_state.value.copy(saving=false,error="Category could not be saved.")}
    }

    fun save(
        service:Boolean,
        name:String,
        unitId:String?,
        categoryId:String?,
        code:String,
        description:String,
        sellingRate:String,
        cost:String,
        taxRate:String,
        hsnSac:String,
        trackInventory:Boolean,
        lowStockThreshold:String,
        customFields:Map<String,String> = emptyMap(),
        creationRequestKey:String,
        openingQuantity:String="",
        openingWarehouseId:String="",
        openingDate:String="",
        openingPrice:String="0",
        itemLocation:String="",
        pricing:JsonObject?=null,
        photoBytes:ByteArray?=null,
        photoMime:String="image/jpeg",
        secondaryUnitId:String?=null,
        secondaryUnitsPerBase:String="",
        retainCommittedIdentity:Boolean=false,
        done:()->Unit
    )=viewModelScope.launch{
        if(_state.value.saving||_state.value.photoPending||!_state.value.configLoaded)return@launch
        if(retainCommittedIdentity&&!_state.value.createdItemId.isNullOrBlank()){done();return@launch}
        val validationError=com.salespunch360.mobile.account.addItemValidationError(name,code,description,sellingRate,cost,taxRate,hsnSac,if(service)"0"else lowStockThreshold,if(service)""else openingQuantity,openingPrice,openingDate,itemLocation,pricing)
        if(validationError!=null){_state.value=_state.value.copy(error=validationError);return@launch}
        _state.value=_state.value.copy(saving=true,error=null)
        runCatching{
            api.saveAccountMaster(
                if(service)"services" else "items",
                null,
                buildJsonObject{
                    put("name",name.trim())
                    putJsonObject("customFields"){customFields.forEach{put(it.key,it.value)}}
                    put("code",code.trim())
                    unitId?.let{put("unitId",it)}
                    secondaryUnitId?.let{put("secondaryUnitId",it);put("secondaryUnitsPerBase",secondaryUnitsPerBase)}
                    categoryId?.let{put("categoryId",it)}
                    put("description",description)
                    pricing?.let{put("pricing",it)}
                    put("sellingRate",sellingRate.ifBlank{"0"})
                    put("cost",cost.ifBlank{"0"})
                    put("taxRate",taxRate.ifBlank{"0"})
                    put("hsnSacCode",hsnSac)
                    if(!service){
                        put("creationRequestKey",creationRequestKey)
                        if(itemLocation.isNotBlank())put("itemLocation",itemLocation.trim())
                        if(openingQuantity.isNotBlank())putJsonObject("openingStock"){put("warehouseId",openingWarehouseId);put("quantity",openingQuantity);put("unitCost",openingPrice.ifBlank{"0"});put("movementDate",openingDate)}
                        put("barcode",code.trim())
                        put("trackInventory",trackInventory)
                        put("trackingMode","NONE")
                        put("lowStockThreshold",lowStockThreshold.ifBlank{"0"})
                    }
                }
            )
        }.onSuccess{row->
            _state.value=_state.value.copy(createdItemId=row.id,createdItemKind=if(service)"services"else "products")
            if(photoBytes!=null){
                pendingPhoto=Triple(if(service)"services"else "products",row.id,photoMime to photoBytes)
                _state.value=_state.value.copy(saving=false,photoPending=true)
                retryPhoto(done)
            }else{_state.value=_state.value.copy(saving=false);done()}
        }.onFailure{_state.value=_state.value.copy(saving=false,error=(it as? ApiException)?.serverMessage?:"Item could not be saved.")}
    }
}
