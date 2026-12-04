package com.salespunch360.mobile.ui

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import com.salespunch360.mobile.ReportsState
import com.salespunch360.mobile.ReportsViewModel
import kotlinx.serialization.json.*

@Composable
fun ReportEmployeePicker(state:ReportsState,vm:ReportsViewModel){
 var open by remember{mutableStateOf(false)}
 val employees=state.options["employees"]?.jsonArray?:JsonArray(emptyList())
 val selected=state.employeeIds
 val label=if(selected.isEmpty())"All Employees" else employees.filter{it.jsonObject["id"]?.jsonPrimitive?.content in selected}.joinToString(", "){it.jsonObject["name"]?.jsonPrimitive?.content?:"Employee"}
 OutlinedButton({open=true},enabled=!state.optionsLoading&&state.optionsError==null,modifier=Modifier.fillMaxWidth()){Text("Employees: $label")}
 if(state.optionsLoading)Text("Loading employee options…")
 state.optionsError?.let{Text(it,color=MaterialTheme.colorScheme.error)}
 if(open)AlertDialog(onDismissRequest={open=false},title={Text("Select employees")},text={Column(Modifier.verticalScroll(rememberScrollState())){
  Row{Checkbox(checked=selected.isEmpty(),onCheckedChange={vm.setEmployees(emptyList())});Text("All Employees",Modifier.padding(top=12.dp))}
  employees.forEach{entry->val employee=entry.jsonObject;val id=employee["id"]?.jsonPrimitive?.content.orEmpty();Row{Checkbox(checked=id in selected,onCheckedChange={checked->vm.setEmployees(if(checked)selected+id else selected-id)});Text(employee["name"]?.jsonPrimitive?.content?:"Employee",Modifier.padding(top=12.dp))}}
 }},confirmButton={TextButton({open=false}){Text("Done")}})
}
