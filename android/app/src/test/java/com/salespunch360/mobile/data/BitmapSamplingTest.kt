package com.salespunch360.mobile.data

import org.junit.Assert.assertEquals
import org.junit.Test

class BitmapSamplingTest {
    @Test
    fun `keeps sample size 1 when image already fits target bounds`() {
        assertEquals(1, calculateInSampleSize(800, 600, 1280, 1280))
        assertEquals(1, calculateInSampleSize(1280, 1280, 1280, 1280))
    }

    @Test
    fun `downsamples 12MP camera image to fit preview bounds`() {
        // 4000x3000 -> half=2000x1500; /1 >= 1280 -> inSampleSize=2 (2000x1500)
        assertEquals(2, calculateInSampleSize(4000, 3000, 1280, 1280))
        // 8000x6000 -> inSampleSize=4 (2000x1500)
        assertEquals(4, calculateInSampleSize(8000, 6000, 1280, 1280))
    }

    @Test
    fun `guards invalid zero or negative dimensions`() {
        assertEquals(1, calculateInSampleSize(0, 0, 1280, 1280))
        assertEquals(1, calculateInSampleSize(-1, 500, 1280, 1280))
        assertEquals(1, calculateInSampleSize(2000, 2000, 0, 1280))
    }
}
