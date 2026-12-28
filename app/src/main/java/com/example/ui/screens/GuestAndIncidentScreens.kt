package com.example.ui.screens

import android.content.Context
import android.content.Intent
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.width
import androidx.compose.material.icons.automirrored.rounded.Send
import androidx.compose.material.icons.rounded.Badge
import androidx.compose.material.icons.rounded.BarChart
import androidx.compose.material.icons.rounded.CalendarMonth
import androidx.compose.material.icons.rounded.CameraAlt
import androidx.compose.material.icons.rounded.Download
import androidx.compose.material.icons.rounded.EditNote
import androidx.compose.material.icons.rounded.Groups
import androidx.compose.material.icons.rounded.KeyboardArrowDown
import androidx.compose.material.icons.rounded.LocationOn
import androidx.compose.material.icons.rounded.Person
import androidx.compose.material.icons.rounded.PersonAdd
import androidx.compose.material.icons.rounded.PriorityHigh
import androidx.compose.material.icons.rounded.Shield
import androidx.compose.material.icons.rounded.Warning
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.withStyle
import androidx.core.content.FileProvider
import com.example.data.LiveGpsReading
import com.example.data.WorkTime
import com.example.ui.components.GroupRow
import com.example.ui.components.IconTile
import com.example.ui.components.InfoRow
import com.example.ui.components.Picker
import com.example.ui.components.SectionPanel
import com.example.ui.components.StatTile
import com.example.ui.components.StatusPill
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.ErrorOutline
import androidx.compose.material.icons.rounded.Schedule
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Text
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.unit.dp
import com.example.data.GuestLogEntry
import com.example.data.GuestStatus
import com.example.data.IncidentPriority
import com.example.data.IncidentTicket
import com.example.ui.components.Choices
import com.example.ui.components.FlatCard
import com.example.ui.components.FormField
import com.example.ui.components.LocalPhotoPreview
import com.example.ui.components.MessageBox
import com.example.ui.components.PrimaryFlatButton
import com.example.ui.components.ScreenTitle
import com.example.ui.components.SectionHeader
import com.example.ui.components.StatusChip
import com.example.ui.components.StatusTone
import com.example.ui.components.SubmitButton
import com.example.ui.theme.SipantauThemeTokens
import kotlinx.coroutines.launch
import java.io.File

