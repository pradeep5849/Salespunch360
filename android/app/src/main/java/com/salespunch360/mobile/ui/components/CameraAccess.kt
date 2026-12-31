package com.salespunch360.mobile.ui.components

internal enum class CameraAccess { INITIAL, GRANTED, RATIONALE, SETTINGS }

// A false rationale before the first request does not mean permanent denial.
internal fun cameraAccess(granted: Boolean, rationale: Boolean, denied: Boolean): CameraAccess = when {
    granted -> CameraAccess.GRANTED
    rationale -> CameraAccess.RATIONALE
    denied -> CameraAccess.SETTINGS
    else -> CameraAccess.INITIAL
}
