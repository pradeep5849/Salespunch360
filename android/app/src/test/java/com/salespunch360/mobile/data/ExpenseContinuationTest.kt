package com.salespunch360.mobile.data

import java.net.URLDecoder
import org.junit.Assert.assertEquals
import org.junit.Test

class ExpenseContinuationTest {
    @Test fun sendsTheServerCursorAsAnOpaqueQueryValue() {
        val cursor = "2026-10-21~2026-10-21T13:01:01.123Z~09ecaa68-50f9-43e6-839a-169600814b39"
        val query = expenseContinuationQuery(50, cursor)

        assertEquals("cursor=$cursor", URLDecoder.decode(query, "UTF-8"))
        assertEquals(false, query.contains("offset="))
    }

    @Test fun retainsOffsetPaginationForOlderServers() {
        assertEquals("offset=0", expenseContinuationQuery(0, null))
        assertEquals("offset=50", expenseContinuationQuery(50, null))
    }
}
