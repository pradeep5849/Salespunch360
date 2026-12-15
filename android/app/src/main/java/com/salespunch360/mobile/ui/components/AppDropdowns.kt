package com.salespunch360.mobile.ui.components

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ArrowDropDown
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp

data class AppDropdownOption(
    val value: String,
    val label: String,
    val supportingText: String? = null
)

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun AppSingleSelectDropdown(
    label: String,
    value: String,
    options: List<AppDropdownOption>,
    onChange: (String) -> Unit,
    modifier: Modifier = Modifier,
    placeholder: String = "Select",
    enabled: Boolean = true,
    searchable: Boolean? = null,
    allowClear: Boolean = false
) {
    var open by remember { mutableStateOf(false) }
    var query by remember { mutableStateOf("") }
    val selected = options.firstOrNull { it.value == value }
    val useSheet = searchable ?: (options.size >= 8)

    if (useSheet) {
        Box(modifier) {
            OutlinedTextField(
                value = selected?.label.orEmpty(),
                onValueChange = {},
                readOnly = true,
                enabled = false,
                singleLine = true,
                label = { Text(label) },
                placeholder = { Text(placeholder) },
                trailingIcon = { Icon(Icons.Default.ArrowDropDown, "Open $label") },
                colors = OutlinedTextFieldDefaults.colors(
                    disabledTextColor = MaterialTheme.colorScheme.onSurface,
                    disabledBorderColor = if (enabled) MaterialTheme.colorScheme.outline else MaterialTheme.colorScheme.outline.copy(alpha = 0.38f),
                    disabledLabelColor = MaterialTheme.colorScheme.onSurfaceVariant,
                    disabledTrailingIconColor = MaterialTheme.colorScheme.onSurfaceVariant,
                    disabledPlaceholderColor = MaterialTheme.colorScheme.onSurfaceVariant
                ),
                modifier = Modifier.fillMaxWidth()
            )
            if (enabled) {
                Box(
                    Modifier
                        .fillMaxWidth()
                        .height(56.dp)
                        .clickable {
                            query = ""
                            open = true
                        }
                )
            }
        }
        if (open) {
            ModalBottomSheet(onDismissRequest = { open = false }) {
                val filtered = remember(options, query) {
                    val q = query.trim().lowercase()
                    if (q.isEmpty()) options
                    else options.filter {
                        it.label.lowercase().contains(q) ||
                            (it.supportingText?.lowercase()?.contains(q) == true)
                    }
                }
                Column(
                    Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 16.dp)
                        .padding(bottom = 24.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                        Text(label, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold, modifier = Modifier.weight(1f))
                        if (allowClear && value.isNotBlank()) {
                            TextButton(onClick = { onChange(""); open = false }) { Text("Clear") }
                        }
                        TextButton(onClick = { open = false }) { Text("Close") }
                    }
                    OutlinedTextField(
                        value = query,
                        onValueChange = { query = it },
                        label = { Text("Search $label") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    LazyColumn(
                        modifier = Modifier
                            .fillMaxWidth()
                            .heightIn(max = 360.dp)
                    ) {
                        if (filtered.isEmpty()) {
                            item {
                                Text(
                                    "No matching options",
                                    style = MaterialTheme.typography.bodyMedium,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                    modifier = Modifier.padding(16.dp)
                                )
                            }
                        } else {
                            items(filtered, key = { it.value }) { opt ->
                                val isSelected = opt.value == value
                                ListItem(
                                    headlineContent = { Text(opt.label) },
                                    supportingContent = opt.supportingText?.let { sub -> { Text(sub) } },
                                    leadingContent = {
                                        RadioButton(selected = isSelected, onClick = { onChange(opt.value); open = false })
                                    },
                                    modifier = Modifier.clickable {
                                        onChange(opt.value)
                                        open = false
                                    }
                                )
                            }
                        }
                    }
                }
            }
        }
    } else {
        ExposedDropdownMenuBox(
            expanded = open && enabled,
            onExpandedChange = { if (enabled) open = it },
            modifier = modifier
        ) {
            OutlinedTextField(
                value = selected?.label.orEmpty(),
                onValueChange = {},
                readOnly = true,
                enabled = enabled,
                singleLine = true,
                label = { Text(label) },
                placeholder = { Text(placeholder) },
                trailingIcon = { ExposedDropdownMenuDefaults.TrailingIcon(expanded = open && enabled) },
                modifier = Modifier
                    .menuAnchor()
                    .fillMaxWidth()
            )
            ExposedDropdownMenu(
                expanded = open && enabled,
                onDismissRequest = { open = false }
            ) {
                if (allowClear && value.isNotBlank()) {
                    DropdownMenuItem(
                        text = { Text("Clear selection") },
                        onClick = { onChange(""); open = false }
                    )
                }
                options.forEach { opt ->
                    val isSelected = opt.value == value
                    DropdownMenuItem(
                        text = { Text(opt.label) },
                        leadingIcon = {
                            RadioButton(selected = isSelected, onClick = null)
                        },
                        onClick = {
                            onChange(opt.value)
                            open = false
                        }
                    )
                }
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun AppMultiSelectDropdown(
    label: String,
    selectedValues: List<String>,
    options: List<AppDropdownOption>,
    onChange: (List<String>) -> Unit,
    modifier: Modifier = Modifier,
    allLabel: String = "All",
    enabled: Boolean = true
) {
    var open by remember { mutableStateOf(false) }
    var query by remember { mutableStateOf("") }
    val selectedLabels = options.filter { it.value in selectedValues }.map { it.label }
    val summary = when {
        selectedValues.isEmpty() -> allLabel
        selectedLabels.size <= 2 && selectedLabels.isNotEmpty() -> selectedLabels.joinToString(", ")
        else -> "${selectedValues.size} selected"
    }

    Box(modifier) {
        OutlinedTextField(
            value = summary,
            onValueChange = {},
            readOnly = true,
            enabled = false,
            singleLine = true,
            label = { Text(label) },
            trailingIcon = { Icon(Icons.Default.ArrowDropDown, "Open $label") },
            colors = OutlinedTextFieldDefaults.colors(
                disabledTextColor = MaterialTheme.colorScheme.onSurface,
                disabledBorderColor = if (enabled) MaterialTheme.colorScheme.outline else MaterialTheme.colorScheme.outline.copy(alpha = 0.38f),
                disabledLabelColor = MaterialTheme.colorScheme.onSurfaceVariant,
                disabledTrailingIconColor = MaterialTheme.colorScheme.onSurfaceVariant
            ),
            modifier = Modifier.fillMaxWidth()
        )
        if (enabled) {
            Box(
                Modifier
                    .fillMaxWidth()
                    .height(56.dp)
                    .clickable {
                        query = ""
                        open = true
                    }
            )
        }
    }

    if (open) {
        ModalBottomSheet(onDismissRequest = { open = false }) {
            val filtered = remember(options, query) {
                val q = query.trim().lowercase()
                if (q.isEmpty()) options
                else options.filter {
                    it.label.lowercase().contains(q) ||
                        (it.supportingText?.lowercase()?.contains(q) == true)
                }
            }
            Column(
                Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp)
                    .padding(bottom = 24.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                    Text(label, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold, modifier = Modifier.weight(1f))
                    TextButton(onClick = { onChange(filtered.map { it.value }) }) { Text("Select all") }
                    TextButton(onClick = { onChange(emptyList()) }) { Text("Clear") }
                    TextButton(onClick = { open = false }) { Text("Done") }
                }
                if (options.size >= 8) {
                    OutlinedTextField(
                        value = query,
                        onValueChange = { query = it },
                        label = { Text("Search $label") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                }
                LazyColumn(
                    modifier = Modifier
                        .fillMaxWidth()
                        .heightIn(max = 360.dp)
                ) {
                    items(filtered, key = { it.value }) { opt ->
                        val checked = opt.value in selectedValues
                        ListItem(
                            headlineContent = { Text(opt.label) },
                            supportingContent = opt.supportingText?.let { sub -> { Text(sub) } },
                            leadingContent = {
                                Checkbox(
                                    checked = checked,
                                    onCheckedChange = {
                                        onChange(
                                            if (checked) selectedValues - opt.value
                                            else selectedValues + opt.value
                                        )
                                    }
                                )
                            },
                            modifier = Modifier.clickable {
                                onChange(
                                    if (checked) selectedValues - opt.value
                                    else selectedValues + opt.value
                                )
                            }
                        )
                    }
                }
            }
        }
    }
}
