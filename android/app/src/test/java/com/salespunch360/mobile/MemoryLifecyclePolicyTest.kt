package com.salespunch360.mobile

import android.content.ComponentCallbacks2
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class MemoryLifecyclePolicyTest {
    @Test
    fun `caps Coil memory cache at 10 percent on 4GB or low-RAM devices`() {
        assertEquals(0.10, coilMemoryCachePercent(isLowRamDevice = true, totalMemBytes = 8_000L * 1024L * 1024L), 0.0001)
        assertEquals(0.10, coilMemoryCachePercent(isLowRamDevice = false, totalMemBytes = 4_014L * 1024L * 1024L), 0.0001)
        assertEquals(0.15, coilMemoryCachePercent(isLowRamDevice = false, totalMemBytes = 8_000L * 1024L * 1024L), 0.0001)
    }

    @Test
    @Suppress("DEPRECATION")
    fun `clears Coil memory cache on UI_HIDDEN and low-memory trim levels`() {
        assertTrue(shouldClearMemoryCacheOnTrim(ComponentCallbacks2.TRIM_MEMORY_UI_HIDDEN))
        assertTrue(shouldClearMemoryCacheOnTrim(ComponentCallbacks2.TRIM_MEMORY_BACKGROUND))
        assertTrue(shouldClearMemoryCacheOnTrim(ComponentCallbacks2.TRIM_MEMORY_RUNNING_LOW))
        assertTrue(shouldClearMemoryCacheOnTrim(ComponentCallbacks2.TRIM_MEMORY_RUNNING_CRITICAL))
        assertFalse(shouldClearMemoryCacheOnTrim(ComponentCallbacks2.TRIM_MEMORY_RUNNING_MODERATE))
    }
}