/** Logbook pengunjung. [onAdd] dan [onCheckOut] null untuk pengawas yang hanya melihat. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun GuestListScreen(
    guests: List<GuestLogEntry>,
    onAdd: (() -> Unit)?,
    onCheckOut: ((GuestLogEntry) -> Unit)?,
    onBack: (() -> Unit)? = null,
    onScanId: (() -> Unit)? = null
) {
    val context = LocalContext.current
    val today = WorkTime.dateKey()
    var selected by remember { mutableStateOf<GuestLogEntry?>(null) }
    var day by rememberSaveable { mutableStateOf<String?>(today) }
    var status by rememberSaveable { mutableStateOf<GuestStatus?>(null) }
    var search by rememberSaveable { mutableStateOf("") }
    var exportError by remember { mutableStateOf<String?>(null) }
    fun dayOf(g: GuestLogEntry) = if (g.createdAtMillis > 0) WorkTime.dateKey(g.createdAtMillis) else today
    val days = listOf(today) + guests.map(::dayOf).distinct().filter { it != today }.sortedDescending()
    val ofDay = guests.filter { day == null || dayOf(it) == day }
    val rows = ofDay.filter { g ->
        (status == null || g.status == status) && (search.isBlank() || listOf(g.visitorName, g.originAndPurpose).any { it.contains(search.trim(), ignoreCase = true) })
    }
    val inside = ofDay.count { it.status == GuestStatus.INSIDE }
    // Tamu kemarin yang belum dicatat keluar tidak boleh luput.
    val forgotten = if (day == today) guests.count { it.status == GuestStatus.INSIDE && dayOf(it) != today } else 0
    Page {
        item { ScreenTitle("Logbook Pengunjung", onBack = onBack, icon = Icons.Rounded.Groups) }
        if (onAdd != null) item {
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                PrimaryFlatButton("Catat Pengunjung", onClick = onAdd, leadingIcon = Icons.Rounded.PersonAdd, modifier = Modifier.weight(1f).testTag("add_guest"))
                if (onScanId != null) PrimaryFlatButton("Foto KTP", onClick = onScanId, leadingIcon = Icons.Rounded.Badge, modifier = Modifier.weight(1f))
            }
        }
        item {
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Picker("Tanggal", day, days.map { it to (if (it == today) "Hari ini" else WorkTime.labelForKey(it)) } + (null to "Semua"), { day = it }, Modifier.weight(1f), Icons.Rounded.CalendarMonth)
                Picker("Status", status, listOf(null to "Semua", GuestStatus.INSIDE to "Masih di dalam", GuestStatus.OUT to "Selesai"), { status = it }, Modifier.weight(1f))
            }
        }
        item { FormField("Cari nama atau instansi", search, { search = it }) }
        if (forgotten > 0) item { MessageBox("$forgotten tamu dari hari sebelumnya belum dicatat keluar", danger = false, onClick = { day = null; status = GuestStatus.INSIDE }) }
        item {
            SectionPanel("Daftar Pengunjung", Icons.Rounded.Groups, trailing = "${rows.size}", contentPadding = PaddingValues(0.dp)) {
                if (rows.isEmpty()) Text("Tidak ada pengunjung", Modifier.padding(16.dp), color = MaterialTheme.colorScheme.onSurfaceVariant)
                rows.take(100).forEachIndexed { i, g ->
                    GroupRow(onClick = { selected = g }, showDivider = i < rows.lastIndex, showChevron = false, inset = 12.dp) {
                        Text("${i + 1}", Modifier.width(20.dp), style = MaterialTheme.typography.labelMedium)
                        Column(Modifier.weight(1f)) {
                            Text(g.visitorName, style = MaterialTheme.typography.titleSmall)
                            Text(g.originAndPurpose, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        }
                        Text("${g.checkInTime.removeSuffix(" WIB")}\n${g.checkOutTime?.removeSuffix(" WIB") ?: "–"}", style = MaterialTheme.typography.labelSmall, textAlign = TextAlign.End)
                        if (g.status == GuestStatus.INSIDE) StatusPill("Di Dalam", StatusTone.WARNING) else StatusPill("Selesai", StatusTone.SUCCESS)
                    }
                }
            }
        }
        item {
            SectionPanel("Rekap Pengunjung", Icons.Rounded.BarChart, contentPadding = PaddingValues(8.dp)) {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    StatTile(Icons.Rounded.Groups, Color(0xFF1D63B8), "${ofDay.size}", "Total", boxed = true)
                    StatTile(Icons.Rounded.CheckCircle, SipantauThemeTokens.status.success, "${ofDay.size - inside}", "Selesai", boxed = true)
                    StatTile(Icons.Rounded.Person, Color(0xFFE08A1E), "$inside", "Masih di dalam", boxed = true)
                }
            }
        }
        if (rows.isNotEmpty()) item {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                PrimaryFlatButton(
                    "Ekspor Logbook (Excel)", onClick = { exportError = if (shareGuestLog(context, rows)) null else "Logbook gagal dibuat. Coba lagi." },
                    containerColor = SipantauThemeTokens.status.gold, contentColor = SipantauThemeTokens.status.onGold, leadingIcon = Icons.Rounded.Download
                )
                exportError?.let { MessageBox(it) }
            }
        }
    }
    selected?.let { g ->
        ModalBottomSheet(
            onDismissRequest = { selected = null },
            sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true),
            containerColor = MaterialTheme.colorScheme.surface
        ) {
            Column(
                Modifier.navigationBarsPadding().padding(start = 20.dp, end = 20.dp, bottom = 32.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                GuestSummary(g)
                LocalPhotoPreview(
                    photoPath = g.idCardPhotoPath,
                    contentDescription = "Foto KTP ${g.visitorName}",
                    placeholderText = "Tanpa foto KTP",
                    height = 240.dp,
                    contentScale = ContentScale.Fit
                )
                if (onCheckOut != null && g.status == GuestStatus.INSIDE) PrimaryFlatButton("Tamu keluar", onClick = { selected = null; onCheckOut(g) }, modifier = Modifier.testTag("guest_out"))
            }
        }
    }
}

/** Isi logbook untuk Excel. Tanda titik koma dan BOM dipakai supaya kolom terbaca di Excel berbahasa Indonesia. */
fun guestLogCsv(rows: List<GuestLogEntry>): String {
    // Isian yang diawali tanda rumus diberi petik, supaya tidak dijalankan sebagai rumus di Excel.
    fun cell(text: String) = "\"" + (if (text.isNotEmpty() && text[0] in "=+-@") "'" else "") + text.replace("\"", "\"\"") + "\""
    val lines = rows.mapIndexed { i, g ->
        listOf("${i + 1}", if (g.createdAtMillis > 0) WorkTime.dateLabel(g.createdAtMillis) else "", g.visitorName, g.originAndPurpose, g.badgeNumber, g.checkInTime, g.checkOutTime.orEmpty(), if (g.status == GuestStatus.OUT) "Selesai" else "Masih di dalam")
    }
    return "\uFEFF" + (listOf(listOf("No", "Tanggal", "Nama", "Instansi/Keperluan", "Kartu", "Masuk", "Keluar", "Status")) + lines).joinToString("\r\n") { it.joinToString(";", transform = ::cell) }
}

