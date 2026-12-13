package com.salespunch360.mobile.ui

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.width
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.mutableStateOf
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.test.assertDoesNotExist
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsFocused
import androidx.compose.ui.test.assertIsOff
import androidx.compose.ui.test.assertIsOn
import androidx.compose.ui.test.hasSetTextAction
import androidx.compose.ui.test.isFocused
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performImeAction
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.performTextInput
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.dp
import org.junit.Assert.assertEquals
import org.junit.Rule
import org.junit.Test

class LoginRenderingTest {
    @get:Rule
    val compose = createComposeRule()

    @Test
    fun narrowLargeTextLoginSupportsKeyboardRevealAndRegistration() {
        var signUp = 0
        var submitted: Triple<String, String, Boolean>? = null
        val message = mutableStateOf<String?>(null)
        val pending = mutableStateOf(false)
        compose.setContent {
            MaterialTheme {
                val density = LocalDensity.current
                CompositionLocalProvider(LocalDensity provides Density(density.density, 1.6f)) {
                    Box(Modifier.width(320.dp)) {
                        LoginScreen(message.value, pending.value, {}, { email, password, remember ->
                            submitted = Triple(email, password, remember)
                        }, { signUp++ })
                    }
                }
            }
        }
        compose.onNodeWithText("Welcome Back!").performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("Field force management, simplified").performScrollTo().assertIsDisplayed()
        compose.onNode(hasText("Email") and hasSetTextAction()).performScrollTo().performClick()
        val focusedInput = compose.onNode(isFocused() and hasSetTextAction())
        focusedInput.performTextInput("render-fixture@example.invalid")
        focusedInput.performImeAction()
        compose.onNode(hasText("Password") and hasSetTextAction()).assertIsFocused()
        focusedInput.performTextInput("fixture-password")
        compose.onNodeWithContentDescription("Show password").performClick()
        compose.onNodeWithContentDescription("Hide password").assertIsDisplayed().performClick()
        val remember = compose.onNodeWithText("Remember me")
        remember.performScrollTo().assertIsOff().performClick().assertIsOn()
        compose.onNodeWithText("Sign in").performScrollTo().performClick()
        compose.runOnIdle {
            assertEquals(Triple("render-fixture@example.invalid", "fixture-password", true), submitted)
            message.value = "Fixture sign-in error"
        }
        compose.onNodeWithText("Fixture sign-in error").performScrollTo().assertIsDisplayed()
        compose.runOnIdle { pending.value = true }
        compose.onNodeWithText("Sign in").assertDoesNotExist()
        compose.runOnIdle { pending.value = false }
        compose.onNodeWithText("Register Now").performScrollTo().performClick()
        compose.runOnIdle { assertEquals(1, signUp) }
        compose.onNode(hasText("SalesPunch360. All rights reserved.", substring = true))
            .performScrollTo().assertIsDisplayed()
    }
}
