package com.salespunch360.mobile.data
import org.junit.Assert.*
import org.junit.Test
class ReportValidationTest {
 @Test fun financialAndPersonalTargetFiltersRetainMultiYearRanges(){assertNull(accountReportDateError("balance-sheet","2024-01-01","2026-12-31"));assertNull(reportDateError("targets","2024-01-01","2026-12-31"));assertNotNull(reportDateError("attendance","2024-01-01","2026-12-31"))}
 @Test fun personalTargetPeriodIsOptionalButNeverPartiallyOrReverselyApplied(){assertNull(reportDateError("targets","",""));assertNotNull(reportDateError("targets","2026-11-01",""));assertNotNull(reportDateError("targets","2026-11-02","2026-11-01"));assertNull(reportDateError("targets","2026-11-01","2026-11-02"))}
 @Test fun blankDatesDoNotGenerate(){assertNotNull(reportDateError("attendance","",""));assertNotNull(reportDateError("leads","2026-01-01",""))}
 @Test fun invalidAndReversedDatesAreRejected(){assertNotNull(reportDateError("expenses","2026-02-30","2026-03-01"));assertNotNull(reportDateError("check-ins","2026-02-02","2026-02-01"))}
 @Test fun validRangesAndGpsDayAreAccepted(){assertNull(reportDateError("attendance","2026-01-01","2026-01-02"));assertNull(reportDateError("gps","2026-01-01",""))}
 @Test fun lifetimeAndCurrentMonthReportsNeedNoArtificialDates(){assertNull(reportDateError("targets","",""));assertNull(accountReportDateError("projects","",""));assertNull(accountReportDateError("budget-vs-actual","",""))}
 @Test fun accountAsOfNeedsOnlyEndDate(){assertNotNull(accountReportDateError("stock-summary","",""));assertNull(accountReportDateError("stock-summary","","2026-01-01"));assertNotNull(accountReportDateError("sale-report","","2026-01-01"))}
}
