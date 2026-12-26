package com.salespunch360.mobile.ui.account

import kotlinx.serialization.json.*
import kotlinx.coroutines.launch
import com.salespunch360.mobile.account.prepareDocumentShare
import com.salespunch360.mobile.account.launchDocumentShare
import com.salespunch360.mobile.account.nativePurchaseType
import com.salespunch360.mobile.account.nativeCustomerPaymentType
import com.salespunch360.mobile.account.nativeVendorPaymentType
import android.content.Intent
import android.net.Uri
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.clickable
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutVertically
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Dashboard
import androidx.compose.material.icons.filled.Home
import androidx.compose.material.icons.filled.Inventory2
import androidx.compose.material.icons.filled.Menu
import androidx.compose.material.icons.filled.Notifications
import androidx.compose.material.icons.filled.Work
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Assessment
import androidx.compose.material.icons.filled.KeyboardArrowDown
import androidx.compose.material.icons.filled.KeyboardArrowUp
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material.icons.filled.Apps
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.FilterList
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Print
import androidx.compose.material.icons.filled.Share
import androidx.compose.material.icons.filled.MoreVert
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import com.salespunch360.mobile.AccountViewModel
import com.salespunch360.mobile.data.AccountNavigationGroup
import com.salespunch360.mobile.data.Bootstrap
import com.salespunch360.mobile.ui.BranchesScreen
import com.salespunch360.mobile.ui.ChangePasswordScreen
import com.salespunch360.mobile.ui.CompanyIdentity
import com.salespunch360.mobile.ui.CompanyProfileScreen
import com.salespunch360.mobile.ui.SubscriptionScreen
import com.salespunch360.mobile.ui.account.accounting.AssetScreen
import com.salespunch360.mobile.ui.account.accounting.ChartOfAccountsScreen
import com.salespunch360.mobile.ui.account.accounting.FinancialYearScreen
import com.salespunch360.mobile.ui.account.accounting.JournalScreen
import com.salespunch360.mobile.ui.account.admin.AccountAdministrationScreen
import com.salespunch360.mobile.ui.account.admin.AccountSettingsMenuScreen
import com.salespunch360.mobile.ui.account.admin.AccountUtilityScreen
import com.salespunch360.mobile.ui.account.expense.ExpenseCategoryScreen
import com.salespunch360.mobile.ui.account.expense.ExpenseScreen
import com.salespunch360.mobile.ui.account.inventory.InventoryScreen
import com.salespunch360.mobile.ui.account.money.MoneyScreen
import com.salespunch360.mobile.ui.account.project.ProjectScreen
import com.salespunch360.mobile.ui.account.purchase.PurchaseScreen
import com.salespunch360.mobile.ui.account.purchase.VendorPaymentScreen
import com.salespunch360.mobile.ui.account.reports.AccountReportsScreen
import com.salespunch360.mobile.ui.account.sales.AccountSalesScreen
import com.salespunch360.mobile.ui.account.sales.CustomerReceiptScreen
import com.salespunch360.mobile.ui.account.sales.QuotationScreen
import java.math.BigDecimal
import java.text.NumberFormat
import java.util.Locale

private const val ACCOUNT_HOME="/workspace/account"
private const val ACCOUNT_DASHBOARD="/workspace/account/dashboard"
private const val ACCOUNT_MENU="/workspace/account/menu"

