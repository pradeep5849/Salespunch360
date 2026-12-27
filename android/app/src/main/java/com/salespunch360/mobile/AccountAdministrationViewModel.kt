package com.salespunch360.mobile
import com.salespunch360.mobile.ui.mirrorActionFeedback

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.salespunch360.mobile.data.ApiException
import com.salespunch360.mobile.data.ApiClient
import com.salespunch360.mobile.data.SecureSession
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import kotlinx.serialization.json.*

data class AdministrationState(
    val mode: String = "settings",
    val loading: Boolean = false,
    val data: JsonElement = JsonObject(emptyMap()),
    val error: String? = null,
    val message: String? = null,
    val usersQuery:String=""
)

class AccountAdministrationViewModel(app: Application) : AndroidViewModel(app) {
    private val api = ApiClient(SecureSession(app))
    private val _state = MutableStateFlow(AdministrationState())
    val state = _state.asStateFlow();init{mirrorActionFeedback(_state,message={it.message},error={it.error})}

    private var contextQuery=""
    private var notificationOffset=0
    private var usersPage=1
    private var usersSearchJob:kotlinx.coroutines.Job?=null
    fun searchUsers(query:String){
        usersPage=1;loadJob?.cancel();++loadGeneration;usersSearchJob?.cancel()
        _state.value=_state.value.copy(usersQuery=query.take(100),loading=true,error=null)
        usersSearchJob=viewModelScope.launch{kotlinx.coroutines.delay(300);load("users")}
    }
    fun usersPage(page:Int){usersSearchJob?.cancel();usersPage=page.coerceAtLeast(1);load("users")}
    private var loadGeneration=0L
    private var loadJob:kotlinx.coroutines.Job?=null
    fun notificationsPage(offset:Int){notificationOffset=offset.coerceAtLeast(0);load("notifications")}
    fun load(mode: String,query:String?=null) {
        if(mode!="users")usersSearchJob?.cancel()
        if(mode=="users"&&query!=null&&query!=contextQuery){val uri=android.net.Uri.parse("https://directory.invalid/?$query");usersPage=(uri.getQueryParameter("page")?.toIntOrNull()?:1).coerceAtLeast(1);_state.value=_state.value.copy(usersQuery=(uri.getQueryParameter("q")?:"").take(100))}
        if(query!=null&&query!=contextQuery){contextQuery=query;notificationOffset=0;_state.value=_state.value.copy(data=JsonObject(emptyMap()))}
        loadJob?.cancel()
        val generation=++loadGeneration
        val selectedQuery=contextQuery
        val userQuery=_state.value.usersQuery
        val userPage=usersPage
        val offset=notificationOffset
        _state.value = _state.value.copy(mode = mode, loading = true, error = null)
        loadJob=viewModelScope.launch {
            runCatching {
                when (mode) {
                    "users" -> api.accountUsers(userQuery,userPage)
                    "settings", "backup-settings", "transaction-defaults", "business-currency", "general", "party-settings", "party-additional-fields", "transaction-sms", "transaction-settings", "custom-fields", "modules", "print-templates", "item-settings", "reminders", "payment-reminders", "payment-reminder-message", "service-reminders", "tax-settings", "tax-list" -> api.accountAdministration("settings")
                    "notifications" -> api.accountAdministration("notifications",listOf(com.salespunch360.mobile.account.moneyContextQuery(selectedQuery),"offset=$offset").filter{it.isNotBlank()}.joinToString("&"))
                    "tax-reports" -> api.accountTax(
                        mapOf(
                            "from" to java.time.LocalDate.now().withDayOfYear(1).toString(),
                            "to" to java.time.LocalDate.now().toString()
                        )
                    )
                    else -> api.accountUtility(mode)
                }
            }.onSuccess {
                if(generation==loadGeneration)_state.value = _state.value.copy(loading = false, data = it)
            }.onFailure {
                if(it is kotlinx.coroutines.CancellationException)throw it
                if(generation==loadGeneration)_state.value = _state.value.copy(loading = false, data=if(it is ApiException&&(it.status==401||it.status==403))JsonObject(emptyMap())else _state.value.data, error = (it as? ApiException)?.serverMessage ?: it.message ?: "Unable to load")
            }
        }
    }

    fun completeServiceReminder(lineId:String){
        if(_state.value.loading)return
        _state.value=_state.value.copy(loading=true,error=null)
        viewModelScope.launch{runCatching{api.saveAccountAdministration("notifications","complete-service",buildJsonObject{put("lineId",lineId);com.salespunch360.mobile.account.moneyContextQuery(contextQuery).split('&').filter{it.contains('=')}.forEach{part->put(part.substringBefore('='),part.substringAfter('='))}})}.onSuccess{load("notifications")}.onFailure{_state.value=_state.value.copy(loading=false,error=(it as? ApiException)?.serverMessage?:"Unable to complete service reminder")}}
    }

    fun saveUser(payload: JsonObject) {
        if (_state.value.loading) return
        _state.value = _state.value.copy(loading = true, error = null, message = null)
        viewModelScope.launch {
            runCatching { api.saveAccountUser(payload.containsKey("userId"), payload) }
                .onSuccess { _state.value = _state.value.copy(loading = false, message = "Employee saved successfully"); load("users") }
                .onFailure { _state.value = _state.value.copy(loading = false, error = it.message ?: "Employee could not be saved") }
        }
    }

    // Administration settings can use either object or array JSON payloads.
    fun save(section: String, payload: JsonElement, onResult: ((String?) -> Unit)? = null) {
        if (_state.value.loading) return
        _state.value = _state.value.copy(loading = true, error = null, message = null)
        viewModelScope.launch {
            runCatching {
                if (section == "tax-settings") api.saveAccountTax(payload.jsonObject)
                else api.saveAccountAdministration("settings", section, payload)
            }.onSuccess {
                _state.value = _state.value.copy(message = "Saved on server")
                onResult?.invoke(null)
                load(_state.value.mode)
            }.onFailure {
                if (it is kotlinx.coroutines.CancellationException) throw it
                val error = (it as? ApiException)?.serverMessage ?: "Settings could not be saved. Check the details and try again."
                _state.value = _state.value.copy(loading = false, error = if (onResult == null) error else null)
                onResult?.invoke(error)
            }
        }
    }

    fun consumeFeedback(){_state.value=_state.value.copy(error=null,message=null)}

    fun uploadSignature(name: String, mime: String, bytes: ByteArray) {
        viewModelScope.launch {
            runCatching { api.uploadAccountSignature(name, mime, bytes) }
                .onSuccess { _state.value = _state.value.copy(message = "Signature replaced", error = null) }
                .onFailure { _state.value = _state.value.copy(error = it.message) }
        }
    }

    fun fileError(message: String) {
        _state.value = _state.value.copy(error = message, message = null)
    }

    fun removeSignature() {
        viewModelScope.launch {
            runCatching { api.removeAccountSignature() }
                .onSuccess { _state.value = _state.value.copy(message = "Signature removed") }
                .onFailure { _state.value = _state.value.copy(error = it.message) }
        }
    }
}
