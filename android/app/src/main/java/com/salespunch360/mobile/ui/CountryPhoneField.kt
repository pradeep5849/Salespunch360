package com.salespunch360.mobile.ui

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ArrowDropDown
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

data class CountryCallingCode(
    val code: String,
    val name: String,
    val dial: String,
    val flag: String,
    val minDigits: Int,
    val maxDigits: Int,
)

val INTERNATIONAL_COUNTRIES: List<CountryCallingCode> = listOf(
    CountryCallingCode("IN", "India", "+91", "🇮🇳", 10, 10),
    CountryCallingCode("US", "United States", "+1", "🇺🇸", 10, 10),
    CountryCallingCode("CA", "Canada", "+1", "🇨🇦", 10, 10),
    CountryCallingCode("GB", "United Kingdom", "+44", "🇬🇧", 10, 10),
    CountryCallingCode("AE", "United Arab Emirates", "+971", "🇦🇪", 9, 9),
    CountryCallingCode("SA", "Saudi Arabia", "+966", "🇸🇦", 9, 9),
    CountryCallingCode("QA", "Qatar", "+974", "🇶🇦", 8, 8),
    CountryCallingCode("KW", "Kuwait", "+965", "🇰🇼", 8, 8),
    CountryCallingCode("OM", "Oman", "+968", "🇴🇲", 8, 8),
    CountryCallingCode("BH", "Bahrain", "+973", "🇧🇭", 8, 8),
    CountryCallingCode("SG", "Singapore", "+65", "🇸🇬", 8, 8),
    CountryCallingCode("MY", "Malaysia", "+60", "🇲🇾", 9, 10),
    CountryCallingCode("AU", "Australia", "+61", "🇦🇺", 9, 9),
    CountryCallingCode("NZ", "New Zealand", "+64", "🇳🇿", 8, 10),
    CountryCallingCode("NP", "Nepal", "+977", "🇳🇵", 10, 10),
    CountryCallingCode("LK", "Sri Lanka", "+94", "🇱🇰", 9, 9),
    CountryCallingCode("BD", "Bangladesh", "+880", "🇧🇩", 10, 10),
    CountryCallingCode("PK", "Pakistan", "+92", "🇵🇰", 10, 10),
    CountryCallingCode("DE", "Germany", "+49", "🇩🇪", 10, 11),
    CountryCallingCode("FR", "France", "+33", "🇫🇷", 9, 9),
    CountryCallingCode("IT", "Italy", "+39", "🇮🇹", 9, 10),
    CountryCallingCode("ES", "Spain", "+34", "🇪🇸", 9, 9),
    CountryCallingCode("NL", "Netherlands", "+31", "🇳🇱", 9, 9),
    CountryCallingCode("CH", "Switzerland", "+41", "🇨🇭", 9, 9),
    CountryCallingCode("IE", "Ireland", "+353", "🇮🇪", 9, 9),
    CountryCallingCode("SE", "Sweden", "+46", "🇸🇪", 9, 10),
    CountryCallingCode("NO", "Norway", "+47", "🇳🇴", 8, 8),
    CountryCallingCode("DK", "Denmark", "+45", "🇩🇰", 8, 8),
    CountryCallingCode("JP", "Japan", "+81", "🇯🇵", 10, 10),
    CountryCallingCode("KR", "South Korea", "+82", "🇰🇷", 9, 10),
    CountryCallingCode("CN", "China", "+86", "🇨🇳", 11, 11),
    CountryCallingCode("HK", "Hong Kong", "+852", "🇭🇰", 8, 8),
    CountryCallingCode("ID", "Indonesia", "+62", "🇮🇩", 9, 12),
    CountryCallingCode("TH", "Thailand", "+66", "🇹🇭", 9, 9),
    CountryCallingCode("VN", "Vietnam", "+84", "🇻🇳", 9, 10),
    CountryCallingCode("PH", "Philippines", "+63", "🇵🇭", 10, 10),
    CountryCallingCode("ZA", "South Africa", "+27", "🇿🇦", 9, 9),
    CountryCallingCode("NG", "Nigeria", "+234", "🇳🇬", 10, 10),
    CountryCallingCode("KE", "Kenya", "+254", "🇰🇪", 9, 9),
    CountryCallingCode("EG", "Egypt", "+20", "🇪🇬", 10, 10),
    CountryCallingCode("BR", "Brazil", "+55", "🇧🇷", 10, 11),
    CountryCallingCode("MX", "Mexico", "+52", "🇲🇽", 10, 10),
    CountryCallingCode("IL", "Israel", "+972", "🇮🇱", 9, 9),
    CountryCallingCode("TR", "Turkey", "+90", "🇹🇷", 10, 10),
    CountryCallingCode("PL", "Poland", "+48", "🇵🇱", 9, 9),
    CountryCallingCode("PT", "Portugal", "+351", "🇵🇹", 9, 9),
)

private val DEFAULT_COUNTRY = INTERNATIONAL_COUNTRIES.first() // India (+91)

