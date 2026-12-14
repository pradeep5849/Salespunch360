package com.salespunch360.mobile

import android.app.Application
import com.salespunch360.mobile.data.AccountBootstrap
import com.salespunch360.mobile.data.AccountBootstrapCompany
import com.salespunch360.mobile.data.AccountBootstrapUser
import com.salespunch360.mobile.data.AccountBranch
import com.salespunch360.mobile.data.AccountBranchContext
import com.salespunch360.mobile.data.AccountDashboard
import com.salespunch360.mobile.data.AccountEntitlement
import com.salespunch360.mobile.data.AccountHome
import com.salespunch360.mobile.data.AccountRole
import com.salespunch360.mobile.data.ApiClient
import com.salespunch360.mobile.data.ApiException
import com.salespunch360.mobile.data.ProductEdition
import java.io.IOException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.UnconfinedTestDispatcher
import kotlinx.coroutines.test.resetMain
import kotlinx.coroutines.test.runTest
import kotlinx.coroutines.test.setMain
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Test
import org.mockito.Mockito.doAnswer
import org.mockito.Mockito.doReturn
import org.mockito.Mockito.mock
import org.mockito.Mockito.never
import org.mockito.Mockito.verify

@OptIn(ExperimentalCoroutinesApi::class)
class AccountBranchContextRecoveryTest {
    @Test
    fun failedBranchRefreshKeepsThePreviousContextUntilRetryCompletes() = runTest {
        Dispatchers.setMain(UnconfinedTestDispatcher(testScheduler))
        try {
            val api = mock(ApiClient::class.java)
            val first = branch("first")
            val second = branch("second")
            val company = branch(null)
            val previousDashboard = AccountDashboard("First dashboard", "period")
            val previousHome = AccountHome(q = "First home")
            doReturn(first).`when`(api).accountBootstrap(null, false)
            doReturn(second).`when`(api).accountBootstrap("second", false)
            doReturn(company).`when`(api).accountBootstrap(null, true)
            doReturn(previousDashboard).`when`(api).accountDashboard("first", false)
            doReturn(AccountDashboard("Second dashboard", "period")).`when`(api).accountDashboard("second", false)
            doReturn(AccountDashboard("Company dashboard", "period")).`when`(api).accountDashboard(null, true)
            doReturn(previousHome).`when`(api).accountHome("", emptySet(), "first", false)
            doReturn(AccountHome(q = "Company home")).`when`(api).accountHome("", emptySet(), null, true)
            var failure: Exception? = IOException("offline")
            doAnswer {
                failure?.let { throw it }
                AccountHome(q = "Second home")
            }.`when`(api).accountHome("", emptySet(), "second", false)

            val vm = AccountViewModel(mock(Application::class.java), api)
            val detail = "/workspace/account/inventory"
            vm.select(detail)
            vm.selectBranch("foreign", false)
            verify(api, never()).accountBootstrap("foreign", false)
            assertNotNull(vm.state.value.error)
            for (error in listOf(IOException("offline"), ApiException(403))) {
                failure = error
                vm.selectBranch("second", false)
                val state = vm.state.value
                assertEquals(first, state.bootstrap)
                assertEquals(previousDashboard, state.dashboard)
                assertEquals(previousHome, state.home)
                assertEquals(detail, state.selectedPath)
                assertNotNull(state.error)
                assertFalse(state.refreshing)
            }
            failure = null
            vm.retry()
            assertEquals(second, vm.state.value.bootstrap)
            assertEquals("Second dashboard", vm.state.value.dashboard?.title)
            assertEquals("Second home", vm.state.value.home?.q)
            assertEquals("/workspace/account", vm.state.value.selectedPath)
            assertNull(vm.state.value.error)
            vm.selectBranch(null, true)
            assertEquals(company, vm.state.value.bootstrap)
            assertEquals("Company dashboard", vm.state.value.dashboard?.title)
            assertEquals("Company home", vm.state.value.home?.q)
            assertFalse(vm.back())
        } finally {
            Dispatchers.resetMain()
        }
    }

    private fun branch(id: String?) = AccountBootstrap(
        user = AccountBootstrapUser("admin", "Fixture administrator", AccountRole.ACCOUNT_ADMIN),
        company = AccountBootstrapCompany("Fixture company"),
        productEdition = ProductEdition.SALESPUNCH360_ACCOUNT,
        branch = AccountBranchContext(if (id == null) "COMPANY" else "BRANCH", id),
        availableBranches = listOf(AccountBranch("first", "First"), AccountBranch("second", "Second")),
        canConsolidate = true,
        entitlement = AccountEntitlement("ACTIVE", true),
    )
}
