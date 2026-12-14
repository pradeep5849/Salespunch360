package com.salespunch360.mobile.account
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.booleanOrNull
data class PurchaseDraft(val customFields:Map<String,String> = emptyMap(),val type:String="PURCHASE_BILL",val branchId:String="",val vendorId:String="",val sourceDocumentId:String="",val sourcePurchaseOrderId:String="",val projectId:String="",val projectBudgetLineId:String="",val materialTreatment:String="",val vendorInvoiceNumber:String="",val vendorInvoiceDate:String="",val postingDate:String="",val paymentTerms:String="",val grnReference:String="",val purpose:String="INVENTORY_SALES",val classification:String="PURCHASE_COST",val issueDate:String=java.time.LocalDate.now().toString(),val dueDate:String="",val taxMode:String="EXCLUSIVE",val stateOfSupplyCode:String="",val reverseCharge:Boolean=false,val taxCreditTreatment:String="ELIGIBLE",val tdsRate:String="0",val notes:String="",val lines:List<SalesLineDraft> = listOf(SalesLineDraft(lineType="MATERIAL")))
data class PurchaseState(val nextCursor:String?=null,val canCreateItems:Boolean=false,val itemReturnPending:Boolean=false,val itemReturnError:String?=null,val pendingPreviewAction:String?=null,val invoiceCustomFields:List<JsonObject> = emptyList(),val accountSettings:JsonObject=JsonObject(emptyMap()),val loading:Boolean=true,val saving:Boolean=false,val query:String="",val type:String?=null,val rows:List<SalesDocumentRow> = emptyList(),val types:List<String> = emptyList(),val branches:List<SalesOption> = emptyList(),val vendors:List<SalesOption> = emptyList(),val products:List<SalesOption> = emptyList(),val services:List<SalesOption> = emptyList(),val workPackages:List<SalesOption> = emptyList(),val warehouses:List<SalesOption> = emptyList(),val projects:List<SalesOption> = emptyList(),val projectBudgetLines:List<JsonObject> = emptyList(),val batches:List<JsonObject> = emptyList(),val serials:List<JsonObject> = emptyList(),val sources:List<JsonObject> = emptyList(),val purchaseOrders:List<JsonObject> = emptyList(),val draft:PurchaseDraft?=null,val detail:JsonObject?=null,val posting:String?=null,val error:String?=null,val message:String?=null,val units:List<SalesOption> = emptyList())

fun purchaseDefaultTerms(settings:JsonObject,type:String,project:Boolean=false):String {
 if(type=="DEBIT_NOTE")return ""
 val defaults=settings["transactionDefaults"] as? JsonObject?:return ""
 if((defaults["transactionPreferences"] as? JsonObject)?.get("termsEnabled")?.jsonPrimitive?.booleanOrNull==false)return ""
 return if(project)defaults.str("projectTerms").ifBlank{defaults.str("purchaseTerms")}else defaults.str("purchaseTerms")
}

fun purchaseTermsForContextChange(previous:PurchaseDraft?,next:PurchaseDraft,settings:JsonObject):PurchaseDraft {
 if(previous==null||next.notes!=previous.notes)return next
 val previousDefault=purchaseDefaultTerms(settings,previous.type,previous.purpose=="PROJECT")
 return if(previous.notes==previousDefault)next.copy(notes=purchaseDefaultTerms(settings,next.type,next.purpose=="PROJECT"))else next
}
