package com.salespunch360.mobile

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.salespunch360.mobile.data.*
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.launch
import kotlinx.coroutines.Job
import kotlinx.coroutines.CancellationException
import kotlinx.serialization.json.*

data class ReportsState(
 val loading:Boolean=false,
 val exporting:Boolean=false,
 val deletingVisit:Boolean=false,
 val type:String="attendance",
 val report:JsonObject?=null,
 val start:String="",
 val end:String="",
 val employeeId:String?=null,
 val employeeIds:List<String> = emptyList(),
 val options:JsonObject=buildJsonObject{},
 val optionsLoading:Boolean=false,
 val optionsError:String?=null,
 val customerId:String?=null,
 val status:String="ALL",
 val sentiment:String="ALL",
 val page:Int=1,
 val leadFilters:LeadReportFilters=LeadReportFilters(),
 val geofenceFilters:GeofenceReportFilters=GeofenceReportFilters(),
 val export:ByteArray?=null,
 val message:String?=null,
)

class ReportsViewModel @JvmOverloads constructor(app:Application,private val api:ApiClient=ApiClient(SecureSession(app))):AndroidViewModel(app){
 private val _state=MutableStateFlow(ReportsState())
 val state:StateFlow<ReportsState> = _state

 private var reportJob:Job?=null
 private var exportJob:Job?=null
 private var optionsJob:Job?=null
 private var generation=0L
 private var optionsGeneration=0L
 private fun invalidate(){generation++;reportJob?.cancel();exportJob?.cancel();_state.value=_state.value.copy(loading=false,exporting=false,report=null,export=null,message=null,page=1)}
 fun open(type:String){
  invalidate();optionsJob?.cancel();val request=++optionsGeneration
  _state.value=ReportsState(type=type,optionsLoading=true)
  optionsJob=viewModelScope.launch{try{val options=api.reportFilterOptions(type);if(request==optionsGeneration)_state.value=_state.value.copy(options=options,optionsLoading=false)}catch(e:CancellationException){throw e}catch(e:Exception){if(request==optionsGeneration)_state.value=_state.value.copy(optionsLoading=false,optionsError=apiMessage(e,"Report filter options couldn't be loaded."))}}
 }
 fun load(type:String=_state.value.type,page:Int=1):Job {
  if(_state.value.loading)return reportJob?:viewModelScope.launch{}
  val current=_state.value
  if(current.optionsLoading||current.optionsError!=null){_state.value=current.copy(message="Wait for report filter options, or reopen the report to retry.");return viewModelScope.launch{}}
  val dateError=com.salespunch360.mobile.data.reportDateError(type,current.start,current.end)
  if(dateError!=null){_state.value=current.copy(message=dateError);return viewModelScope.launch{}}
  val request=++generation
  exportJob?.cancel()
  _state.value=current.copy(loading=true,type=type,page=page,report=null,export=null,exporting=false,message=null)
  return viewModelScope.launch{
   try{
    val report=api.report(type,current.start.ifBlank{null},current.end.ifBlank{null},current.employeeId,current.customerId,current.status,current.sentiment,page,current.leadFilters,current.geofenceFilters,current.employeeIds)
    if(request==generation)_state.value=_state.value.copy(loading=false,report=report,page=page)
   }catch(e:CancellationException){throw e}catch(e:Exception){if(request==generation)_state.value=_state.value.copy(loading=false,message=apiMessage(e,"Report couldn't be loaded."))}
  }.also{reportJob=it}
 }

 fun deleteOwnVisit(visitId:String,revision:String)=viewModelScope.launch{
  if(_state.value.deletingVisit)return@launch
  val request=generation
  val current=_state.value
  _state.value=_state.value.copy(deletingVisit=true,message=null)
  try{
   api.deleteOwnVisit(visitId,revision)
   if(request==generation&&_state.value.report!=null)load(current.type,current.page).join()
   _state.value=_state.value.copy(deletingVisit=false,message="Check-in deleted. Attendance and travel are unchanged.")
  }catch(e:Exception){
   if(e is kotlinx.coroutines.CancellationException)throw e
   // A lost response may follow a commit. Refresh rather than replaying deletion.
   if(request==generation&&_state.value.report!=null)load(current.type,current.page).join()
   _state.value=_state.value.copy(deletingVisit=false,message=if(e is ApiException&&e.code=="VISIT_LINKED")"This check-in is linked and cannot be deleted." else "Deletion was not confirmed. Review the refreshed check-ins before trying again.")
  }
 }

 fun exportExcel(){
  val current=_state.value
  if(current.exporting||current.loading||current.report==null)return
  val request=generation
  _state.value=current.copy(exporting=true,export=null,message=null)
  exportJob=viewModelScope.launch{try{
   val bytes=api.reportExcel(current.type,current.start.ifBlank{null},current.end.ifBlank{null},current.employeeId,current.customerId,current.status,current.sentiment,current.leadFilters,current.geofenceFilters,current.employeeIds)
   if(request==generation)_state.value=_state.value.copy(exporting=false,export=bytes)
  }catch(e:CancellationException){throw e}catch(e:Exception){if(request==generation)_state.value=_state.value.copy(exporting=false,message=apiMessage(e,"Excel export couldn't be downloaded."))}}
 }

 fun consumeExport(){_state.value=_state.value.copy(export=null)}
 fun setStart(v:String){invalidate();_state.value=_state.value.copy(start=v)}
 fun setEnd(v:String){invalidate();_state.value=_state.value.copy(end=v)}
 fun setEmployee(v:String?){setEmployees(listOfNotNull(v))}
 fun setEmployees(v:List<String>){invalidate();_state.value=_state.value.copy(employeeIds=v,employeeId=v.singleOrNull())}
 fun setCustomer(v:String?){invalidate();_state.value=_state.value.copy(customerId=v)}
 fun setStatus(v:String){invalidate();_state.value=_state.value.copy(status=v)}
 fun setSentiment(v:String){invalidate();_state.value=_state.value.copy(sentiment=v)}
 fun setLeadStage(v:String){invalidate();_state.value=_state.value.copy(leadFilters=_state.value.leadFilters.copy(stage=v))}
 fun setLeadSource(v:String){invalidate();_state.value=_state.value.copy(leadFilters=_state.value.leadFilters.copy(source=v))}
 fun setLeadFollowUp(v:String){invalidate();_state.value=_state.value.copy(leadFilters=_state.value.leadFilters.copy(followUp=v))}
 fun setLeadSearch(v:String){invalidate();_state.value=_state.value.copy(leadFilters=_state.value.leadFilters.copy(q=v))}
 fun setGeofenceAction(v:String){invalidate();_state.value=_state.value.copy(geofenceFilters=_state.value.geofenceFilters.copy(action=v))}
 fun setGeofenceType(v:String){invalidate();_state.value=_state.value.copy(geofenceFilters=_state.value.geofenceFilters.copy(eventType=v))}
 fun setGeofenceSearch(v:String){invalidate();_state.value=_state.value.copy(geofenceFilters=_state.value.geofenceFilters.copy(q=v))}
 fun reset(){
  invalidate()
  _state.value=_state.value.copy(start="",end="",employeeId=null,employeeIds=emptyList(),customerId=null,status="ALL",sentiment="ALL",page=1,leadFilters=LeadReportFilters(),geofenceFilters=GeofenceReportFilters())
  _state.value=_state.value.copy(report=null,loading=false,export=null,message=null)
 }
}