private fun shareGuestLog(context: Context, rows: List<GuestLogEntry>): Boolean = runCatching {
    val file = File(File(context.cacheDir, "ekspor").apply { mkdirs() }, "logbook-${WorkTime.dateKey()}.csv").apply { writeText(guestLogCsv(rows)) }
    val uri = FileProvider.getUriForFile(context, "${context.packageName}.fileprovider", file)
    val send = Intent(Intent.ACTION_SEND).setType("text/csv").putExtra(Intent.EXTRA_STREAM, uri).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
    context.startActivity(Intent.createChooser(send, "Kirim logbook"))
}.isSuccess

@Composable
private fun GuestSummary(g: GuestLogEntry) {
    Text(g.visitorName, style = MaterialTheme.typography.titleMedium)
    Text(g.originAndPurpose)
    Text(
        "Masuk ${g.checkInTime}" + (g.checkOutTime?.let { ", keluar $it" } ?: "") + ", kartu ${g.badgeNumber}",
        color = MaterialTheme.colorScheme.onSurfaceVariant
    )
}

@Composable
fun AddGuestScreen(
    uploadProgress: Float?,
    onPhoto: suspend (visitor: String, file: File) -> String?,
    onSubmit: suspend (name: String, purpose: String, badge: String, photo: String?) -> Result<Unit>,
    onBack: () -> Unit,
    photoFirst: Boolean = false
) {
    val scope = rememberCoroutineScope()
    var name by rememberSaveable { mutableStateOf("") }
    var purpose by rememberSaveable { mutableStateOf("") }
    var badge by rememberSaveable { mutableStateOf("") }
    var photo by rememberSaveable { mutableStateOf<String?>(null) }
    var photoError by remember { mutableStateOf<String?>(null) }
    Page {
        item { ScreenTitle("Catat Pengunjung", onBack = onBack, icon = Icons.Rounded.PersonAdd) }
        val idPhoto: @Composable () -> Unit = {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                PhotoField("Foto KTP", photo, "ktp") { file ->
                    scope.launch {
                        val saved = onPhoto(name, file)
                        photo = saved
                        photoError = if (saved == null) "Foto gagal diproses. Ambil ulang." else null
                    }
                }
                photoError?.let { MessageBox(it) }
            }
        }
        if (photoFirst) item { idPhoto() }
        item { FormField("Nama", name, { name = it }) }
        item { FormField("Instansi dan keperluan", purpose, { purpose = it }, maxLength = 240) }
        item { FormField("Nomor kartu tamu", badge, { badge = it }, maxLength = 30) }
        if (!photoFirst) item { idPhoto() }
        item {
            SubmitButton(
                text = "Simpan",
                enabled = name.trim().length >= 2 && purpose.trim().length >= 2 && badge.isNotBlank(),
                uploadProgress = uploadProgress,
                onSubmit = { onSubmit(name.trim(), purpose.trim(), badge, photo) },
                onSuccess = onBack
            )
        }
    }
}

