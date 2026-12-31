package com.salespunch360.mobile.ui.components

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.provider.Settings
import androidx.activity.compose.LocalActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.Column
import androidx.compose.material3.Button
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.core.app.ActivityCompat
import androidx.core.content.ContextCompat
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LifecycleEventEffect

internal class CameraPermission(val access: CameraAccess, val request: () -> Unit)

@Composable
internal fun rememberCameraPermission(onGranted: () -> Unit = {}): CameraPermission {
    val activity = checkNotNull(LocalActivity.current)
    val permission = Manifest.permission.CAMERA
    val grantedAction by rememberUpdatedState(onGranted)
    fun readAccess(denied: Boolean) = cameraAccess(
        ContextCompat.checkSelfPermission(activity, permission) == PackageManager.PERMISSION_GRANTED,
        ActivityCompat.shouldShowRequestPermissionRationale(activity, permission),
        denied
    )
    var access by rememberSaveable { mutableStateOf(readAccess(false)) }
    var inFlight by rememberSaveable { mutableStateOf(false) }
    fun finishRequest() {
        inFlight = false
        access = readAccess(true)
        if (access == CameraAccess.GRANTED) grantedAction()
    }
    val systemRequest = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) {
        finishRequest()
    }
    val settings = rememberLauncherForActivityResult(ActivityResultContracts.StartActivityForResult()) {
        // Settings can return RESULT_CANCELED even when permission was granted.
        finishRequest()
    }
    LifecycleEventEffect(Lifecycle.Event.ON_RESUME) {
        access = readAccess(access == CameraAccess.SETTINGS)
    }
    return CameraPermission(access) {
        if (!inFlight) {
            access = readAccess(access == CameraAccess.SETTINGS)
            when (access) {
                CameraAccess.GRANTED -> grantedAction()
                CameraAccess.SETTINGS -> {
                    inFlight = true
                    settings.launch(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                        Uri.fromParts("package", activity.packageName, null)))
                }
                else -> {
                    inFlight = true
                    systemRequest.launch(permission)
                }
            }
        }
    }
}

@Composable
internal fun CameraPermissionButton(camera: CameraPermission, label: String, explanation: String) {
    Column(horizontalAlignment = Alignment.CenterHorizontally) {
        val action = when (camera.access) {
            CameraAccess.RATIONALE -> "Allow Camera"
            CameraAccess.SETTINGS -> "Open Settings"
            else -> label
        }
        if (camera.access == CameraAccess.RATIONALE || camera.access == CameraAccess.SETTINGS) {
            Text(explanation)
            if (camera.access == CameraAccess.SETTINGS) Text("In Permissions, select Camera and allow access.")
        }
        Button(onClick = camera.request) { Text(action) }
    }
}
