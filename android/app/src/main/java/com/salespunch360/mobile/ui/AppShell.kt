package com.salespunch360.mobile.ui

import android.Manifest
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.Logout
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import coil3.compose.AsyncImage
import coil3.network.NetworkHeaders
import coil3.request.ImageRequest
import coil3.request.crossfade
import com.salespunch360.mobile.BuildConfig
import com.salespunch360.mobile.data.*
import kotlinx.coroutines.launch

data class PrimaryDestination(val label:String,val icon:ImageVector)
object RoleNavigation { fun destinations(role:MobileRole)=when(role){MobileRole.PRIMARY_ADMIN,MobileRole.ADMIN->listOf(PrimaryDestination("Home",Icons.Default.Home),PrimaryDestination("Employees",Icons.Default.Groups),PrimaryDestination("Reports",Icons.Default.Assessment),PrimaryDestination("More",Icons.Default.MoreHoriz));MobileRole.MANAGER->listOf(PrimaryDestination("Home",Icons.Default.Home),PrimaryDestination("Team",Icons.Default.Groups),PrimaryDestination("Reports",Icons.Default.Assessment),PrimaryDestination("More",Icons.Default.MoreHoriz));MobileRole.SALES->listOf(PrimaryDestination("Home",Icons.Default.Home),PrimaryDestination("Create Lead",Icons.Default.People),PrimaryDestination("Leads",Icons.Default.FilterAlt),PrimaryDestination("More",Icons.Default.MoreHoriz))}}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun AuthenticatedApp(data:Bootstrap,message:String?,dismiss:()->Unit,attendance:(Boolean,LocationPayload?,String?,()->Unit)->Unit,logout:()->Unit,switchToAccount:(()->Unit)?=null){
    val role=data.user.salesRole ?: run { RetryScreen("Sales access is not available.",{}); return }
    val destinations=RoleNavigation.destinations(role)
    var selected by remember(role){mutableIntStateOf(0)}
    var salesPage by remember(role){mutableStateOf<String?>(null)}
    var profileMenu by remember{mutableStateOf(false)}
    var profilePage by remember{mutableStateOf<String?>(null)}
    var pendingFollowUpTask by remember{mutableStateOf<FollowUpTask?>(null)}
    var pendingLeadId by remember{mutableStateOf<String?>(null)}
    BackHandler(profilePage!=null){profilePage=null}
    BackHandler(profilePage==null&&salesPage!=null){salesPage=null}
    BackHandler(profilePage==null&&salesPage==null&&selected!=0){selected=0}
    fun salesNavigate(destination:String){when(destination){"Create Lead"->{salesPage="Create Lead";selected=1};"Check-ins"->{salesPage="Check-ins";selected=1};"Leads"->{salesPage=null;selected=2};"Attendance","Follow-ups","Targets","Reports"->{salesPage=destination;selected=destinations.lastIndex};"More"->{salesPage=null;selected=destinations.lastIndex}}}
    val feedbackHostState = rememberAppFeedbackSnackbarHostState()
    Scaffold(
        containerColor=SalesPale,
        snackbarHost={ AppFeedbackSnackbarHost(feedbackHostState) },
        topBar={
            TopAppBar(
                colors=TopAppBarDefaults.topAppBarColors(containerColor=Color.White),
                title={CompanyIdentity(data.company.name,data.company.address,data.company.logoUrl)},
                actions={
                    StatusChip(data.entitlement.state)
                    switchToAccount?.let { action ->
                        TextButton(onClick=action){Text("Account",fontWeight=FontWeight.Bold)}
                    }
                    Box {
                        IconButton(onClick={profileMenu=true}) {
                            Surface(shape=CircleShape,color=SalesNavy) {
                                Box(Modifier.size(36.dp),contentAlignment=Alignment.Center) {
                                    Text(data.user.name.trim().firstOrNull()?.uppercase()?:"U",fontWeight=FontWeight.ExtraBold,color=Color.White)
                                }
                            }
                        }
                        DropdownMenu(expanded=profileMenu,onDismissRequest={profileMenu=false}) {
                            DropdownMenuItem(text={Text("Company Details")},leadingIcon={Icon(Icons.Default.Business,null)},onClick={profileMenu=false;profilePage="Company Details"})
                            DropdownMenuItem(text={Text("Change Password")},leadingIcon={Icon(Icons.Default.Lock,null)},onClick={profileMenu=false;profilePage="Change Password"})
                            HorizontalDivider()
                            DropdownMenuItem(text={Text("Logout")},leadingIcon={Icon(Icons.AutoMirrored.Filled.Logout,null)},onClick={profileMenu=false;logout()})
                        }
                    }
                }
            )
        },
        bottomBar={if(profilePage==null){NavigationBar(containerColor=Color.White){destinations.forEachIndexed{i,item->NavigationBarItem(selected=selected==i&&(salesPage==null||(i==1&&salesPage=="Create Lead")),onClick={salesPage=if(role==MobileRole.SALES&&i==1)"Create Lead" else null;selected=i},icon={Icon(item.icon,item.label)},label={Text(item.label)})}}}}
    ){padding->
        Column(Modifier.padding(padding).fillMaxSize()){
            message?.let{MessageBanner(it,dismiss)}
            when{
                profilePage=="Company Details"->CompanyDetailsScreen(data){profilePage=null}
                profilePage=="Change Password"->Column(Modifier.fillMaxSize()){TextButton({profilePage=null},Modifier.padding(horizontal=8.dp)){Text("← Back")};Box(Modifier.weight(1f)){ChangePasswordScreen()}}
                role==MobileRole.SALES&&salesPage=="Attendance"->AttendanceScreen(data,attendance)
                role==MobileRole.SALES&&salesPage=="Create Lead"->CustomersScreen{salesPage="Check-ins"}
                role==MobileRole.SALES&&salesPage=="Check-ins"->FieldScreen(pendingFollowUpTask,{pendingFollowUpTask=null})
                role==MobileRole.SALES&&salesPage=="Follow-ups"->FollowUpsScreen(startCheckIn={task->pendingFollowUpTask=task;salesPage="Check-ins";selected=1},viewLead={id->pendingLeadId=id;salesPage=null;selected=2})
                role==MobileRole.SALES&&salesPage=="Targets"->TargetsScreen(role)
                role==MobileRole.SALES&&salesPage=="Reports"->ReportsScreen()
                selected==0->HomeScreen(data,role,attendance,::salesNavigate)
                selected==1&&data.capabilities.canManageEmployees->EmployeesScreen()
                selected==1&&role==MobileRole.MANAGER->ReportsScreen()
                selected==1&&role==MobileRole.SALES->CustomersScreen{salesPage="Check-ins"}
                selected==2&&role==MobileRole.SALES->LeadsScreen(
                    initialLeadId=pendingLeadId,
                    onInitialLeadConsumed={pendingLeadId=null}
                )
                selected==2&&role!=MobileRole.SALES->ReportsScreen()
                selected==destinations.lastIndex->MoreScreen(data,role,logout,::salesNavigate)
                else->FoundationScreen(destinations[selected].label)
            }
        }
    }
}
@Composable private fun CompanyDetailsScreen(data:Bootstrap,back:()->Unit){LazyColumn(Modifier.fillMaxSize().padding(16.dp),verticalArrangement=Arrangement.spacedBy(12.dp)){item{TextButton(back,contentPadding=PaddingValues(0.dp)){Text("← Back")};Text("Company Details",style=MaterialTheme.typography.headlineSmall,fontWeight=FontWeight.Bold,color=SalesInk)};item{ContentCard(data.company.name,data.company.address?:"Company address is not available."){CompanyIdentity(data.company.name,data.company.address,data.company.logoUrl);Spacer(Modifier.height(4.dp));Text("Signed in as ${data.user.name}",style=MaterialTheme.typography.bodySmall,color=SalesMuted)}}}}
@Composable private fun HomeScreen(data:Bootstrap,role:MobileRole,attendance:(Boolean,LocationPayload?,String?,()->Unit)->Unit,navigate:(String)->Unit){val dash=data.salesDashboard;LazyColumn(Modifier.fillMaxSize().padding(horizontal=16.dp,vertical=18.dp),verticalArrangement=Arrangement.spacedBy(14.dp)){item{Text(roleLabel(role).uppercase(),style=MaterialTheme.typography.labelMedium,fontWeight=FontWeight.ExtraBold,color=SalesBlue);Spacer(Modifier.height(4.dp));Text("Good day, ${data.user.name.substringBefore(' ')}!",style=MaterialTheme.typography.headlineMedium,fontWeight=FontWeight.Bold,color=SalesInk);Text(homeIntro(role),color=SalesMuted)};if(role==MobileRole.SALES){if(data.features.fieldWorkEnabled)item{Button({navigate("Check-ins")},Modifier.fillMaxWidth()){Text("+ Add Check-in")}};item{SalesKpiGrid(dash)};item{RecentCheckIns(dash?.recentVisits.orEmpty(),navigate)};item{FollowUpCard(dash,navigate)}};if(role!=MobileRole.SALES&&data.features.attendanceEnabled)item{AttendanceCard(data,attendance)};if(data.features.fieldWorkEnabled)item{GpsSyncCard(data.user.id,data.features.gpsTrackingEnabled)};if(data.capabilities.canManageEmployees)item{SeatCard(data)};if(role!=MobileRole.SALES)item{ContentCard("Live Tracking",if(data.features.gpsTrackingEnabled)"View current field-team location from the live company map." else "GPS tracking is disabled in company settings."){StatusChip(if(data.features.gpsTrackingEnabled)"Available" else "Disabled")}};if(role!=MobileRole.SALES)items(homeFoundations(data,role).size){i->val item=homeFoundations(data,role)[i];ContentCard(item.first,item.second)}}}
@Composable private fun SalesKpiGrid(d:SalesDashboard?){Column(verticalArrangement=Arrangement.spacedBy(10.dp)){Row(horizontalArrangement=Arrangement.spacedBy(10.dp)){DashboardMetric("Check-ins This Month",d?.monthVisitCount?.toString()?:"—","Current month",Icons.Default.AssignmentTurnedIn,Modifier.weight(1f));DashboardMetric("Leads This Month",d?.monthLeadCount?.toString()?:"—","Current month",Icons.Default.FilterAlt,Modifier.weight(1f))};Row(horizontalArrangement=Arrangement.spacedBy(10.dp)){DashboardMetric("Check-ins Today",d?.todayVisitCount?.toString()?:"—","Field visits",Icons.Default.LocationOn,Modifier.weight(1f));DashboardMetric("Leads Today",d?.todayLeadCount?.toString()?:"—","Assigned activity",Icons.Default.PersonSearch,Modifier.weight(1f))}}}
@Composable private fun DashboardMetric(label:String,value:String,detail:String,icon:ImageVector,modifier:Modifier=Modifier){Card(modifier=modifier,shape=RoundedCornerShape(16.dp),colors=CardDefaults.cardColors(containerColor=Color.White),border=BorderStroke(1.dp,SalesLine)){Column(Modifier.padding(14.dp),verticalArrangement=Arrangement.spacedBy(5.dp)){Icon(icon,null,tint=SalesBlue,modifier=Modifier.size(22.dp));Text(label,style=MaterialTheme.typography.labelMedium,color=SalesMuted);Text(value,style=MaterialTheme.typography.headlineSmall,fontWeight=FontWeight.ExtraBold,color=SalesInk);Text(detail,style=MaterialTheme.typography.labelSmall,color=SalesMuted)}}}
@Composable private fun RecentCheckIns(visits:List<DashboardVisit>,navigate:(String)->Unit){val context=LocalContext.current;val token=remember{SecureSession(context).token()};ContentCard("My Recent Check-ins",if(visits.isEmpty())"No completed check-ins yet." else "Swipe left or right to view recent field visits."){if(visits.isNotEmpty()){LazyRow(modifier=Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.spacedBy(10.dp),contentPadding=PaddingValues(end=8.dp)){items(visits.take(4),key={it.id}){v->Card(modifier=Modifier.width(280.dp),shape=RoundedCornerShape(14.dp),colors=CardDefaults.cardColors(containerColor=SalesPale),border=BorderStroke(1.dp,SalesLine)){Column(Modifier.padding(10.dp),verticalArrangement=Arrangement.spacedBy(5.dp)){Text(v.customerName?:v.contactName?:"Field prospect",fontWeight=FontWeight.Bold,color=SalesInk,maxLines=1,overflow=TextOverflow.Ellipsis);v.thumbnailUrl?.let{path->val url=if(path.startsWith("http"))path else BuildConfig.API_BASE_URL+path;AsyncImage(model=ImageRequest.Builder(context).data(url).apply{token?.let{httpHeaders(NetworkHeaders.Builder().set("Authorization","Bearer $it").build())}}.crossfade(true).build(),contentDescription="Check-in photo",contentScale=ContentScale.Crop,modifier=Modifier.fillMaxWidth().height(140.dp).clip(RoundedCornerShape(10.dp)))};Text(v.checkInAddress?:if(v.checkInLatitude!=null&&v.checkInLongitude!=null)"%.5f, %.5f".format(v.checkInLatitude,v.checkInLongitude) else "Captured visit location unavailable",style=MaterialTheme.typography.bodySmall,color=SalesMuted,maxLines=2,overflow=TextOverflow.Ellipsis);Text("${if(v.checkedOutAt==null)"Checkout pending" else "Completed"}${v.checkoutSentiment?.let{" · ${it.replace('_',' ')}"}?:""}",style=MaterialTheme.typography.bodySmall,color=SalesMuted);Text(formatDashboardTime(v.checkedInAt),style=MaterialTheme.typography.bodySmall,color=SalesMuted);v.checkedOutAt?.let{Text("Out ${formatDashboardTime(it)}",style=MaterialTheme.typography.bodySmall,color=SalesMuted)};TextButton({navigate("Check-ins")},contentPadding=PaddingValues(0.dp)){Text("Details")}}}}}};TextButton({navigate("Check-ins")}){Text("View All")}}}
@Composable private fun FollowUpCard(d:SalesDashboard?,navigate:(String)->Unit){ContentCard("My Follow-ups","Keep today's pending and overdue follow-ups visible."){Row(horizontalArrangement=Arrangement.spacedBy(10.dp)){FollowMetric("Pending Today",d?.pendingTodayTasks,Modifier.weight(1f));FollowMetric("Overdue",d?.overdueTasks,Modifier.weight(1f))};TextButton({navigate("Follow-ups")}){Text("Open follow-ups")}}}
@Composable private fun FollowMetric(label:String,value:Int?,modifier:Modifier){Surface(modifier=modifier,color=SalesPale,shape=RoundedCornerShape(12.dp)){Column(Modifier.padding(12.dp)){Text(label,style=MaterialTheme.typography.labelMedium,color=SalesMuted);Text(value?.toString()?:"—",style=MaterialTheme.typography.headlineSmall,fontWeight=FontWeight.Bold,color=SalesInk)}}}
private fun formatDashboardTime(value:String):String=runCatching{java.time.OffsetDateTime.parse(value).atZoneSameInstant(java.time.ZoneId.systemDefault()).format(java.time.format.DateTimeFormatter.ofPattern("d MMM yyyy, h:mm a"))}.getOrDefault(value)
private fun formatAttendanceTime(value:String):String=attendanceTimeIst(value)
private fun roleLabel(role:MobileRole)=when(role){MobileRole.PRIMARY_ADMIN,MobileRole.ADMIN->"Admin dashboard";MobileRole.MANAGER->"Manager dashboard";MobileRole.SALES->"Sales"};private fun homeIntro(role:MobileRole)=when(role){MobileRole.PRIMARY_ADMIN,MobileRole.ADMIN->"Your company overview";MobileRole.MANAGER->"Your assigned team overview";MobileRole.SALES->"Your field-work overview."};private fun homeFoundations(data:Bootstrap,role:MobileRole):List<Pair<String,String>> = when(role){MobileRole.PRIMARY_ADMIN,MobileRole.ADMIN->listOf("Team status" to if(data.teamStructure==TeamStructure.SALES_ONLY)"Your direct Sales team will appear here." else "Manager and Sales team status will appear here.","Today's activity" to "Attendance, check-ins and leads will appear as activity is recorded.","Quick actions" to "Employee and reporting actions are available from the navigation below.");MobileRole.MANAGER->listOf("Assigned team" to "Team attendance and activity will appear here.","Check-ins & follow-ups" to "Customer visits, leads and follow-ups will appear when recorded.","Performance" to "Team performance information will appear when available.");MobileRole.SALES->emptyList()}
@Composable private fun AttendanceScreen(data:Bootstrap,attendance:(Boolean,LocationPayload?,String?,()->Unit)->Unit){LazyColumn(Modifier.fillMaxSize().padding(16.dp),verticalArrangement=Arrangement.spacedBy(12.dp)){item{Text("Attendance",style=MaterialTheme.typography.headlineSmall,fontWeight=FontWeight.Bold,color=SalesInk);HorizontalDivider(Modifier.padding(top=10.dp),color=SalesLine)};item{AttendanceCard(data,attendance)};item{GpsSyncCard(data.user.id,data.features.gpsTrackingEnabled)}}}
@Composable private fun AttendanceCard(data:Bootstrap,attendance:(Boolean,LocationPayload?,String?,()->Unit)->Unit){val context=LocalContext.current;val scope=rememberCoroutineScope();var locating by remember{mutableStateOf(false)};var locationMessage by remember{mutableStateOf<String?>(null)};var selectedBranchId by remember(data.user.id){mutableStateOf<String?>(null)};val branchId=com.salespunch360.mobile.data.attendanceBranchId(data.branches,selectedBranchId,data.attendance);fun submit(start:Boolean){if(start&&branchId==null){locationMessage="Choose attendance access before starting.";return};scope.launch{locating=true;locationMessage="Getting current location…";try{val point=com.salespunch360.mobile.data.attendanceMeasurement(data.features,start){com.salespunch360.mobile.location.currentDeviceLocation(context)};locationMessage=if(point!=null)"Location ready"else null;attendance(start,point,branchId){}}catch(error:Exception){locationMessage=com.salespunch360.mobile.location.locationFailureMessage(error)}finally{locating=false}}};val launcher=rememberLauncherForActivityResult(ActivityResultContracts.RequestMultiplePermissions()){grants->if(grants[Manifest.permission.ACCESS_FINE_LOCATION]==true)submit(data.attendance==null)else locationMessage="Precise location permission is required. You can enable it in Android Settings."};val active=data.attendance;if(active!=null){Card(Modifier.fillMaxWidth(),shape=RoundedCornerShape(16.dp),colors=CardDefaults.cardColors(containerColor=Color(0xFFFFF7F7)),border=BorderStroke(1.dp,Color(0xFFE25A5A))){Column(Modifier.padding(16.dp),verticalArrangement=Arrangement.spacedBy(8.dp)){Text("ON ATTENDANCE",style=MaterialTheme.typography.labelMedium,fontWeight=FontWeight.ExtraBold,color=Color(0xFFC62828));Text("Started ${formatAttendanceTime(active.startedAt)}",fontWeight=FontWeight.SemiBold,color=SalesInk);if(data.features.gpsTrackingEnabled)Text("GPS tracking active · ${active.gpsPointCount} ${if(active.gpsPointCount==1)"point" else "points"}",style=MaterialTheme.typography.bodySmall,color=SalesMuted);AttendanceBranchPicker(data,selectedBranchId,{selectedBranchId=it},!locating);locationMessage?.let{Text(it,style=MaterialTheme.typography.bodySmall,color=SalesMuted)};if(locationMessage?.contains("Settings")==true)TextButton({context.startActivity(android.content.Intent(android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS,android.net.Uri.parse("package:${context.packageName}")))}){Text("Open Settings")};Button({if(com.salespunch360.mobile.data.attendanceNeedsLocation(data.features,data.attendance==null))launcher.launch(arrayOf(Manifest.permission.ACCESS_FINE_LOCATION,Manifest.permission.ACCESS_COARSE_LOCATION))else submit(data.attendance==null)},enabled=!locating,modifier=Modifier.fillMaxWidth(),colors=ButtonDefaults.buttonColors(containerColor=Color(0xFFC62828))){Text(if(locating)"Locating…" else "End Attendance")}}};return};ContentCard("Attendance",when{!data.features.attendanceEnabled->"Attendance is disabled by your company.";else->"Not currently working"}){AttendanceBranchPicker(data,selectedBranchId,{selectedBranchId=it},!locating);locationMessage?.let{Text(it,style=MaterialTheme.typography.bodySmall,color=SalesMuted)};if(locationMessage?.contains("Settings")==true)TextButton({context.startActivity(android.content.Intent(android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS,android.net.Uri.parse("package:${context.packageName}")))}){Text("Open Settings")};Button({if(com.salespunch360.mobile.data.attendanceNeedsLocation(data.features,data.attendance==null))launcher.launch(arrayOf(Manifest.permission.ACCESS_FINE_LOCATION,Manifest.permission.ACCESS_COARSE_LOCATION))else submit(data.attendance==null)},enabled=!locating&&data.features.attendanceEnabled&&data.entitlement.operationalWritesAllowed&&branchId!=null,modifier=Modifier.fillMaxWidth()){Text(if(locating)"Locating…" else "Start Attendance")}}}
@Composable private fun SeatCard(data:Bootstrap){val e=data.entitlement;ContentCard("Team seats",seatSummaryLines(e,data.teamStructure).joinToString("\n")){StatusChip(if(e.operationalWritesAllowed)"Operational" else "Read only")}};@Composable private fun FoundationScreen(title:String){Box(Modifier.fillMaxSize().padding(16.dp)){ContentCard(title,"This workspace is ready. Information will appear here when available.")}}
@Composable private fun MoreScreen(data:Bootstrap,role:MobileRole,logout:()->Unit,navigate:(String)->Unit){var page by remember{mutableStateOf<String?>(null)};if(page!=null){Column(Modifier.fillMaxSize()){TextButton({page=null},Modifier.padding(horizontal=8.dp)){Text("← More")};Box(Modifier.weight(1f)){when(page){"Geofence"->GeofenceScreen();"Targets"->TargetsScreen(role);"Leads"->LeadsScreen();"Subscription"->SubscriptionScreen();"Settings"->SettingsScreen();"Change Password"->ChangePasswordScreen();else->AccountScreen(data,role,logout)}}};return};val menuItems=when(role){MobileRole.PRIMARY_ADMIN,MobileRole.ADMIN->buildList{if(data.capabilities.canManageSalesSettings)add("Company");if(data.capabilities.canManageEmployees)add("Employees");if(data.capabilities.canManageSalesSettings)add("Geofence");add("Targets");add("Leads");if(data.capabilities.canAccessSalesBilling)add("Subscription");if(data.capabilities.canManageSalesSettings)add("Settings");add("Profile");add("Change Password")};MobileRole.MANAGER->listOf("Targets","Leads","Reports","Profile","Change Password");MobileRole.SALES->listOf("Attendance","Create Lead","Check-ins","Leads","Follow-ups","Targets","Reports","Profile","Change Password")};LazyColumn(Modifier.fillMaxSize().padding(16.dp),verticalArrangement=Arrangement.spacedBy(8.dp)){item{Text(when(role){MobileRole.PRIMARY_ADMIN,MobileRole.ADMIN->"Admin menu";MobileRole.MANAGER->"Manager menu";MobileRole.SALES->"Sales menu"},style=MaterialTheme.typography.headlineSmall,fontWeight=FontWeight.Bold);Text("${data.company.name} · ${data.user.name}",color=SalesMuted)};items(menuItems){item->OutlinedButton({when(item){"Attendance","Create Lead","Check-ins","Leads","Follow-ups","Targets","Reports"->navigate(item);"Employees"->navigate(item);"Profile"->page="Profile";else->page=item}},Modifier.fillMaxWidth()){Text(item)}};item{OutlinedButton(logout,Modifier.fillMaxWidth()){Icon(Icons.AutoMirrored.Filled.Logout,null);Spacer(Modifier.width(8.dp));Text("Sign out")};Spacer(Modifier.height(20.dp));Text("Powered by SalesPunch360",style=MaterialTheme.typography.labelSmall,color=SalesMuted)}}}
@Composable private fun AccountScreen(data:Bootstrap,role:MobileRole,logout:()->Unit){Column(Modifier.fillMaxSize().padding(16.dp),verticalArrangement=Arrangement.spacedBy(12.dp)){ContentCard(data.company.name,listOfNotNull(data.user.name,data.user.email,role.name.replace('_',' ')).joinToString(" · "));OutlinedButton(logout,Modifier.fillMaxWidth()){Icon(Icons.AutoMirrored.Filled.Logout,null);Spacer(Modifier.width(8.dp));Text("Sign out")}}}