@Composable
fun IncidentCard(ticket: IncidentTicket, action: (@Composable () -> Unit)? = null) {
    FlatCard {
        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Text(ticket.title, Modifier.weight(1f), style = MaterialTheme.typography.titleMedium)
                when {
                    ticket.isResolved -> StatusChip("Selesai", Icons.Rounded.CheckCircle, StatusTone.SUCCESS)
                    ticket.priority == IncidentPriority.LOW -> StatusChip(ticket.priority.label, Icons.Rounded.Schedule, StatusTone.NEUTRAL)
                    ticket.priority == IncidentPriority.HIGH -> StatusChip(ticket.priority.label, Icons.Rounded.ErrorOutline, StatusTone.WARNING)
                    else -> StatusChip(ticket.priority.label, Icons.Rounded.ErrorOutline, StatusTone.DANGER)
                }
            }
            Text(
                listOf(ticket.location, ticket.reporterName, ticket.reportedAt).filter { it.isNotBlank() }.joinToString(", "),
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
            if (ticket.description.isNotBlank()) Text(ticket.description)
            ticket.photos.forEach { LocalPhotoPreview(photoPath = it, contentDescription = "Foto kejadian ${ticket.title}", height = 200.dp) }
            action?.invoke()
        }
    }
}

private val incidentTypes = listOf("Kerusakan", "Gangguan keamanan", "Pencurian", "Kebakaran")