private data class AccountBottomDestination(val label:String,val path:String,val icon:ImageVector)

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun NativeAccountAuthenticatedApp(
    data:Bootstrap,
    onSwitchToSales:(()->Unit)?,
    onLogout:()->Unit,
    vm:AccountViewModel=viewModel()
){
    val state=vm.state.collectAsStateWithLifecycle().value
    val context=LocalContext.current
    var profileMenu by remember{mutableStateOf(false)}
    if(state.loading){com.salespunch360.mobile.ui.LoadingScreen("Loading Account…");return}

    val account=state.bootstrap
    val modules=account?.enabledModules.orEmpty()
    val navigation=account?.navigation.orEmpty()
    // Bootstrap navigation is already filtered by the shared module and permission policy.
    val showProjects=navigation.any{group->
        (group.items+group.children.flatMap{it.items}).any{it.label=="Projects"&&it.href=="/workspace/account/projects"}
    }
    val canStock="ACCOUNT_STOCK" in account?.effectivePermissions.orEmpty()&&"INVENTORY" in modules&&account?.itemSettings?.get("enabled")?.toString()!="false"
    val canSettings="ACCOUNT_SETTINGS" in account?.effectivePermissions.orEmpty()&&data.user.accountRole==com.salespunch360.mobile.data.AccountRole.ACCOUNT_ADMIN
    val bottom=buildList{
        add(AccountBottomDestination("Home",ACCOUNT_HOME,Icons.Default.Home))
        add(AccountBottomDestination("Dashboard",ACCOUNT_DASHBOARD,Icons.Default.Dashboard))
        if(showProjects)add(AccountBottomDestination("Projects","/workspace/account/projects",Icons.Default.Work))
        if(canStock)add(AccountBottomDestination("Items","/workspace/account/inventory",Icons.Default.Inventory2))
    }

    BackHandler(enabled=state.selectedPath!=ACCOUNT_HOME){vm.back()}
    val rootChrome=bottom.any{it.path==state.selectedPath}

    val feedbackHostState = com.salespunch360.mobile.ui.rememberAppFeedbackSnackbarHostState()
    androidx.compose.runtime.CompositionLocalProvider(LocalAccountDisplayPreferences provides AccountDisplayPreferences.from(account?.displayPreferences)){
    Scaffold(
        containerColor=Color(0xFFF7F8FC),
        topBar={if(rootChrome){
            TopAppBar(
                colors=TopAppBarDefaults.topAppBarColors(containerColor=Color.White),
                title={CompanyIdentity(data.company.name,data.company.address,data.company.logoUrl)},
                navigationIcon={IconButton(onClick={vm.select(ACCOUNT_MENU)}){Icon(Icons.Default.Menu,"Open Account menu")}},
                actions={
                    val branchUi=com.salespunch360.mobile.ui.LocalBranchUiEnabled.current
                    if(branchUi&&account?.branch!=null){
                        Surface(
                            shape=androidx.compose.foundation.shape.RoundedCornerShape(16.dp),
                            color=Color(0xFFEEF4FF),
                            modifier=Modifier.padding(end=4.dp)
                        ){
                            Text(
                                text=if(account.branch.mode=="COMPANY")"All Branches" else (account.branch.branchName?:"Branch"),
                                style=MaterialTheme.typography.labelSmall,
                                color=Color(0xFF1E4E9E),
                                fontWeight=FontWeight.SemiBold,
                                maxLines=1,
                                modifier=Modifier.padding(horizontal=10.dp,vertical=4.dp)
                            )
                        }
                    }
                    val notificationCount=account?.notifications?.pendingExpenseApprovals?:0
                    IconButton(onClick={vm.select("/workspace/account/notifications")}){
                        BadgedBox(badge={if(notificationCount>0)Badge{Text(if(notificationCount>99)"99+" else notificationCount.toString())}}){Icon(Icons.Default.Notifications,"Account notifications")}
                    }
                    Box{
                        IconButton(onClick={profileMenu=true}){
                            Surface(shape=CircleShape,color=Color(0xFFEAF3FF)){
                                Box(Modifier.size(42.dp),contentAlignment=Alignment.Center){
                                    Text(data.user.name.trim().firstOrNull()?.uppercase()?:"A",color=Color(0xFF2D6CC0),fontWeight=FontWeight.Bold)
                                }
                            }
                        }
                        DropdownMenu(expanded=profileMenu,onDismissRequest={profileMenu=false}){
                            onSwitchToSales?.let{switch->DropdownMenuItem(text={Text("Switch to Sales")},onClick={profileMenu=false;switch()})}
                            DropdownMenuItem(text={Text("Company Details")},onClick={profileMenu=false;vm.select("/workspace/company-profile")})
                            if(data.capabilities.canAccessSalesBilling)DropdownMenuItem(text={Text("Billing & Subscription")},onClick={profileMenu=false;vm.select("/workspace/billing")})
                            DropdownMenuItem(text={Text("Change Password")},onClick={profileMenu=false;vm.select("/workspace/change-password")})
                            if(canSettings)DropdownMenuItem(text={Text("Module Selection")},onClick={profileMenu=false;vm.select("/workspace/account/settings/modules")})
                            DropdownMenuItem(text={Text("Settings")},onClick={profileMenu=false;vm.select("/workspace/account/settings")})
                            HorizontalDivider()
                            DropdownMenuItem(text={Text("About & public pages")},onClick={profileMenu=false;com.salespunch360.mobile.ui.openPublicPage(context,"/")})
                            DropdownMenuItem(text={Text("Help & support")},onClick={profileMenu=false;com.salespunch360.mobile.ui.openPublicPage(context,"/help")})
                            DropdownMenuItem(text={Text("Sign out")},onClick={profileMenu=false;onLogout()})
                        }
                    }
                }
            )
        }},
        bottomBar={if(rootChrome)AccountBottomBar(bottom,state.selectedPath,vm::select)},
        snackbarHost={
            Column {
                com.salespunch360.mobile.ui.AppFeedbackSnackbarHost(feedbackHostState)
                state.error?.let{Snackbar{Row{Text(it,Modifier.weight(1f));TextButton(onClick=vm::retry){Text("Retry")}}}}
            }
        }
    ){padding->
        val sales=salesType(state.selectedPath)
        val purchase=nativePurchaseType(state.selectedPath)
        val vendorPaymentType=nativeVendorPaymentType(state.selectedPath)
        val customerPaymentType=nativeCustomerPaymentType(state.selectedPath)
        when{
            state.selectedPath==ACCOUNT_HOME->AccountHomeScreen(navigation,state.home,state.homeQuery,state.homeTypes,padding,vm::select,vm::searchHome,vm::downloadDocumentPdf,launcher=account?.transactionLauncher.orEmpty(),initialPartyMode=state.homePartyMode,onPartyMode=vm::setHomePartyMode,onSaveShareAsPreference={vm.saveShareAsPreference(it)},initialQuery=com.salespunch360.mobile.account.accountBranchQuery(state.selectedPath,account?.branch?.branchId,account?.branch?.mode=="COMPANY"))
            state.selectedPath==ACCOUNT_DASHBOARD->AccountDashboardScreen(state.dashboard,account?.branch?.branchName,state.refreshing,{vm.load(true)},padding,vm::select)
            (state.selectedPath==ACCOUNT_MENU||state.selectedPath=="/workspace/account/utilities")->AccountMenuScreen(navigation,padding,account,state.refreshing,{id,all->vm.selectBranch(id,all)}){href->openAccountPath(context,href,vm::select)}
            state.selectedPath.substringBefore("?")=="/workspace/account/expenses/categories"->ExpenseCategoryScreen(padding,initialQuery=com.salespunch360.mobile.account.accountBranchQuery(state.selectedPath,account?.branch?.branchId,account?.branch?.mode=="COMPANY"))
            state.selectedPath.startsWith("/workspace/account/sales/")->AccountSalesScreen(null,padding,vm::select,initialDocumentId=android.net.Uri.parse(state.selectedPath).lastPathSegment)
            state.selectedPath.startsWith("/workspace/account/purchases/")->PurchaseScreen(null,padding,initialDocumentId=android.net.Uri.parse(state.selectedPath).lastPathSegment,navigate=vm::select)
            state.selectedPath.startsWith("/workspace/account/settlements/")->com.salespunch360.mobile.ui.account.PaymentDetailScreen(android.net.Uri.parse(state.selectedPath).pathSegments.getOrNull(3).orEmpty(),padding,vm::select,vm::back)
            state.selectedPath.substringBefore("?")=="/workspace/account/expenses"&&queryValue(state.selectedPath,"view")!="transactions"->com.salespunch360.mobile.ui.account.expense.ExpenseOverviewScreen(padding,initialQuery=com.salespunch360.mobile.account.accountBranchQuery(state.selectedPath,account?.branch?.branchId,account?.branch?.mode=="COMPANY"),onNavigate=vm::select,onBack=vm::back)
            state.selectedPath.startsWith("/workspace/account/expenses")->ExpenseScreen(padding,initialType=android.net.Uri.parse(state.selectedPath).getQueryParameter("type"),initialCreate=state.selectedPath.substringBefore("?")=="/workspace/account/expenses/new",initialExpenseId=android.net.Uri.parse(state.selectedPath).lastPathSegment?.takeIf{it!="expenses"&&it!="new"},initialCategoryId=queryValue(state.selectedPath,"categoryId"),initialQuery=com.salespunch360.mobile.account.accountBranchQuery(state.selectedPath,account?.branch?.branchId,account?.branch?.mode=="COMPANY"))
            state.selectedPath=="/workspace/account/projects/actions"->com.salespunch360.mobile.ui.account.project.ProjectActionsScreen(padding,vm::select,vm::back)
            state.selectedPath.startsWith("/workspace/account/projects/material")->com.salespunch360.mobile.ui.account.project.ProjectMaterialScreen(padding,initialProjectId=android.net.Uri.parse(state.selectedPath).getQueryParameter("projectId"))
            state.selectedPath.startsWith("/workspace/account/projects")->ProjectScreen(padding,vm::select,initialProjectId=android.net.Uri.parse(state.selectedPath).getQueryParameter("projectId")?:android.net.Uri.parse(state.selectedPath).pathSegments.getOrNull(3)?.takeIf{it!="new"},initialCreate=android.net.Uri.parse(state.selectedPath).path?.endsWith("/projects/new")==true)
            state.selectedPath.substringBefore("?")=="/workspace/account/money/party-transfers"->com.salespunch360.mobile.ui.account.money.PartyTransferScreen(padding,vm::select,vm::back)
            state.selectedPath.startsWith("/workspace/account/money/party-transfers/")->com.salespunch360.mobile.ui.account.money.PartyTransferDetailScreen(android.net.Uri.parse(state.selectedPath).lastPathSegment.orEmpty(),padding,vm::back,canReverse=data.user.accountRole==com.salespunch360.mobile.data.AccountRole.ACCOUNT_ADMIN&&"ACCOUNT_MONEY_ENTRY" in account?.effectivePermissions.orEmpty()&&"ACCOUNT_JOURNAL_POST" in account?.effectivePermissions.orEmpty())
            state.selectedPath.startsWith("/workspace/account/money/cheques")->com.salespunch360.mobile.ui.account.money.ChequeScreen(padding,initialQuery=com.salespunch360.mobile.account.accountBranchQuery(state.selectedPath,account?.branch?.branchId,account?.branch?.mode=="COMPANY"),onNavigate=vm::select)
            state.selectedPath.substringBefore("?")=="/workspace/account/money/capital/funding"->com.salespunch360.mobile.ui.account.money.AssetFundingScreen(padding,com.salespunch360.mobile.account.accountBranchQuery(state.selectedPath,account?.branch?.branchId,account?.branch?.mode=="COMPANY"),vm::back)
            moneyMode(state.selectedPath)!=null->MoneyScreen(moneyMode(state.selectedPath)!!,padding,initialOwnerId=android.net.Uri.parse(state.selectedPath).pathSegments.getOrNull(4),initialQuery=com.salespunch360.mobile.account.accountBranchQuery(state.selectedPath,account?.branch?.branchId,account?.branch?.mode=="COMPANY"),onFunding={val scope=com.salespunch360.mobile.account.accountBranchQuery(state.selectedPath,account?.branch?.branchId,account?.branch?.mode=="COMPANY");vm.select("/workspace/account/money/capital/funding"+if(scope.isBlank())""else"?$scope")})
            state.selectedPath.startsWith("/workspace/account/accounting/accounts")->ChartOfAccountsScreen(padding)
            state.selectedPath.startsWith("/workspace/account/accounting/cost-centres")->ChartOfAccountsScreen(padding,true)
            state.selectedPath.startsWith("/workspace/account/accounting/new")->JournalScreen(padding=padding)
            state.selectedPath.startsWith("/workspace/account/accounting/journals")->JournalScreen(padding=padding,initialJournalId=android.net.Uri.parse(state.selectedPath).pathSegments.getOrNull(4))
            state.selectedPath.startsWith("/workspace/account/accounting/opening")->JournalScreen(padding=padding,opening=true)
            state.selectedPath.startsWith("/workspace/account/assets")->AssetScreen(padding,onNavigate=vm::select,initialCreate=state.selectedPath.substringBefore("?").endsWith("/new"),initialBranchId=queryValue(state.selectedPath,"branchId"),initialAssetId=android.net.Uri.parse(state.selectedPath).pathSegments.getOrNull(3)?.takeIf{it!="new"})
            state.selectedPath.substringBefore("?")=="/workspace/account/utilities/financial-year/numbering"->com.salespunch360.mobile.ui.account.accounting.NumberingRestartScreen(padding,vm::back)
            state.selectedPath.startsWith("/workspace/account/utilities/financial-year")->FinancialYearScreen(false,padding,onRestartNumbering=if(data.user.accountRole==com.salespunch360.mobile.data.AccountRole.ACCOUNT_ADMIN){ {vm.select("/workspace/account/utilities/financial-year/numbering")} }else null)
            state.selectedPath.startsWith("/workspace/account/utilities/period-locks")->FinancialYearScreen(true,padding)
            state.selectedPath.substringBefore("?")=="/workspace/account/tax/reports"->AccountReportsScreen("gst-party",padding,initialQuery=com.salespunch360.mobile.account.accountBranchQuery(state.selectedPath,account?.branch?.branchId,account?.branch?.mode=="COMPANY"),onNavigate=vm::select)
            state.selectedPath.startsWith("/workspace/account/reports")->AccountReportsScreen(reportName(state.selectedPath),padding,initialQuery=android.net.Uri.parse(state.selectedPath).query.orEmpty(),onNavigate=vm::select)
            state.selectedPath.substringBefore("?")=="/workspace/account/utilities/audit"->com.salespunch360.mobile.ui.account.admin.AuditHistoryScreen(padding)
            utilityMode(state.selectedPath)!=null->AccountUtilityScreen(utilityMode(state.selectedPath)!!,padding,initialImportType=queryValue(state.selectedPath,"type")?:"CUSTOMERS",initialImportId=state.selectedPath.substringBefore("?").substringAfter("/utilities/import/", "").takeIf { id -> runCatching { java.util.UUID.fromString(id).toString() == id }.getOrDefault(false) },initialExportType=queryValue(state.selectedPath,"type"),backupMode=queryValue(state.selectedPath,"mode"),onNavigate=vm::select)
            adminMode(state.selectedPath)!=null->AccountAdministrationScreen(adminMode(state.selectedPath)!!,padding,vm::select,initialQuery=com.salespunch360.mobile.account.accountBranchQuery(state.selectedPath,account?.branch?.branchId,account?.branch?.mode=="COMPANY"))
            state.selectedPath=="/workspace/company-profile"->Box(Modifier.padding(padding)){CompanyProfileScreen()}
            state.selectedPath=="/workspace/employees"->AccountAdministrationScreen("users",padding)
            state.selectedPath=="/workspace/account/settings"->AccountSettingsMenuScreen(padding,vm::select,vm::back)
            state.selectedPath=="/workspace/branches"||state.selectedPath=="/workspace/account/settings/multi-branch"->Box(Modifier.padding(padding)){if(data.user.salesRole==com.salespunch360.mobile.data.MobileRole.PRIMARY_ADMIN)BranchesScreen() else Column(Modifier.padding(16.dp)){Text("Settings unavailable",style=MaterialTheme.typography.headlineSmall);Text("Your current role cannot manage these settings.")}}
            state.selectedPath=="/workspace/billing"->Box(Modifier.padding(padding)){if(data.capabilities.canAccessSalesBilling)SubscriptionScreen()else Text("This page is not available for your account.")}
            state.selectedPath=="/workspace/change-password"->Box(Modifier.padding(padding)){ChangePasswordScreen()}
            state.selectedPath.substringBefore("?") in setOf("/workspace/account/inventory","/workspace/account/inventory/catalog")->com.salespunch360.mobile.ui.account.inventory.AccountItemsScreen(padding,canSettings,vm::select,initialQuery=android.net.Uri.parse(state.selectedPath).query.orEmpty(),quantityDecimals=account?.itemSettings?.get("quantityDecimals")?.jsonPrimitive?.intOrNull?:2,catalogMode=state.selectedPath.substringBefore("?").endsWith("/catalog"))
            state.selectedPath.substringBefore("?")=="/workspace/account/inventory/items/new"->com.salespunch360.mobile.ui.account.inventory.AddItemScreen(vm::back,vm::select,initialService=queryValue(state.selectedPath,"kind")=="services")
            state.selectedPath=="/workspace/account/inventory/online-store"->com.salespunch360.mobile.ui.account.inventory.OnlineStoreScreen(padding){vm.back()}
            state.selectedPath=="/workspace/account/inventory/item-settings"&&canSettings->AccountAdministrationScreen("item-settings",padding)
            state.selectedPath=="/workspace/account/inventory/categories"->com.salespunch360.mobile.ui.account.inventory.CategoriesManagementScreen(vm::back,vm::select)
            state.selectedPath=="/workspace/account/inventory/units"->com.salespunch360.mobile.ui.account.inventory.UnitsManagementScreen(vm::back,vm::select)
            state.selectedPath.startsWith("/workspace/account/inventory/active")->com.salespunch360.mobile.ui.account.inventory.ActiveItemsManagementScreen(queryValue(state.selectedPath,"mode")=="activate",vm::back)
            state.selectedPath.substringBefore("?").endsWith("/inventory/stock-summary")->com.salespunch360.mobile.ui.account.inventory.StockSummaryScreen(padding,initialQuery=android.net.Uri.parse(state.selectedPath).query.orEmpty())
            inventoryMode(state.selectedPath)!=null->InventoryScreen(inventoryMode(state.selectedPath)!!,padding,initialQuery=android.net.Uri.parse(state.selectedPath).query.orEmpty())
            state.selectedPath.startsWith("/workspace/account/quotations")->QuotationScreen(padding,navigate=vm::select,initialDocumentId=android.net.Uri.parse(state.selectedPath).lastPathSegment?.takeIf{it!="quotations"&&it!="new"})
            vendorPaymentType!=null->VendorPaymentScreen(padding,duplicateId=queryValue(state.selectedPath,"duplicateId"),initialBranchId=android.net.Uri.parse(state.selectedPath).getQueryParameter("branchId"),requestedType=vendorPaymentType)
            purchase!=null->PurchaseScreen(purchase,padding,queryValue(state.selectedPath,"projectId"),initialOrderId=queryValue(state.selectedPath,"orderId"),initialBranchId=queryValue(state.selectedPath,"branchId"),navigate=vm::select)
            customerPaymentType!=null->CustomerReceiptScreen(padding,duplicateId=queryValue(state.selectedPath,"duplicateId"),initialProjectId=queryValue(state.selectedPath,"projectId"),requestedType=customerPaymentType,initialBranchId=queryValue(state.selectedPath,"branchId"))
            sales!=null->AccountSalesScreen(sales,padding,vm::select,initialOrderId=queryValue(state.selectedPath,"orderId"),initialQuotationId=queryValue(state.selectedPath,"quotationId"),initialQuotationRevisionId=queryValue(state.selectedPath,"quotationRevisionId"),initialDuplicateId=queryValue(state.selectedPath,"duplicateId"),initialProjectId=queryValue(state.selectedPath,"projectId"),projectMode=queryValue(state.selectedPath,"project")!=null||queryValue(state.selectedPath,"projectId")!=null,initialBranchId=android.net.Uri.parse(state.selectedPath).getQueryParameter("branchId"),initialSourceDocumentId=android.net.Uri.parse(state.selectedPath).getQueryParameter("sourceDocumentId"))
            masterKind(state.selectedPath)!=null->AccountMasterScreen(masterKind(state.selectedPath)!!,padding,initialCreate=state.selectedPath.substringBefore("?")=="/workspace/account/customers/new",canCreate=masterKind(state.selectedPath)!="customers"||"ACCOUNT_ACCOUNTS" in account?.effectivePermissions.orEmpty(),initialBranchId=android.net.Uri.parse(state.selectedPath).getQueryParameter("branchId")?:account?.branch?.branchId,onCreated={branch->vm.setHomePartyMode(true);if(branch!=null&&account?.branch?.mode!="COMPANY"&&branch!=account?.branch?.branchId)vm.selectBranch(branch,false)else{vm.searchHome("");vm.select(ACCOUNT_HOME)}},onCancel={vm.back()})
            else->NativeDestinationNotice(Modifier.padding(padding),titleFor(state.selectedPath,navigation))
        }
    }
}

}

