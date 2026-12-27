package com.salespunch360.mobile
import com.salespunch360.mobile.ui.mirrorActionFeedback
import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.salespunch360.mobile.account.*
import com.salespunch360.mobile.data.*
import java.io.IOException
import java.util.UUID
import kotlinx.coroutines.*
import kotlinx.coroutines.flow.*
import kotlinx.serialization.json.*
data class ExpenseState(val recurringTemplateId:String?=null,val recurringOpen:Boolean=false,val recurringRows:List<JsonObject> = emptyList(),val loading:Boolean=false,val saving:Boolean=false,val query:String="",val status:String?=null,val type:String?=null,val categoryId:String?=null,val summary:JsonObject?=null,val total:Int=0,val nextOffset:Int?=null,val nextCursor:String?=null,val rows:List<JsonObject> = emptyList(),val options:JsonObject=buildJsonObject{},val detail:JsonObject?=null,val editing:JsonObject?=null,val requestKey:String=UUID.randomUUID().toString(),val error:String?=null,val loadError:String?=null,val message:String?=null,val newCategoryId:String?=null,val categoryOpen:Boolean=false,val downloaded:Pair<String,ByteArray>?=null)
class AccountExpenseViewModel @JvmOverloads constructor(
 app: Application,
 private val api: ApiClient = ApiClient(SecureSession(app)),
) : AndroidViewModel(app) {
 private val _state=MutableStateFlow(ExpenseState());val state:StateFlow<ExpenseState> = _state;init{mirrorActionFeedback(_state,message={it.message},error={it.error})}
 private var loadJob:Job?=null;private var detailJob:Job?=null
 private var contextQuery=""
 init{refresh()}
 fun refresh(){load(false)}
 fun context(query:String){contextQuery=query;_state.value=_state.value.copy(recurringTemplateId=null);load(false)}
 fun recurringBills(id:String,branchId:String){contextQuery="templateId=$id&branchId=$branchId";_state.value=_state.value.copy(recurringTemplateId=id,recurringOpen=false,query="",status=null,type=null,categoryId=null);load(false)}
 fun clearRecurringBills(){contextQuery=contextQuery.split("&").filterNot{it.startsWith("templateId=")}.joinToString("&");_state.value=_state.value.copy(recurringTemplateId=null);load(false)}
 private data class ListScope(
  val context: String,
  val query: String,
  val status: String?,
  val type: String?,
  val categoryId: String?,
 )

 private var displayedScope: ListScope? = null

 private fun load(debounce: Boolean, append: Boolean = false) {
  val snapshot = _state.value
  if (append && (snapshot.loading || snapshot.loadError != null)) return
  loadJob?.cancel()
  val offset = if (append) snapshot.nextOffset ?: return else 0
  val scope = ListScope(contextQuery, snapshot.query, snapshot.status, snapshot.type, snapshot.categoryId)
  val retainRows = displayedScope == scope
  val cursor = if (append) snapshot.nextCursor else null

  _state.update {
   it.copy(
    loading = true,
    loadError = null,
    rows = if (retainRows) snapshot.rows else emptyList(),
    summary = if (retainRows) snapshot.summary else null,
    total = if (retainRows) snapshot.total else 0,
    nextOffset = if (retainRows) snapshot.nextOffset else null,
    nextCursor = if (retainRows) snapshot.nextCursor else null,
   )
  }
  if (!retainRows) displayedScope = null
  loadJob = viewModelScope.launch {
   if (debounce) delay(250)
   try {
    val options = api.expenseOptions()
    val result = api.expensePage(scope.query, scope.status, scope.type, scope.categoryId, offset, scope.context, cursor)
    val rows = result["rows"]!!.jsonArray.map { it.jsonObject }
    val total = result["total"]!!.jsonPrimitive.int
    val nextOffset = result["nextOffset"]?.jsonPrimitive?.intOrNull
    val nextCursor = result["nextCursor"]?.jsonPrimitive?.contentOrNull
    ensureActive()
    displayedScope = scope
    _state.update {
     it.copy(
      loading = false,
      options = options,
      rows = if (append) (snapshot.rows + rows).distinctBy { row -> row.str("id") } else rows,
      summary = result["summary"] as? JsonObject,
      total = total,
      nextOffset = nextOffset,
      nextCursor = nextCursor,
      loadError = null,
     )
    }
   } catch (e: CancellationException) {
    throw e
   } catch (e: Exception) {
    ensureActive()
    val accessDenied = e is ApiException && e.status in setOf(401, 403)
    if (accessDenied) displayedScope = null
    _state.update {
     val loadError = when {
      accessDenied -> "Permission or module settings do not allow access to these expenses."
      it.rows.isNotEmpty() -> "Could not refresh expenses. Showing the last loaded results."
      else -> "Could not load expenses. Try again."
     }
     it.copy(
      loading = false,
      rows = if (accessDenied) emptyList() else it.rows,
      summary = if (accessDenied) null else it.summary,
      options = if (accessDenied) buildJsonObject {} else it.options,
      total = if (accessDenied) 0 else it.total,
      nextOffset = if (accessDenied) null else it.nextOffset,
      nextCursor = if (accessDenied) null else it.nextCursor,
      loadError = loadError,
     )
    }
   }
  }
 }
 fun loadMore(){load(false,true)}
 fun type(v:String?){_state.value=_state.value.copy(type=v);load(false)}
 fun category(v:String?){_state.value=_state.value.copy(categoryId=v);load(false)}
 fun showRecurring(open:Boolean){if(_state.value.saving)return;_state.value=_state.value.copy(recurringOpen=open,error=null);if(open)loadRecurring()}
 private fun loadRecurring()=viewModelScope.launch{_state.value=_state.value.copy(loading=true);try{val rows=api.recurringExpenses().map{it.jsonObject};_state.value=_state.value.copy(loading=false,recurringRows=rows,error=null)}catch(e:Exception){fail(e)}}
 fun recurringAction(id:String,payload:JsonObject)=viewModelScope.launch{if(_state.value.saving)return@launch;_state.value=_state.value.copy(saving=true,error=null);try{val result=api.recurringExpenseAction(id,payload);_state.value=_state.value.copy(saving=false,message="Recurring action confirmed by server.");if(payload.str("action")=="GENERATE"){_state.value=_state.value.copy(recurringOpen=false);open(result.str("id"));refresh()}else loadRecurring()}catch(e:Exception){fail(e)}}
 fun search(v:String){_state.value=_state.value.copy(query=v);load(true)}
 fun filter(v:String?){_state.value=_state.value.copy(status=v);load(false)}
 fun create(){if(_state.value.saving||_state.value.loading)return;val selectedBranch=android.net.Uri.parse("https://local.invalid/?$contextQuery").getQueryParameter("branchId");_state.value=_state.value.copy(editing=buildJsonObject{selectedBranch?.let{put("branchId",it)}},detail=null,requestKey=UUID.randomUUID().toString(),error=null,newCategoryId=null)}
 fun createForType(type:String?){create();if(type!=null&&(_state.value.options["allowedTypes"] as? JsonArray)?.any{it.jsonPrimitive.content==type}==true){val existing=_state.value.editing?:return;_state.value=_state.value.copy(editing=JsonObject(existing+mapOf("type" to JsonPrimitive(type))))}}
 fun edit(x:JsonObject){if(_state.value.saving)return;_state.value=_state.value.copy(editing=x,detail=null,error=null,newCategoryId=null)}
 fun dismiss(){if(_state.value.saving)return;detailJob?.cancel();_state.value=_state.value.copy(editing=null,detail=null,error=null)}
 fun open(id:String){detailJob?.cancel();detailJob=viewModelScope.launch{try{_state.value=_state.value.copy(detail=api.expense(id))}catch(e:CancellationException){throw e}catch(e:Exception){fail(e)}}}
 fun save(payload:JsonObject,saveNew:Boolean=false)=viewModelScope.launch{if(_state.value.saving)return@launch;_state.value=_state.value.copy(saving=true,error=null);try{val id=_state.value.editing?.get("id")?.jsonPrimitive?.contentOrNull;val p=JsonObject(payload.toMutableMap().apply{if(id==null)put("requestKey",JsonPrimitive(_state.value.requestKey))});val x=api.saveExpense(id,p);val kindLabel=if(x.str("type")=="OTHER_INCOME")"Other Income" else "Expense";val statusLabel=x.str("status").ifBlank{"SAVED"}.replace('_',' ');_state.value=_state.value.copy(saving=false,editing=if(saveNew)buildJsonObject{put("branchId",x.str("branchId"))}else null,requestKey=UUID.randomUUID().toString(),newCategoryId=null,message="${x.str("transactionNumber")} ($kindLabel · $statusLabel) saved by the server.");if(!saveNew)open(x.str("id"));refresh()}catch(e:Exception){fail(e)}}
 fun action(id:String,action:String,status:String?=null,reason:String?=null,date:String?=null)=viewModelScope.launch{if(_state.value.saving)return@launch;_state.value=_state.value.copy(saving=true,error=null);try{api.expenseAction(id,buildJsonObject{put("action",action);status?.let{put("status",it)};reason?.let{put("reason",it)};date?.let{put("entryDate",it)}});_state.value=_state.value.copy(saving=false,message="Expense action confirmed by server.");open(id);refresh()}catch(e:Exception){fail(e)}}
 fun payRecurring(id:String,payload:JsonObject)=viewModelScope.launch{
  if(_state.value.saving)return@launch
  _state.value=_state.value.copy(saving=true,error=null)
  try{api.expenseAction(id,JsonObject(payload.toMutableMap().apply{put("action",JsonPrimitive("PAY_RECURRING"))}));_state.value=_state.value.copy(saving=false,message="Recurring payment confirmed by server.");open(id);refresh()}
  catch(e:CancellationException){throw e}catch(e:Exception){fail(e)}
 }
 fun showCategory(v:Boolean){if(!_state.value.saving)_state.value=_state.value.copy(categoryOpen=v,error=null)}
 fun saveCategory(payload:JsonObject)=viewModelScope.launch{if(_state.value.saving)return@launch;_state.value=_state.value.copy(saving=true,error=null);try{val row=api.saveExpenseCategory(null,payload);val options=JsonObject(_state.value.options.toMutableMap().apply{put("categories",JsonArray(_state.value.options.array("categories").filter{it.str("id")!=row.str("id")}+row))});_state.value=_state.value.copy(saving=false,options=options,newCategoryId=row.str("id"),categoryOpen=false,message="Category saved. Entry values retained.")}catch(e:Exception){fail(e)}}
 // Scheduling is an explicit separate action after a saved expense, never launched alongside saving.
 fun recurring(payload:JsonObject)=viewModelScope.launch{if(_state.value.saving)return@launch;_state.value=_state.value.copy(saving=true,error=null);try{api.saveRecurringExpense(payload);_state.value=_state.value.copy(saving=false,detail=null,message="Separate future expense schedule saved by server.")}catch(e:Exception){fail(e)}}
 fun download(id:String,name:String)=viewModelScope.launch{try{_state.value=_state.value.copy(downloaded=name to api.expenseAttachment(id))}catch(e:Exception){fail(e)}}
 fun consumedDownload(){_state.value=_state.value.copy(downloaded=null)}
 fun attach(id:String,name:String,mime:String,bytes:ByteArray)=viewModelScope.launch{if(_state.value.saving)return@launch;_state.value=_state.value.copy(saving=true,error=null);try{api.uploadExpenseAttachment(id,name,mime,bytes);_state.value=_state.value.copy(saving=false,message="Attachment uploaded.");open(id)}catch(e:Exception){fail(e)}}
 private fun fail(e:Exception){val denied=e is ApiException&&e.status==403;_state.value=_state.value.copy(loading=false,saving=false,rows=if(denied)emptyList()else _state.value.rows,options=if(denied)buildJsonObject{}else _state.value.options,total=if(denied)0 else _state.value.total,nextOffset=if(denied)null else _state.value.nextOffset,nextCursor=if(denied)null else _state.value.nextCursor,error=when{e is IOException->"You're offline. No expense change was confirmed; your inputs were kept.";e is ApiException&&e.serverMessage!=null->e.serverMessage;e is ApiException&&e.status==403->"Permission or module settings do not allow this action.";else->"The server rejected the expense action. Check the fields and try again."})}
}
