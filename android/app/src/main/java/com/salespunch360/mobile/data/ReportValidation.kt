package com.salespunch360.mobile.data

import java.time.LocalDate

/** Keep each report's existing date semantics: optional target periods, financial ranges, and a single GPS day. */
fun reportDateError(type:String,start:String,end:String):String? {
 if(type=="targets"&&start.isBlank()&&end.isBlank())return null
 return try {
  val from=LocalDate.parse(start)
  val to=if(type=="gps")from else LocalDate.parse(end)
  if(to<from)"To Date must be on or after From Date." else if(type!="account"&&type!="targets"&&java.time.temporal.ChronoUnit.DAYS.between(from,to)>=366)"Date range cannot exceed 366 days." else null
 }catch(_:Exception){"Select valid report dates first."}
}
fun accountReportDateError(report:String,from:String,to:String):String? = when(report){
 "projects","budget-vs-actual"->null
 "day-book","stock-category","stock-summary","low-stock-summary","item-serial","item-batch"->reportDateError("gps",to,to)
 else->reportDateError("account",from,to)
}