@Composable
private fun AccountBottomBar(items:List<AccountBottomDestination>,current:String,navigate:(String)->Unit){
    NavigationBar(containerColor=Color.White,tonalElevation=4.dp){
        items.forEach{item->
            val selected=when(item.path){
                ACCOUNT_HOME->current==ACCOUNT_HOME
                ACCOUNT_DASHBOARD->current==ACCOUNT_DASHBOARD
                "/workspace/account/inventory"->current.startsWith("/workspace/account/inventory")
                "/workspace/account/projects"->current.startsWith("/workspace/account/projects")
                ACCOUNT_MENU->current==ACCOUNT_MENU
                else->current==item.path
            }
            NavigationBarItem(
                selected=selected,
                onClick={navigate(item.path)},
                icon={Icon(item.icon,item.label)},
                label={Text(accountLabel(item.label),maxLines=1)}
            )
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun AccountHomeScreen(
    groups:List<AccountNavigationGroup>,
    home:com.salespunch360.mobile.data.AccountHome?,
    homeQuery:String,
    homeTypes:Set<String>,
    padding:PaddingValues,
    navigate:(String)->Unit,
    search:(String,Set<String>)->Unit,
    pdf:(String,String,(ByteArray)->Unit,(String)->Unit)->Unit,
    launcher:List<com.salespunch360.mobile.data.AccountLauncherGroup> = emptyList(),initialPartyMode:Boolean=false,onPartyMode:(Boolean)->Unit={},onSaveShareAsPreference:(String)->Unit={},initialQuery:String=""
){
    val context=LocalContext.current
    val all=groups.flatMap{it.items+it.children.flatMap{child->child.items}}
    val shareScope=rememberCoroutineScope()
    var transactionMenu by remember{mutableStateOf<com.salespunch360.mobile.data.AccountHomeTransaction?>(null)}
    var sharePending by remember{mutableStateOf(false)}
    var shareError by remember{mutableStateOf<String?>(null)}
    var shareChoice by remember{mutableStateOf<com.salespunch360.mobile.data.AccountHomeTransaction?>(null)}
    fun export(tx:com.salespunch360.mobile.data.AccountHomeTransaction,images:Boolean){
        if(sharePending||(tx.sourceKind!="COMMERCIAL"&&tx.printType==null))return
        sharePending=true;shareError=null;shareChoice=null
        pdf(tx.printType?:tx.type,tx.id,{bytes->shareScope.launch{try{val files=prepareDocumentShare(context,tx.documentNumber,bytes,images);launchDocumentShare(context,files,images)}catch(error:kotlinx.coroutines.CancellationException){throw error}catch(error:Exception){shareError=error.message?:"Sharing failed. Please try again."}finally{sharePending=false}}},{error->sharePending=false;shareError=error})
    }
    val canEditSharePref=all.any{it.href=="/workspace/account/settings/transactions"}
    var makeShareDefault by remember(shareChoice?.id){mutableStateOf(false)}
    if(shareChoice!=null)ModalBottomSheet(onDismissRequest={shareChoice=null}){Column(Modifier.fillMaxWidth().padding(16.dp)){Text("Share transaction",style=MaterialTheme.typography.titleLarge);TextButton(onClick={if(makeShareDefault&&canEditSharePref)onSaveShareAsPreference("IMAGE");shareChoice?.let{export(it,true)}}){Text("Share as Image")};TextButton(onClick={if(makeShareDefault&&canEditSharePref)onSaveShareAsPreference("PDF");shareChoice?.let{export(it,false)}}){Text("Share as PDF")};if(canEditSharePref){Row(Modifier.fillMaxWidth(),verticalAlignment=Alignment.CenterVertically){Checkbox(checked=makeShareDefault,onCheckedChange={makeShareDefault=it});Text("Make this as default")};TextButton(onClick={shareChoice=null;navigate("/workspace/account/settings/transactions")}){Text("Transaction Settings")}}}}
    transactionMenu?.let{tx->ModalBottomSheet(onDismissRequest={transactionMenu=null}){Column(Modifier.fillMaxWidth().padding(16.dp)){
        Text("${tx.documentNumber} · More",style=MaterialTheme.typography.titleLarge)
        if(tx.type=="SALES_INVOICE"&&all.any{it.href=="/workspace/account/transactions/new?type=SALES_INVOICE"})TextButton(onClick={transactionMenu=null;navigate("/workspace/account/transactions/new?type=SALES_INVOICE&duplicateId=${tx.id}")}){Text("Duplicate")}
        if(tx.type=="SALES_INVOICE"&&tx.status=="POSTED"){
            TextButton(onClick={transactionMenu=null;navigate("/workspace/account/transactions/new?type=CREDIT_NOTE&sourceDocumentId=${tx.id}")}){Text("Return")}
            TextButton(onClick={transactionMenu=null;navigate("/workspace/account/transactions/new?type=DELIVERY_CHALLAN&sourceDocumentId=${tx.id}")}){Text("Delivery Challan")}
        }
        TextButton(onClick={transactionMenu=null;navigate(tx.detailHref?.let{if(tx.sourceKind=="SETTLEMENT")"$it?type=${tx.printType?:tx.type}" else it}?:if(tx.type=="SALES_INVOICE")"/workspace/account/sales/${tx.id}" else "/workspace/account/transactions/${tx.id}")}){Text(if(tx.sourceKind=="COMMERCIAL")"Payment History" else "View details")}
        TextButton(enabled=!sharePending&&(tx.sourceKind=="COMMERCIAL"||tx.printType!=null),onClick={transactionMenu=null;export(tx,false)}){Text("Share as PDF")}
        TextButton(enabled=false,onClick={}){Text("Generate e-Invoice · Coming later")}
    }}}
    if(shareError!=null)AlertDialog(onDismissRequest={shareError=null},title={Text("Could not share document")},text={Text(shareError.orEmpty())},confirmButton={TextButton(onClick={shareError=null}){Text("OK")}})
    var partyMode by rememberSaveable(initialPartyMode){mutableStateOf(initialPartyMode)}
    var query by rememberSaveable(homeQuery){mutableStateOf(homeQuery)}
    var filterOpen by rememberSaveable{mutableStateOf(false)}
    var addLauncherOpen by rememberSaveable{mutableStateOf(false)}
    var moreContext by rememberSaveable{mutableStateOf<String?>(null)}
    var draftTypes by remember(homeTypes,filterOpen){mutableStateOf(homeTypes)}
    val listState=rememberLazyListState()
    val floatingVisible by remember{derivedStateOf{!listState.isScrollInProgress}}
    val filters=listOf(
        "SALES_INVOICE" to "Sale","SALES_ORDER" to "Sale Order","CREDIT_NOTE" to "Credit Note","PURCHASE_BILL" to "Purchase",
        "PURCHASE_ORDER" to "Purchase Order","DEBIT_NOTE" to "Debit Note","CUSTOMER_RECEIPT" to "Payment-In","VENDOR_PAYMENT" to "Payment-Out",
        "ESTIMATE" to "Estimate","PROFORMA_INVOICE" to "Proforma Invoice","EXPENSE" to "Expense","DELIVERY_CHALLAN" to "Delivery Challan",
        "P2P_RECEIVED" to "Party To Party [Rcvd]","P2P_PAID" to "Party To Party [Paid]","SALE_FA" to "Sale FA","PURCHASE_FA" to "Purchase FA",
        "SALE_CANCELLED" to "Sale [Cancelled]","JOB_WORK_OUT" to "Job work out (Challan)","SUBCONTRACT_PURCHASE" to "Purchase (Job work)","SALE_REPEATING" to "Sale [Repeating]"
    )
    val transactionMore=listOf("Bank Accounts" to "/workspace/account/money/bank-accounts","Day Book" to "/workspace/account/reports/general-ledger","All Txns Report" to "/workspace/account/transactions","Profit & Loss" to "/workspace/account/reports/profit-loss","Balance Sheet" to "/workspace/account/reports/balance-sheet","Billwise PnL" to "/workspace/account/reports/invoices","Print Settings" to "/workspace/account/settings/print-templates","Txn SMS Settings" to "")
    val partyMore=listOf("All Parties Report" to "/workspace/account/reports/customers","Import Party" to "/workspace/account/utilities/import","Partywise P&L" to "/workspace/account/reports/customers")
    val transactionActions=listOf("Add Txn" to (all.firstOrNull{it.href.contains("transactions/new")||it.label.contains("invoice",true)}?.href?:"/workspace/account/transactions/new?type=SALES_INVOICE"),"Sale Report" to "/workspace/account/reports/invoices","Txn Settings" to "/workspace/account/settings/transactions","Show All" to "")
    val partyActions=listOf("Network" to "","Party Statement" to "/workspace/account/reports/customer-ledger","Party Settings" to "/workspace/account/settings/custom-fields","Show All" to "")
    val actions=if(partyMode)partyActions else transactionActions

    Box(Modifier.fillMaxSize().padding(padding)){
        LazyColumn(state=listState,modifier=Modifier.fillMaxSize(),contentPadding=PaddingValues(start=16.dp,top=16.dp,end=16.dp,bottom=92.dp),verticalArrangement=Arrangement.spacedBy(10.dp)){
            item{AccountSegmentedTabs(partyMode){next->partyMode=next;onPartyMode(next);query="";search("",emptySet())}}
            item{
                ElevatedCard(Modifier.fillMaxWidth(),colors=CardDefaults.elevatedCardColors(containerColor=Color.White)){
                    Column(Modifier.padding(16.dp),verticalArrangement=Arrangement.spacedBy(12.dp)){
                        Text("Quick Links",style=MaterialTheme.typography.titleMedium,fontWeight=FontWeight.SemiBold)
                        Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.spacedBy(6.dp)){
                            actions.forEach{action->
                                val enabled=action.second.isNotBlank()||action.first=="Show All"
                                Column(Modifier.weight(1f).clickable(enabled=enabled){if(action.first=="Add Txn")addLauncherOpen=true else if(action.first=="Show All")moreContext=if(partyMode)"party" else "transaction" else navigate(action.second)}.padding(vertical=8.dp),horizontalAlignment=Alignment.CenterHorizontally){
                                    Surface(shape=RoundedCornerShape(12.dp),color=Color(0xFFEFF6FF)){Icon(when(action.first){"Add Txn"->Icons.Default.Add;"Sale Report"->Icons.Default.Assessment;"Txn Settings"->Icons.Default.Settings;else->Icons.Default.Apps},action.first,Modifier.padding(10.dp),tint=Color(0xFF2563EB))}
                                    Spacer(Modifier.height(6.dp));Text(action.first,style=MaterialTheme.typography.labelMedium,maxLines=2)
                                    if(!enabled)Text("Later",style=MaterialTheme.typography.labelSmall,color=Color(0xFF64748B))
                                }
                            }
                        }
                    }
                }
            }
            item{
                Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.spacedBy(6.dp),verticalAlignment=Alignment.CenterVertically){
                    OutlinedTextField(query,{query=it},placeholder={Text(if(partyMode)"Search parties" else "Search party or document")},singleLine=true,modifier=Modifier.weight(1f),leadingIcon={Icon(Icons.Default.Search,null)},trailingIcon={IconButton(onClick={search(query,homeTypes)}){Icon(Icons.Default.Search,"Search")}})
                    if(!partyMode)OutlinedIconButton(onClick={draftTypes=homeTypes;filterOpen=true}){Icon(Icons.Default.FilterList,"Filter transactions")}
                }
            }
            if(!partyMode){
                items(home?.unavailableFilters.orEmpty(),key={"unavailable:${it.key}"}){entry->Text(entry.message,color=MaterialTheme.colorScheme.onSurface)}
                items(home?.transactions.orEmpty(),key={"${it.sourceKind}:${it.id}"}){tx->
                    ElevatedCard(Modifier.fillMaxWidth()){
                        Column(Modifier.padding(16.dp),verticalArrangement=Arrangement.spacedBy(10.dp)){
                            Row(Modifier.fillMaxWidth().clickable{navigate(tx.detailHref?.let{if(tx.sourceKind=="SETTLEMENT")"$it?type=${tx.printType?:tx.type}" else it}?:if(tx.type=="SALES_INVOICE")"/workspace/account/sales/${tx.id}" else "/workspace/account/transactions/${tx.id}")},horizontalArrangement=Arrangement.spacedBy(8.dp)){
                                Column(Modifier.weight(1f),verticalArrangement=Arrangement.spacedBy(6.dp)){
                                    Text(tx.partyName,fontWeight=FontWeight.SemiBold)
                                    val paid=tx.type=="SALES_INVOICE"&&tx.status=="POSTED"&&tx.paymentStatus=="PAID"
                                    Surface(shape=RoundedCornerShape(4.dp),color=if(paid)Color(0xFFDCFCE7)else Color(0xFFFFEDD5)){Text(com.salespunch360.mobile.account.homePaymentLabel(tx.type,tx.status,tx.paymentStatus),Modifier.padding(horizontal=6.dp,vertical=3.dp),color=if(paid)Color(0xFF166534)else Color(0xFF9A3412),style=MaterialTheme.typography.labelSmall)}
                                }
                                Column(Modifier.weight(1f),horizontalAlignment=Alignment.End){Text("#${tx.documentNumber}",fontWeight=FontWeight.SemiBold);Text(accountDate(tx.issueDate),style=MaterialTheme.typography.bodySmall)}
                            }
                            Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.SpaceBetween){Column{Text("Amount",style=MaterialTheme.typography.labelSmall);Text(formatMetric(tx.grandTotal,"MONEY"))};if(tx.showBalance)Column(horizontalAlignment=Alignment.End){Text(tx.balanceLabel,style=MaterialTheme.typography.labelSmall);Text(formatMetric(tx.balanceDue,"MONEY"))}}
                            HorizontalDivider()
                            Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.SpaceEvenly){IconButton(enabled=!sharePending&&(tx.sourceKind=="COMMERCIAL"||tx.printType!=null),onClick={export(tx,false)}){Icon(Icons.Default.Print,"Print ${tx.documentNumber}")};IconButton(enabled=!sharePending&&(tx.sourceKind=="COMMERCIAL"||tx.printType!=null),onClick={when(home?.shareAs){"PDF"->export(tx,false);"IMAGE"->export(tx,true);else->shareChoice=tx}}){Icon(Icons.Default.Share,"Share ${tx.documentNumber}")};IconButton(onClick={transactionMenu=tx}){Icon(Icons.Default.MoreVert,"More ${tx.documentNumber}")}}
                        }
                    }
                }
            }else{
                item{
                    AccountHomeParties(home?.parties.orEmpty()) { party ->
                        navigate("/workspace/account/customers?q=${Uri.encode(party.name)}")
                    }
                }
            }
        }
        AnimatedVisibility(visible=floatingVisible&&(if(partyMode)all.any{it.href=="/workspace/account/customers"}else all.any{it.href=="/workspace/account/transactions/new?type=SALES_INVOICE"}),modifier=Modifier.align(Alignment.BottomEnd).padding(16.dp),enter=fadeIn()+slideInVertically{it/2},exit=fadeOut()+slideOutVertically{it/2}){
            ExtendedFloatingActionButton(onClick={navigate(if(partyMode)"/workspace/account/customers/new?${com.salespunch360.mobile.account.moneyContextQuery(initialQuery)}" else "/workspace/account/transactions/new?type=SALES_INVOICE")},icon={Icon(Icons.Default.Add,null)},text={Text(if(partyMode)"Add New Party" else "New Sale")})
        }
    }
    if(filterOpen)ModalBottomSheet(onDismissRequest={filterOpen=false},dragHandle=null){
        Column(Modifier.fillMaxWidth().heightIn(max=640.dp)){
            Row(Modifier.fillMaxWidth().padding(16.dp),horizontalArrangement=Arrangement.SpaceBetween,verticalAlignment=Alignment.CenterVertically){Text("Filter By",style=MaterialTheme.typography.titleLarge,fontWeight=FontWeight.Bold);IconButton(onClick={filterOpen=false}){Icon(Icons.Default.Close,"Close")}}
            LazyColumn(Modifier.weight(1f)){items(filters){filter->Row(Modifier.fillMaxWidth().clickable{draftTypes=if(filter.first in draftTypes)draftTypes-filter.first else draftTypes+filter.first}.padding(horizontal=16.dp,vertical=6.dp),verticalAlignment=Alignment.CenterVertically){Checkbox(filter.first in draftTypes,{checked->draftTypes=if(checked)draftTypes+filter.first else draftTypes-filter.first});Text(filter.second)}}}
            Surface(shadowElevation=8.dp){Row(Modifier.fillMaxWidth().padding(16.dp),horizontalArrangement=Arrangement.spacedBy(12.dp)){OutlinedButton(onClick={draftTypes=emptySet()},Modifier.weight(1f)){Text("Clear")};Button(onClick={search(query,draftTypes);filterOpen=false},Modifier.weight(1f)){Text("Apply")}}}
        }
    }
    if(addLauncherOpen) AddTransactionLauncher(launcher,onDismiss={addLauncherOpen=false}){path->addLauncherOpen=false;navigate(path)}
    moreContext?.let{kind->ModalBottomSheet(onDismissRequest={moreContext=null},dragHandle=null){Column(Modifier.fillMaxWidth().padding(bottom=24.dp)){Row(Modifier.fillMaxWidth().padding(16.dp),horizontalArrangement=Arrangement.SpaceBetween,verticalAlignment=Alignment.CenterVertically){Text("More Options",style=MaterialTheme.typography.titleLarge,fontWeight=FontWeight.Bold);IconButton(onClick={moreContext=null}){Icon(Icons.Default.Close,"Close")}};(if(kind=="transaction")transactionMore else partyMore).forEach{option->ListItem(headlineContent={Text(option.first)},leadingContent={Icon(Icons.Default.Apps,null)},modifier=Modifier.clickable(enabled=option.second.isNotBlank()){moreContext=null;navigate(option.second)});HorizontalDivider()}}}}
}

