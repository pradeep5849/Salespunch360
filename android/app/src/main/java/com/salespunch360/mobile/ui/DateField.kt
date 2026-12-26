package com.salespunch360.mobile.ui

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.DateRange
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneOffset

/**
 * Reusable timezone-safe calendar date picker (C07).
 * Stores YYYY-MM-DD strings without timezone shift; opens Material3 DatePickerDialog
 * with easy day, month, and year selection.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun DateField(
 label: String,
 value: String,
 onValue: (String) -> Unit,
 modifier: Modifier = Modifier,
 enabled: Boolean = true,
 allowClear: Boolean = false,
 minDateMillis: Long? = null,
 maxDateMillis: Long? = null,
) {
 var open by remember { mutableStateOf(false) }
 Box(modifier) {
  OutlinedTextField(
   value = value,
   onValueChange = {},
   readOnly = true,
   enabled = false,
   singleLine = true,
   label = { Text(label, maxLines = 1, overflow = TextOverflow.Ellipsis) },
   placeholder = { Text("Select date") },
   trailingIcon = { Icon(Icons.Default.DateRange, "Select date") },
   colors = OutlinedTextFieldDefaults.colors(
    disabledTextColor = if (enabled) MaterialTheme.colorScheme.onSurface else MaterialTheme.colorScheme.onSurface.copy(alpha = 0.38f),
    disabledBorderColor = if (enabled) MaterialTheme.colorScheme.outline else MaterialTheme.colorScheme.outline.copy(alpha = 0.38f),
    disabledLabelColor = MaterialTheme.colorScheme.onSurfaceVariant,
    disabledTrailingIconColor = MaterialTheme.colorScheme.onSurfaceVariant,
    disabledPlaceholderColor = MaterialTheme.colorScheme.onSurfaceVariant,
   ),
   modifier = Modifier.fillMaxWidth(),
  )
  Box(
   Modifier
    .fillMaxWidth()
    .height(56.dp)
    .clickable(enabled = enabled) { open = true },
  )
 }
 if (open) {
  val initialMillis = value
   .takeIf { it.matches(Regex("\\d{4}-\\d{2}-\\d{2}")) }
   ?.let { runCatching { LocalDate.parse(it).atStartOfDay(ZoneOffset.UTC).toInstant().toEpochMilli() }.getOrNull() }
  val selectableDates = if (minDateMillis != null || maxDateMillis != null) {
   object : SelectableDates {
    override fun isSelectableDate(utcTimeMillis: Long): Boolean {
     if (minDateMillis != null && utcTimeMillis < minDateMillis) return false
     if (maxDateMillis != null && utcTimeMillis > maxDateMillis) return false
     return true
    }
   }
  } else {
   DatePickerDefaults.AllDates
  }
  val state = rememberDatePickerState(
   initialSelectedDateMillis = initialMillis,
   selectableDates = selectableDates,
  )
  DatePickerDialog(
   onDismissRequest = { open = false },
   confirmButton = {
    TextButton({
     state.selectedDateMillis?.let {
      onValue(Instant.ofEpochMilli(it).atZone(ZoneOffset.UTC).toLocalDate().toString())
     }
     open = false
    }) { Text("Select") }
   },
   dismissButton = {
    if (allowClear && value.isNotBlank()) {
     TextButton({
      onValue("")
      open = false
     }) { Text("Clear") }
    }
    TextButton({ open = false }) { Text("Cancel") }
   },
  ) {
   DatePicker(state = state, showModeToggle = true)
  }
 }
}
