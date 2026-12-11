package com.salespunch360.mobile

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.salespunch360.mobile.account.AppliedAccountReport
import com.salespunch360.mobile.data.ApiClient
import com.salespunch360.mobile.data.SecureSession
import java.io.IOException
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.launch
import kotlinx.serialization.json.*

data class AccountReportState(
    val loading: Boolean = false,
    val favouriteSaving:Boolean=false,
    val report: String? = null,
    val from: String = "",
    val to: String = "",
    val branchId: String = "",
    val projectId: String = "",
    val ledgerId: String = "",
    val customerId: String = "",
    val vendorId: String = "",
    val productId: String = "",
    val ownerId: String = "",
    val classificationSide:String="",
    val orderType:String="",
    val orderStatus:String="",
    val accountType:String="",
    val loanId:String="",
    val moneyAccountId:String="",
    val categoryId:String="",
    val itemStatus:String="",
    val itemSearch:String="",
    val stockLevel:String="",
    val options: JsonObject = buildJsonObject {},
    val data: JsonObject? = null,
    val appliedFilters: Map<String,String> = emptyMap(),
    val export: Pair<String, ByteArray>? = null,
    val error: String? = null
)

internal fun AccountReportState.withRouteFilters(parameter: (String) -> String?) = copy(
    projectId = parameter("projectId").orEmpty(),
    customerId = parameter("customerId").orEmpty(),
    vendorId = parameter("vendorId").orEmpty(),
    productId = parameter("productId").orEmpty(),
    ledgerId = parameter("ledgerId").orEmpty(),
    ownerId = parameter("ownerId").orEmpty(),
    classificationSide = parameter("classificationSide").orEmpty(),
    orderType = parameter("orderType").orEmpty(),
    orderStatus = parameter("orderStatus").orEmpty(),
    loanId = parameter("loanId").orEmpty(),
    itemSearch = parameter("itemSearch").orEmpty(),
    stockLevel = parameter("stockLevel").orEmpty(),
    moneyAccountId = parameter("moneyAccountId").orEmpty(),
    categoryId = parameter("categoryId").orEmpty(),
    itemStatus = parameter("itemStatus").orEmpty(),
    accountType = parameter("accountType").orEmpty(),
    branchId = parameter("branchId").orEmpty(),
    from = parameter("from") ?: from,
    to = parameter("to") ?: parameter("asOf") ?: to,
)

class AccountReportViewModel @JvmOverloads constructor(app:Application,private val api:ApiClient=ApiClient(SecureSession(app))) : AndroidViewModel(app) {
    private val _state = MutableStateFlow(AccountReportState())
    val state: StateFlow<AccountReportState> = _state
    private var reportJob: Job? = null
    private var exportJob: Job? = null
    private var requestGeneration = 0L
    private var appliedRequest: AppliedAccountReport? = null

    init { options() }

    private fun options() = viewModelScope.launch {
        try {
            _state.value = _state.value.copy(options = api.accountReportOptions())
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            fail(e)
        }
    }

    fun favourite(key:String,selected:Boolean)=viewModelScope.launch{
        if(_state.value.favouriteSaving)return@launch
        _state.value=_state.value.copy(favouriteSaving=true,error=null)
        try{val result=api.setAccountReportFavourite(key,selected);_state.value=_state.value.copy(favouriteSaving=false,options=JsonObject(_state.value.options.toMutableMap().apply{put("favourites",result["favourites"]?:JsonArray(emptyList()))}))}
        catch(error:CancellationException){throw error}
        catch(error:Exception){_state.value=_state.value.copy(favouriteSaving=false);fail(error)}
    }

    fun context(query: String) {
        val route = android.net.Uri.parse("https://internal.invalid/?$query")
        context(route::getQueryParameter)
    }

    internal fun context(parameter: (String) -> String?) {
        invalidate()
        _state.value = _state.value.withRouteFilters(parameter)
    }
    fun choose(report: String?) {
        invalidate()
        _state.value = AccountReportState(report = report,options = _state.value.options)
    }
    private fun invalidate(){
        requestGeneration++
        appliedRequest=null
        reportJob?.cancel();exportJob?.cancel()
        _state.value=_state.value.copy(data=null,appliedFilters=emptyMap(),export=null,loading=false,error=null)
    }
    fun reset(){invalidate();_state.value=AccountReportState(report=_state.value.report,options=_state.value.options)}