fun splitPhoneByCountry(raw: String): Pair<CountryCallingCode, String> {
    val cleaned = raw.filter { it.isDigit() || it == '+' }
    if (cleaned.isEmpty()) return DEFAULT_COUNTRY to ""
    if (cleaned.startsWith("+")) {
        val match = INTERNATIONAL_COUNTRIES
            .sortedByDescending { it.dial.length }
            .firstOrNull { cleaned.startsWith(it.dial) }
        if (match != null) {
            return match to cleaned.removePrefix(match.dial)
        }
    }
    if (cleaned.startsWith("+91")) {
        return DEFAULT_COUNTRY to cleaned.removePrefix("+91")
    }
    val local = if (cleaned.length == 12 && cleaned.startsWith("91") && cleaned.all(Char::isDigit)) {
        cleaned.drop(2)
    } else {
        cleaned
    }
    return DEFAULT_COUNTRY to local
}

fun normalizePhoneToE164(country: CountryCallingCode, localRaw: String): String {
    val digits = localRaw.filter(Char::isDigit).trimStart('0')
    return if (digits.isEmpty()) "" else "${country.dial}$digits"
}

fun validatePhoneForCountry(country: CountryCallingCode, localRaw: String): String? {
    val digits = localRaw.filter(Char::isDigit).trimStart('0')
    if (digits.isEmpty()) return null
    if (digits.length < country.minDigits || digits.length > country.maxDigits) {
        val expected = if (country.minDigits == country.maxDigits) {
            "${country.minDigits} digits"
        } else {
            "${country.minDigits}–${country.maxDigits} digits"
        }
        return "Enter a valid ${country.name} mobile number ($expected)."
    }
    val e164 = "${country.dial}$digits"
    return if (Regex("^\\+[1-9]\\d{6,14}$").matches(e164)) null else "Enter a valid international mobile number."
}

@Composable
fun CountryPhoneField(
    value: String,
    onValueChange: (String) -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    editable: Boolean = true,
    label: String = "Enter mobile number",
) {
    val initial = remember(value.isEmpty()) { splitPhoneByCountry(value) }
    var selectedCountry by remember { mutableStateOf(initial.first) }
    var localNumber by remember { mutableStateOf(initial.second) }
    var pickerOpen by remember { mutableStateOf(false) }
    var search by remember { mutableStateOf("") }

    // Keep local state in sync when an external read-only value changes.
    LaunchedEffect(value) {
        if (!editable || value.isBlank()) {
            val split = splitPhoneByCountry(value)
            selectedCountry = split.first
            localNumber = split.second
        }
    }

    val validationError = validatePhoneForCountry(selectedCountry, localNumber)

    Column(modifier = modifier) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            OutlinedButton(
                onClick = { pickerOpen = true },
                enabled = enabled && editable,
                shape = RoundedCornerShape(8.dp),
                contentPadding = PaddingValues(horizontal = 10.dp, vertical = 14.dp),
                modifier = Modifier.heightIn(min = 56.dp),
            ) {
                Text("${selectedCountry.flag} ${selectedCountry.dial}", fontSize = 14.sp, fontWeight = FontWeight.SemiBold, maxLines = 1)
                if (editable) {
                    Icon(Icons.Default.ArrowDropDown, contentDescription = "Select country code", modifier = Modifier.size(18.dp))
                }
            }
            OutlinedTextField(
                value = localNumber,
                onValueChange = { next ->
                    val digits = next.filter(Char::isDigit).take(15)
                    localNumber = digits
                    onValueChange(normalizePhoneToE164(selectedCountry, digits))
                },
                label = { Text(label, maxLines = 1, overflow = TextOverflow.Ellipsis) },
                singleLine = true,
                enabled = enabled && editable,
                isError = validationError != null,
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Phone),
                modifier = Modifier.weight(1f),
            )
        }
        validationError?.let {
            Text(it, color = MaterialTheme.colorScheme.error, style = MaterialTheme.typography.bodySmall, modifier = Modifier.padding(top = 4.dp))
        }
    }

    if (pickerOpen) {
        val q = search.trim().lowercase()
        val matches = INTERNATIONAL_COUNTRIES.filter {
            q.isEmpty() || it.name.lowercase().contains(q) || it.code.lowercase().contains(q) || it.dial.contains(q)
        }
        AlertDialog(
            onDismissRequest = { pickerOpen = false; search = "" },
            title = { Text("Select Country Code") },
            text = {
                Column(Modifier.fillMaxWidth().heightIn(max = 360.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(
                        value = search,
                        onValueChange = { search = it },
                        label = { Text("Search country or code") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth(),
                    )
                    LazyColumn(Modifier.fillMaxWidth().weight(1f, fill = false)) {
                        items(matches, key = { it.code }) { country ->
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clickable {
                                        selectedCountry = country
                                        onValueChange(normalizePhoneToE164(country, localNumber))
                                        pickerOpen = false
                                        search = ""
                                    }
                                    .padding(vertical = 10.dp, horizontal = 6.dp),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                Text("${country.flag}  ${country.name}", modifier = Modifier.weight(1f), maxLines = 1, overflow = TextOverflow.Ellipsis)
                                Text(country.dial, fontWeight = FontWeight.SemiBold, color = MaterialTheme.colorScheme.primary)
                            }
                            HorizontalDivider()
                        }
                    }
                }
            },
            confirmButton = {
                TextButton(onClick = { pickerOpen = false; search = "" }) { Text("Close") }
            },
        )
    }
}