@Composable
internal fun AccountHomeParties(
    parties: List<com.salespunch360.mobile.data.AccountHomeParty>,
    onPartyClick: (com.salespunch360.mobile.data.AccountHomeParty) -> Unit,
) {
    Surface(
        Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(12.dp),
        color = Color.White,
        border = androidx.compose.foundation.BorderStroke(1.dp, Color(0xFFD8DDE5)),
    ) {
        Column {
            if (parties.isEmpty()) Text("No parties found", Modifier.padding(20.dp))
            parties.forEachIndexed { index, party ->
                Row(
                    Modifier.fillMaxWidth().clickable { onPartyClick(party) }.padding(16.dp),
                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Column(Modifier.weight(1f)) {
                        Text(party.name, fontWeight = FontWeight.SemiBold)
                        Text(
                            "Last activity ${accountDate(party.lastActivity)}",
                            style = MaterialTheme.typography.bodySmall,
                            color = Color(0xFF596579),
                        )
                    }
                    Text(
                        formatMetric(party.balance, "MONEY"),
                        Modifier.weight(.7f),
                        fontWeight = FontWeight.Bold,
                        textAlign = androidx.compose.ui.text.style.TextAlign.End,
                    )
                }
                if (index < parties.lastIndex) HorizontalDivider(color = Color(0xFFE2E8F0))
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable private fun AddTransactionLauncher(groups:List<com.salespunch360.mobile.data.AccountLauncherGroup>,onDismiss:()->Unit,navigate:(String)->Unit){
    ModalBottomSheet(onDismissRequest=onDismiss,dragHandle=null){LazyColumn(Modifier.fillMaxWidth().heightIn(max=720.dp),contentPadding=PaddingValues(bottom=28.dp)){
        item{Row(Modifier.fillMaxWidth().padding(16.dp),horizontalArrangement=Arrangement.SpaceBetween,verticalAlignment=Alignment.CenterVertically){Text("Add Transaction",style=MaterialTheme.typography.titleLarge,fontWeight=FontWeight.Bold);IconButton(onClick=onDismiss){Icon(Icons.Default.Close,"Close")}}}
        groups.forEach{group->item{Text(group.title.uppercase(),Modifier.padding(horizontal=16.dp,vertical=10.dp),style=MaterialTheme.typography.labelMedium,color=Color(0xFF64748B),fontWeight=FontWeight.Bold)};items(group.actions.chunked(3)){row->Row(Modifier.fillMaxWidth().padding(horizontal=12.dp),horizontalArrangement=Arrangement.spacedBy(8.dp)){row.forEach{entry->Surface(Modifier.weight(1f).heightIn(min=96.dp).clickable(enabled=entry.href!=null&&!entry.disabled){entry.href?.let(navigate)},shape=RoundedCornerShape(12.dp),border=androidx.compose.foundation.BorderStroke(1.dp,Color(0xFFE2E8F0)),color=Color.White){Column(Modifier.fillMaxSize().padding(8.dp),horizontalAlignment=Alignment.CenterHorizontally,verticalArrangement=Arrangement.Center){Surface(shape=RoundedCornerShape(10.dp),color=Color(0xFFEFF6FF)){Icon(Icons.Default.Add,null,Modifier.padding(9.dp),tint=Color(0xFF2563EB))};Spacer(Modifier.height(5.dp));Text(entry.label,style=MaterialTheme.typography.labelMedium,maxLines=2);if(entry.disabled)Text("Coming Soon",style=MaterialTheme.typography.labelSmall,color=Color(0xFF64748B))}}};repeat(3-row.size){Spacer(Modifier.weight(1f))}}}}
    }}
}

@Composable
private fun AccountSegmentedTabs(partyMode:Boolean,onChange:(Boolean)->Unit){
    Surface(shape=RoundedCornerShape(14.dp),border=androidx.compose.foundation.BorderStroke(1.dp,Color(0xFFE2E8F0)),color=Color.White){
        Row(Modifier.fillMaxWidth().padding(4.dp),horizontalArrangement=Arrangement.spacedBy(6.dp)){
            listOf(false to "Transaction Details",true to "Party Details").forEach{(party,label)->
                val selected=partyMode==party
                Surface(Modifier.weight(1f).clickable{onChange(party)},shape=RoundedCornerShape(10.dp),color=if(selected)Color(0xFF2563EB) else Color.Transparent){
                    Box(Modifier.heightIn(min=44.dp),contentAlignment=Alignment.Center){Text(label,color=if(selected)Color.White else Color(0xFF64748B),fontWeight=if(selected)FontWeight.SemiBold else FontWeight.Normal)}
                }
            }
        }
    }
}

@Composable
internal fun AccountMenuScreen(groups:List<AccountNavigationGroup>,padding:PaddingValues,account:com.salespunch360.mobile.data.AccountBootstrap?,switching:Boolean,onBranch:(String?,Boolean)->Unit,open:(String)->Unit){
    var reportsOpen by rememberSaveable{mutableStateOf(false)}
    var utilitiesOpen by rememberSaveable{mutableStateOf(false)}
    var backupOpen by rememberSaveable{mutableStateOf(false)}
    val companyBranchUiEnabled=com.salespunch360.mobile.ui.LocalBranchUiEnabled.current
    var advancedOpen by rememberSaveable{mutableStateOf(false)}
    LazyColumn(
        Modifier.fillMaxSize().padding(padding),
        contentPadding=PaddingValues(16.dp),
        verticalArrangement=Arrangement.spacedBy(8.dp)
    ){
        item(key="account-menu-header"){
            Text("Menu",style=MaterialTheme.typography.headlineSmall,fontWeight=FontWeight.Bold)
            Text("All Account modules available to your role.",style=MaterialTheme.typography.bodyMedium,color=MaterialTheme.colorScheme.onSurfaceVariant)
        }
        if(companyBranchUiEnabled&&account!=null&&account.availableBranches.size>1){
            item(key="account-branch-header"){Text("Branch",style=MaterialTheme.typography.titleMedium);if(switching)LinearProgressIndicator(Modifier.fillMaxWidth())}
            items(account.availableBranches,key={"branch-${it.id}"}){branch->FilterChip(selected=account.branch.mode=="BRANCH"&&account.branch.branchId==branch.id,onClick={onBranch(branch.id,false)},label={Text(branch.name)},enabled=!switching,modifier=Modifier.fillMaxWidth())}
            if(account.canConsolidate)item(key="account-all-branches"){FilterChip(selected=account.branch.mode=="COMPANY",onClick={onBranch(null,true)},label={Text("All Branches")},enabled=!switching,modifier=Modifier.fillMaxWidth())}
        }
        groups.forEachIndexed{groupIndex,group->
            val rows=group.items+group.children.flatMap{it.items}
            val reports=group.label.equals("Reports",ignoreCase=true)
            val utilities=group.label=="Utilities"
            val backup=group.label=="Backup/Restore"
            val advanced=group.label=="Advanced Accounting"
            val expanded=if(utilities)utilitiesOpen else if(backup)backupOpen else if(advanced)advancedOpen else reportsOpen
            if(reports||utilities||backup||advanced){
                item(key="account-group-$groupIndex-${group.label}"){
                    OutlinedButton(onClick={if(utilities)utilitiesOpen=!utilitiesOpen else if(backup)backupOpen=!backupOpen else if(advanced)advancedOpen=!advancedOpen else reportsOpen=!reportsOpen},modifier=Modifier.fillMaxWidth().padding(top=6.dp)){
                        Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.SpaceBetween,verticalAlignment=Alignment.CenterVertically){
                            Text(accountLabel(group.label),fontWeight=FontWeight.Bold,color=Color(0xFFE96912))
                            Icon(if(expanded)Icons.Default.KeyboardArrowUp else Icons.Default.KeyboardArrowDown,contentDescription=if(expanded)"Collapse" else "Expand",tint=Color(0xFFE96912))
                        }
                    }
                }
                if(expanded){
                    items(rows.size,key={rowIndex->"account-row-$groupIndex-$rowIndex-${rows[rowIndex].label}-${rows[rowIndex].href}"}){rowIndex->
                        val nav=rows[rowIndex]
                        OutlinedButton(onClick={open(nav.href)},enabled=!nav.disabled,modifier=Modifier.fillMaxWidth()){
                            Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.SpaceBetween){Text(accountLabel(nav.label));Text(if(nav.disabled)"Pending" else "›")}
                        }
                    }
                }
            }else{
                item(key="account-group-$groupIndex-${group.label}"){
                    Text(accountLabel(group.label),style=MaterialTheme.typography.titleSmall,fontWeight=FontWeight.Bold,color=Color(0xFFE96912),modifier=Modifier.padding(top=10.dp,bottom=2.dp))
                }
                items(rows.size,key={rowIndex->"account-row-$groupIndex-$rowIndex-${rows[rowIndex].label}-${rows[rowIndex].href}"}){rowIndex->
                    val nav=rows[rowIndex]
                    OutlinedButton(onClick={open(nav.href)},enabled=!nav.disabled,modifier=Modifier.fillMaxWidth()){
                        Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.SpaceBetween){Text(accountLabel(nav.label));Text(if(nav.disabled)"Pending" else "›")}
                    }
                }
            }
        }
    }
}

private fun openAccountPath(context:android.content.Context,href:String,navigate:(String)->Unit){
    if(href.startsWith("/contact")||href.startsWith("/resources")){
        context.startActivity(Intent(Intent.ACTION_VIEW,Uri.parse("https://www.salespunch360.com$href")))
    }else navigate(href)
}

@Composable
internal fun AccountDashboardScreen(
    data:com.salespunch360.mobile.data.AccountDashboard?,
    branch:String?,
    refreshing:Boolean,
    onRefresh:()->Unit,
    padding:PaddingValues,
    navigate:(String)->Unit
){
    val companyBranchUiEnabled=com.salespunch360.mobile.ui.LocalBranchUiEnabled.current
    LazyColumn(
        Modifier.fillMaxSize().padding(padding),
        contentPadding=PaddingValues(16.dp),
        verticalArrangement=Arrangement.spacedBy(12.dp)
    ){
        item{
            Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.SpaceBetween,verticalAlignment=Alignment.CenterVertically){
                Column{
                    Text(if(companyBranchUiEnabled)data?.title?:"Account Dashboard" else "Account Dashboard",style=MaterialTheme.typography.headlineSmall,fontWeight=FontWeight.Bold)
                    Text(if(companyBranchUiEnabled)"${branch?:"Company"} · ${data?.period.orEmpty()}" else data?.period.orEmpty())
                }
                TextButton(enabled=!refreshing,onClick=onRefresh){Text(if(refreshing)"Refreshing…" else "Refresh")}
            }
        }
        if(data?.projectOnly!=true){
            if(data?.visibility?.sales==true){
                item{Text("Sales & Revenue",style=MaterialTheme.typography.titleSmall,color=MaterialTheme.colorScheme.primary,fontWeight=FontWeight.Bold)}
                item{DashboardMetricCard("SALE OVERVIEW · CURRENT MONTH",formatMetric(data.currentMonthSales,"MONEY"),data.salesGrowthPercent?.let{"$it% from previous month"}?:"Comparison available after the first recorded month")}
                item{Text("Six month sales trend",style=MaterialTheme.typography.titleMedium)}
                if(data.salesTrend.isNotEmpty())item{SalesTrendLineChart(data.salesTrend)}
                items(data.salesTrend){point->ListItem(headlineContent={Text(point.month)},trailingContent={Text(formatMetric(point.total,"MONEY"),color=if(point.total.toDoubleOrNull()?.let{it<0}==true)MaterialTheme.colorScheme.error else MaterialTheme.colorScheme.onSurface)})}
            }
            item{Text("Cash & Liquidity",style=MaterialTheme.typography.titleSmall,color=MaterialTheme.colorScheme.primary,fontWeight=FontWeight.Bold)}
            if(data?.visibility?.expenses==true)item{DashboardMetricCard("EXPENSES",formatMetric(data.currentMonthExpenses,"MONEY"),"Posted this month")}
            item{DashboardMetricCard("CASH & BANK",formatMetric(data?.metrics?.firstOrNull{it.key=="cashBank"}?.value?:"0","MONEY"),"Cash in hand ${formatMetric(data?.metrics?.firstOrNull{it.key=="cash"}?.value?:"0","MONEY")} · Bank ${formatMetric(data?.metrics?.firstOrNull{it.key=="bank"}?.value?:"0","MONEY")}")}
            data?.links?.cashBank?.let{href->item{TextButton(onClick={navigate(href)}){Text("View cash and bank report")}}}
            if(data!=null){
                val openChequeCount=data.openCheques.receivedCount+data.openCheques.issuedCount
                item{
                    DashboardMetricCard(
                        "OPEN CHEQUES",
                        "$openChequeCount open",
                        "Received: ${data.openCheques.receivedCount} (${formatMetric(data.openCheques.receivedAmount,"MONEY")}) · Issued: ${data.openCheques.issuedCount} (${formatMetric(data.openCheques.issuedAmount,"MONEY")})",
                    )
                }
                item{TextButton(onClick={navigate("/workspace/account/money/cheques")}){Text("Open Cheques →")}}
                item{
                    DashboardMetricCard(
                        "ACTIVE LOANS",
                        formatMetric(data.activeLoans.principal,"MONEY"),
                        "${data.activeLoans.count} active ${if(data.activeLoans.count==1)"loan" else "loans"}",
                    )
                }
                item{TextButton(onClick={navigate("/workspace/account/money/loans")}){Text("Manage Loans →")}}
            }
            if(data?.visibility?.inventory==true){
                item{Text("Inventory & Operations",style=MaterialTheme.typography.titleSmall,color=MaterialTheme.colorScheme.primary,fontWeight=FontWeight.Bold)}
                item{DashboardMetricCard("INVENTORY",formatMetric(data.metrics.firstOrNull{it.key=="stockValue"}?.value?:"0","MONEY"),"${data.itemCount} tracked products · ${data.lowStockItems} low-stock warehouse positions with recorded movements")}
                items(data.lowStockPreview){row->ListItem(headlineContent={Text(row.name)},supportingContent={Text(row.warehouse)},trailingContent={Text(row.quantity)})}
                data.links.lowStock?.let{href->item{TextButton(onClick={navigate(href)}){Text("Low Stock")}}}
                data.links.items?.let{href->item{TextButton(onClick={navigate(href)}){Text("See all items")}}}
            }
            data?.links?.reports?.let{href->item{TextButton(onClick={navigate(href)}){Text("See Reports")}}}
            if(data?.visibility?.expenses==true){
                item{Text("EXPENSE BREAKDOWN · CURRENT MONTH",style=MaterialTheme.typography.titleMedium,fontWeight=FontWeight.Bold)}
                items(data.expenseBreakdown){row->ListItem(headlineContent={Text(row.category)},trailingContent={Text(formatMetric(row.amount,"MONEY"),fontWeight=FontWeight.SemiBold)})}
                data.links.expenseReport?.let{href->item{TextButton(onClick={navigate(href)}){Text("See expense report")}}}
            }
            item{Text("Additional financial-year metrics",style=MaterialTheme.typography.titleMedium)}
            items(data?.metrics.orEmpty().filter{it.key !in listOf("cashBank","cash","bank","stockValue")}){metric->DashboardMetricCard(metric.label,formatMetric(metric.value,metric.kind),"")}
        }else items(data?.metrics.orEmpty()){metric->DashboardMetricCard(metric.label,formatMetric(metric.value,metric.kind),"")}
        if(companyBranchUiEnabled&&data?.branchComparison?.isNotEmpty()==true){
            item{Text("Branch comparison",style=MaterialTheme.typography.titleLarge)}
            items(data.branchComparison){row->
                ListItem(
                    headlineContent={Text(row.name)},
                    supportingContent={Text("Sales ${formatMetric(row.sales,"MONEY")} · Expenses ${formatMetric(row.expenses,"MONEY")}")},
                    trailingContent={Text(formatMetric(row.operatingContribution,"MONEY"))}
                )
            }
        }
    }
}

