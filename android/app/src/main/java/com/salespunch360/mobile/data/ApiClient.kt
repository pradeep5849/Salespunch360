package com.salespunch360.mobile.data
import kotlinx.serialization.json.JsonObject

import com.salespunch360.mobile.BuildConfig
import java.util.concurrent.TimeUnit
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.buildJsonArray
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import kotlinx.serialization.json.putJsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.contentOrNull
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.Request
import okhttp3.OkHttpClient
import okhttp3.MultipartBody
import com.salespunch360.mobile.account.SaleCreationAttachment
import com.salespunch360.mobile.account.validSaleCreationAttachments
import okhttp3.RequestBody.Companion.toRequestBody
import java.io.IOException

internal fun invalidateOnUnauthorized(status:Int,invalidate:()->Unit){if(status==401)invalidate()}
class ApiClient(private val session:SecureSession,private val pinnedToken:String?=null){
 companion object {
  @Volatile internal var testInterceptor:okhttp3.Interceptor?=null
  private val sharedHttp=OkHttpClient.Builder().addInterceptor{chain->testInterceptor?.intercept(chain)?:chain.proceed(chain.request())}.connectTimeout(15,TimeUnit.SECONDS).readTimeout(20,TimeUnit.SECONDS).writeTimeout(20,TimeUnit.SECONDS).retryOnConnectionFailure(true).build()
 }
 private val json=Json{ignoreUnknownKeys=true;encodeDefaults=true;isLenient=true};private val http=sharedHttp;private val media="application/json".toMediaType()
 private suspend fun call(path:String,method:String="GET",body:String?=null,auth:Boolean=true)=withContext(Dispatchers.IO){val requestToken=if(auth)(pinnedToken?:session.token()) else null;val builder=Request.Builder().url(BuildConfig.API_BASE_URL+path).header("Accept","application/json");requestToken?.let{builder.header("Authorization","Bearer $it")};when(method){"POST"->builder.post((body?:"{}").toRequestBody(media));"PATCH"->builder.patch((body?:"{}").toRequestBody(media));"DELETE"->builder.delete();"PUT"->builder.put((body?:"{}").toRequestBody(media))};http.newCall(builder.build()).awaitResponse().use{val response=it.body?.string()?:"{}";if(!it.isSuccessful){val code=runCatching{json.parseToJsonElement(response).jsonObject["error"]?.jsonPrimitive?.content}.getOrNull();if(auth){if(it.code==401)session.invalidateIfCurrent(requestToken);if(it.code==403&&code=="FORBIDDEN"&&session.token()==requestToken)session.authorizationChanged()};val distance=runCatching{json.parseToJsonElement(response).jsonObject["distanceMeters"]?.jsonPrimitive?.content?.toDouble()}.getOrNull();throw ApiException(it.code,code,distance,if(it.code in listOf(400,409))runCatching{json.parseToJsonElement(response).jsonObject["message"]?.jsonPrimitive?.contentOrNull?.take(300)}.getOrNull() else null)};response}}
 private fun decodeBootstrap(raw:String,path:String=""):Bootstrap{val root=json.parseToJsonElement(raw).jsonObject;val payload=if(path.isEmpty())root else root[path]!!.jsonObject;return json.decodeFromJsonElement(Bootstrap.serializer(),payload)}
 private fun enc(value:String)=java.net.URLEncoder.encode(value,"UTF-8")
 private suspend fun download(path:String,verifyBackup:Boolean=false)=withContext(Dispatchers.IO){
  val token=session.token()
  val request=Request.Builder().url(BuildConfig.API_BASE_URL+path).apply{token?.let{header("Authorization","Bearer $it")}}.build()
  http.newCall(request).awaitResponse().use{
   if(!it.isSuccessful){if(it.code==401)session.invalidateIfCurrent(token);throw ApiException(it.code,"DOWNLOAD_FAILED")}
   val bytes=it.body?.bytes()?:throw IOException("Empty download")
   if(verifyBackup){if(it.header("Content-Type")?.startsWith("application/json")!=true)throw IOException("The server did not return a backup file.");verifyBackupIntegrity(bytes,it.header("x-content-sha256"))}
   bytes
  }
 }
 suspend fun login(identifier:String,password:String):Bootstrap{val raw=call("api/v1/mobile/auth/login","POST",json.encodeToString(LoginRequest(identifier,password)),false);val root=json.parseToJsonElement(raw).jsonObject;val bootstrap=decodeBootstrap(raw,"bootstrap");session.save(root["accessToken"]!!.jsonPrimitive.content,bootstrap.user.id);return bootstrap}
 suspend fun bootstrap()=decodeBootstrap(call("api/v1/mobile/bootstrap"))
 suspend fun accountBootstrap(branchId:String?=null,companyWide:Boolean=false):AccountBootstrap{val query=when{companyWide->"?scope=all";branchId!=null->"?branchId=${enc(branchId)}";else->""};return json.decodeFromString(call("api/v1/mobile/account/bootstrap$query"))}
 suspend fun accountDashboard(branchId:String?=null,companyWide:Boolean=false):AccountDashboard{val query=when{companyWide->"?scope=all";branchId!=null->"?branchId=${enc(branchId)}";else->""};return json.decodeFromString(call("api/v1/mobile/account/dashboard$query"))}
 suspend fun accountHome(q:String="",types:Set<String> = emptySet(),branchId:String?=null,companyWide:Boolean=false):AccountHome{val query=buildList{add("homeVersion=2");if(companyWide)add("scope=all") else branchId?.let{add("branchId=${enc(it)}")};if(q.isNotBlank())add("q=${enc(q)}");types.forEach{add("type=${enc(it)}")}}.joinToString("&",prefix="?").takeIf{it!="?"}.orEmpty();return json.decodeFromString(call("api/v1/mobile/account/home$query"))}
 suspend fun accountDocumentPdf(type:String,id:String,theme:String="",color:String="")=download("api/v1/mobile/account/print/${enc(type)}/${enc(id)}"+listOfNotNull(theme.takeIf{it.isNotBlank()}?.let{"theme=${enc(it)}"},color.takeIf{it.isNotBlank()}?.let{"color=${enc(it)}"}).joinToString("&").let{if(it.isBlank())""else"?$it"})
 suspend fun accountMasterList(kind:String,q:String="",active:String="true",branchId:String?=null,offset:Int=0):List<AccountMasterRecord>{val query=buildList{if(q.isNotBlank())add("q=${enc(q)}");add("active=${enc(active)}");add("offset=$offset");branchId?.let{add("branchId=${enc(it)}")}}.joinToString("&",prefix="?");return json.decodeFromString(call("api/v1/mobile/account/master-data/${enc(kind)}$query"))}
 suspend fun accountMasterOptions(kind:String="customers"):AccountMasterOptions=json.decodeFromString(call("api/v1/mobile/account/master-data/${enc(kind)}?view=options"))
 suspend fun setAccountItemsActive(kind:String,ids:List<String>,active:Boolean)=json.parseToJsonElement(call("api/v1/mobile/account/item-management","POST",buildJsonObject{put("action","SET_ACTIVE");put("kind",kind);put("isActive",active);putJsonArray("ids"){ids.forEach{add(kotlinx.serialization.json.JsonPrimitive(it))}}}.toString())).jsonObject
 suspend fun unitAssignmentOptions(kind:String,q:String,offset:Int):UnitAssignmentPage=json.decodeFromString(call("api/v1/mobile/account/unit-assignment?kind=${enc(kind)}&q=${enc(q)}&offset=$offset"))
 suspend fun assignUnits(payload:JsonObject)=json.parseToJsonElement(call("api/v1/mobile/account/unit-assignment","POST",payload.toString())).jsonObject
 suspend fun saveUnitConversion(baseUnitId:String,secondaryUnitId:String,rate:String)=json.parseToJsonElement(call("api/v1/mobile/account/item-management","POST",buildJsonObject{put("action","UNIT_CONVERSION");put("baseUnitId",baseUnitId);put("secondaryUnitId",secondaryUnitId);put("rate",rate)}.toString())).jsonObject
 suspend fun accountMasterDetail(kind:String,id:String):AccountPartyDetail=json.decodeFromString(call("api/v1/mobile/account/master-data/${enc(kind)}/${enc(id)}"))
 suspend fun saveAccountMaster(kind:String,id:String?,payload:kotlinx.serialization.json.JsonObject):AccountMasterRecord{val request=accountMasterWriteRequest(kind,id);val raw=call(request.path,request.method,payload.toString());return runCatching{json.decodeFromString<AccountMasterRecord>(raw)}.getOrElse{json.decodeFromString<AccountPartyDetail>(raw).record}}
 suspend fun accountSalesOptions()=json.parseToJsonElement(call("api/v1/mobile/account/transactions/options")).jsonObject
 suspend fun updateOwnerIdentity(id:String,payload:kotlinx.serialization.json.JsonObject)=json.parseToJsonElement(call("api/v1/mobile/account/money/owner-setup/${enc(id)}","PATCH",payload.toString())).jsonObject
 suspend fun saveQuickItemSetting(key:String,value:Boolean)=json.parseToJsonElement(call("api/v1/mobile/account/settings/item-settings-quick","POST",buildJsonObject{put("key",key);put("value",value)}.toString())).jsonObject
 suspend fun saveSalesInvoicePrefix(branchId:String,prefix:String)=json.parseToJsonElement(call("api/v1/mobile/account/settings/sales-invoice-prefix","POST",buildJsonObject{put("branchId",branchId);put("prefix",prefix)}.toString())).jsonObject
 suspend fun saveShareAsPreference(shareAs:String)=json.parseToJsonElement(call("api/v1/mobile/account/settings/share-as","POST",buildJsonObject{put("shareAs",shareAs)}.toString())).jsonObject
 suspend fun accountSettlement(id:String,duplicate:Boolean=false)=json.parseToJsonElement(call("api/v1/mobile/account/settlements/${enc(id)}"+if(duplicate)"?duplicate=1"else "")).jsonObject
 suspend fun accountSalesPage(type:String?=null,q:String="",cursor:String?=null)=json.parseToJsonElement(call("api/v1/mobile/account/transactions?page=1"+listOfNotNull(type?.let{"type=${enc(it)}"},q.takeIf{it.isNotBlank()}?.let{"q=${enc(it)}"},cursor?.let{"cursor=${enc(it)}"}).joinToString("&",prefix="&"))).jsonObject
 suspend fun purchasesPage(type:String?=null,q:String="",cursor:String?=null)=json.parseToJsonElement(call("api/v1/mobile/account/purchases?page=1"+listOfNotNull(type?.let{"type=${enc(it)}"},q.takeIf{it.isNotBlank()}?.let{"q=${enc(it)}"},cursor?.let{"cursor=${enc(it)}"}).joinToString("&",prefix="&"))).jsonObject
 suspend fun accountSalesDocuments(type:String?=null,q:String="")=json.parseToJsonElement(call("api/v1/mobile/account/transactions"+buildList{type?.let{add("type=${enc(it)}")};if(q.isNotBlank())add("q=${enc(q)}")}.joinToString("&",prefix="?").takeIf{it!="?"}.orEmpty())).jsonArray
 suspend fun salePriceProposals(id:String)=json.parseToJsonElement(call("api/v1/mobile/account/transactions/${enc(id)}/sale-price")).jsonArray
 suspend fun confirmSalePrice(id:String,payload:kotlinx.serialization.json.JsonObject)=json.parseToJsonElement(call("api/v1/mobile/account/transactions/${enc(id)}/sale-price","POST",payload.toString())).jsonObject
 suspend fun accountSalesDocument(id:String)=json.parseToJsonElement(call("api/v1/mobile/account/transactions/${enc(id)}")).jsonObject
 suspend fun createAccountSalesDocument(payload:kotlinx.serialization.json.JsonObject)=json.parseToJsonElement(call("api/v1/mobile/account/transactions","POST",payload.toString())).jsonObject
 suspend fun accountOrderPurchasePreparation(id:String)=json.parseToJsonElement(call("api/v1/mobile/account/orders/${enc(id)}/preparation?targetType=PURCHASE_BILL")).jsonObject
 suspend fun confirmAccountPurchaseOrder(id:String)=call("api/v1/mobile/account/purchases/${enc(id)}/confirm","POST")
 suspend fun accountOrderSalePreparation(id:String)=json.parseToJsonElement(call("api/v1/mobile/account/orders/${enc(id)}/preparation")).jsonObject
 suspend fun accountOrderState(id:String)=json.parseToJsonElement(call("api/v1/mobile/account/orders/${enc(id)}")).jsonObject
 suspend fun closeAccountOrder(id:String,reason:String)=json.parseToJsonElement(call("api/v1/mobile/account/orders/${enc(id)}","POST",buildJsonObject{put("reason",reason)}.toString())).jsonObject
 suspend fun confirmAccountSalesOrder(id:String)=call("api/v1/mobile/account/transactions/${enc(id)}/confirm","POST")
 suspend fun postAccountSalesDocument(id:String)=call("api/v1/mobile/account/transactions/${enc(id)}/post","POST")
 suspend fun createCustomerReceipt(payload:kotlinx.serialization.json.JsonObject)=json.parseToJsonElement(call("api/v1/mobile/account/receipts","POST",payload.toString())).jsonObject
 suspend fun receiptEntryReview(branchId:String,customerId:String="")=json.parseToJsonElement(call("api/v1/mobile/account/receipts/review?branchId=${enc(branchId)}"+(if(customerId.isNotBlank())"&customerId=${enc(customerId)}"else""))).jsonObject
 suspend fun customerReceiptContext()=json.parseToJsonElement(call("api/v1/mobile/account/receipts")).jsonObject
 suspend fun projectMaterialContext(sourcePage:Int=1,historyPage:Int=1,projectId:String="",productId:String="")=json.parseToJsonElement(call("api/v1/mobile/account/project-material?sourcePage=$sourcePage&historyPage=$historyPage"+(if(projectId.isBlank())"" else "&projectId=${android.net.Uri.encode(projectId)}")+(if(productId.isBlank())"" else "&productId=${android.net.Uri.encode(productId)}"))).jsonObject
 suspend fun postProjectMaterial(action:String,payload:kotlinx.serialization.json.JsonObject)=json.parseToJsonElement(call("api/v1/mobile/account/project-material","POST",buildJsonObject{put("action",action);put("payload",payload)}.toString())).jsonObject
 suspend fun quotationPartyBalance(partyId:String,branchId:String)=json.parseToJsonElement(call("api/v1/mobile/account/quotations/party-balance?partyId=${enc(partyId)}&branchId=${enc(branchId)}")).jsonObject
 suspend fun quotationOptions()=json.parseToJsonElement(call("api/v1/mobile/account/quotations/options")).jsonObject
 suspend fun quotations(q:String="",status:String?=null)=json.parseToJsonElement(call("api/v1/mobile/account/quotations"+buildList{if(q.isNotBlank())add("q=${enc(q)}");status?.let{add("status=${enc(it)}")}}.joinToString("&",prefix="?").takeIf{it!="?"}.orEmpty())).jsonArray
 suspend fun quotationConversionPreview(id:String,revisionId:String,targetType:String)=json.parseToJsonElement(call("api/v1/mobile/account/quotations/${enc(id)}/conversion-preview?revisionId=${enc(revisionId)}&targetType=${enc(targetType)}")).jsonObject
 suspend fun quotation(id:String)=json.parseToJsonElement(call("api/v1/mobile/account/quotations/${enc(id)}")).jsonObject
 suspend fun createQuotation(payload:kotlinx.serialization.json.JsonObject)=json.parseToJsonElement(call("api/v1/mobile/account/quotations","POST",payload.toString())).jsonObject
 suspend fun createQuotationWithAttachments(payload:JsonObject,files:List<QuotationCreationAttachment>)=withContext(Dispatchers.IO){
  require(validQuotationCreationAttachments(files)){"Choose PDF, PNG or JPEG files, up to 50 files and 10 MB combined."}
  val body=MultipartBody.Builder().setType(MultipartBody.FORM).addFormDataPart("document",payload.toString()).addFormDataPart("creationRequestKey",payload["creationRequestKey"]?.jsonPrimitive?.content.orEmpty()).apply{
   files.forEach{file->addFormDataPart("attachments",file.name,file.bytes.toRequestBody(file.mime.toMediaType()))}
  }.build()
  val requestToken=session.token()
  val request=Request.Builder().url(BuildConfig.API_BASE_URL+"api/v1/mobile/account/quotations/with-attachments").apply{requestToken?.let{header("Authorization","Bearer $it")}}.post(body).build()
  http.newCall(request).awaitResponse().use{response->
   val raw=response.body?.string()?:"{}"
   if(!response.isSuccessful){if(response.code==401)session.invalidateIfCurrent(requestToken);throw ApiException(response.code,runCatching{json.parseToJsonElement(raw).jsonObject["error"]?.jsonPrimitive?.content}.getOrNull())}
   json.parseToJsonElement(raw).jsonObject
  }
 }
 suspend fun updateQuotation(id:String,payload:kotlinx.serialization.json.JsonObject)=call("api/v1/mobile/account/quotations/${enc(id)}","PATCH",payload.toString())
 suspend fun quotationAction(id:String,payload:kotlinx.serialization.json.JsonObject)=json.parseToJsonElement(call("api/v1/mobile/account/quotations/${enc(id)}/action","POST",payload.toString()))
 suspend fun createSaleWithAttachments(payload:JsonObject,files:List<SaleCreationAttachment>)=withContext(Dispatchers.IO){
  require(validSaleCreationAttachments(files)){"Choose PDF, PNG or JPEG files, up to 50 files and 10 MB combined."}
  val payment=buildJsonObject{
   listOf("receivedAmount","receivedInFull","paymentType","chequeNumber","chequeDate","moneyAccountId").forEach{field->payload[field]?.let{put(field,it)}}
   payload["paymentReference"]?.let{put("reference",it)}
  }
  val body=MultipartBody.Builder().setType(MultipartBody.FORM).addFormDataPart("document",payload.toString()).addFormDataPart("payment",payment.toString()).apply{
   files.forEach{file->addFormDataPart("attachments",file.name,file.bytes.toRequestBody(file.mime.toMediaType()))}
  }.build()
  val requestToken=session.token()
  val request=Request.Builder().url(BuildConfig.API_BASE_URL+"api/v1/mobile/account/sales/with-attachments").apply{requestToken?.let{header("Authorization","Bearer $it")}}.post(body).build()
  http.newCall(request).awaitResponse().use{response->
   val raw=response.body?.string()?:"{}"
   if(!response.isSuccessful){if(response.code==401)session.invalidateIfCurrent(requestToken);val code=runCatching{val value=json.parseToJsonElement(raw).jsonObject;(value["error"]?:value["errorCode"])?.jsonPrimitive?.content}.getOrNull();throw ApiException(response.code,code)}
   json.parseToJsonElement(raw).jsonObject
  }
 }
 suspend fun createPaymentWithAttachments(payload:JsonObject,files:List<SaleCreationAttachment>)=withContext(Dispatchers.IO){
  require(validSaleCreationAttachments(files)){"Choose PDF, PNG or JPEG evidence, up to 50 files and 10 MB combined."}
  val body=MultipartBody.Builder().setType(MultipartBody.FORM).addFormDataPart("payload",payload.toString()).apply{files.forEach{file->addFormDataPart("attachments",file.name,file.bytes.toRequestBody(file.mime.toMediaType()))}}.build()
  val requestToken=session.token()
  val request=Request.Builder().url(BuildConfig.API_BASE_URL+"api/v1/mobile/account/payments/with-attachments").apply{requestToken?.let{header("Authorization","Bearer $it")}}.post(body).build()
  http.newCall(request).awaitResponse().use{response->
   val raw=response.body?.string()?:"{}"
   if(!response.isSuccessful){if(response.code==401)session.invalidateIfCurrent(requestToken);val code=runCatching{val value=json.parseToJsonElement(raw).jsonObject;(value["error"]?:value["errorCode"])?.jsonPrimitive?.content}.getOrNull();throw ApiException(response.code,code)}
   json.parseToJsonElement(raw).jsonObject
  }
 }
 suspend fun paymentAttachment(id:String)=download("api/v1/mobile/account/payment-attachments/${enc(id)}")
 suspend fun editSaleWithAttachments(id:String,payload:JsonObject,files:List<SaleCreationAttachment>,filesOnly:Boolean)=withContext(Dispatchers.IO){
  require(validSaleCreationAttachments(files)&&files.isNotEmpty()){ "Choose PDF, PNG or JPEG files, up to 50 files and 10 MB combined." }
  val body=MultipartBody.Builder().setType(MultipartBody.FORM).apply{
   if(filesOnly)addFormDataPart("requestKey",payload["idempotencyKey"]!!.jsonPrimitive.content)
   else {addFormDataPart("document",payload.toString());addFormDataPart("payment","{}")}
   files.forEach{file->addFormDataPart("attachments",file.name,file.bytes.toRequestBody(file.mime.toMediaType()))}
  }.build()
  val requestToken=session.token()
  val path="api/v1/mobile/account/sales/${enc(id)}/"+if(filesOnly)"attachments" else "with-attachments"
  val request=Request.Builder().url(BuildConfig.API_BASE_URL+path).apply{
   requestToken?.let{header("Authorization","Bearer $it")}
   if(filesOnly)post(body) else patch(body)
  }.build()
  http.newCall(request).awaitResponse().use{response->
   val raw=response.body?.string()?:"{}"
   if(!response.isSuccessful){if(response.code==401)session.invalidateIfCurrent(requestToken);throw ApiException(response.code,runCatching{val value=json.parseToJsonElement(raw).jsonObject;(value["error"]?:value["errorCode"])?.jsonPrimitive?.content}.getOrNull())}
   if(filesOnly)buildJsonObject{put("id",id)} else json.parseToJsonElement(raw).jsonObject
  }
 }
 suspend fun saleAttachments(id:String)=json.parseToJsonElement(call("api/v1/mobile/account/sales/${enc(id)}/attachments")).jsonArray
 suspend fun saleAttachment(id:String)=download("api/v1/mobile/account/sale-attachments/${enc(id)}")
 suspend fun quotationAttachments(id:String,revision:Int)=json.parseToJsonElement(call("api/v1/mobile/account/quotations/${enc(id)}/attachments?revisionNumber=$revision")).jsonArray
 suspend fun uploadQuotationAttachment(id:String,revision:Int,key:String,name:String,mime:String,bytes:ByteArray):String{val requestToken=session.token();return try{multipart("api/v1/mobile/account/quotations/${enc(id)}/attachments","file",name,mime,bytes,mapOf("revisionNumber" to revision.toString(),"requestKey" to key))}catch(e:ApiException){if(e.status==401)session.invalidateIfCurrent(requestToken);throw e}}
 suspend fun removeQuotationAttachment(id:String,documentId:String,revision:Int)=call("api/v1/mobile/account/quotation-attachments/${enc(id)}?documentId=${enc(documentId)}&revisionNumber=$revision","DELETE")
 suspend fun quotationAttachment(id:String)=download("api/v1/mobile/account/quotation-attachments/${enc(id)}")
 suspend fun quotationPdf(id:String,theme:String="",color:String=""):ByteArray=download("api/v1/mobile/account/quotations/${enc(id)}/pdf"+if(theme.isNotBlank())"?theme=${enc(theme)}&color=${enc(color)}"else "")
 suspend fun quotationTheme(id:String)=json.parseToJsonElement(call("api/v1/mobile/account/quotations/${enc(id)}/theme")).jsonObject
 suspend fun saveQuotationTheme(id:String,theme:String,color:String)=call("api/v1/mobile/account/quotations/${enc(id)}/theme","POST",buildJsonObject{put("theme",theme);put("color",color)}.toString())
 suspend fun purchaseOptions()=json.parseToJsonElement(call("api/v1/mobile/account/purchases/options")).jsonObject
 suspend fun purchases(type:String?=null,q:String="")=json.parseToJsonElement(call("api/v1/mobile/account/purchases"+buildList{type?.let{add("type=${enc(it)}")};if(q.isNotBlank())add("q=${enc(q)}")}.joinToString("&",prefix="?").takeIf{it!="?"}.orEmpty())).jsonArray
 suspend fun purchase(id:String)=json.parseToJsonElement(call("api/v1/mobile/account/purchases/${enc(id)}")).jsonObject
 suspend fun createPurchase(payload:kotlinx.serialization.json.JsonObject)=json.parseToJsonElement(call("api/v1/mobile/account/purchases","POST",payload.toString())).jsonObject
 suspend fun postPurchase(id:String)=call("api/v1/mobile/account/purchases/${enc(id)}/post","POST")
 suspend fun vendorPaymentContext()=json.parseToJsonElement(call("api/v1/mobile/account/vendor-payments")).jsonObject
 suspend fun createVendorPayment(payload:kotlinx.serialization.json.JsonObject)=json.parseToJsonElement(call("api/v1/mobile/account/vendor-payments","POST",payload.toString())).jsonObject
 suspend fun expenseItems(q:String="",offset:Int=0)=json.parseToJsonElement(call("api/v1/mobile/account/expense-items?q=${enc(q.take(160))}&offset=$offset")).jsonObject
 suspend fun itemPhoto(kind:String,id:String):ByteArray=download("api/v1/mobile/account/item-photos/$kind/$id")
 suspend fun uploadItemPhoto(kind:String,id:String,mime:String,bytes:ByteArray)=multipart("api/v1/mobile/account/item-photos/$kind/$id","photo","item-photo",mime,bytes,emptyMap())
 suspend fun saveExpenseItem(name:String,requestKey:String,photoName:String?,photoMime:String?,photo:ByteArray?)=json.parseToJsonElement(multipart("api/v1/mobile/account/expense-items","photo",photoName?:"empty",photoMime?:"application/octet-stream",photo?:ByteArray(0),mapOf("name" to name,"requestKey" to requestKey))).jsonObject
 suspend fun expenseOptions()=json.parseToJsonElement(call("api/v1/mobile/account/expenses/options")).jsonObject
 suspend fun expensePage(q:String="",status:String?=null,type:String?=null,categoryId:String?=null,offset:Int=0,contextQuery:String="",cursor:String?=null):JsonObject{
  val context=android.net.Uri.parse("https://local.invalid/?$contextQuery")
  val query=buildList {
   add("page=1")
   add(expenseContinuationQuery(offset,cursor))
   if(q.isNotBlank())add("q=${enc(q)}")
   status?.let{add("status=${enc(it)}")}
   type?.let{add("type=${enc(it)}")}
   categoryId?.let{add("categoryId=${enc(it)}")}
   listOf("branchId","scope","templateId").forEach{key->context.getQueryParameter(key)?.let{add("$key=${enc(it)}")}}
  }.joinToString("&")
  return json.parseToJsonElement(call("api/v1/mobile/account/expenses?$query")).jsonObject
 }
 suspend fun expenses(q:String="",status:String?=null)=json.parseToJsonElement(call("api/v1/mobile/account/expenses"+buildList{if(q.isNotBlank())add("q=${enc(q)}");status?.let{add("status=${enc(it)}")}}.joinToString("&",prefix="?").takeIf{it!="?"}.orEmpty())).jsonArray
 suspend fun expense(id:String)=json.parseToJsonElement(call("api/v1/mobile/account/expenses/${enc(id)}")).jsonObject
 suspend fun saveExpense(id:String?,payload:kotlinx.serialization.json.JsonObject)=json.parseToJsonElement(call("api/v1/mobile/account/expenses${id?.let{"/${enc(it)}"}.orEmpty()}",if(id==null)"POST" else "PATCH",payload.toString())).jsonObject
 suspend fun expenseAction(id:String,payload:kotlinx.serialization.json.JsonObject)=json.parseToJsonElement(call("api/v1/mobile/account/expenses/${enc(id)}/action","POST",payload.toString())).jsonObject
 suspend fun recurringExpenses()=json.parseToJsonElement(call("api/v1/mobile/account/expenses/recurring")).jsonArray
 suspend fun recurringExpenseAction(id:String,payload:kotlinx.serialization.json.JsonObject)=json.parseToJsonElement(call("api/v1/mobile/account/expenses/recurring/$id","PATCH",payload.toString())).jsonObject
 suspend fun saveRecurringExpense(payload:kotlinx.serialization.json.JsonObject)=json.parseToJsonElement(call("api/v1/mobile/account/expenses/recurring","POST",payload.toString())).jsonObject
 suspend fun uploadExpenseAttachment(id:String,name:String,mimeType:String,bytes:ByteArray)=withContext(Dispatchers.IO){val body=MultipartBody.Builder().setType(MultipartBody.FORM).addFormDataPart("file",name,bytes.toRequestBody(mimeType.toMediaType())).build();val token=session.token();val request=Request.Builder().url(BuildConfig.API_BASE_URL+"api/v1/mobile/account/expenses/${enc(id)}/attachments").apply{token?.let{header("Authorization","Bearer $it")}}.post(body).build();http.newCall(request).awaitResponse().use{if(!it.isSuccessful)throw ApiException(it.code,"ATTACHMENT_UPLOAD_FAILED")}}
 suspend fun expenseAttachment(id:String)=download("api/v1/mobile/account/expense-attachments/${enc(id)}")
 suspend fun expenseCategories(q:String="",contextQuery:String=""):JsonObject { val query=listOf(contextQuery.trimStart('?'),if(q.isBlank())"" else "q=${enc(q)}").filter{it.isNotBlank()}.joinToString("&");return json.parseToJsonElement(call("api/v1/mobile/account/expense-categories${if(query.isBlank())"" else "?$query"}")).jsonObject }
 suspend fun saveExpenseCategory(id:String?,payload:kotlinx.serialization.json.JsonObject)=json.parseToJsonElement(call("api/v1/mobile/account/expense-categories${id?.let{"/${enc(it)}"}.orEmpty()}",if(id==null)"POST" else "PATCH",payload.toString())).jsonObject
 suspend fun disableExpenseCategory(id:String)=call("api/v1/mobile/account/expense-categories/${enc(id)}","DELETE")
 suspend fun inventorySummary(filters:Map<String,String>)=json.parseToJsonElement(call("api/v1/mobile/account/inventory/stock-summary"+filters.entries.joinToString("&",prefix=if(filters.isEmpty())"" else "?"){"${enc(it.key)}=${enc(it.value)}"})).jsonObject
 suspend fun inventorySummaryExport(format:String,filters:Map<String,String>)=download("api/v1/mobile/account/inventory/stock-summary/${enc(format)}"+filters.entries.joinToString("&",prefix=if(filters.isEmpty())"" else "?"){"${enc(it.key)}=${enc(it.value)}"})
 suspend fun inventoryOptions()=json.parseToJsonElement(call("api/v1/mobile/account/inventory/options")).jsonObject
 suspend fun inventoryStock(low:Boolean=false,contextQuery:String="")=json.parseToJsonElement(call("api/v1/mobile/account/inventory/${if(low)"low-stock" else "stock"}${if(contextQuery.isBlank())"" else "?$contextQuery"}")).jsonArray
 suspend fun inventoryCatalog(kind:String)=json.parseToJsonElement(call("api/v1/mobile/account/inventory/${enc(kind)}")).jsonArray
 suspend fun inventoryHistory(kind:String)=json.parseToJsonElement(call("api/v1/mobile/account/inventory/${enc(kind)}")).jsonArray
 suspend fun inventoryMutation(kind:String,payload:kotlinx.serialization.json.JsonObject)=json.parseToJsonElement(call("api/v1/mobile/account/inventory/${enc(kind)}","POST",payload.toString()))
 suspend fun projects(q:String="",status:String?=null)=json.parseToJsonElement(call("api/v1/mobile/account/projects"+buildList{if(q.isNotBlank())add("q=${enc(q)}");status?.let{add("status=${enc(it)}")}}.joinToString("&",prefix="?").takeIf{it!="?"}.orEmpty())).jsonObject
 suspend fun projectOptions(id:String?=null)=json.parseToJsonElement(call("api/v1/mobile/account/projects/options${id?.let{"?id=${enc(it)}"}.orEmpty()}")).jsonObject
 suspend fun project(id:String)=json.parseToJsonElement(call("api/v1/mobile/account/projects/${enc(id)}")).jsonObject
 suspend fun archiveProject(id:String)=call("api/v1/mobile/account/projects/${enc(id)}/archive","POST")
 suspend fun projectAction(id:String,action:String,billingServiceId:String?=null)=call("api/v1/mobile/account/projects/${enc(id)}/action","POST",buildJsonObject{put("action",action);billingServiceId?.takeIf{it.isNotBlank()}?.let{put("billingServiceId",it)}}.toString())
 suspend fun saveProjectBudget(id:String,payload:kotlinx.serialization.json.JsonObject)=json.parseToJsonElement(call("api/v1/mobile/account/projects/${enc(id)}/budget","PUT",payload.toString())).jsonObject
 suspend fun projectChangeOrder(id:String,payload:kotlinx.serialization.json.JsonObject)=json.parseToJsonElement(call("api/v1/mobile/account/projects/${enc(id)}/costing","POST",payload.toString())).jsonObject
 suspend fun projectCosting(id:String)=json.parseToJsonElement(call("api/v1/mobile/account/projects/${enc(id)}/costing")).jsonObject
 suspend fun saveProject(edit:Boolean,payload:kotlinx.serialization.json.JsonObject)=json.parseToJsonElement(call("api/v1/mobile/account/projects",if(edit)"PATCH" else "POST",payload.toString())).jsonObject
 suspend fun createCheque(payload:JsonObject)=json.parseToJsonElement(call("api/v1/mobile/account/money/cheques","POST",payload.toString())).jsonObject
 suspend fun completeChequeSource(id:String,payload:JsonObject)=json.parseToJsonElement(call("api/v1/mobile/account/money/cheques/${enc(id)}/source","POST",payload.toString())).jsonObject
 suspend fun chequeEntryOptions(branchId:String,kind:String,offset:Int)=json.parseToJsonElement(call("api/v1/mobile/account/money/cheques/options?kind=${enc(kind)}&offset=$offset"+(if(branchId.isBlank())""else"&branchId=${enc(branchId)}"))).jsonObject
 suspend fun chequeParties(branchId:String,direction:String,q:String,offset:Int)=json.parseToJsonElement(call("api/v1/mobile/account/money/cheques/parties?branchId=${enc(branchId)}&direction=${enc(direction)}&q=${enc(q)}&offset=$offset")).jsonObject
 suspend fun chequeFinancialAction(id:String,payload:JsonObject)=json.parseToJsonElement(call("api/v1/mobile/account/money/cheques/${enc(id)}/action","POST",payload.toString())).jsonObject
 suspend fun chequePage(q:String,tab:String,order:String,offset:Int,contextQuery:String):JsonObject {
  val context=android.net.Uri.parse("https://local.invalid/?$contextQuery")
  val query=buildList{add("offset=$offset");add("tab=${enc(tab)}");add("order=${enc(order)}");if(q.isNotBlank())add("q=${enc(q)}");listOf("branchId","scope").forEach{key->context.getQueryParameter(key)?.let{add("$key=${enc(it)}")}}}.joinToString("&")
  return json.parseToJsonElement(call("api/v1/mobile/account/money/cheques?$query")).jsonObject
 }
 suspend fun moneyContext(query:String=""):JsonObject {val scope=com.salespunch360.mobile.account.moneyContextQuery(query);return json.parseToJsonElement(call("api/v1/mobile/account/money${if(scope.isBlank())""else"?$scope"}")).jsonObject}
 suspend fun saveMoneyAccount(id:String?,payload:kotlinx.serialization.json.JsonObject)=call("api/v1/mobile/account/money/accounts${id?.let{"/${enc(it)}"}.orEmpty()}",if(id==null)"POST" else "PATCH",payload.toString())
 suspend fun disableMoneyAccount(id:String)=call("api/v1/mobile/account/money/accounts/${enc(id)}","DELETE")
 suspend fun reversePartyTransfer(id:String,payload:JsonObject):JsonObject=json.parseToJsonElement(call("api/v1/mobile/account/party-transfers/${enc(id)}/reverse","POST",payload.toString())).jsonObject
 suspend fun partyTransferOptions():JsonObject=json.parseToJsonElement(call("api/v1/mobile/account/party-transfers/options")).jsonObject
 suspend fun savePartyTransfer(payload:JsonObject,photo:JsonObject?):JsonObject=withContext(Dispatchers.IO){
  val body=MultipartBody.Builder().setType(MultipartBody.FORM).addFormDataPart("document",payload.toString()).apply{photo?.let{val mime=it["mimeType"]!!.jsonPrimitive.content;val bytes=java.util.Base64.getDecoder().decode(it["base64"]!!.jsonPrimitive.content);require(bytes.isNotEmpty()&&bytes.size<=5*1024*1024);addFormDataPart("photo",it["name"]!!.jsonPrimitive.content,bytes.toRequestBody(mime.toMediaType()))}}.build()
  val token=pinnedToken?:session.token();val request=Request.Builder().url(BuildConfig.API_BASE_URL+"api/v1/mobile/account/party-transfers").apply{token?.let{header("Authorization","Bearer $it")}}.post(body).build()
  http.newCall(request).awaitResponse().use{response->val raw=response.body?.string()?:"{}";if(!response.isSuccessful){val error=runCatching{json.parseToJsonElement(raw).jsonObject}.getOrNull();val code=error?.get("error")?.jsonPrimitive?.contentOrNull;if(response.code==401)session.invalidateIfCurrent(token);if(response.code==403&&code=="FORBIDDEN"&&session.token()==token)session.authorizationChanged();throw ApiException(response.code,code,serverMessage=error?.get("message")?.jsonPrimitive?.contentOrNull?.take(300))};json.parseToJsonElement(raw).jsonObject}
 }
 suspend fun partyTransfer(id:String):JsonObject=json.parseToJsonElement(call("api/v1/mobile/account/party-transfers/${enc(id)}")).jsonObject
 suspend fun partyTransferPhoto(id:String):ByteArray=download("api/v1/mobile/account/party-transfers/${enc(id)}/photo")
 suspend fun moneyTransferImage(id:String):ByteArray=download("api/v1/mobile/account/money/transfers/${enc(id)}/image")
 suspend fun moneyAction(kind:String,payload:kotlinx.serialization.json.JsonObject)=json.parseToJsonElement(call("api/v1/mobile/account/money/${enc(kind)}","POST",payload.toString()))
 suspend fun journalHistory(q:String="",page:Int=1,branch:String="",from:String="",to:String="")=json.parseToJsonElement(call("api/v1/mobile/account/accounting/journals?q=${enc(q)}&page=$page"+(if(branch.isNotBlank())"&branchId=${enc(branch)}" else "")+(if(from.isNotBlank())"&from=${enc(from)}" else "")+(if(to.isNotBlank())"&to=${enc(to)}" else ""))).jsonObject
 suspend fun accountingOverview()=json.parseToJsonElement(call("api/v1/mobile/account/accounting")).jsonObject
 suspend fun accountingAction(kind:String,payload:kotlinx.serialization.json.JsonObject)=json.parseToJsonElement(call("api/v1/mobile/account/accounting/${enc(kind)}","POST",payload.toString()))
 suspend fun journal(id:String)=json.parseToJsonElement(call("api/v1/mobile/account/accounting/journals/${enc(id)}")).jsonObject
 suspend fun reverseJournal(id:String,payload:kotlinx.serialization.json.JsonObject)=json.parseToJsonElement(call("api/v1/mobile/account/accounting/journals/${enc(id)}/reverse","POST",payload.toString())).jsonObject
 suspend fun createFinancialYear(payload:kotlinx.serialization.json.JsonObject)=json.parseToJsonElement(call("api/v1/mobile/account/accounting/financial-years","POST",payload.toString())).jsonObject
 suspend fun previewCloseFinancialYear(id:String)=json.parseToJsonElement(call("api/v1/mobile/account/accounting/financial-years/preview-close?financialYearId=${enc(id)}")).jsonObject
 suspend fun closeFinancialYear(payload:kotlinx.serialization.json.JsonObject)=json.parseToJsonElement(call("api/v1/mobile/account/accounting/financial-years/close","POST",payload.toString())).jsonObject
 suspend fun assetsPage(q:String="",status:String?=null,offset:Int=0)=json.parseToJsonElement(call("api/v1/mobile/account/assets?paged=1&offset=$offset&limit=50"+buildList{if(q.isNotBlank())add("q=${enc(q)}");status?.let{add("status=${enc(it)}")}}.joinToString("&",prefix="&").takeIf{it!="&"}.orEmpty())).jsonObject
 suspend fun assets(q:String="",status:String?=null)=json.parseToJsonElement(call("api/v1/mobile/account/assets"+buildList{if(q.isNotBlank())add("q=${enc(q)}");status?.let{add("status=${enc(it)}")}}.joinToString("&",prefix="?").takeIf{it!="?"}.orEmpty())).jsonArray
 suspend fun loanOperation(id:String,payload:JsonObject)=json.parseToJsonElement(call("api/v1/mobile/account/money/loans/${enc(id)}/"+(if(payload["action"]?.jsonPrimitive?.contentOrNull=="TOP_UP")"top-up"else "lifecycle"),"POST",(if(payload["action"]?.jsonPrimitive?.contentOrNull=="TOP_UP")JsonObject(payload.filterKeys{it!="action"})else payload).toString())).jsonObject
 suspend fun editLoanMetadata(id:String,payload:JsonObject)=json.parseToJsonElement(call("api/v1/mobile/account/money/loans/${enc(id)}","PATCH",payload.toString())).jsonObject
 suspend fun loanOverview(query:String="",search:String="",offset:Int=0):JsonObject {val scope=com.salespunch360.mobile.account.moneyContextQuery(query);val suffix=listOf(scope,"q=${enc(search)}","offset=$offset").filter{it.isNotBlank()}.joinToString("&");return json.parseToJsonElement(call("api/v1/mobile/account/money/loans/overview?$suffix")).jsonObject}
 suspend fun loanHistory(id:String,query:String="",offset:Int=0):JsonObject {val scope=com.salespunch360.mobile.account.moneyContextQuery(query);val suffix=listOf(scope,"offset=$offset").filter{it.isNotBlank()}.joinToString("&");return json.parseToJsonElement(call("api/v1/mobile/account/money/loans/${enc(id)}/history?$suffix")).jsonObject}
 suspend fun moneyAccountHistory(id:String,query:String,from:String="",to:String="",offset:Int=0):JsonObject { val scope=com.salespunch360.mobile.account.moneyContextQuery(query);val suffix=listOf(scope,"from=${enc(from)}","to=${enc(to)}","offset=$offset").filter{it.isNotBlank()}.joinToString("&");return json.parseToJsonElement(call("api/v1/mobile/account/money/accounts/${enc(id)}/history?$suffix")).jsonObject }
 suspend fun ownerCorrection(ownerId:String,payload:JsonObject)=json.parseToJsonElement(call("api/v1/mobile/account/money/owners/${enc(ownerId)}/corrections","POST",payload.toString())).jsonObject
 suspend fun ownerHistory(id:String,from:String="",to:String="",offset:Int=0,scopeQuery:String="")=json.parseToJsonElement(call("api/v1/mobile/account/money/owners/${enc(id)}?from=${enc(from)}&to=${enc(to)}&offset=$offset${if(scopeQuery.isNotBlank())"&$scopeQuery"else""}")).jsonObject
 suspend fun assetFundingOptions(query:String="",search:String=""):JsonObject {val scope=com.salespunch360.mobile.account.moneyContextQuery(query);return json.parseToJsonElement(call("api/v1/mobile/account/money/asset-funding?"+listOf(scope,"q=${enc(search)}").filter{it.isNotBlank()}.joinToString("&"))).jsonObject}
 suspend fun mutateAssetFunding(payload:JsonObject)=json.parseToJsonElement(call("api/v1/mobile/account/money/asset-funding","POST",payload.toString())).jsonObject
 suspend fun contributeOwnerAsset(payload:JsonObject)=json.parseToJsonElement(call("api/v1/mobile/account/money/owner-asset-contribution","POST",payload.toString())).jsonObject
 suspend fun ownerCapitalSummary()=json.parseToJsonElement(call("api/v1/mobile/account/money/owner-summary")).jsonObject
 suspend fun challanReturnOptions(sourceDocumentId:String)=json.parseToJsonElement(call("api/v1/mobile/account/challan-returns?sourceDocumentId=${enc(sourceDocumentId)}")).jsonObject
 suspend fun createChallanReturn(payload:JsonObject)=json.parseToJsonElement(call("api/v1/mobile/account/challan-returns","POST",payload.toString())).jsonObject
 suspend fun resendOnboardingEmail()=json.parseToJsonElement(call("api/v1/mobile/auth/onboarding","POST","{}")).jsonObject
 suspend fun assetOptions()=json.parseToJsonElement(call("api/v1/mobile/account/assets/options?offset=0")).jsonObject
 suspend fun assetOptionsPage(offset: Int) = json.parseToJsonElement(call("api/v1/mobile/account/assets/options?offset=$offset")).jsonObject
 suspend fun asset(id:String)=json.parseToJsonElement(call("api/v1/mobile/account/assets/${enc(id)}")).jsonObject
 suspend fun saveAsset(id:String?,payload:kotlinx.serialization.json.JsonObject)=json.parseToJsonElement(call("api/v1/mobile/account/assets${id?.let{"/${enc(it)}"}.orEmpty()}",if(id==null)"POST" else "PATCH",payload.toString())).jsonObject
 suspend fun assetAction(id:String,payload:kotlinx.serialization.json.JsonObject)=json.parseToJsonElement(call("api/v1/mobile/account/assets/${enc(id)}/action","POST",payload.toString())).jsonObject
 suspend fun uploadAccountSignature(name:String,mime:String,bytes:ByteArray)=multipart("api/v1/mobile/account/signature","signature",name,mime,bytes,emptyMap())
 suspend fun removeAccountSignature()=call("api/v1/mobile/account/signature","DELETE")
 suspend fun accountSignature()=download("api/v1/mobile/account/signature")
 suspend fun uploadAccountImport(type:String,name:String,mime:String,bytes:ByteArray,update:Boolean)=json.parseToJsonElement(multipart("api/v1/mobile/account/imports","file",name,mime,bytes,mapOf("type" to type,"updateExisting" to update.toString()))).jsonObject
 suspend fun accountImports()=json.parseToJsonElement(call("api/v1/mobile/account/imports")).jsonArray
 suspend fun accountImport(id:String)=json.parseToJsonElement(call("api/v1/mobile/account/imports/${enc(id)}")).jsonObject
 suspend fun executeAccountImport(id:String)=json.parseToJsonElement(call("api/v1/mobile/account/imports/${enc(id)}/execute","POST")).jsonObject
 suspend fun accountMasterExport(type:String,format:String)=download("api/v1/mobile/account/exports/${enc(type)}/${enc(format)}")
 suspend fun prepareCompanyRestore(file:java.io.File):JsonObject=withContext(Dispatchers.IO){
  val token=pinnedToken?:session.token()
  val body=object:okhttp3.RequestBody(){override fun contentType()="application/octet-stream".toMediaType();override fun contentLength()=file.length();override fun writeTo(sink:okio.BufferedSink){file.inputStream().use{source->val buffer=ByteArray(32768);while(true){val count=source.read(buffer);if(count<0)break;sink.write(buffer,0,count)}}}}
  val request=Request.Builder().url(BuildConfig.API_BASE_URL+"api/v1/mobile/account/restore?mode=preview").apply{token?.let{header("Authorization","Bearer $it")}}.post(body).build()
  http.newCall(request).awaitResponse().use{response->val raw=response.body?.string()?:"{}";if(!response.isSuccessful){if(response.code==401)session.invalidateIfCurrent(token);val error=runCatching{json.parseToJsonElement(raw).jsonObject}.getOrNull();throw ApiException(response.code,error?.get("error")?.jsonPrimitive?.contentOrNull,null,error?.get("message")?.jsonPrimitive?.contentOrNull)};json.parseToJsonElement(raw).jsonObject}
 }
 suspend fun executeCompanyRestore(id:String,name:String)=json.parseToJsonElement(call("api/v1/mobile/account/restore","POST",buildJsonObject{put("reviewId",id);put("companyName",name);put("confirmed",true)}.toString())).jsonObject
 suspend fun accountBackup(includePrivateFiles:Boolean=false)=download("api/v1/mobile/account/backup"+(if(includePrivateFiles)"?includeFiles=true" else ""),true)
 suspend fun restoreAccountRecycle(id:String)=call("api/v1/mobile/account/recycle-bin/${enc(id)}/restore","POST")
 private suspend fun multipart(path:String,field:String,name:String,mime:String,bytes:ByteArray,fields:Map<String,String>)=withContext(Dispatchers.IO){val body=MultipartBody.Builder().setType(MultipartBody.FORM).apply{fields.forEach{(k,v)->addFormDataPart(k,v)}}.addFormDataPart(field,name,bytes.toRequestBody(mime.toMediaType())).build();val token=session.token();val request=Request.Builder().url(BuildConfig.API_BASE_URL+path).apply{token?.let{header("Authorization","Bearer $it")}}.post(body).build();http.newCall(request).awaitResponse().use{val raw=it.body?.string()?: "{}";if(!it.isSuccessful)throw ApiException(it.code,runCatching{json.parseToJsonElement(raw).jsonObject["error"]?.jsonPrimitive?.content}.getOrNull());raw}}
 suspend fun accountUsers(query:String="",page:Int=1)=json.parseToJsonElement(call("api/v1/mobile/account/users?q=${java.net.URLEncoder.encode(query,"UTF-8")}&page=$page")).jsonObject
 suspend fun saveAccountUser(edit:Boolean,payload:kotlinx.serialization.json.JsonObject)=json.parseToJsonElement(call("api/v1/mobile/account/users",if(edit)"PATCH" else "POST",payload.toString()))
 suspend fun accountAdministration(section:String,query:String="")=json.parseToJsonElement(call("api/v1/mobile/account/${enc(section)}"+(if(query.isBlank())""else "?$query"))).let{if(it is kotlinx.serialization.json.JsonObject)it else buildJsonObject{put("rows",it)}}
 suspend fun saveAccountAdministration(section:String,action:String,payload:kotlinx.serialization.json.JsonElement)=json.parseToJsonElement(call("api/v1/mobile/account/${enc(section)}/${enc(action)}","POST",payload.toString()))
 suspend fun accountTax(filters:Map<String,String> = emptyMap())=json.parseToJsonElement(call("api/v1/mobile/account/tax"+filters.entries.joinToString("&",prefix=if(filters.isEmpty())"" else "?"){"${enc(it.key)}=${enc(it.value)}"})).jsonObject
 suspend fun saveAccountTax(payload:kotlinx.serialization.json.JsonObject)=json.parseToJsonElement(call("api/v1/mobile/account/tax","POST",payload.toString()))
 suspend fun numberingRestartOptions()=json.decodeFromString<List<NumberingRestartOption>>(call("api/v1/mobile/account/numbering-restart"))
 suspend fun previewNumberingRestart(seriesId:String,prefix:String,reason:String)=json.decodeFromString<NumberingRestartReview>(call("api/v1/mobile/account/numbering-restart","POST",json.encodeToString(buildJsonObject{put("action","PREVIEW");put("input",buildJsonObject{put("seriesId",seriesId);put("prefix",prefix);put("reason",reason)})})))
 suspend fun confirmNumberingRestart(token:String)=call("api/v1/mobile/account/numbering-restart","POST",json.encodeToString(buildJsonObject{put("action","CONFIRM");put("input",buildJsonObject{put("token",token);put("confirmed",true)})}))
 suspend fun accountAuditHistory(query:String="")=json.decodeFromString<AccountAuditPage>(call("api/v1/mobile/account/utilities/audit"+(if(query.isBlank())""else"?$query")))
 suspend fun accountUtility(kind:String,page:Int=1,q:String="",entityType:String="")=json.parseToJsonElement(call("api/v1/mobile/account/utilities/${enc(kind)}?page=$page&paged=true&q=${enc(q)}&entityType=${enc(entityType)}")).jsonArray
 suspend fun setAccountReportFavourite(reportKey:String,favourite:Boolean)=json.parseToJsonElement(call("api/v1/mobile/account/reports/favourites","POST",buildJsonObject{put("reportKey",reportKey);put("favourite",favourite)}.toString())).jsonObject
 suspend fun accountReportOptions()=json.parseToJsonElement(call("api/v1/mobile/account/reports/options")).jsonObject
 suspend fun accountReport(name:String,filters:Map<String,String>)=json.parseToJsonElement(call("api/v1/mobile/account/reports/${enc(name)}"+filters.entries.joinToString("&",prefix=if(filters.isEmpty())"" else "?"){"${enc(it.key)}=${enc(it.value)}"})).jsonObject
 suspend fun accountReportExport(name:String,format:String,filters:Map<String,String>)=download("api/v1/mobile/account/reports/${enc(name)}/${enc(format)}"+filters.entries.joinToString("&",prefix=if(filters.isEmpty())"" else "?"){"${enc(it.key)}=${enc(it.value)}"})
 suspend fun dashboard(liveEmployee:String?=null,checkEmployee:String?=null):MobileDashboardContext{val q=buildList{liveEmployee?.let{add("liveEmployee=${enc(it)}")};checkEmployee?.let{add("checkEmployee=${enc(it)}")}}.joinToString("&");return json.decodeFromString(call("api/v1/mobile/dashboard${if(q.isBlank())"" else "?$q"}"))}
 suspend fun registerPush(installationId:String,fcmToken:String){call("api/v1/mobile/push","POST",json.encodeToString(buildJsonObject{put("installationId",installationId);put("fcmToken",fcmToken)}))};suspend fun logout(){try{call("api/v1/mobile/auth/logout","POST")}finally{session.clear()}};suspend fun changePassword(current:String,password:String,confirm:String)=call("api/v1/mobile/auth/password","POST",json.encodeToString(PasswordChangeRequest(current,password,confirm)))
 suspend fun salesNotifications(page:Int=1)=json.decodeFromString<SalesNotificationsContext>(call("api/v1/mobile/notifications?page=$page"))
 suspend fun readSalesNotification(id:String?=null)=call("api/v1/mobile/notifications","POST",buildJsonObject{if(id==null)put("action","READ_ALL") else {put("action","READ");put("id",id)}}.toString())
 suspend fun attendance(action:String,location:LocationPayload?,branchId:String?=null)=json.decodeFromString<AttendanceResponse>(call("api/v1/mobile/attendance","POST",json.encodeToString(attendanceRequest(action,location,branchId))));suspend fun attendanceOverview()=json.decodeFromString<TeamAttendanceContext>(call("api/v1/mobile/attendance/overview"));suspend fun upload(point:LocationPayload)=call("api/v1/mobile/locations","POST",json.encodeToString(point))
 suspend fun uploadLocations(points:List<LocationPayload>)=json.decodeFromString<LocationBatchResponse>(call("api/v1/mobile/locations/batch","POST",json.encodeToString(LocationBatchRequest(points))))
 suspend fun employees()=json.decodeFromString<EmployeeContext>(call("api/v1/mobile/employees"))
 suspend fun createTelecaller(request:CreateTelecallerRequest){val payload=buildJsonObject{put("role","TELECALLER");put("name",request.name);put("email",request.email);request.phone?.let{put("phone",it)};request.employeeCode?.let{put("employeeCode",it)};put("password",request.password);put("confirmPassword",request.confirmPassword)};call("api/v1/mobile/employees","POST",payload.toString())}
 suspend fun createEmployee(request:CreateEmployeeRequest){val payload=buildJsonObject{put("role",request.role.name);put("name",request.name);put("email",request.email);request.phone?.let{put("phone",it)};put("password",request.password);put("confirmPassword",request.confirmPassword);if(request.role!=MobileRole.ADMIN){request.employeeCode?.let{put("employeeCode",it)};request.designation?.let{put("designation",it)};request.dateOfJoining?.let{put("dateOfJoining",it)};put("branchAccessScope",request.branchAccessScope);putJsonArray("branchIds"){request.branchIds.forEach{add(kotlinx.serialization.json.JsonPrimitive(it))}}};if(request.role==MobileRole.SALES)request.managerId?.let{put("managerId",it)};if(request.role==MobileRole.MANAGER)request.managerType?.let{put("managerType",it.name)}};call("api/v1/mobile/employees","POST",payload.toString())}
 suspend fun editEmployee(request:EditEmployeeRequest)=call("api/v1/mobile/employees","PATCH",json.encodeToString(request))
 suspend fun changeEmployeeRole(request:ChangeEmployeeRoleRequest)=call("api/v1/mobile/employees","PATCH",json.encodeToString(request))
 suspend fun setEmployeeActive(employeeId:String,isActive:Boolean)=call("api/v1/mobile/employees","PATCH",json.encodeToString(EmployeeActiveRequest(employeeId,isActive)))
 suspend fun branches()=json.decodeFromString<List<BranchDetails>>(call("api/v1/mobile/branches"))
 suspend fun createBranch(name:String,code:String,address:String?,city:String?,state:String?,postal:String?,country:String?,phone:String?,email:String?,firstBranchAction:String?=null)=call("api/v1/mobile/branches","POST",buildJsonObject{firstBranchAction?.let{put("firstBranchAction",it)};put("name",name);put("code",code);address?.let{put("addressLine1",it)};city?.let{put("city",it)};state?.let{put("state",it)};postal?.let{put("postalCode",it)};country?.let{put("country",it)};phone?.let{put("phone",it)};email?.let{put("email",it)}}.toString())
 suspend fun editBranch(branch:BranchDetails)=call("api/v1/mobile/branches","PATCH",buildJsonObject{put("branchId",branch.id);put("name",branch.name);put("code",branch.code);branch.addressLine1?.let{put("addressLine1",it)};branch.city?.let{put("city",it)};branch.state?.let{put("state",it)};branch.postalCode?.let{put("postalCode",it)};branch.country?.let{put("country",it)};branch.phone?.let{put("phone",it)};branch.email?.let{put("email",it)}}.toString())
 suspend fun setBranchActive(id:String,active:Boolean)=call("api/v1/mobile/branches","PATCH",buildJsonObject{put("action","SET_ACTIVE");put("branchId",id);put("isActive",active)}.toString())
 suspend fun customerAdmin(q:String="",page:Int=1)=json.decodeFromString<CustomerAdminContext>(call("api/v1/mobile/customers?q=${enc(q)}&page=$page"))
 suspend fun createCustomer(request:CreateCustomerRequest)=call("api/v1/mobile/customers","POST",json.encodeToString(request))
 suspend fun assignCustomer(request:AssignCustomerRequest)=call("api/v1/mobile/customers","POST",json.encodeToString(request))
 suspend fun fieldContext()=json.decodeFromString<FieldContext>(call("api/v1/mobile/field"));suspend fun followUps(status:String,employeeId:String?=null,leadId:String?=null,page:Int=1,q:String?=null)=json.decodeFromString<FollowUpsContext>(call("api/v1/mobile/follow-ups?status=${enc(status)}&page=$page${employeeId?.let{"&employeeId=${enc(it)}"}.orEmpty()}${leadId?.let{"&leadId=${enc(it)}"}.orEmpty()}${q?.let{"&q=${enc(it)}"}.orEmpty()}"));suspend fun cancelFollowUp(taskId:String)=call("api/v1/mobile/follow-ups","POST",json.encodeToString(buildJsonObject{put("action","CANCEL");put("taskId",taskId)}))
 suspend fun checkIn(visitType:String,subjectId:String?,name:String?,phone:String?,location:LocationPayload,notes:String?,photo:ByteArray?,followUpTaskId:String?=null)=withContext(Dispatchers.IO){val body=MultipartBody.Builder().setType(MultipartBody.FORM).addFormDataPart("action","CHECK_IN").addFormDataPart("visitType",visitType).addFormDataPart("latitude",location.latitude.toString()).addFormDataPart("longitude",location.longitude.toString()).addFormDataPart("accuracyMeters",(location.accuracyMeters?:0.0).toString()).apply{notes?.let{addFormDataPart("visitNotes",it)};name?.let{addFormDataPart("name",it)};phone?.let{addFormDataPart("phone",it)};subjectId?.let{addFormDataPart(if(visitType=="CUSTOMER")"customerId" else "leadId",it)};followUpTaskId?.let{addFormDataPart("followUpTaskId",it)};photo?.let{addFormDataPart("photo","photo.webp",it.toRequestBody("image/webp".toMediaType()))}}.build();val requestToken=session.token();val request=Request.Builder().url(BuildConfig.API_BASE_URL+"api/v1/mobile/field").header("Accept","application/json").apply{requestToken?.let{header("Authorization","Bearer $it")}}.post(body).build();http.newCall(request).awaitResponse().use{val raw=it.body?.string()?:"{}";if(!it.isSuccessful){if(it.code==401)session.invalidateIfCurrent(requestToken);val code=runCatching{json.parseToJsonElement(raw).jsonObject["error"]?.jsonPrimitive?.content}.getOrNull();if(it.code==403&&code=="FORBIDDEN"&&session.token()==requestToken)session.authorizationChanged();val distance=runCatching{json.parseToJsonElement(raw).jsonObject["distanceMeters"]?.jsonPrimitive?.content?.toDouble()}.getOrNull();throw ApiException(it.code,code,distance)};raw}}
 suspend fun deleteOwnVisit(visitId:String,revision:String)=call("api/v1/mobile/visits/delete","POST",json.encodeToString(buildJsonObject{put("visitId",visitId);put("revision",revision);put("confirmed",true)}))
 suspend fun checkout(visitId:String,location:LocationPayload,sentiment:VisitSentiment,remarks:String?)=call("api/v1/mobile/field","POST",json.encodeToString(CheckoutRequest(visitId=visitId,location=location,sentiment=sentiment,remarks=remarks)))
 suspend fun leadsPage(q:String?=null,employeeId:String?=null,page:Int=1,stage:LeadStage?=null)=json.decodeFromString<LeadsPage>(call("api/v1/mobile/leads?view=page&page=$page${q?.let{"&q=${enc(it)}"}.orEmpty()}${employeeId?.let{"&assignedUserId=${enc(it)}"}.orEmpty()}${stage?.let{"&stage=${it.name}"}.orEmpty()}"))
 suspend fun leads(q:String?=null,employeeId:String?=null)=json.decodeFromString<List<LeadSummary>>(call("api/v1/mobile/leads"+buildList{q?.takeIf{it.isNotBlank()}?.let{add("q=${enc(it)}")};employeeId?.let{add("assignedUserId=${enc(it)}")}}.joinToString("&",prefix="?").takeIf{it!="?"}.orEmpty()))
 suspend fun leadOptions()=json.decodeFromString<List<DashboardEmployee>>(call("api/v1/mobile/leads?view=options"))
 suspend fun pendingLeads()=json.decodeFromString<PendingLeadsContext>(call("api/v1/mobile/leads?view=pending"));suspend fun addPendingPhone(visitId:String,phone:String)=call("api/v1/mobile/leads","POST",json.encodeToString(buildJsonObject{put("action","ADD_PENDING_PHONE");put("visitId",visitId);put("phone",phone)}));suspend fun lead(id:String)=json.decodeFromString<LeadSummary>(call("api/v1/mobile/leads?id=$id"));suspend fun leadFromVisit(visitId:String,title:String)=json.decodeFromString<LeadSummary>(call("api/v1/mobile/leads","POST",json.encodeToString(LeadFromVisitRequest(visitId=visitId,title=title))));suspend fun transitionLead(id:String,version:Int,stage:LeadStage,reason:String?)=call("api/v1/mobile/leads","POST",json.encodeToString(LeadTransitionRequest(leadId=id,version=version,toStage=stage,lostReason=reason)));suspend fun updateFollowUp(id:String,at:String?,notes:String?,creationRequestKey:String)=call("api/v1/mobile/leads","POST",json.encodeToString(LeadFollowUpRequest(leadId=id,followUpAt=at,notes=notes,creationRequestKey=creationRequestKey)));suspend fun editLead(request:LeadEditRequest)=json.decodeFromString<LeadSummary>(call("api/v1/mobile/leads","POST",json.encodeToString(request)));suspend fun deleteLead(id:String)=call("api/v1/mobile/leads","POST",json.encodeToString(buildJsonObject{put("action","DELETE");put("leadId",id)}))
 suspend fun reportFilterOptions(type:String)=json.parseToJsonElement(call("api/v1/mobile/reports/employees?type=${enc(type)}")).jsonObject
 suspend fun report(type:String)=json.parseToJsonElement(call("api/v1/mobile/reports?type=$type")).jsonObject
 suspend fun report(type:String,start:String?,end:String?,employeeId:String?,customerId:String?=null,status:String="ALL",sentiment:String="ALL",page:Int=1,leadFilters:LeadReportFilters=LeadReportFilters(),geofenceFilters:GeofenceReportFilters=GeofenceReportFilters(),employeeIds:List<String> = emptyList()):kotlinx.serialization.json.JsonObject{val parameters=mutableListOf("type=${enc(type)}","page=$page");if(type=="gps"&&start!=null)parameters.add("date=${enc(start)}")else{if(start!=null)parameters.add("start=${enc(start)}");if(end!=null)parameters.add("end=${enc(end)}")};if(employeeIds.isNotEmpty())parameters.add("employeeIds=${enc(employeeIds.joinToString(","))}") else employeeId?.let{parameters.add("employeeId=${enc(it)}")};customerId?.let{parameters.add("customerId=${enc(it)}")};if(status!="ALL")parameters.add("status=${enc(status)}");if(sentiment!="ALL")parameters.add("sentiment=${enc(sentiment)}");if(type=="advanced-check-ins"&&geofenceFilters.q.isNotBlank())parameters.add("q=${enc(geofenceFilters.q)}");parameters.addAll(leadFilters.parameters(type));parameters.addAll(geofenceFilters.parameters(type));return json.parseToJsonElement(call("api/v1/mobile/reports?${parameters.joinToString("&")}")).jsonObject}
 suspend fun reportExcel(type:String,start:String?,end:String?,employeeId:String?,customerId:String?,status:String,sentiment:String,leadFilters:LeadReportFilters=LeadReportFilters(),geofenceFilters:GeofenceReportFilters=GeofenceReportFilters(),employeeIds:List<String> = emptyList()):ByteArray=withContext(Dispatchers.IO){val parameters=mutableListOf<String>();if(type=="gps"&&start!=null)parameters.add("date=${enc(start)}")else{start?.let{parameters.add("start=${enc(it)}")};end?.let{parameters.add("end=${enc(it)}")}};if(employeeIds.isNotEmpty())parameters.add("employeeIds=${enc(employeeIds.joinToString(","))}") else employeeId?.let{parameters.add("employeeId=${enc(it)}")};customerId?.let{parameters.add("customerId=${enc(it)}")};if(status!="ALL")parameters.add("status=${enc(status)}");if(sentiment!="ALL")parameters.add("sentiment=${enc(sentiment)}");if(type=="advanced-check-ins"&&geofenceFilters.q.isNotBlank())parameters.add("q=${enc(geofenceFilters.q)}");parameters.addAll(leadFilters.parameters(type));parameters.addAll(geofenceFilters.parameters(type));val exportType=if(type=="geofence")"geofence-breaches" else type;val requestToken=session.token();val request=Request.Builder().url(BuildConfig.API_BASE_URL+"api/v1/mobile/reports/${enc(exportType)}/excel${parameters.joinToString("&",prefix=if(parameters.isEmpty())"" else "?")}").header("Accept","application/vnd.openxmlformats-officedocument.spreadsheetml.sheet").apply{requestToken?.let{header("Authorization","Bearer $it")}}.build();http.newCall(request).awaitResponse().use{response->if(!response.isSuccessful){if(response.code==401)session.invalidateIfCurrent(requestToken);if(response.code==403)session.authorizationChanged();throw ApiException(response.code,if(response.code==422)"REPORT_TOO_LARGE" else "EXPORT_FAILED")};response.body?.bytes()?:throw IOException("Empty export")}}
 suspend fun readAnalyticsConsent():JsonObject=json.parseToJsonElement(call("api/analytics/consent")).jsonObject
 suspend fun saveAnalyticsConsent(analytics:Boolean,advertising:Boolean):JsonObject=json.parseToJsonElement(call("api/analytics/consent","POST",buildJsonObject{put("analytics",analytics);put("advertising",analytics&&advertising)}.toString())).jsonObject
 suspend fun billingAnalytics(orderId:String?,eventName:String,advertisingConsent:Boolean):JsonObject=json.parseToJsonElement(call("api/v1/mobile/analytics","POST",buildJsonObject{orderId?.let{put("orderId",it)};put("eventName",eventName);put("analyticsConsent",true);put("advertisingConsent",advertisingConsent)}.toString())).jsonObject
 suspend fun cashfreeReceipt(orderId:String):ByteArray=download("api/v1/mobile/billing/cashfree/receipt?order=${enc(orderId)}")
 suspend fun cashfreeCheckout(orderId:String,action:String,analyticsConsent:Boolean=false):JsonObject = json.parseToJsonElement(call("api/v1/mobile/billing/cashfree","POST",buildJsonObject{put("orderId",orderId);put("action",action);put("analyticsConsent",analyticsConsent)}.toString())).jsonObject
 suspend fun billingCart()=json.parseToJsonElement(call("api/v1/mobile/billing/cart")).jsonObject
 suspend fun updateBillingCart(revision:Int,selection:kotlinx.serialization.json.JsonElement)=json.parseToJsonElement(call("api/v1/mobile/billing/cart","PUT",buildJsonObject{put("revision",revision);put("selection",selection)}.toString())).jsonObject
 suspend fun cancelPendingBillingOrder(orderId:String){call("api/v1/mobile/billing","POST",buildJsonObject{put("action","CANCEL_PENDING_ORDER");put("orderId",orderId);put("confirmed",true)}.toString())}
 suspend fun billing(page:Int=1)=json.decodeFromString<MobileBillingContext>(call("api/v1/mobile/billing?page=$page"));suspend fun billingQuote(request:BillingQuoteRequest)=json.decodeFromString<BillingQuote>(call("api/v1/mobile/billing","POST",json.encodeToString(request)));suspend fun createOnlineOrder(request:OnlineOrderRequest,cartRevision:Int)=json.decodeFromString<OnlineOrderResponse>(call("api/v1/mobile/billing","POST",buildJsonObject{put("action","CREATE_ONLINE_ORDER");put("idempotencyKey",request.idempotencyKey);put("cartRevision",cartRevision)}.toString()))
 suspend fun company()=json.decodeFromString<CompanyContext>(call("api/v1/mobile/company"));suspend fun updateOperations(data:OperationsSettings)=json.decodeFromString<CompanyContext>(call("api/v1/mobile/company","PATCH",json.encodeToString(CompanyUpdateRequest("operations",data))));suspend fun updateGeofence(data:GeofenceSettings)=json.decodeFromString<CompanyContext>(call("api/v1/mobile/company","PATCH",json.encodeToString(CompanyUpdateRequest("geofence",data))));suspend fun updateOfficeGeofence(data:OfficeGeofenceSettings)=json.decodeFromString<CompanyContext>(call("api/v1/mobile/company","PATCH",json.encodeToString(CompanyUpdateRequest("office_geofence",data))));suspend fun updateOfficeLocation(data:OfficeLocationSettings)=json.decodeFromString<CompanyContext>(call("api/v1/mobile/company","PATCH",json.encodeToString(CompanyUpdateRequest("office_location",data))));suspend fun updateCustomerGeofence(data:CustomerGeofenceSettings)=json.decodeFromString<CompanyContext>(call("api/v1/mobile/company","PATCH",json.encodeToString(CompanyUpdateRequest("customer_geofence",data))));suspend fun updateTravel(data:TravelRateSettings)=json.decodeFromString<CompanyContext>(call("api/v1/mobile/company","PATCH",json.encodeToString(CompanyUpdateRequest("travel",data))));suspend fun targets()=json.decodeFromString<TargetsContext>(call("api/v1/mobile/targets"));suspend fun monthlyTargets()=json.decodeFromString<MonthlyTargetsContext>(call("api/v1/mobile/targets?view=monthly"));suspend fun saveMonthlyTarget(data:MonthlyTargetSaveRequest)=json.decodeFromString<MonthlyTargetsContext>(call("api/v1/mobile/targets","POST",json.encodeToString(data)));suspend fun createTarget(data:TargetRequest)=json.decodeFromString<TargetsContext>(call("api/v1/mobile/targets","POST",json.encodeToString(data)));suspend fun editTarget(data:EditTargetRequest)=json.decodeFromString<TargetsContext>(call("api/v1/mobile/targets","PATCH",json.encodeToString(data)))
}
class ApiException(val status:Int,val code:String?=null,val distanceMeters:Double?=null,val serverMessage:String?=null):Exception("API request failed")
class ForbiddenMobileRoleException:Exception("Mobile role is not allowed")


internal fun expenseContinuationQuery(offset: Int, cursor: String?): String =
    if (cursor == null) "offset=$offset"
    else "cursor=${java.net.URLEncoder.encode(cursor, "UTF-8")}"
