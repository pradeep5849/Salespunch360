package com.salespunch360.mobile.ui

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.width
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.mutableStateOf
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.dp
import com.salespunch360.mobile.data.AccountHomeParty
import com.salespunch360.mobile.ui.account.AccountHomeParties
import org.junit.Assert.assertEquals
import org.junit.Rule
import org.junit.Test

class PartyHomeRenderingTest {
    @get:Rule
    val compose = createComposeRule()

    @Test
    fun groupsPartyRowsWithLongNamesAndHandlesEmptyResults() {
        val name = "Independent Works and Components International"
        val parties = mutableStateOf(listOf(
            AccountHomeParty("a", name, "2026-10-11", "1234.50"),
            AccountHomeParty("b", "Second Party", "2026-10-10", "0"),
        ))
        var selected: String? = null
        compose.setContent {
            MaterialTheme {
                val density = LocalDensity.current
                CompositionLocalProvider(LocalDensity provides Density(density.density, 1.6f)) {
                    Box(Modifier.width(320.dp)) {
                        AccountHomeParties(parties.value) { selected = it.id }
                    }
                }
            }
        }
        compose.onNodeWithText(name).assertIsDisplayed().performClick()
        compose.onNodeWithText("Second Party").assertIsDisplayed()
        compose.onNodeWithText("Last activity 11/10/2026", useUnmergedTree = true)
            .assertIsDisplayed()
        compose.onNodeWithText("1,234.50", substring = true, useUnmergedTree = true).assertIsDisplayed()
        compose.runOnIdle {
            assertEquals("a", selected)
            parties.value = emptyList()
        }
        compose.onNodeWithText("No parties found").assertIsDisplayed()
    }
}