@Composable private fun DashboardMetricCard(label:String,value:String,detail:String){ElevatedCard(Modifier.fillMaxWidth(),colors=CardDefaults.elevatedCardColors(containerColor=Color.White)){Column(Modifier.padding(16.dp),verticalArrangement=Arrangement.spacedBy(5.dp)){Text(label,style=MaterialTheme.typography.labelMedium,color=Color(0xFF64748B),fontWeight=FontWeight.Bold);Text(value,style=MaterialTheme.typography.titleLarge,fontWeight=FontWeight.Bold);if(detail.isNotBlank())Text(detail,style=MaterialTheme.typography.bodySmall,color=Color(0xFF64748B))}}}

@Composable
private fun NativeDestinationNotice(modifier:Modifier,title:String){
    Box(modifier.fillMaxSize().padding(24.dp)){Text("$title is part of the native Account workspace. This destination is not routed to the Web product.",style=MaterialTheme.typography.bodyLarge)}
}

private fun titleFor(path:String,groups:List<AccountNavigationGroup>)=
    if(path==ACCOUNT_HOME)"Home" else if(path==ACCOUNT_DASHBOARD)"Dashboard" else groups.flatMap{it.items+it.children.flatMap{child->child.items}}.firstOrNull{path.startsWith(it.href.substringBefore('?'))}?.label?:"Account"

