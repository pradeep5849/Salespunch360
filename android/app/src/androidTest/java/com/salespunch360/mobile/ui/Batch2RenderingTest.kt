package com.salespunch360.mobile.ui

import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.unit.dp
import androidx.test.ext.junit.runners.AndroidJUnit4
import com.salespunch360.mobile.account.PurchaseDraft
import com.salespunch360.mobile.account.PurchaseState
import com.salespunch360.mobile.account.SalesLineDraft
import com.salespunch360.mobile.account.SalesOption
import com.salespunch360.mobile.data.SalesNotificationItem
import com.salespunch360.mobile.ui.account.purchase.PurchaseEditor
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
                    padding = PaddingValues(0.dp),
                    notifications = listOf(
                        SalesNotificationItem(
                            id = "n-1",
                            title = "Follow-up due",
                            message = "Call Acme Traders today",
                            createdAt = "2026-12-14",
                            isRead = false,
                        ),
                    ),
                    unreadCount = 1,
                    loading = false,
                    error = null,
                    onRefresh = {},
                    onMarkRead = {},
                    onMarkAllRead = {},
                    onOpenEntity = { _, _ -> },
                )
            }
        }
        rule.onNodeWithText("1 unread").assertIsDisplayed()
        rule.onNodeWithText("Mark all read").assertIsDisplayed()
        rule.onNodeWithText("Mark read").assertIsDisplayed()
    }

    @Test
    fun salesNotificationsShowsEmptyStateWhenNoItems() {
        rule.setContent {
            SalespunchTheme {
                SalesNotificationsScreen(
                    padding = PaddingValues(0.dp),
                    notifications = emptyList(),
                    unreadCount = 0,
                    loading = false,
                    error = null,
                    onRefresh = {},
                    onMarkRead = {},
                    onMarkAllRead = {},
                    onOpenEntity = { _, _ -> },
                )
            }
        }
        rule.onNodeWithText("No notifications yet.").assertIsDisplayed()
        rule.onNodeWithText("Refresh").performClick()
    }
}
