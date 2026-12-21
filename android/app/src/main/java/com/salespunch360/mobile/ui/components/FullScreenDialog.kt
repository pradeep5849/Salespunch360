package com.salespunch360.mobile.ui.components

import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.systemBarsPadding
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.DialogProperties
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat

/**
 * Reusable safe-area configuration for full-screen Android Compose dialogs.
 *
 * Keeping decorFitsSystemWindows = true ensures Android reserves status bar
 * and navigation/gesture bar space even when the dialog renders in a separate
 * window that does not propagate parent WindowInsets.
 */
internal fun safeFullScreenDialogProperties(
    dismissOnBackPress: Boolean = true,
    dismissOnClickOutside: Boolean = true,
) = DialogProperties(
    usePlatformDefaultWidth = false,
    decorFitsSystemWindows = true,
    dismissOnBackPress = dismissOnBackPress,
    dismissOnClickOutside = dismissOnClickOutside,
)

/** Apply to the root layout inside a full-screen dialog. */
internal fun Modifier.safeDialogBars(): Modifier = this.systemBarsPadding().imePadding()

/**
 * Apply to fixed bottom action rows inside full-screen dialogs and editors.
 * Reads the root window navigation-bar inset directly via ViewCompat so that
 * gesture pills and 3-button bars are cleared reliably inside Dialog windows
 * on Android 15/16 (API 35/36) edge-to-edge.
 */
@Composable
internal fun Modifier.safeDialogBottomBar(): Modifier {
    val view = LocalView.current
    val density = LocalDensity.current
    val navPx = ViewCompat.getRootWindowInsets(view)
        ?.getInsets(WindowInsetsCompat.Type.navigationBars() or WindowInsetsCompat.Type.tappableElement())
        ?.bottom ?: 0
    val navDp = with(density) { navPx.toDp() }
    return this
        .navigationBarsPadding()
        .padding(bottom = if (navDp > 0.dp) navDp else 16.dp)
        .imePadding()
}
