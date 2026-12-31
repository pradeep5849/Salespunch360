package com.salespunch360.mobile.ui.components

import org.junit.Assert.assertEquals
import org.junit.Test

class CameraAccessTest {
    @Test fun firstTapRequestsPermission() =
        assertEquals(CameraAccess.INITIAL, cameraAccess(false, false, false))

    @Test fun ordinaryDenialAllowsRetry() =
        assertEquals(CameraAccess.RATIONALE, cameraAccess(false, true, true))

    @Test fun rationaleSurvivesReopening() =
        assertEquals(CameraAccess.RATIONALE, cameraAccess(false, true, false))

    @Test fun deniedWithoutPromptOffersSettings() =
        assertEquals(CameraAccess.SETTINGS, cameraAccess(false, false, true))

    @Test fun grantFromSettingsWinsOverPriorDenial() =
        assertEquals(CameraAccess.GRANTED, cameraAccess(true, false, true))

    @Test fun alreadyAllowedNeedsNoPrompt() =
        assertEquals(CameraAccess.GRANTED, cameraAccess(true, false, false))
}
