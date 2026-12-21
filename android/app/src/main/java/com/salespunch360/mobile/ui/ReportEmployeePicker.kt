package com.salespunch360.mobile.ui

import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import com.salespunch360.mobile.ReportsState
import com.salespunch360.mobile.ReportsViewModel
import com.salespunch360.mobile.ui.components.AppDropdownOption
import com.salespunch360.mobile.ui.components.AppMultiSelectDropdown
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive

@Composable
fun ReportEmployeePicker(state: ReportsState, vm: ReportsViewModel) {
    val employees = (state.options["employees"]?.jsonArray ?: JsonArray(emptyList())).mapNotNull { entry ->
        val obj = entry.jsonObject
        val id = obj["id"]?.jsonPrimitive?.content.orEmpty()
        if (id.isBlank()) null
        else AppDropdownOption(value = id, label = obj["name"]?.jsonPrimitive?.content ?: "Employee")
    }
    AppMultiSelectDropdown(
        label = "Employees",
        selectedValues = state.employeeIds,
        options = employees,
        onChange = { vm.setEmployees(it) },
        modifier = Modifier.fillMaxWidth(),
        allLabel = "All Employees",
        enabled = !state.optionsLoading && state.optionsError == null,
    )
    if (state.optionsLoading) Text("Loading employee options…")
    state.optionsError?.let { Text(it, color = MaterialTheme.colorScheme.error) }
}
