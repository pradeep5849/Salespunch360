package com.salespunch360.mobile.ui.account.sales

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.salespunch360.mobile.account.array
import com.salespunch360.mobile.account.str
import com.salespunch360.mobile.data.ApiClient
import com.salespunch360.mobile.data.SecureSession
import kotlinx.coroutines.launch
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.buildJsonArray
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import java.math.BigDecimal
import java.time.LocalDate
import java.util.UUID

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ChallanReturnDialog(
    sourceDocumentId: String,
    documentNumber: String,
    onDismiss: () -> Unit,
    onPrintReturn: (returnId: String) -> Unit,
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val api = remember { ApiClient(SecureSession(context)) }
    val requestKey = remember(sourceDocumentId) { UUID.randomUUID().toString() }

    var loading by remember { mutableStateOf(true) }
    var submitting by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf<String?>(null) }
    var options by remember { mutableStateOf<JsonObject?>(null) }
    var warehouseId by remember { mutableStateOf("") }
    var warehouseMenuOpen by remember { mutableStateOf(false) }
    var returnDate by remember { mutableStateOf(LocalDate.now().toString()) }
    var reason by remember { mutableStateOf("") }
    val quantities = remember { mutableStateMapOf<String, String>() }
    var successResult by remember { mutableStateOf<Pair<String, String>?>(null) }

    LaunchedEffect(sourceDocumentId) {
        loading = true
        error = null
        try {
            val loaded = api.challanReturnOptions(sourceDocumentId)
            options = loaded
            val warehouses = loaded.array("warehouses")
            val lines = loaded.array("lines")
            val preferredWarehouse = lines.firstOrNull()?.str("warehouseId").orEmpty()
            warehouseId = warehouses.firstOrNull { it.str("id") == preferredWarehouse }?.str("id")
                ?: warehouses.firstOrNull()?.str("id").orEmpty()
            lines.forEach { line ->
                val lineId = line.str("sourceLineId")
                if (lineId.isNotBlank() && lineId !in quantities) {
                    quantities[lineId] = ""
                }
            }
        } catch (e: Exception) {
            error = e.message?.takeIf { it.isNotBlank() }
                ?: "Could not load returnable challan items."
        } finally {
            loading = false
        }
    }

    val warehouses = options?.array("warehouses").orEmpty()
    val lines = options?.array("lines").orEmpty()
    val selectedWarehouseLabel = warehouses.firstOrNull { it.str("id") == warehouseId }
        ?.let { w -> w.str("name") + w.str("code").takeIf { it.isNotBlank() }?.let { " ($it)" }.orEmpty() }
        .orEmpty()

    AlertDialog(
        onDismissRequest = { if (!submitting) onDismiss() },
        title = {
            Text(
                if (successResult != null) "Return Recorded" else "Return Goods — $documentNumber",
                fontWeight = FontWeight.SemiBold,
            )
        },
        text = {
            Column(
                Modifier
                    .fillMaxWidth()
                    .verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                val created = successResult
                if (created != null) {
                    Text("Return ${created.second} recorded and physical stock restored.")
                    Text(
                        "No premature accounting entry was posted. Print the return receipt below.",
                        fontSize = 12.sp,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                    return@Column
                }
                if (loading) {
                    LinearProgressIndicator(Modifier.fillMaxWidth())
                    Text("Loading returnable items…", fontSize = 13.sp)
                    return@Column
                }
                error?.let {
                    Text(it, color = MaterialTheme.colorScheme.error, fontSize = 13.sp)
                }
                if (warehouses.isNotEmpty()) {
                    ExposedDropdownMenuBox(
                        expanded = warehouseMenuOpen,
                        onExpandedChange = { warehouseMenuOpen = !warehouseMenuOpen },
                    ) {
                        OutlinedTextField(
                            value = selectedWarehouseLabel,
                            onValueChange = {},
                            readOnly = true,
                            label = { Text("Return Warehouse *") },
                            trailingIcon = { ExposedDropdownMenuDefaults.TrailingIcon(warehouseMenuOpen) },
                            modifier = Modifier.fillMaxWidth().menuAnchor(),
                        )
                        ExposedDropdownMenu(
                            expanded = warehouseMenuOpen,
                            onDismissRequest = { warehouseMenuOpen = false },
                        ) {
                            warehouses.forEach { w ->
                                val id = w.str("id")
                                val label = w.str("name") + w.str("code").takeIf { it.isNotBlank() }?.let { " ($it)" }.orEmpty()
                                DropdownMenuItem(
                                    text = { Text(label) },
                                    onClick = {
                                        warehouseId = id
                                        warehouseMenuOpen = false
                                    },
                                )
                            }
                        }
                    }
                } else {
                    Text(
                        "No active warehouse found for this branch.",
                        color = MaterialTheme.colorScheme.error,
                        fontSize = 13.sp,
                    )
                }
                OutlinedTextField(
                    value = returnDate,
                    onValueChange = { returnDate = it },
                    label = { Text("Return Date (YYYY-MM-DD)") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth(),
                )
                OutlinedTextField(
                    value = reason,
                    onValueChange = { reason = it },
                    label = { Text("Reason (optional)") },
                    singleLine = false,
                    maxLines = 2,
                    modifier = Modifier.fillMaxWidth(),
                )
                HorizontalDivider()
                if (lines.isEmpty()) {
                    Text("No product lines are eligible for return on this challan.", fontSize = 13.sp)
                } else {
                    lines.forEach { line ->
                        val lineId = line.str("sourceLineId")
                        val maxQty = line.str("maxReturnableQuantity")
                        val maxDec = maxQty.toBigDecimalOrNull() ?: BigDecimal.ZERO
                        val unit = line.str("unitSymbol").ifBlank { line.str("unitName") }
                        Column(
                            Modifier.fillMaxWidth(),
                            verticalArrangement = Arrangement.spacedBy(2.dp),
                        ) {
                            Text(line.str("itemName"), fontWeight = FontWeight.Medium, fontSize = 14.sp)
                            Text(
                                "Dispatched ${line.str("dispatchedQuantity")} · Returned ${line.str("alreadyReturnedQuantity")} · Invoiced ${line.str("alreadyInvoicedQuantity")} · Max returnable $maxQty ${unit}".trim(),
                                fontSize = 11.sp,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                            )
                            OutlinedTextField(
                                value = quantities[lineId].orEmpty(),
                                onValueChange = { quantities[lineId] = it },
                                label = { Text("Return Qty (max $maxQty)") },
                                singleLine = true,
                                enabled = maxDec > BigDecimal.ZERO && !submitting,
                                modifier = Modifier.fillMaxWidth(),
                            )
                        }
                    }
                }
            }
        },
        confirmButton = {
            val created = successResult
            if (created != null) {
                Button(onClick = { onPrintReturn(created.first) }) {
                    Text("Print / Preview")
                }
            } else {
                Button(
                    enabled = !loading && !submitting && warehouseId.isNotBlank() && lines.isNotEmpty(),
                    onClick = {
                        val returnLines = mutableListOf<Pair<String, BigDecimal>>()
                        var validationError: String? = null
                        for (line in lines) {
                            val lineId = line.str("sourceLineId")
                            val rawQty = quantities[lineId].orEmpty().trim()
                            if (rawQty.isEmpty()) continue
                            val qty = rawQty.toBigDecimalOrNull()
                            val maxDec = line.str("maxReturnableQuantity").toBigDecimalOrNull() ?: BigDecimal.ZERO
                            if (qty == null || qty <= BigDecimal.ZERO) {
                                validationError = "Enter a valid positive quantity for ${line.str("itemName")}."
                                break
                            }
                            if (qty > maxDec) {
                                validationError = "Quantity for ${line.str("itemName")} exceeds max returnable ($maxDec)."
                                break
                            }
                            returnLines.add(lineId to qty)
                        }
                        if (validationError != null) {
                            error = validationError
                            return@Button
                        }
                        if (returnLines.isEmpty()) {
                            error = "Enter a return quantity for at least one item."
                            return@Button
                        }
                        if (!Regex("""^\d{4}-\d{2}-\d{2}$""").matches(returnDate.trim())) {
                            error = "Enter return date as YYYY-MM-DD."
                            return@Button
                        }
                        submitting = true
                        error = null
                        scope.launch {
                            try {
                                val payload = buildJsonObject {
                                    put("creationRequestKey", requestKey)
                                    put("sourceDocumentId", sourceDocumentId)
                                    put("warehouseId", warehouseId)
                                    put("returnDate", returnDate.trim())
                                    if (reason.trim().isNotEmpty()) put("reason", reason.trim())
                                    put(
                                        "lines",
                                        buildJsonArray {
                                            returnLines.forEach { (id, qty) ->
                                                add(
                                                    buildJsonObject {
                                                        put("sourceLineId", id)
                                                        put("quantity", qty.toPlainString())
                                                    },
                                                )
                                            }
                                        },
                                    )
                                }
                                val res = api.createChallanReturn(payload)
                                val retId = res.str("id")
                                val retNum = res.str("documentNumber").ifBlank { "DCR" }
                                successResult = retId to retNum
                            } catch (e: Exception) {
                                error = e.message?.takeIf { it.isNotBlank() }
                                    ?: "Could not record challan return."
                            } finally {
                                submitting = false
                            }
                        }
                    },
                ) {
                    Text(if (submitting) "Saving…" else "Record Return")
                }
            }
        },
        dismissButton = {
            TextButton(enabled = !submitting, onClick = onDismiss) {
                Text(if (successResult != null) "Close" else "Cancel")
            }
        },
    )
}
