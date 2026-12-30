package com.example.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.rounded.History
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.IconButton
import androidx.compose.material3.Surface
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp
import com.example.ui.components.headerBrush
import android.graphics.pdf.PdfDocument
import androidx.compose.foundation.layout.size
import androidx.compose.material.icons.rounded.Cancel
import androidx.compose.material.icons.rounded.Phone
import androidx.compose.material.icons.rounded.QrCodeScanner
import androidx.compose.ui.text.input.KeyboardType
import com.example.ui.components.ScanDialog
import com.example.ui.components.SecondaryFlatButton
import java.io.OutputStream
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
    onScanId: ((code: String?) -> Unit)? = null,
    onReject: ((GuestLogEntry) -> Unit)? = null
) {
    var scanning by remember { mutableStateOf(false) }
    var exporting by remember { mutableStateOf(false) }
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
        (status == null || g.status == status) && (search.isBlank() || listOf(g.visitorName, g.originAndPurpose, g.phone).any { it.contains(search.trim(), ignoreCase = true) })
    }
    val inside = ofDay.count { it.status == GuestStatus.INSIDE }
    // Tamu kemarin yang belum dicatat keluar tidak boleh luput.
    val forgotten = if (day == today) guests.count { it.status == GuestStatus.INSIDE && dayOf(it) != today } else 0
    Page {
        item { ScreenTitle("Logbook Pengunjung", onBack = onBack, icon = Icons.Rounded.Groups) }
        if (onAdd != null) item {
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                PrimaryFlatButton("Catat Pengunjung", onClick = onAdd, leadingIcon = Icons.Rounded.PersonAdd, modifier = Modifier.weight(1f).testTag("add_guest"))
                if (onScanId != null) PrimaryFlatButton("Scan ID / QR", onClick = { scanning = true }, leadingIcon = Icons.Rounded.QrCodeScanner, modifier = Modifier.weight(1f))
            }
        }
        item {
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Picker("Tanggal", day, days.map { it to (if (it == today) "Hari ini" else WorkTime.labelForKey(it)) } + (null to "Semua"), { day = it }, Modifier.weight(1f), Icons.Rounded.CalendarMonth)
                Picker("Status", status, listOf(null to "Semua", GuestStatus.INSIDE to "Masih di dalam", GuestStatus.OUT to "Selesai", GuestStatus.REJECTED to "Ditolak"), { status = it }, Modifier.weight(1f))
            }
        }
        item { FormField("Cari nama atau instansi", search, { search = it }) }
        if (forgotten > 0) item { MessageBox("$forgotten tamu dari hari sebelumnya belum dicatat keluar", danger = false, onClick = { day = null; status = GuestStatus.INSIDE }) }
        item {
            val tiny = MaterialTheme.typography.labelSmall.copy(fontSize = 12.sp, lineHeight = 15.sp)
            val plain = tiny.copy(fontWeight = FontWeight.Normal)
            FixedText { Surface(shape = MaterialTheme.shapes.large, color = MaterialTheme.colorScheme.surface, shadowElevation = 2.dp) {
                Column {
                    GuestColumns(Modifier.background(headerBrush()).heightIn(min = 42.dp), listOf("No", "Nama Pengunjung", "Instansi / Keperluan", "Masuk", "Keluar", "Status").map { label -> { Text(label, style = tiny.copy(fontSize = 11.sp), color = Color.White) } })
                    if (rows.isEmpty()) Text("Tidak ada pengunjung", Modifier.padding(16.dp), color = MaterialTheme.colorScheme.onSurfaceVariant)
                    rows.take(100).forEachIndexed { i, g ->
                        GuestColumns(
                            Modifier.clickable { selected = g }.heightIn(min = 56.dp).padding(vertical = 6.dp),
                            listOf(
                                { Text("${i + 1}", style = tiny) },
                                { Column { Text(g.visitorName, style = tiny); if (g.phone.isNotBlank()) Text(g.phone, style = plain.copy(fontSize = 11.sp)) } },
                                { Text(g.originAndPurpose, style = plain) },
                                { Text(g.checkInTime.removeSuffix(" WIB"), style = tiny) },
                                { Text(g.checkOutTime?.removeSuffix(" WIB") ?: "–", style = tiny) },
                                {
                                    val (label, tone) = when (g.status) { GuestStatus.INSIDE -> "Di Dalam" to StatusTone.WARNING; GuestStatus.OUT -> "Selesai" to StatusTone.SUCCESS; GuestStatus.REJECTED -> "Ditolak" to StatusTone.DANGER }
                                    StatusPill(label, tone, small = true)
                                }
                            )
                        )
                        if (i < rows.lastIndex) HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
                    }
                }
            } }
        }
        item {
            SectionPanel(if (day == today) "Rekap Pengunjung Hari Ini" else "Rekap Pengunjung", Icons.Rounded.BarChart, contentPadding = PaddingValues(8.dp)) {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    StatTile(Icons.Rounded.Groups, Color(0xFF1D63B8), "${ofDay.size}", "Total", boxed = true)
                    StatTile(Icons.Rounded.CheckCircle, SipantauThemeTokens.status.success, "${ofDay.count { it.status == GuestStatus.OUT }}", "Selesai", boxed = true)
                    StatTile(Icons.Rounded.Person, Color(0xFFE08A1E), "$inside", "Di dalam", boxed = true)
                    StatTile(Icons.Rounded.Cancel, SipantauThemeTokens.status.sosRed, "${ofDay.count { it.status == GuestStatus.REJECTED }}", "Ditolak", boxed = true)
                }
            }
        }
        if (rows.isNotEmpty()) item {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Box {
                    PrimaryFlatButton("Ekspor Logbook (PDF/Excel)", onClick = { exporting = true }, containerColor = SipantauThemeTokens.status.gold, contentColor = SipantauThemeTokens.status.onGold, leadingIcon = Icons.Rounded.Download)
                    DropdownMenu(exporting, onDismissRequest = { exporting = false }) {
                        listOf(true to "PDF", false to "Excel").forEach { (pdf, label) ->
                            DropdownMenuItem(text = { Text(label) }, onClick = { exporting = false; exportError = if (shareGuestLog(context, rows, pdf)) null else "Logbook gagal dibuat. Coba lagi." })
                        }
                    }
                }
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
                if (onReject != null && g.status == GuestStatus.INSIDE) SecondaryFlatButton("Tolak kunjungan", onClick = { selected = null; onReject(g) }, contentColor = SipantauThemeTokens.status.dangerText, modifier = Modifier.testTag("guest_reject"))
            }
        }
    }
    if (scanning && onScanId != null) ScanDialog("Scan ID / QR", "Arahkan ke kode QR kartu tamu", onCode = { scanning = false; onScanId(it) }, onDismiss = { scanning = false }) {
        PrimaryFlatButton("Tidak ada QR, foto KTP", onClick = { scanning = false; onScanId(null) }, leadingIcon = Icons.Rounded.Badge)
    }
}