private fun masterKind(path:String)=when{
    path.substringBefore("?") in setOf("/workspace/account/customers","/workspace/account/customers/new")->"customers"
    path=="/workspace/account/vendors"->"vendors"
    path=="/workspace/account/inventory/items"->"items"
    path=="/workspace/account/inventory/warehouses"->"warehouses"
    else->null
}

private fun salesType(path:String)=if(path.startsWith("/workspace/account/transactions/new"))Regex("(?:\\?|&)type=([A-Z_]+)").find(path)?.groupValues?.get(1)?.takeIf{it in setOf("SALES_INVOICE","PROFORMA_INVOICE","SALES_ORDER","DELIVERY_CHALLAN","CREDIT_NOTE")} else null
@Composable private fun formatMetric(raw:String,kind:String)=if(kind!="MONEY")raw else accountMoney(raw)
private fun queryValue(path:String,key:String)=Regex("(?:\\?|&)${Regex.escape(key)}=([^&#]+)").find(path)?.groupValues?.get(1)

private fun inventoryMode(path:String)=when{
    path.substringBefore("?").endsWith("/inventory/stock")||path.substringBefore("?").endsWith("/inventory/stock-summary")->"stock"
    path.substringBefore("?").endsWith("/inventory/low-stock")->"low-stock"
    path.substringBefore("?").endsWith("/inventory/opening")->"opening"
    path.substringBefore("?").endsWith("/inventory/transfers")->"transfers"
    path.substringBefore("?").endsWith("/inventory/adjustments")->"adjustments"
    path.substringBefore("?").endsWith("/inventory/batches")->"batches"
    path.substringBefore("?").endsWith("/inventory/serials")->"serials"
    path.substringBefore("?").endsWith("/inventory/prices")->"prices"
    else->null
}

