package com.salespunch360.mobile

import android.app.Application
import com.salespunch360.mobile.data.*
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.*
import kotlinx.serialization.json.*
import org.junit.After
import org.junit.Before
import org.junit.Test
import org.junit.Assert.*
import org.mockito.Mockito.*
import kotlin.coroutines.Continuation
import kotlin.coroutines.intrinsics.COROUTINE_SUSPENDED
import kotlin.coroutines.resume

@OptIn(ExperimentalCoroutinesApi::class)
class ReportLifecycleTest {
 private val dispatcher=UnconfinedTestDispatcher()
 private lateinit var api:ApiClient
 private lateinit var app:Application
 private val options=buildJsonObject{put("employees",buildJsonArray{add(buildJsonObject{put("id","one");put("name","One")})})}
 private val report=buildJsonObject{put("rows",buildJsonArray{})}
 @Before fun setup(){Dispatchers.setMain(dispatcher);api=mock(ApiClient::class.java);app=mock(Application::class.java)}
 @After fun cleanup(){Dispatchers.resetMain()}
 @Test fun openingLoadsOnlyIndependentMetadataAndResetDoesNotFetch()=runTest{
  `when`(api.reportFilterOptions("attendance")).thenReturn(options)
  val vm=ReportsViewModel(app,api)
  assertEquals("",vm.state.value.start);assertEquals("",vm.state.value.end);verifyNoInteractions(api)
  vm.open("attendance");verify(api).reportFilterOptions("attendance");assertEquals(options,vm.state.value.options)
  vm.setEmployees(listOf("one","two"));vm.reset()
  assertTrue(vm.state.value.employeeIds.isEmpty());assertNull(vm.state.value.report)
  assertEquals("",vm.state.value.start);assertEquals(options,vm.state.value.options);verifyNoMoreInteractions(api)
 }
 @Test fun blankOrReversedDatesNeverReachReportApi()=runTest{
  `when`(api.reportFilterOptions("attendance")).thenReturn(options)
  val vm=ReportsViewModel(app,api);vm.open("attendance");vm.load().join();assertNotNull(vm.state.value.message)
  vm.setStart("2026-01-02");vm.setEnd("2026-01-01");vm.load().join()
  verify(api).reportFilterOptions("attendance");verifyNoMoreInteractions(api)
 }
 @Test fun changingFiltersAndResetDiscardDelayedReportAndNeverExportIt()=runTest{
  `when`(api.reportFilterOptions("attendance")).thenReturn(options)
  var response:Continuation<JsonObject>?=null
  doAnswer{invocation->
   @Suppress("UNCHECKED_CAST")
   val continuation=invocation.rawArguments.last() as Continuation<JsonObject>
   response=continuation;COROUTINE_SUSPENDED
  }.`when`(api).report("attendance","2026-01-01","2026-01-02",null,null,"ALL","ALL",1,LeadReportFilters(),GeofenceReportFilters(),emptyList())
  val vm=ReportsViewModel(app,api);vm.open("attendance");vm.setStart("2026-01-01");vm.setEnd("2026-01-02")
  vm.load();vm.load()
  verify(api,times(1)).report("attendance","2026-01-01","2026-01-02",null,null,"ALL","ALL",1,LeadReportFilters(),GeofenceReportFilters(),emptyList())
  vm.setEmployees(listOf("one"));vm.reset();response!!.resume(report)
  assertNull(vm.state.value.report);assertFalse(vm.state.value.loading);vm.exportExcel();assertNull(vm.state.value.export)
  verify(api).reportFilterOptions("attendance");verifyNoMoreInteractions(api)
 }
 @Test fun accountReportDoesNotRunUntilGenerateAndEditingInvalidatesExports()=runTest{
  `when`(api.accountReportOptions()).thenReturn(buildJsonObject{})
  val vm=AccountReportViewModel(app,api);vm.choose("sale-report");assertEquals("",vm.state.value.from);assertNull(vm.state.value.data)
  vm.run();assertNotNull(vm.state.value.error);vm.dates("2026-01-01","2026-01-02");vm.filter("customer","one");vm.reset()
  assertEquals("",vm.state.value.customerId);assertEquals("",vm.state.value.from);assertNull(vm.state.value.data);assertTrue(vm.state.value.appliedFilters.isEmpty())
  vm.dates("2026-01-01","2026-01-02");vm.choose("purchase-report");assertEquals("",vm.state.value.from);assertEquals("",vm.state.value.to)
  vm.export("pdf");verify(api).accountReportOptions();verifyNoMoreInteractions(api)
 }
 @Test fun accountReportRouteUsesTheSameScopedFiltersForGenerateAndExport() = runTest {
  val context = mapOf("branchId" to "selected-branch", "customerId" to "selected-customer", "projectId" to "unsupported-project", "from" to "2026-12-01", "to" to "2026-12-08")
  val expected = context - "projectId"
  val options = Json.parseToJsonElement("""{"catalogue":[{"key":"customer-ledger","filters":["customerId"]}]}""").jsonObject
  `when`(api.accountReportOptions()).thenReturn(options)
  `when`(api.accountReport("customer-ledger", expected)).thenReturn(report)
  `when`(api.accountReportExport("customer-ledger", "pdf", expected)).thenReturn(byteArrayOf(1))
  val vm = AccountReportViewModel(app, api)
  vm.choose("customer-ledger")
  vm.context(context::get)
  vm.run()
  verify(api).accountReport("customer-ledger", expected)
  assertEquals(expected, vm.state.value.appliedFilters)
  vm.export("pdf")
  verify(api).accountReportExport("customer-ledger", "pdf", expected)
  assertEquals("customer-ledger.pdf", vm.state.value.export?.first)
 }
}