    fun dates(from: String, to: String) {
        invalidate()
        _state.value = _state.value.copy(from = from, to = to)
    }

    fun filter(key: String, value: String) {
        invalidate()
        _state.value = when (key) {
            "branch" -> _state.value.copy(branchId = value)
            "project" -> _state.value.copy(projectId = value)
            "ledger" -> _state.value.copy(ledgerId = value)
            "customer" -> _state.value.copy(customerId = value)
            "vendor" -> _state.value.copy(vendorId = value)
            "owner" -> _state.value.copy(ownerId = value)
            "loanId" -> _state.value.copy(loanId=value)
            "moneyAccountId" -> _state.value.copy(moneyAccountId=value)
            "categoryId" -> _state.value.copy(categoryId=value)
            "stockLevel" -> _state.value.copy(stockLevel=value)
            "itemSearch" -> _state.value.copy(itemSearch=value)
            "itemStatus" -> _state.value.copy(itemStatus=value)
            "classificationSide" -> _state.value.copy(classificationSide=value)
            "orderType" -> _state.value.copy(orderType=value,customerId="",vendorId="")
            "orderStatus" -> _state.value.copy(orderStatus=value)
            "accountType" -> _state.value.copy(accountType=value)
            else -> _state.value.copy(productId = value)
        }
    }

    private fun filters(report: String? = _state.value.report) = com.salespunch360.mobile.account.accountReportRequestFilters(
        _state.value.options,report.orEmpty(),mapOf(
            "from" to _state.value.from,"to" to _state.value.to,
            "branchId" to _state.value.branchId,"projectId" to _state.value.projectId,
            "ledgerId" to _state.value.ledgerId,"customerId" to _state.value.customerId,
            "vendorId" to _state.value.vendorId,"ownerId" to _state.value.ownerId,
            "loanId" to _state.value.loanId,"moneyAccountId" to _state.value.moneyAccountId,"categoryId" to _state.value.categoryId,"itemSearch" to _state.value.itemSearch,"itemStatus" to _state.value.itemStatus,"stockLevel" to _state.value.stockLevel,
            "classificationSide" to _state.value.classificationSide,
            "orderType" to _state.value.orderType,"orderStatus" to _state.value.orderStatus,
            "productId" to _state.value.productId,"accountType" to _state.value.accountType
        )
    )

    fun run() {
        val report = _state.value.report ?: return
        if(_state.value.loading)return
        val dateError=com.salespunch360.mobile.data.accountReportDateError(report,_state.value.from,_state.value.to)
        if(dateError!=null){_state.value=_state.value.copy(error=dateError);return}
        invalidate()
        val generation = ++requestGeneration
        val requestFilters = filters(report)
        reportJob = viewModelScope.launch {
            try {
                _state.value = _state.value.copy(loading = true, error = null)
                val data = api.accountReport(report, requestFilters)
                if (generation == requestGeneration && _state.value.report == report) {
                    appliedRequest = AppliedAccountReport(report, requestFilters)
                    _state.value = _state.value.copy(loading = false, data = data, appliedFilters = requestFilters)
                }
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                if (generation == requestGeneration && _state.value.report == report) fail(e)
            }
        }
    }

    fun export(format: String) {
        val report = _state.value.report ?: return
        val shown = appliedRequest?.takeIf { it.report == report && _state.value.data != null } ?: return
        if(exportJob?.isActive==true)return
        val generation = requestGeneration
        val requestFilters = shown.filters
        exportJob = viewModelScope.launch {
            try {
                val bytes = api.accountReportExport(report, format, requestFilters)
                if (generation == requestGeneration && _state.value.report == report) {
                    _state.value = _state.value.copy(export = "$report.$format" to bytes)
                }
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                if (generation == requestGeneration && _state.value.report == report) fail(e)
            }
        }
    }

    fun consumed() { _state.value = _state.value.copy(export = null) }

    private fun fail(e: Exception) {
        _state.value = _state.value.copy(
            loading = false,
            error = if (e is IOException) "Offline. Report was not refreshed." else "Report request rejected by server."
        )
    }
}
