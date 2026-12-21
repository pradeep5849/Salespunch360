package com.salespunch360.mobile.ui.components

import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.systemBarsPadding
import androidx.compose.ui.Modifier
import androidx.compose.ui.window.DialogProperties

/**
 * Reusable safe-area configuration for full-screen Android Compose dialogs.
 *
 * Keeping decorFitsSystemWindows = true ensures Android always reserves
 * status bar and navigation/gesture bar space even when the dialog renders
 * in a separate window that does not propagate parent WindowInsets.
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

/** Apply to fixed bottom action rows inside full-screen dialogs and editors. */
internal fun Modifier.safeDialogBottomBar(): Modifier = this.navigationBarsPadding().imePadding()
