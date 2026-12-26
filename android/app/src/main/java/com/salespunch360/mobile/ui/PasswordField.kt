package com.salespunch360.mobile.ui

import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Visibility
import androidx.compose.material.icons.filled.VisibilityOff
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation

/**
 * Reusable Android password input with independent show/hide eye icon (C08).
 * Hidden by default; supports immediate mismatch/error indication.
 */
@Composable
fun PasswordField(
 value: String,
 onValueChange: (String) -> Unit,
 label: String,
 modifier: Modifier = Modifier.fillMaxWidth(),
 enabled: Boolean = true,
 errorMessage: String? = null,
) {
 var visible by remember { mutableStateOf(false) }
 OutlinedTextField(
  value = value,
  onValueChange = onValueChange,
  label = { Text(label) },
  singleLine = true,
  enabled = enabled,
  isError = !errorMessage.isNullOrBlank(),
  supportingText = errorMessage?.let { msg -> { Text(msg, color = MaterialTheme.colorScheme.error) } },
  keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password),
  visualTransformation = if (visible) VisualTransformation.None else PasswordVisualTransformation(),
  trailingIcon = {
   IconButton(onClick = { visible = !visible }, enabled = enabled) {
    Icon(
     imageVector = if (visible) Icons.Default.VisibilityOff else Icons.Default.Visibility,
     contentDescription = if (visible) "Hide password" else "Show password",
    )
   }
  },
  modifier = modifier,
 )
}
