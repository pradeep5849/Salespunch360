package com.salespunch360.mobile

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.salespunch360.mobile.data.*
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.launch
import kotlinx.serialization.json.*
import java.time.LocalDate
import java.time.ZoneId

data class ReportsState(
 val loading:Boolean=false,
 val exporting:Boolean=false,
 val deletingVisit:Boolean=false,
 val type:String="attendance",
 val report:JsonObject?=null,
 val start:String="",
 val end:String="",
 val employeeId:String?=null,
 val customerId:String?=null,
 val status:String="ALL",
 val sentiment:String="ALL",
 val page:Int=1,
 val leadFilters:LeadReportFilters=LeadReportFilters(),
 val geofenceFilters:GeofenceReportFilters=GeofenceReportFilters(),
 val export:ByteArray?=null,
 val message:String?=null,
)

class ReportsViewModel(app:Application):AndroidViewModel(app){
 private val api=ApiClient(SecureSession(app))
 private val _state=MutableStateFlow(ReportsState())
 val state:StateFlow<ReportsState> = _state

 fun open(type:String){_state.value=ReportsState(type=type)}
 fun load(type:String=_state.value.type,page:Int=1)=viewModelScope.launch{
  val current=_state.value
  if(current.start.isBlank()||(type!="gps"&&current.end.isBlank())){_state.value=current.copy(loading=false,message="Select the report dates first.");return@launch}
  val today=LocalDate.now(ZoneId.of("Asia/Kolkata")).toString()
  val requestStart=if(type=="gps")current.start.ifBlank{today} else current.start
  val requestEnd=if(type=="gps")current.end.ifBlank{requestStart} else current.end
  val base=current.copy(loading=true,type=type,page=page,start=requestStart,end=requestEnd,message=null)
  _state.value=base
  _state.value=try{
   val report=api.report(type,requestStart.ifBlank{null},requestEnd.ifBlank{null},current.employeeId,current.customerId,current.status,current.sentiment,page,current.leadFilters,current.geofenceFilters)
   val filters=report["filters"]?.jsonObject
   base.copy(
    loading=false,
    report=report,
    start=filters?.get("startText")?.jsonPrimitive?.contentOrNull?:requestStart,
    end=filters?.get("endText")?.jsonPrimitive?.contentOrNull?:requestEnd,
    page=page,
   )
  }catch(e:Exception){base.copy(loading=false,message=apiMessage(e,"Report couldn't be loaded."))}
 }

 fun deleteOwnVisit(visitId:String,revision:String)=viewModelScope.launch{
  if(_state.value.deletingVisit)return@launch
  _state.value=_state.value.copy(deletingVisit=true,message=null)
  try{
   api.deleteOwnVisit(visitId,revision)
   load(_state.value.type,_state.value.page).join()
   _state.value=_state.value.copy(deletingVisit=false,message="Check-in deleted. Attendance and travel are unchanged.")
  }catch(e:Exception){
   if(e is kotlinx.coroutines.CancellationException)throw e
   // A lost response may follow a commit. Refresh rather than replaying deletion.
   load(_state.value.type,_state.value.page).join()
   _state.value=_state.value.copy(deletingVisit=false,message=if(e is ApiException&&e.code=="VISIT_LINKED")"This check-in is linked and cannot be deleted." else "Deletion was not confirmed. Review the refreshed check-ins before trying again.")
  }
 }

 fun exportExcel()=viewModelScope.launch{
  val current=_state.value
  if(current.exporting||current.report==null)return@launch
  _state.value=current.copy(exporting=true,export=null,message=null)
  _state.value=try{
   current.copy(exporting=false,export=api.reportExcel(current.type,current.start.ifBlank{null},current.end.ifBlank{null},current.employeeId,current.customerId,current.status,current.sentiment,current.leadFilters,current.geofenceFilters))
  }catch(e:Exception){
   current.copy(exporting=false,message=if(e is ApiException&&e.code=="REPORT_TOO_LARGE")"More than 10,000 rows match. Narrow the filters and try again." else apiMessage(e,"Excel export couldn't be downloaded."))
  }
 }

 fun consumeExport(){_state.value=_state.value.copy(export=null)}
 fun setStart(v:String){_state.value=_state.value.copy(start=v)}
 fun setEnd(v:String){_state.value=_state.value.copy(end=v)}
 fun setEmployee(v:String?){_state.value=_state.value.copy(employeeId=v)}
 fun setCustomer(v:String?){_state.value=_state.value.copy(customerId=v)}
 fun setStatus(v:String){_state.value=_state.value.copy(status=v)}
 fun setSentiment(v:String){_state.value=_state.value.copy(sentiment=v)}
 fun setLeadStage(v:String){_state.value=_state.value.copy(leadFilters=_state.value.leadFilters.copy(stage=v))}
 fun setLeadSource(v:String){_state.value=_state.value.copy(leadFilters=_state.value.leadFilters.copy(source=v))}
 fun setLeadFollowUp(v:String){_state.value=_state.value.copy(leadFilters=_state.value.leadFilters.copy(followUp=v))}
 fun setLeadSearch(v:String){_state.value=_state.value.copy(leadFilters=_state.value.leadFilters.copy(q=v))}
 fun setGeofenceAction(v:String){_state.value=_state.value.copy(geofenceFilters=_state.value.geofenceFilters.copy(action=v))}
 fun setGeofenceType(v:String){_state.value=_state.value.copy(geofenceFilters=_state.value.geofenceFilters.copy(eventType=v))}
 fun setGeofenceSearch(v:String){_state.value=_state.value.copy(geofenceFilters=_state.value.geofenceFilters.copy(q=v))}
 fun reset(){
  _state.value=_state.value.copy(start="",end="",employeeId=null,customerId=null,status="ALL",sentiment="ALL",page=1,leadFilters=LeadReportFilters(),geofenceFilters=GeofenceReportFilters())
  _state.value=_state.value.copy(report=null,loading=false,export=null,message=null)
 }
}