private fun moneyMode(path:String)=com.salespunch360.mobile.account.moneyAccountListMode(path)?:when{
    path.startsWith("/workspace/account/money/transfers")->"transfers"
    path.startsWith("/workspace/account/money/capital")->"owners"
    path.startsWith("/workspace/account/money/loans")->"loans"
    else->null
}

private fun reportName(path:String)=path.substringBefore("?").removePrefix("/workspace/account/reports/").takeIf{path.substringBefore("?")!="/workspace/account/reports"&&it.isNotBlank()}

private fun adminMode(path:String)=when{
    path=="/workspace/account/notifications"->"notifications"
    path.endsWith("/settings/backup")->"backup-settings"
    path.endsWith("/settings/transactions/defaults")->"transaction-defaults"
    path.endsWith("/settings/multi-currency")->"business-currency"
    path.endsWith("/settings/general")->"general"
    path.endsWith("/settings/party")->"party-settings"
    path.endsWith("/settings/party/additional-fields")->"party-additional-fields"
    path.endsWith("/settings/transaction-sms")->"transaction-sms"
    path.endsWith("/settings/transactions")->"transaction-settings"
    path.endsWith("/settings/custom-fields")->"custom-fields"
    path.endsWith("/settings/modules")->"modules"
    path.endsWith("/settings/print-templates")->"print-templates"
    path.endsWith("/settings/reminders/payment/message")->"payment-reminder-message"
    path.endsWith("/settings/reminders/payment")->"payment-reminders"
    path.endsWith("/settings/reminders/service")->"service-reminders"
    path.endsWith("/settings/reminders")->"reminders"
    path.endsWith("/tax/list")->"tax-list"
    path=="/workspace/account/tax"->"tax-settings"
    path.endsWith("/tax/settings")->"tax-settings"
    path.endsWith("/utilities/audit")->"audit"
    path.endsWith("/utilities/recycle-bin")->"recycle-bin"
    path.endsWith("/utilities/verification")->"verification"
    path.endsWith("/utilities/import")->"imports"
    else->null
}

