package com.salespunch360.mobile.ui
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.salespunch360.mobile.SalesNotificationsState
import com.salespunch360.mobile.data.SalesNotification

@OptIn(ExperimentalLayoutApi::class)
@Composable fun SalesNotificationsScreen(state:SalesNotificationsState,refresh:()->Unit,read:(String?)->Unit,open:(SalesNotification)->Unit,loadMore:()->Unit={}){
 LazyColumn(Modifier.fillMaxSize().padding(horizontal=12.dp,vertical=8.dp),verticalArrangement=Arrangement.spacedBy(6.dp)){
  item{FlowRow(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.SpaceBetween,itemVerticalAlignment=androidx.compose.ui.Alignment.CenterVertically){Column{Text("Notifications",style=MaterialTheme.typography.titleLarge,fontWeight=FontWeight.Bold);Text("${state.data.unreadCount} unread",style=MaterialTheme.typography.bodySmall,color=SalesMuted)};if(state.data.unreadCount>0)TextButton({read(null)},enabled=!state.loading&&!state.updating&&!state.loadingMore){Text("Mark all read")}}}
  if(state.loading)item{LinearProgressIndicator(Modifier.fillMaxWidth())}
  state.error?.let{item{Text(it,color=MaterialTheme.colorScheme.error);TextButton(refresh){Text("Try again")}}}
  if(!state.loading&&state.error==null&&state.data.items.isEmpty())item{ContentCard("You’re all caught up","No Sales notifications yet.") {}}
  items(state.data.items,key={it.id}){n->
   OutlinedCard(onClick={if(n.relatedEntityType in listOf("LEAD","FOLLOW_UP"))open(n)else read(n.id)},enabled=!state.loading&&!state.updating&&!state.loadingMore,modifier=Modifier.fillMaxWidth(),colors=CardDefaults.outlinedCardColors(containerColor=if(n.readAt==null)SalesPale else MaterialTheme.colorScheme.surface)){
    Column(Modifier.padding(horizontal=12.dp,vertical=8.dp),verticalArrangement=Arrangement.spacedBy(3.dp)){
     Text(n.title,style=MaterialTheme.typography.bodyMedium,fontWeight=FontWeight.Bold)
     if(n.readAt==null)Text("Unread",style=MaterialTheme.typography.labelSmall,color=MaterialTheme.colorScheme.primary)
     Text(n.body,style=MaterialTheme.typography.bodyMedium)
     Text(salesNotificationTime(n.createdAt),style=MaterialTheme.typography.bodySmall,color=SalesMuted)
     FlowRow(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.End){
      if(n.readAt==null)TextButton({read(n.id)},enabled=!state.loading&&!state.updating&&!state.loadingMore){Text("Mark read")}
      if(n.relatedEntityType in listOf("LEAD","FOLLOW_UP"))TextButton({open(n)},enabled=!state.loading&&!state.updating&&!state.loadingMore){Text("Open")}
     }
    }
   }
  }
  if(state.data.hasMore)item{OutlinedButton(loadMore,enabled=!state.loading&&!state.updating&&!state.loadingMore,modifier=Modifier.fillMaxWidth()){Text(if(state.loadingMore)"Loading…" else "Load more notifications")}}
 }
}
private fun salesNotificationTime(value:String)=runCatching{java.time.OffsetDateTime.parse(value).atZoneSameInstant(java.time.ZoneId.of("Asia/Kolkata")).format(java.time.format.DateTimeFormatter.ofPattern("d MMM yyyy, h:mm a"))}.getOrDefault(value)