@Composable
fun ReportIncidentScreen(
    tickets: List<IncidentTicket>,
    uploadProgress: Float?,
    onPhoto: suspend (title: String, file: File) -> String?,
    onSubmit: suspend (title: String, location: String, priority: IncidentPriority, description: String, photos: List<String>) -> Result<Unit>,
    onBack: () -> Unit,
    places: List<String> = emptyList(),
    gps: LiveGpsReading? = null
) {
    val scope = rememberCoroutineScope()
    var type by rememberSaveable { mutableStateOf(incidentTypes.first()) }
    var priority by rememberSaveable { mutableStateOf(IncidentPriority.HIGH) }
    var location by rememberSaveable { mutableStateOf("") }
    var description by rememberSaveable { mutableStateOf("") }
    var first by rememberSaveable { mutableStateOf<String?>(null) }
    var second by rememberSaveable { mutableStateOf<String?>(null) }
    var photoError by remember { mutableStateOf<String?>(null) }
    val urgent = priority == IncidentPriority.SOS
    val status = SipantauThemeTokens.status
    fun take(file: File, save: (String?) -> Unit) {
        scope.launch {
            val saved = onPhoto(type, file)
            save(saved)
            photoError = if (saved == null) "Foto gagal diproses. Ambil ulang." else null
        }
    }
    Page {
        item {
            ScreenTitle("Insiden / SOS", onBack, color = status.sosRed, icon = Icons.Rounded.Warning, subtitle = "Lapor gangguan, kejadian, atau kondisi darurat")
        }
        item {
            FlatCard {
                Column(verticalArrangement = Arrangement.spacedBy(14.dp)) {
                    Labeled("Jenis Insiden", Icons.Rounded.Shield) { Picker("", type, incidentTypes.map { it to it }, { type = it }) }
                    Labeled("Lokasi Kejadian", Icons.Rounded.LocationOn) { PlaceField(location, places) { location = it } }
                    Labeled("Uraian Kejadian", Icons.Rounded.EditNote, required = !urgent) {
                        FormField("Apa yang terjadi?", description, { description = it }, maxLength = 1000, minLines = 2)
                    }
                    Labeled("Seberapa mendesak", Icons.Rounded.PriorityHigh) { Choices(IncidentPriority.entries.map { it to it.label }, priority, { priority = it }) }
                }
            }
        }
        item {
            SectionPanel("Foto Bukti Kejadian", Icons.Rounded.CameraAlt, trailing = "Boleh dilewati", contentPadding = PaddingValues(12.dp)) {
                Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    PhotoField("", first, "kejadian") { take(it) { p -> first = p } }
                    if (first != null) PhotoField("Foto kedua", second, "kejadian2") { take(it) { p -> second = p } }
                    photoError?.let { MessageBox(it) }
                }
            }
        }
        if (gps != null && gps.hasFix) item {
            SectionPanel("Lokasi & Waktu", Icons.Rounded.LocationOn, contentPadding = PaddingValues(horizontal = 14.dp, vertical = 4.dp)) {
                InfoRow(Icons.Rounded.LocationOn, "Koordinat", "%.6f, %.6f".format(java.util.Locale.US, gps.latitude, gps.longitude))
                InfoRow(Icons.Rounded.Schedule, "Waktu", "${WorkTime.fullDate()}, ${WorkTime.timeLabel()}", last = true)
            }
        }
        item {
            SubmitButton(
                text = if (urgent) "Kirim SOS" else "Kirim Laporan",
                enabled = location.trim().length >= 2 && (urgent || description.trim().length >= 2),
                uploadProgress = uploadProgress,
                containerColor = if (urgent) status.sosRed else status.success,
                icon = Icons.AutoMirrored.Rounded.Send,
                onSubmit = { onSubmit(type, location, priority, description, listOfNotNull(first, second)) },
                onSuccess = onBack
            )
        }
        if (tickets.isNotEmpty()) {
            item { SectionHeader("Laporan saya") }
            itemsIndexed(tickets.take(20), key = { i, t -> "${t.id}_$i" }) { _, t -> IncidentCard(t.copy(reporterName = "")) }
        }
    }
}

/** Isian dengan ikon dan nama di atasnya; tanda bintang untuk yang wajib. */
@Composable
private fun Labeled(label: String, icon: ImageVector, required: Boolean = true, content: @Composable () -> Unit) {
    Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
        IconTile(icon, SipantauThemeTokens.status.brand, 40.dp)
        Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Text(
                buildAnnotatedString {
                    append(label)
                    if (required) withStyle(SpanStyle(color = SipantauThemeTokens.status.dangerText)) { append(" *") }
                },
                style = MaterialTheme.typography.labelMedium
            )
            content()
        }
    }
}

/** Lokasi bisa diketik bebas atau dipilih dari titik tugas. */
@Composable
private fun PlaceField(value: String, places: List<String>, onChange: (String) -> Unit) {
    var open by remember { mutableStateOf(false) }
    Row(verticalAlignment = Alignment.CenterVertically) {
        FormField("Lokasi", value, onChange, Modifier.weight(1f))
        if (places.isNotEmpty()) Box {
            IconButton(onClick = { open = true }) { Icon(Icons.Rounded.KeyboardArrowDown, contentDescription = "Pilih dari titik tugas") }
            DropdownMenu(open, onDismissRequest = { open = false }) {
                places.forEach { p -> DropdownMenuItem(text = { Text(p) }, onClick = { open = false; onChange(p) }) }
            }
        }
    }
}
