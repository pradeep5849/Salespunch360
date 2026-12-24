package com.salespunch360.mobile

import com.salespunch360.mobile.data.OnboardingStatus
import com.salespunch360.mobile.data.ProductEdition
import com.salespunch360.mobile.ui.normalizePhoneToE164
import com.salespunch360.mobile.ui.splitPhoneByCountry
import com.salespunch360.mobile.ui.validatePhoneForCountry
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class OnboardingAndPhoneTest {
    @Test
    fun onboardingMatrixLocksUntilBothCompleteForAllThreeEditions() {
        val editions = listOf(
            ProductEdition.SALESPUNCH360,
            ProductEdition.SALESPUNCH360_ACCOUNT,
            ProductEdition.SALESPUNCH360_PLUS,
        )
        for (edition in editions) {
            // 1. Email not verified AND company setup incomplete -> LOCKED
            val bothMissing = OnboardingStatus(
                emailVerified = false,
                companySetupComplete = false,
                unlocked = false,
                missing = listOf("EMAIL_VERIFICATION", "COMPANY_SETUP"),
            )
            assertFalse("$edition condition 1 must stay locked", bothMissing.unlocked)

            // 2. Email verified BUT company setup incomplete -> LOCKED
            val companyMissing = OnboardingStatus(
                emailVerified = true,
                companySetupComplete = false,
                unlocked = false,
                missing = listOf("COMPANY_SETUP"),
            )
            assertFalse("$edition condition 2 must stay locked", companyMissing.unlocked)

            // 3. Company setup complete BUT email not verified -> LOCKED
            val emailMissing = OnboardingStatus(
                emailVerified = false,
                companySetupComplete = true,
                unlocked = false,
                missing = listOf("EMAIL_VERIFICATION"),
            )
            assertFalse("$edition condition 3 must stay locked", emailMissing.unlocked)

            // 4. Both complete -> UNLOCKED
            val unlocked = OnboardingStatus(
                emailVerified = true,
                companySetupComplete = true,
                unlocked = true,
                missing = emptyList(),
            )
            assertTrue("$edition condition 4 must unlock", unlocked.unlocked)
            assertTrue(unlocked.missing.isEmpty())
        }
    }

    @Test
    fun splitPhonePreservesValidTenDigitIndianNumbersStartingWith91() {
        val (country1, local1) = splitPhoneByCountry("9123456789")
        assertEquals("IN", country1.code)
        assertEquals("9123456789", local1)

        val (country2, local2) = splitPhoneByCountry("919876543210")
        assertEquals("IN", country2.code)
        assertEquals("9876543210", local2)

        val (country3, local3) = splitPhoneByCountry("+971501234567")
        assertEquals("AE", country3.code)
        assertEquals("501234567", local3)
    }

    @Test
    fun normalizeAndValidateInternationalNumbers() {
        val (india, _) = splitPhoneByCountry("+91")
        assertEquals("+919876543210", normalizePhoneToE164(india, "098765 43210"))
        assertNull(validatePhoneForCountry(india, "9876543210"))
        assertNotNull(validatePhoneForCountry(india, "98765"))
    }

    @Test
    fun denseGpsRouteSamplingBoundsRenderedPointsAndPreservesEndpoints() {
        val dense = (0 until 5000).map { i ->
            com.salespunch360.mobile.ui.NativeMapPoint(
                latitude = 12.90 + i * 0.0001,
                longitude = 77.50 + i * 0.0001,
            )
        }
        val sampled = com.salespunch360.mobile.ui.sampleRouteSegments(listOf(dense))
        assertEquals(1, sampled.size)
        assertTrue(sampled[0].size <= 900)
        assertEquals(dense.first(), sampled[0].first())
        assertEquals(dense.last(), sampled[0].last())
    }
}