private fun utilityMode(path:String)=when{
    path.substringBefore("?").endsWith("/utilities/import")||path.substringBefore("?").contains("/utilities/import/")->"import"
    path.substringBefore("?").endsWith("/utilities/export")->"export"
    path.substringBefore("?").endsWith("/utilities/backup")->"backup"
    path.substringBefore("?").endsWith("/utilities/recycle-bin")->"recycle"
    else->null
}

@Composable
private fun SalesTrendLineChart(points: List<com.salespunch360.mobile.data.AccountSalesTrend>) {
    val lineColor = Color(0xFFE96912)
    val gridColor = MaterialTheme.colorScheme.outlineVariant
    val values = points.map { it.total.toFloatOrNull() ?: 0f }
    val minValue = values.minOrNull() ?: 0f
    val maxValue = values.maxOrNull() ?: 0f
    val range = (maxValue - minValue).takeIf { it > 0f } ?: 1f

    OutlinedCard(Modifier.fillMaxWidth()) {
        Column(Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            androidx.compose.foundation.Canvas(
                Modifier
                    .fillMaxWidth()
                    .height(120.dp)
            ) {
                val padX = 12.dp.toPx()
                val padY = 12.dp.toPx()
                val chartW = (size.width - padX * 2).coerceAtLeast(1f)
                val chartH = (size.height - padY * 2).coerceAtLeast(1f)
                drawLine(
                    color = gridColor,
                    start = androidx.compose.ui.geometry.Offset(padX, size.height - padY),
                    end = androidx.compose.ui.geometry.Offset(size.width - padX, size.height - padY),
                    strokeWidth = 1.dp.toPx(),
                )
                val coords = values.mapIndexed { index, value ->
                    val x = if (values.size <= 1) padX + chartW / 2f else padX + chartW * (index.toFloat() / (values.size - 1))
                    val y = size.height - padY - ((value - minValue) / range) * chartH
                    androidx.compose.ui.geometry.Offset(x, y)
                }
                if (coords.size >= 2) {
                    val path = androidx.compose.ui.graphics.Path().apply {
                        moveTo(coords.first().x, coords.first().y)
                        coords.drop(1).forEach { lineTo(it.x, it.y) }
                    }
                    drawPath(
                        path = path,
                        color = lineColor,
                        style = androidx.compose.ui.graphics.drawscope.Stroke(width = 2.5.dp.toPx()),
                    )
                }
                coords.forEach { pt ->
                    drawCircle(color = lineColor, radius = 4.dp.toPx(), center = pt)
                }
            }
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                points.forEach { point ->
                    Text(
                        point.month.takeLast(5),
                        style = MaterialTheme.typography.labelSmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                }
            }
        }
    }
}
