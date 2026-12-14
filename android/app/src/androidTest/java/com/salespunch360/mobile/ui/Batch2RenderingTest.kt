package com.salespunch360.mobile.ui

import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.test.ext.junit.runners.AndroidJUnit4
import com.salespunch360.mobile.SalesNotificationsState
import com.salespunch360.mobile.data.SalesNotification
import com.salespunch360.mobile.data.SalesNotificationsContext
import com.salespunch360.mobile.ui.theme.SalespunchTheme
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class Batch2RenderingTest {
    @get:Rule
    val rule = createComposeRule()

    @Test
    fun salesNotificationsHeaderAndCardActionsWrapCleanly() {
        rule.setContent {
            SalespunchTheme {
                SalesNotificationsScreen(
                    state = SalesNotificationsState(
                        loading = false,
                        data = SalesNotificationsContext(
                            items = listOf(
                                SalesNotification(
                                    id = "n-1",
                                    eventType = "FOLLOW_UP",
                                    title = "Follow-up due",
                                    body = "Call Acme Traders today",
                                    createdAt = "2026-12-14",
                                ),
                            ),
                            unreadCount = 1,
                        ),
                    ),
                    refresh = {},
                    read = {},
                    open = {},
                )
            }
        }
        rule.onNodeWithText("1 unread").assertIsDisplayed()
        rule.onNodeWithText("Mark all read").assertIsDisplayed()
        rule.onNodeWithText("Mark read").assertIsDisplayed()
    }

    @Test
    fun salesNotificationsShowsEmptyStateWhenNoItems() {
        var refreshed = false
        rule.setContent {
            SalespunchTheme {
                SalesNotificationsScreen(
                    state = SalesNotificationsState(
                        loading = false,
                        data = SalesNotificationsContext(items = emptyList(), unreadCount = 0),
                    ),
                    refresh = { refreshed = true },
                    read = {},
                    open = {},
                )
            }
        }
        rule.onNodeWithText("No Sales notifications yet.").assertIsDisplayed()
    }
}
