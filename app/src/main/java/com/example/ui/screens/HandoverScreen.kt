package com.example.ui.screens

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.Inventory2
import androidx.compose.material.icons.rounded.Schedule
import androidx.compose.material.icons.rounded.SwapHoriz
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import com.example.data.Handover
import com.example.data.WorkTime
import com.example.ui.components.EmptyText
import com.example.ui.components.FlatCard
import com.example.ui.components.FormField
import com.example.ui.components.ScreenTitle
import com.example.ui.components.SectionPanel
import com.example.ui.components.StatusChip
import com.example.ui.components.StatusTone
import com.example.ui.components.SubmitButton

private val basicItems = listOf("Kunci ruangan", "HT", "Senter", "Buku mutasi")

/** Barang dari serah terima terakhir, supaya daftarnya tidak diketik ulang setiap shift. */
fun handoverDefaults(last: Handover?): Map<String, String> =
    last?.items?.mapNotNull { line -> line.substringBeforeLast(": ", "").ifBlank { null }?.let { it to line.substringAfterLast(": ") } }?.toMap()?.ifEmpty { null }
        ?: basicItems.associateWith { "" }

/** Serah terima barang jaga: yang pulang mencatat jumlahnya, yang datang menerima. */
@Composable
fun HandoverScreen(
    userId: String,
    handovers: List<Handover>,
    onSend: suspend (items: List<String>, note: String) -> Result<Unit>,
    onReceive: suspend (id: String) -> Result<Unit>,
    onBack: () -> Unit
) {
    val open = handovers.firstOrNull { it.toName == null }
    var counts by rememberSaveable(handovers.firstOrNull()?.id) { mutableStateOf(HashMap(LinkedHashMap(handoverDefaults(handovers.firstOrNull())))) }
    var extra by rememberSaveable { mutableStateOf("") }
    var extraCount by rememberSaveable { mutableStateOf("") }
    var note by rememberSaveable { mutableStateOf("") }
    fun digits(v: String) = v.filter(Char::isDigit).take(4)
    val lines = (counts.toSortedMap().toList() + (extra.trim() to extraCount)).filter { (name, n) -> name.isNotBlank() && n.isNotBlank() }.map { (name, n) -> "$name: $n" }
    Page {
        item { ScreenTitle("Serah Terima Barang", onBack = onBack, icon = Icons.Rounded.SwapHoriz) }
        if (open != null) item {
            SectionPanel(if (open.fromUid == userId) "Menunggu diterima" else "Periksa lalu terima", Icons.Rounded.Inventory2) {
                HandoverBody(open)
                if (open.fromUid != userId) SubmitButton("Barang sesuai, saya terima", enabled = true, uploadProgress = null, onSubmit = { onReceive(open.id) }, onSuccess = {}, modifier = Modifier.padding(top = 12.dp).testTag("receive"))
            }
        } else item {
            SectionPanel("Barang yang diserahkan", Icons.Rounded.Inventory2) {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    counts.toSortedMap().forEach { (name, n) ->
                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                            Text(name, Modifier.weight(1f), style = MaterialTheme.typography.titleSmall)
                            FormField("Jumlah", n, { v -> counts = HashMap(counts).apply { put(name, digits(v)) } }, Modifier.width(112.dp).testTag("count_$name"), keyboard = KeyboardType.Number)
                        }
                    }
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                        FormField("Barang lain", extra, { extra = it.replace(":", "") }, Modifier.weight(1f), maxLength = 40)
                        FormField("Jumlah", extraCount, { extraCount = digits(it) }, Modifier.width(112.dp), keyboard = KeyboardType.Number)
                    }
                    FormField("Catatan, misalnya barang rusak", note, { note = it }, maxLength = 500, minLines = 2)
                    SubmitButton("Serahkan", enabled = lines.isNotEmpty(), uploadProgress = null, onSubmit = { onSend(lines, note) }, onSuccess = { note = ""; extra = ""; extraCount = "" })
                }
            }
        }
        val past = handovers.filter { it.toName != null }
        if (past.isEmpty() && open == null) item { EmptyText("Belum ada serah terima") }
        past.take(10).forEach { h -> item(h.id) { FlatCard(contentPadding = PaddingValues(14.dp)) { HandoverBody(h) } } }
    }
}

@Composable
private fun HandoverBody(h: Handover) {
    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Text(h.fromName, Modifier.weight(1f), style = MaterialTheme.typography.titleSmall)
            if (h.toName != null) StatusChip("Diterima", Icons.Rounded.CheckCircle, StatusTone.SUCCESS) else StatusChip("Menunggu", Icons.Rounded.Schedule, StatusTone.WARNING)
        }
        if (h.createdAtMillis > 0) Text(WorkTime.dateTime(h.createdAtMillis), style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        h.items.forEach { Text(it) }
        if (h.note.isNotBlank()) Text(h.note, color = MaterialTheme.colorScheme.onSurfaceVariant)
        h.toName?.let { Text("Diterima $it" + if (h.receivedAtMillis > 0) ", ${WorkTime.dateTime(h.receivedAtMillis)}" else "", style = MaterialTheme.typography.bodySmall) }
    }
}
