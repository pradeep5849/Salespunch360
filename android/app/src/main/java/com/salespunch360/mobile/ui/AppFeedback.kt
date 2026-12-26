package com.salespunch360.mobile.ui

import androidx.compose.material3.Snackbar
import androidx.compose.material3.SnackbarDuration
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.remember
import androidx.compose.ui.graphics.Color
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.asSharedFlow

data class AppFeedbackMessage(val text: String, val isError: Boolean = false)

/**
 * Global Android action feedback bus (C09).
 * Emits save/create/update/delete confirmations that remain visible even after dialogs close.
 */
object AppFeedback {
 private val _events = MutableSharedFlow<AppFeedbackMessage>(extraBufferCapacity = 8)
 val events = _events.asSharedFlow()

 fun showSuccess(text: String) {
  _events.tryEmit(AppFeedbackMessage(text, isError = false))
 }

 fun showError(text: String) {
  _events.tryEmit(AppFeedbackMessage(text, isError = true))
 }
}

@Composable
fun rememberAppFeedbackSnackbarHostState(): SnackbarHostState {
 val hostState = remember { SnackbarHostState() }
 LaunchedEffect(Unit) {
  AppFeedback.events.collect { event ->
   hostState.currentSnackbarData?.dismiss()
   hostState.showSnackbar(
    message = event.text,
    duration = SnackbarDuration.Short,
   )
  }
 }
 return hostState
}

@Composable
fun AppFeedbackSnackbarHost(hostState: SnackbarHostState) {
 SnackbarHost(hostState = hostState) { data ->
  val isError = data.visuals.message.contains("could not", ignoreCase = true) ||
   data.visuals.message.contains("failed", ignoreCase = true) ||
   data.visuals.message.contains("error", ignoreCase = true)
  Snackbar(
   snackbarData = data,
   containerColor = if (isError) Color(0xFF991B1B) else Color(0xFF065F46),
   contentColor = Color.White,
  )
 }
}