/** Enam kolom logbook dengan lebar yang sama di kepala dan isi tabel. */
@Composable
private fun GuestColumns(modifier: Modifier, cells: List<@Composable () -> Unit>) {
    Row(modifier.fillMaxWidth().padding(horizontal = 8.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(5.dp)) {
        cells.forEachIndexed { i, cell ->
            Box(when (i) { 0 -> Modifier.width(18.dp); 1 -> Modifier.weight(1.1f); 2 -> Modifier.weight(1f); 5 -> Modifier.width(64.dp); else -> Modifier.width(38.dp) }) { cell() }
        }
    }
}

private val GuestStatus.report get() = when (this) { GuestStatus.INSIDE -> "Masih di dalam"; GuestStatus.OUT -> "Selesai"; GuestStatus.REJECTED -> "Ditolak" }

/** Isi logbook untuk Excel. Tanda titik koma dan BOM dipakai supaya kolom terbaca di Excel berbahasa Indonesia. */
fun guestLogCsv(rows: List<GuestLogEntry>): String {
    // Isian yang diawali tanda rumus diberi petik, supaya tidak dijalankan sebagai rumus di Excel.
    fun cell(text: String) = "\"" + (if (text.isNotEmpty() && text[0] in "=+-@") "'" else "") + text.replace("\"", "\"\"") + "\""
    val lines = rows.mapIndexed { i, g ->
        listOf("${i + 1}", if (g.createdAtMillis > 0) WorkTime.dateLabel(g.createdAtMillis) else "", g.visitorName, g.phone, g.originAndPurpose, g.vehicle, g.badgeNumber, g.checkInTime, g.checkOutTime.orEmpty(), g.status.report)
    }
    return "\uFEFF" + (listOf(listOf("No", "Tanggal", "Nama", "No. HP", "Instansi/Keperluan", "Kendaraan", "Kartu", "Masuk", "Keluar", "Status")) + lines).joinToString("\r\n") { it.joinToString(";", transform = ::cell) }
}

private fun shareGuestLog(context: Context, rows: List<GuestLogEntry>, pdf: Boolean): Boolean = runCatching {
    val file = File(File(context.cacheDir, "ekspor").apply { mkdirs() }, "logbook-${WorkTime.dateKey()}.${if (pdf) "pdf" else "csv"}")
    if (pdf) file.outputStream().use { guestLogPdf(rows, it) } else file.writeText(guestLogCsv(rows))
    val uri = FileProvider.getUriForFile(context, "${context.packageName}.fileprovider", file)
    val send = Intent(Intent.ACTION_SEND).setType(if (pdf) "application/pdf" else "text/csv").putExtra(Intent.EXTRA_STREAM, uri).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
    context.startActivity(Intent.createChooser(send, "Kirim logbook"))
}.isSuccess

/** Tabel logbook A4 mendatar; tiap halaman mengulang kepala tabel. */
fun guestLogPdf(rows: List<GuestLogEntry>, out: OutputStream) {
    val (w, h, margin, line) = listOf(842, 595, 36, 24)
    val columns = listOf("No" to 28, "Tanggal" to 74, "Nama" to 130, "No. HP" to 92, "Instansi / Keperluan" to 206, "Kartu" to 52, "Masuk" to 60, "Keluar" to 60, "Status" to 68)
    val text = android.graphics.Paint(android.graphics.Paint.ANTI_ALIAS_FLAG).apply { textSize = 9f; color = 0xFF14263D.toInt() }
    val bold = android.graphics.Paint(text).apply { typeface = android.graphics.Typeface.DEFAULT_BOLD }
    val white = android.graphics.Paint(bold).apply { color = android.graphics.Color.WHITE }
    val fill = android.graphics.Paint().apply { color = 0xFF193F70.toInt() }
    val rule = android.graphics.Paint().apply { color = 0xFFDCE4ED.toInt() }
    val document = PdfDocument()
    val pages = rows.chunked((h - margin * 2 - 60) / line).ifEmpty { listOf(emptyList()) }
    var number = 0
    pages.forEachIndexed { index, part ->
        val page = document.startPage(PdfDocument.PageInfo.Builder(w, h, index + 1).create())
        val c = page.canvas
        c.drawText("Logbook Pengunjung, ${com.example.data.OfficeConfig.activeOfficeName}", margin.toFloat(), margin + 6f, android.graphics.Paint(bold).apply { textSize = 14f })
        c.drawText("Dicetak ${WorkTime.fullDate()}, halaman ${index + 1} dari ${pages.size}", margin.toFloat(), margin + 22f, text)
        fun row(top: Float, cells: List<String>, paint: android.graphics.Paint) {
            var x = margin.toFloat()
            columns.zip(cells).forEach { (column, value) ->
                val fit = paint.breakText(value, true, column.second - 8f, null)
                c.drawText(if (fit < value.length) value.take(maxOf(0, fit - 1)) + "…" else value, x + 4, top + 16, paint)
                x += column.second
            }
        }
        var top = margin + 34f
        c.drawRect(margin.toFloat(), top, margin + columns.sumOf { it.second }.toFloat(), top + line, fill)
        row(top, columns.map { it.first }, white)
        part.forEach { g ->
            top += line
            row(top, listOf("${++number}", if (g.createdAtMillis > 0) WorkTime.dateLabel(g.createdAtMillis) else "", g.visitorName, g.phone, g.originAndPurpose, g.badgeNumber, g.checkInTime, g.checkOutTime.orEmpty(), g.status.report), text)
            c.drawLine(margin.toFloat(), top + line, margin + columns.sumOf { it.second }.toFloat(), top + line, rule)
        }
        document.finishPage(page)
    }
    document.writeTo(out)
    document.close()
}

@Composable
private fun GuestSummary(g: GuestLogEntry) {
    Text(g.visitorName, style = MaterialTheme.typography.titleMedium)
    Text(g.originAndPurpose)
    Text(
        "Masuk ${g.checkInTime}" + (g.checkOutTime?.let { ", keluar $it" } ?: "") + ", kartu ${g.badgeNumber}" + if (g.vehicle.isBlank()) "" else ", ${g.vehicle}",
        color = MaterialTheme.colorScheme.onSurfaceVariant
    )
}

@Composable
fun AddGuestScreen(
    uploadProgress: Float?,
    onPhoto: suspend (visitor: String, file: File) -> String?,
    onSubmit: suspend (name: String, purpose: String, badge: String, phone: String, vehicle: String, photo: String?) -> Result<Unit>,
    onBack: () -> Unit,
    photoFirst: Boolean = false,
    startName: String = "",
    startPurpose: String = ""
) {
    var phone by rememberSaveable { mutableStateOf("") }
    var vehicle by rememberSaveable { mutableStateOf("") }
    val scope = rememberCoroutineScope()
    var name by rememberSaveable { mutableStateOf(startName) }
    var purpose by rememberSaveable { mutableStateOf(startPurpose) }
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
        item { FormField("No. HP (boleh kosong)", phone, { v -> phone = v.filter { it.isDigit() || it in "+- " } }, maxLength = 30, keyboard = KeyboardType.Phone) }
        item { FormField("Instansi dan keperluan", purpose, { purpose = it }, maxLength = 240) }
        item { FormField("Kendaraan dan nomor polisi (boleh kosong)", vehicle, { vehicle = it.uppercase() }, maxLength = 40) }
        item { FormField("Nomor kartu tamu", badge, { badge = it }, maxLength = 30) }
        if (!photoFirst) item { idPhoto() }
        item {
            SubmitButton(
                text = "Simpan",
                enabled = name.trim().length >= 2 && purpose.trim().length >= 2 && badge.isNotBlank(),
                uploadProgress = uploadProgress,
                onSubmit = { onSubmit(name.trim(), purpose.trim(), badge, phone, vehicle, photo) },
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
            ticket.handler?.let { Text("Ditangani $it", style = MaterialTheme.typography.titleSmall) }
            ticket.photos.forEach { LocalPhotoPreview(photoPath = it, contentDescription = "Foto kejadian ${ticket.title}", height = 200.dp) }
            action?.invoke()
        }
    }
}

private val incidentTypes = listOf("Kerusakan Fasilitas", "Gangguan Keamanan", "Kehilangan / Pencurian", "Kebakaran", "Lainnya")

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ReportIncidentScreen(
    tickets: List<IncidentTicket>,
    uploadProgress: Float?,
    onPhoto: suspend (title: String, file: File) -> String?,
    onSubmit: suspend (title: String, location: String, priority: IncidentPriority, description: String, photos: List<String>) -> Result<Unit>,
    onBack: () -> Unit,
    places: List<String> = emptyList(),
    gps: LiveGpsReading? = null,
    onScanPlace: ((String) -> String?)? = null
) {
    val scope = rememberCoroutineScope()
    var type by rememberSaveable { mutableStateOf(incidentTypes.first()) }
    var priority by rememberSaveable { mutableStateOf(IncidentPriority.HIGH) }
    var location by rememberSaveable { mutableStateOf("") }
    var description by rememberSaveable { mutableStateOf("") }
    var first by rememberSaveable { mutableStateOf<String?>(null) }
    var second by rememberSaveable { mutableStateOf<String?>(null) }
    var photoError by remember { mutableStateOf<String?>(null) }
    var all by rememberSaveable { mutableStateOf(false) }
    var opened by remember { mutableStateOf<IncidentTicket?>(null) }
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
                    Labeled("Lokasi Kejadian", Icons.Rounded.LocationOn) { PlaceField(location, places, onScanPlace) { location = it } }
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
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        PhotoTile("", first, "kejadian", Modifier.weight(1f), onRemove = { first = second; second = null }) { take(it) { p -> first = p } }
                        PhotoTile("", second, "kejadian2", Modifier.weight(1f), onRemove = { second = null }) { take(it) { p -> if (first == null) first = p else second = p } }
                    }
                    photoError?.let { MessageBox(it) }
                }
            }
        }
        if (gps != null && gps.hasFix) item {
            SectionPanel(
                "Lokasi & Waktu", Icons.Rounded.LocationOn, contentPadding = PaddingValues(horizontal = 14.dp, vertical = 4.dp),
                badge = { if (gps.isInsideGeofence) StatusPill("Dalam Area (± ${gps.distanceMeters} m)", StatusTone.SUCCESS) }
            ) {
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
        if (tickets.isNotEmpty()) item {
            SectionPanel(
                "Laporan Saya", Icons.Rounded.History, trailing = if (tickets.size > 4) (if (all) "Ringkas" else "Lihat Semua") else null,
                onTrailing = if (tickets.size > 4) ({ all = !all }) else null, contentPadding = PaddingValues(0.dp)
            ) {
                val visible = tickets.take(if (all) 30 else 4)
                visible.forEachIndexed { i, t ->
                    GroupRow(onClick = { opened = t }, showDivider = i < visible.lastIndex, showChevron = false, inset = 12.dp) {
                        Icon(if (t.isResolved) Icons.Rounded.CheckCircle else Icons.Rounded.ErrorOutline, contentDescription = null, tint = if (t.isResolved) status.success else Color(0xFFE08A1E), modifier = Modifier.size(22.dp))
                        Column(Modifier.weight(1f)) {
                            Text(t.title, style = MaterialTheme.typography.titleSmall)
                            Text(t.location, style = MaterialTheme.typography.bodySmall)
                        }
                        Text(t.reportedAt, style = MaterialTheme.typography.labelSmall)
                        if (t.isResolved) StatusPill("Selesai", StatusTone.SUCCESS) else StatusPill("Proses", StatusTone.WARNING)
                    }
                }
            }
        }
    }
    opened?.let { t ->
        ModalBottomSheet(onDismissRequest = { opened = null }, sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true), containerColor = MaterialTheme.colorScheme.background) {
            Column(Modifier.verticalScroll(rememberScrollState()).navigationBarsPadding().padding(start = 16.dp, end = 16.dp, bottom = 32.dp)) { IncidentCard(t.copy(reporterName = "")) }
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

/** Lokasi bisa diketik, dipilih dari titik tugas, atau diisi dengan memindai stiker QR di sana. */
@Composable
private fun PlaceField(value: String, places: List<String>, onScan: ((String) -> String?)?, onChange: (String) -> Unit) {
    var open by remember { mutableStateOf(false) }
    var scanning by remember { mutableStateOf(false) }
    var unknown by remember { mutableStateOf(false) }
    Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
        Box(Modifier.weight(1f)) {
            FormField("Lokasi", value, { unknown = false; onChange(it) }, trailing = if (places.isEmpty()) null else ({
                IconButton(onClick = { open = true }) { Icon(Icons.Rounded.KeyboardArrowDown, contentDescription = "Pilih dari titik tugas") }
            }))
            DropdownMenu(open, onDismissRequest = { open = false }) {
                places.forEach { p -> DropdownMenuItem(text = { Text(p) }, onClick = { open = false; onChange(p) }) }
            }
        }
        if (onScan != null) Surface(onClick = { scanning = true }, shape = MaterialTheme.shapes.medium, color = MaterialTheme.colorScheme.surface, border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline), modifier = Modifier.padding(top = 8.dp)) {
            Icon(Icons.Rounded.QrCodeScanner, contentDescription = "Scan QR lokasi", modifier = Modifier.padding(16.dp).size(24.dp))
        }
    }
    if (unknown) Text("QR ini bukan titik tugas. Tulis lokasinya.", style = MaterialTheme.typography.bodySmall, color = SipantauThemeTokens.status.dangerText)
    if (scanning && onScan != null) ScanDialog("Scan QR Lokasi", "Arahkan ke stiker QR", onCode = { code ->
        scanning = false
        val found = onScan(code)
        if (found == null) unknown = true else { unknown = false; onChange(found) }
    }, onDismiss = { scanning = false })
}
