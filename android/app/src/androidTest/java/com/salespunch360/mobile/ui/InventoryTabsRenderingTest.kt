package com.salespunch360.mobile.ui

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.width
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsSelected
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.dp
import com.salespunch360.mobile.ui.account.inventory.InventoryManagementTabs
import org.junit.Assert.assertEquals
import org.junit.Rule
import org.junit.Test

class InventoryTabsRenderingTest {
    @get:Rule
    val compose = createComposeRule()

    @Test
    fun tabsExposeSelectedStateAndAllDestinationsAtNarrowLargeText() {
        val selected = mutableIntStateOf(2)
        val paths = mutableListOf<String>()
        compose.setContent {
            MaterialTheme {
                val density = LocalDensity.current
                CompositionLocalProvider(LocalDensity provides Density(density.density, 1.6f)) {
                    Box(Modifier.width(320.dp)) {
                        InventoryManagementTabs(selected.intValue) { paths.add(it) }
                    }
                }
            }
        }
        compose.onNodeWithText("Categories").performScrollTo().assertIsDisplayed().assertIsSelected()
        compose.onNodeWithText("Units").performScrollTo().assertIsDisplayed().performClick()
        compose.runOnIdle {
            assertEquals(listOf("/workspace/account/inventory/units"), paths)
            selected.intValue = 3
        }
        compose.onNodeWithText("Units").performScrollTo().assertIsSelected()
        compose.onNodeWithText("Services").performScrollTo().assertIsDisplayed().performClick()
        compose.onNodeWithText("Products").performScrollTo().assertIsDisplayed().performClick()
        compose.runOnIdle {
            assertEquals(listOf(
                "/workspace/account/inventory/units",
                "/workspace/account/inventory/catalog?type=SERVICE",
                "/workspace/account/inventory/catalog?type=PRODUCT",
            ), paths)
        }
    }
}
