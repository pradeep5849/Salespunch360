package com.salespunch360.mobile

import kotlinx.serialization.json.*
import org.junit.Assert.*
import org.junit.Test

class ReceiptDiscountTest {
 private fun receipt()=ReceiptState(loading=false,allowedTypes=listOf("CUSTOMER_RECEIPT"),multipleLinks=false,branchId="branch",customerId="party",invoiceId="invoice",moneyAccountId="cash",mode="CASH",amount="90",discountAmount="10",discountEnabled=true,date="2026-10-13",invoices=listOf(ReceiptInvoice("invoice","branch","party","","INV-1","100")))
 @Test fun cashAndDiscountSettleExactlyWithoutChangingCashOrRetryIdentity(){
  val state=receipt();assertNull(receiptValidation(state))
  val payload=receiptPayload(state)
  assertEquals("90",payload["amount"]!!.jsonPrimitive.content)
  val allocation=payload["allocations"]!!.jsonArray.single().jsonObject
  assertEquals("100",allocation["amount"]!!.jsonPrimitive.content)
  assertEquals("10",allocation["discountAmount"]!!.jsonPrimitive.content)
  assertEquals(payload,receiptPayload(state))
 }
 @Test fun excessiveDisabledAndMultipleInvoiceDiscountsAreRejected(){
  assertNotNull(receiptValidation(receipt().copy(discountAmount="11")))
  assertNotNull(receiptValidation(receipt().copy(discountEnabled=false)))
  assertNotNull(receiptValidation(receipt().copy(multipleLinks=true,links=mapOf("invoice" to "100"))))
  assertNotNull(receiptValidation(receipt().copy(discountAmount="0.001")))
 }
 @Test fun invoiceMustMatchBranchCustomerAndProject(){
  val state=receipt()
  assertNotNull(receiptValidation(state.copy(invoiceId="foreign")))
  assertNotNull(receiptValidation(state.copy(branchId="foreign")))
  assertNotNull(receiptValidation(state.copy(customerId="foreign")))
  assertNotNull(receiptValidation(state.copy(projectId="foreign")))
 }
 @Test fun existingMultiInvoiceAndUnusedCreditFlowIsPreserved(){
  val state=receipt().copy(multipleLinks=true,amount="110",discountAmount="",links=mapOf("invoice" to "100"))
  assertNull(receiptValidation(state))
  val allocation=receiptPayload(state)["allocations"]!!.jsonArray.single().jsonObject
  assertEquals("100",allocation["amount"]!!.jsonPrimitive.content)
  assertFalse(allocation.containsKey("discountAmount"))
 }
}
