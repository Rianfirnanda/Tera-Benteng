package com.example.ui.screens

import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.clickable
import androidx.compose.material.icons.rounded.KeyboardDoubleArrowDown
import androidx.compose.material.icons.rounded.RadioButtonUnchecked
import androidx.compose.material3.IconButton
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.withStyle
import com.example.ui.components.scanCorners
import androidx.compose.ui.text.font.FontWeight
import androidx.activity.compose.BackHandler
import androidx.compose.material.icons.automirrored.rounded.Send
import androidx.compose.material.icons.rounded.CheckBoxOutlineBlank
import androidx.compose.material.icons.rounded.CleaningServices
import androidx.compose.material.icons.rounded.MyLocation
import com.example.data.timeSpan
import androidx.compose.material.icons.rounded.CheckBox
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.automirrored.rounded.KeyboardArrowRight
import androidx.compose.material.icons.automirrored.rounded.ListAlt
import androidx.compose.material.icons.automirrored.rounded.Logout
import androidx.compose.material.icons.rounded.Cancel
import androidx.compose.material.icons.rounded.Check
import androidx.compose.material.icons.rounded.EditNote
import androidx.compose.material.icons.rounded.LocationOn
import androidx.compose.material.icons.rounded.Person
import androidx.compose.material.icons.rounded.Place
import androidx.compose.material.icons.rounded.QrCode2
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Repeat
import androidx.compose.material.icons.rounded.Schedule
import androidx.compose.material.icons.rounded.Security
import androidx.compose.material.icons.rounded.Timer
import androidx.compose.material.icons.rounded.VerifiedUser
import androidx.compose.material.icons.rounded.WatchLater
import androidx.compose.material3.CheckboxDefaults
import androidx.compose.material3.TextButton
import androidx.compose.material3.VerticalDivider
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import com.example.data.VerificationStatus
import com.example.ui.components.InfoRow
import com.example.ui.components.MapPoint
import com.example.ui.components.PhotoThumb
import com.example.ui.components.SiteMap
import com.example.ui.components.StatTile
import com.example.ui.components.StatusPill
import com.example.ui.components.TaskPill
import com.example.ui.components.sheen
import kotlin.math.roundToInt
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.material.icons.automirrored.rounded.Assignment
import androidx.compose.material.icons.rounded.BarChart
import androidx.compose.material.icons.rounded.CalendarMonth
import androidx.compose.material.icons.rounded.Checklist
import androidx.compose.material.icons.rounded.Groups
import androidx.compose.material.icons.rounded.TaskAlt
import androidx.compose.material3.LocalContentColor
import androidx.compose.material3.Surface
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import com.example.ui.components.FlatProgressBar
import com.example.ui.components.GroupRow
import com.example.ui.components.SectionPanel
import com.example.ui.components.FortLoader
import com.example.ui.components.LoadingBlock
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.toggleable
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.CameraAlt
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.QrCodeScanner
import androidx.compose.material.icons.rounded.Warning
import androidx.compose.material3.Checkbox
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Text
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.unit.dp
import com.example.data.AttendanceState
import com.example.data.CheckpointTask
import com.example.data.Division
import com.example.data.ExecutionLogItem
import com.example.data.ProofMode
import com.example.data.ShiftScheduleItem
import com.example.data.TaskStatus
import com.example.data.UserProfile
import com.example.data.WorkTime
import com.example.ui.components.Choices
import com.example.ui.components.EmptyText
import com.example.ui.components.FlatCard
import com.example.ui.components.FormField
import com.example.ui.components.LocalPhotoPreview
import com.example.ui.components.MessageBox
import com.example.ui.components.PrimaryFlatButton
import com.example.ui.components.ScreenTitle
import com.example.ui.components.SecondaryFlatButton
import com.example.ui.components.SectionHeader
import com.example.ui.components.StatusChip
import com.example.ui.components.StatusTone
import com.example.ui.components.SubmitButton
import com.example.ui.components.TaskMark
import com.example.ui.components.VerificationStatusChip
import com.example.ui.components.groupedItems
import com.example.ui.components.rememberCamera
import com.example.ui.theme.SipantauThemeTokens
import java.io.File

@Composable
fun OfficerHomeScreen(
    user: UserProfile,
    attendance: AttendanceState,
    tasks: List<CheckpointTask>,
    onOpenCheckIn: () -> Unit,
    onOpenCheckOut: () -> Unit,
    onOpenTask: (CheckpointTask) -> Unit,
    onOpenTasks: () -> Unit,
    onReportIncident: () -> Unit,
    loading: Boolean = false,
    shift: ShiftScheduleItem? = null,
    photos: Map<String, String> = emptyMap(),
    onScan: () -> Unit = {},
    onOpenGuests: () -> Unit = {},
    onOpenSchedule: () -> Unit = {},
    onOpenPhotos: () -> Unit = {},
    onOpenPerformance: () -> Unit = {},
    waiting: Int = 0,
    handoverFrom: String? = null,
    onOpenHandover: () -> Unit = {}
) {
    val status = SipantauThemeTokens.status
    val patrol = user.division == Division.SECURITY
    Page {
        item { HomeHeader(user, shift, onOpenSchedule) }
        item {
            when {
                loading -> FlatCard { FortLoader(Modifier.align(Alignment.CenterHorizontally)) }
                attendance.checkInTime == null -> FlatCard {
                    Text("Absensi Hari Ini", style = MaterialTheme.typography.bodySmall)
                    Text("Belum Check-in", Modifier.padding(bottom = 12.dp), style = MaterialTheme.typography.titleLarge)
                    PrimaryFlatButton(
                        "Check-in Sekarang", onClick = onOpenCheckIn, containerColor = status.gold, contentColor = status.onGold,
                        leadingIcon = Icons.Rounded.Check, modifier = Modifier.testTag("check_in")
                    )
                }
                else -> {
                    // Kartu hijau membuka absensi hari ini; menjelang akhir shift langsung ke halaman check-out.
                    // Absen yang dibuka kemarin selalu menuju check-out, karena shift di jadwal hari ini sudah berbeda.
                    val ending = (attendance.docId?.takeLast(10) ?: WorkTime.dateKey()) < WorkTime.dateKey() || shift?.let { WorkTime.shiftBounds(it.dateKey, it.timeRange)?.second }?.let { System.currentTimeMillis() >= it - 30 * 60_000L } ?: true
                    val leave = attendance.isCheckedIn && (ending || tasks.all { it.status == TaskStatus.DONE })
                    AttendanceBand(attendance, if (leave) onOpenCheckOut else onOpenCheckIn)
                }
            }
        }
        if (waiting > 0) item { MessageBox("$waiting kiriman menunggu internet. Jangan hapus aplikasi.", danger = false) }
        if (handoverFrom != null) item { MessageBox("Barang jaga dari $handoverFrom menunggu diterima", danger = false, onClick = onOpenHandover) }
        item {
            Row(Modifier.height(IntrinsicSize.Min), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                QuickAction(if (patrol) "Patroli\nQR" else "Scan QR\nTugas", Icons.Rounded.QrCodeScanner, onScan, filled = true)
                if (patrol) {
                    QuickAction("Log\nPengunjung", Icons.Rounded.Groups, onOpenGuests)
                    QuickAction("Lapor\nInsiden", Icons.Rounded.Warning, onReportIncident, Modifier.testTag("report_incident"), tint = status.dangerText)
                    QuickAction("Jadwal\nShift", Icons.Rounded.CalendarMonth, onOpenSchedule)
                } else {
                    QuickAction("Daftar\nTugas", Icons.AutoMirrored.Rounded.Assignment, onOpenTasks)
                    QuickAction("Foto\nBukti", Icons.Rounded.CameraAlt, onOpenPhotos)
                    QuickAction("Riwayat\nKinerja", Icons.Rounded.BarChart, onOpenPerformance)
                }
            }
        }
        if (loading) return@Page
        val ordered = tasks.sortedBy { it.routeOrder }
        if (patrol) item {
            ProgressPanel("Progress Patroli Hari Ini", tasks, unit = "Titik", counts = false) {
                ordered.take(6).forEachIndexed { i, t -> PatrolRow(t, photos[t.id], last = i == minOf(5, ordered.lastIndex)) { onOpenTask(t) } }
                if (ordered.size > 6) TextButton(onClick = onOpenTasks, modifier = Modifier.fillMaxWidth()) { Text("Lihat semua ${ordered.size} titik") }
            }
        } else {
            item { ProgressPanel("Progress Tugas Hari Ini", tasks) }
            if (tasks.isNotEmpty()) item {
                SectionPanel("Daftar Tugas Hari Ini", Icons.AutoMirrored.Rounded.Assignment, trailing = "Lihat Semua", onTrailing = onOpenTasks, contentPadding = PaddingValues(0.dp)) {
                    val shown = tasks.sortedBy { it.status == TaskStatus.DONE }.take(5)
                    shown.forEachIndexed { i, t ->
                        GroupRow(onClick = { onOpenTask(t) }, showDivider = i < shown.lastIndex, showChevron = false, inset = 14.dp) {
                            Icon(
                                when (t.status) { TaskStatus.DONE -> Icons.Rounded.CheckCircle; TaskStatus.IN_PROGRESS -> Icons.Rounded.WatchLater; TaskStatus.REJECTED -> Icons.Rounded.Cancel; TaskStatus.PENDING -> Icons.Rounded.RadioButtonUnchecked },
                                contentDescription = null, modifier = Modifier.size(26.dp),
                                tint = when (t.status) { TaskStatus.DONE -> status.success; TaskStatus.IN_PROGRESS -> Color(0xFFE08A1E); TaskStatus.REJECTED -> status.sosRed; TaskStatus.PENDING -> MaterialTheme.colorScheme.outline }
                            )
                            Column(Modifier.weight(1f)) {
                                Text(t.title, style = MaterialTheme.typography.titleSmall, maxLines = 3, overflow = TextOverflow.Ellipsis)
                                t.doneBy?.let { Text("Oleh $it", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant) }
                                if (!t.timeFitsBeside) Text(t.timeText, style = MaterialTheme.typography.bodySmall)
                            }
                            if (t.timeFitsBeside) Text(t.timeText, Modifier.widthIn(max = 100.dp), style = MaterialTheme.typography.bodySmall)
                            TaskPill(t.status)
                        }
                    }
                }
            }
        }
        // Di bawah daftar tugas, supaya bagian atas sama dengan rancangan tetapi unit ini tetap bisa melapor.
        if (!patrol) item {
            SecondaryFlatButton(
                "Lapor Insiden / SOS", onClick = onReportIncident, leadingIcon = Icons.Rounded.Warning,
                contentColor = status.dangerText, modifier = Modifier.testTag("report_incident")
            )
        }
    }
}

/** Jam selesai, atau rentang jam yang direncanakan. */
private val CheckpointTask.timeText: String
    get() = if (status == TaskStatus.DONE) timeSpan(startedAt, completedAt.orEmpty())
    else scheduleWindow.takeIf { Regex("""\d""").containsMatchIn(it) }?.removeSuffix(" WIB") ?: frequency.label

/** Hanya jam pendek yang muat di samping nama. Jadwal panjang ditulis di bawah nama supaya namanya tidak terjepit. */
private val CheckpointTask.timeFitsBeside: Boolean get() = timeText.length <= 18

/** Kartu hijau: absen sudah tercatat, dengan jarak dari kantor di kanan. */
@Composable
private fun AttendanceBand(attendance: AttendanceState, onClick: () -> Unit) {
    val out = !attendance.isCheckedIn
    Surface(onClick = onClick, modifier = Modifier.testTag("attendance_card"), shape = MaterialTheme.shapes.large, color = SipantauThemeTokens.status.success, contentColor = Color.White, shadowElevation = 2.dp) {
        Row(
            Modifier.fillMaxWidth().background(sheen(SipantauThemeTokens.status.success)).height(IntrinsicSize.Min).padding(14.dp),
            verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Box(Modifier.size(44.dp).background(Color.White, CircleShape), contentAlignment = Alignment.Center) {
                Icon(Icons.Rounded.Check, contentDescription = null, tint = SipantauThemeTokens.status.success, modifier = Modifier.size(32.dp))
            }
            Column(Modifier.weight(1f)) {
                Text("Absensi Hari Ini", style = MaterialTheme.typography.labelSmall)
                Text(if (out) "Check-out Berhasil" else "Check-in Berhasil", style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold))
                Text(
                    if (out) "Masuk ${attendance.checkInTime?.removeSuffix(" WIB")}, pulang ${attendance.checkOutTime.orEmpty()}" else "${if (attendance.dateLabel == WorkTime.dateLabel()) WorkTime.fullDate() else attendance.dateLabel}\n${attendance.checkInTime}",
                    style = MaterialTheme.typography.labelSmall
                )
            }
            if (attendance.isInsideGeofence) {
                VerticalDivider(color = Color.White.copy(alpha = 0.5f))
                Column(Modifier.width(106.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                    Icon(Icons.Rounded.LocationOn, contentDescription = null, modifier = Modifier.size(24.dp))
                    Text("Dalam Area Kantor\n(± ${attendance.gpsDistanceMeters} meter) ›", style = MaterialTheme.typography.labelSmall, textAlign = TextAlign.Center)
                }
            }
        }
    }
}

/** Kemajuan hari ini: bilah persen, jumlah tiap status, lalu [more]. */
@Composable
private fun ProgressPanel(title: String, tasks: List<CheckpointTask>, unit: String = "Selesai", counts: Boolean = true, more: @Composable ColumnScope.() -> Unit = {}) {
    val done = tasks.count { it.status == TaskStatus.DONE }
    SectionPanel(title, Icons.Rounded.TaskAlt, trailing = if (tasks.isEmpty()) null else "$done / ${tasks.size} $unit" + if (unit == "Titik") " (${done * 100 / tasks.size}%)" else "", contentPadding = PaddingValues(12.dp)) {
        if (tasks.isEmpty()) {
            Text("Belum ada tugas. Titik QR dibuat oleh pengawas.", color = MaterialTheme.colorScheme.onSurfaceVariant)
            return@SectionPanel
        }
        PercentBar(done.toFloat() / tasks.size)
        if (counts) Row(Modifier.padding(top = 4.dp).height(IntrinsicSize.Min)) { TaskCounts(tasks, boxed = false, patrol = unit == "Titik") }
        more()
    }
}

@Composable
private fun PercentBar(ratio: Float) {
    Box(contentAlignment = Alignment.CenterEnd) {
        FlatProgressBar(ratio, height = 22.dp, trackColor = MaterialTheme.colorScheme.surfaceVariant)
        Text("${(ratio * 100).roundToInt()}%", Modifier.padding(end = 10.dp), style = MaterialTheme.typography.labelSmall, color = if (ratio > 0.9f) Color.White else MaterialTheme.colorScheme.onSurface)
    }
}

@Composable
private fun RowScope.TaskCounts(tasks: List<CheckpointTask>, boxed: Boolean, patrol: Boolean) {
    val done = tasks.count { it.status == TaskStatus.DONE }
    val process = tasks.count { it.status == TaskStatus.IN_PROGRESS }
    StatTile(Icons.Rounded.CheckCircle, SipantauThemeTokens.status.success, "$done", "Selesai", boxed)
    if (!boxed) VerticalDivider(Modifier.padding(vertical = 10.dp))
    StatTile(Icons.Rounded.WatchLater, Color(0xFFE08A1E), "$process", "Proses", boxed)
    if (!boxed) VerticalDivider(Modifier.padding(vertical = 10.dp))
    StatTile(Icons.Rounded.Cancel, SipantauThemeTokens.status.sosRed, "${tasks.size - done - process}", if (patrol) "Belum" else "Tertunda", boxed)
    if (!boxed) VerticalDivider(Modifier.padding(vertical = 10.dp))
    StatTile(if (patrol) Icons.Rounded.LocationOn else Icons.AutoMirrored.Rounded.ListAlt, Color(0xFF1D63B8), "${tasks.size}", if (patrol) "Total Titik" else "Total", boxed)
}

/** Baris titik patroli dengan foto lokasi. */
@Composable
private fun PatrolRow(task: CheckpointTask, photo: String?, last: Boolean, number: Int? = null, onClick: () -> Unit) {
    GroupRow(onClick = onClick, showDivider = !last, showChevron = false) {
        if (number != null) Box(Modifier.size(30.dp).background(SipantauThemeTokens.status.brand, CircleShape), contentAlignment = Alignment.Center) {
            Text("$number", style = MaterialTheme.typography.labelMedium, color = Color.White)
        }
        PhotoThumb(photo, Icons.Rounded.Place, Modifier.size(width = if (number == null) 84.dp else 60.dp, height = 52.dp))
        Column(Modifier.weight(1f)) {
            if (number == null) Text(
                buildAnnotatedString {
                    withStyle(SpanStyle(fontWeight = FontWeight.SemiBold)) { append(task.title) }
                    append(" (${task.qrCode})")
                },
                style = MaterialTheme.typography.bodySmall, maxLines = 3, overflow = TextOverflow.Ellipsis
            ) else Text(task.title, style = MaterialTheme.typography.titleSmall, maxLines = 3, overflow = TextOverflow.Ellipsis)
            if (number != null) Text("QR : ${task.qrCode}", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 1, overflow = TextOverflow.Ellipsis)
            task.doneBy?.let { Text("Oleh $it", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant) }
            if (!task.timeFitsBeside) Text(task.timeText, style = MaterialTheme.typography.labelSmall)
        }
        Column(Modifier.widthIn(max = 116.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(3.dp)) {
            TaskPill(task.status)
            if (task.timeFitsBeside) Text(task.timeText, style = MaterialTheme.typography.labelSmall, textAlign = TextAlign.Center)
        }
    }
}

@Composable
fun TaskListScreen(
    tasks: List<CheckpointTask>,
    loading: Boolean = false,
    user: UserProfile? = null,
    shift: ShiftScheduleItem? = null,
    photos: Map<String, String> = emptyMap(),
    onBack: (() -> Unit)? = null,
    onOpenTask: (CheckpointTask) -> Unit
) {
    val patrol = user?.division == Division.SECURITY
    val ordered = tasks.sortedBy { it.routeOrder }
    val doneColor = SipantauThemeTokens.status.success
    val openColor = SipantauThemeTokens.status.brand
    Page {
        item { ScreenTitle(if (patrol) "Patroli QR" else "Daftar Tugas", onBack = onBack, icon = if (patrol) Icons.Rounded.Security else Icons.AutoMirrored.Rounded.Assignment) }
        if (user != null) item { FlatCard(contentPadding = PaddingValues(14.dp)) { PersonRow(user, shift) } }
        if (loading) { item { LoadingBlock() }; return@Page }
        if (patrol) {
            item { ProgressPanel("Progress Patroli Hari Ini", tasks, unit = "Titik") }
            if (ordered.isNotEmpty()) item {
                SectionPanel("Daftar Titik Patroli", Icons.AutoMirrored.Rounded.ListAlt, contentPadding = PaddingValues(horizontal = 12.dp)) {
                    ordered.forEachIndexed { i, t -> PatrolRow(t, photos[t.id], i == ordered.lastIndex, number = i + 1) { onOpenTask(t) } }
                }
            }
            val route = ordered.mapIndexedNotNull { i, t ->
                val lat = t.latitude; val lng = t.longitude
                if (lat == null || lng == null) null
                else MapPoint(lat, lng, "${i + 1}", if (t.status == TaskStatus.DONE) doneColor else openColor)
            }
            if (route.isNotEmpty()) item {
                SiteMap(MapPoint(route.map { it.latitude }.average(), route.map { it.longitude }.average()), "Peta ${route.size} titik patroli", route = route, startZoom = 19)
            }
            return@Page
        }
        item {
            SectionPanel("Daftar Tugas Hari Ini", Icons.AutoMirrored.Rounded.Assignment, trailing = WorkTime.dateLabel(), contentPadding = PaddingValues(8.dp)) {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) { TaskCounts(tasks, boxed = true, patrol = false) }
            }
        }
        if (tasks.isEmpty()) item { EmptyText("Belum ada tugas. Titik QR dibuat oleh pengawas.") }
        items(ordered.sortedBy { it.status == TaskStatus.DONE }, key = { it.id }) { t ->
            FlatCard(onClick = { onOpenTask(t) }, contentPadding = PaddingValues(8.dp)) {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                    PhotoThumb(photos[t.id], Icons.Rounded.Place, Modifier.size(width = 104.dp, height = 76.dp))
                    Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                        Text(t.title, style = MaterialTheme.typography.titleMedium, maxLines = 2, overflow = TextOverflow.Ellipsis)
                        IconText(Icons.Rounded.LocationOn, t.qrCode)
                        t.doneBy?.let { IconText(Icons.Rounded.Person, "Oleh $it") }
                        val ownLine = t.timeText.length > 12
                        if (ownLine) IconText(Icons.Rounded.Schedule, t.timeText, lines = 2)
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Box(Modifier.weight(1f)) { if (!ownLine) IconText(Icons.Rounded.Schedule, t.timeText) }
                            TaskPill(t.status)
                        }
                    }
                    Icon(Icons.AutoMirrored.Rounded.KeyboardArrowRight, contentDescription = null)
                }
            }
        }
    }
}

@Composable
private fun IconText(icon: ImageVector, text: String, lines: Int = 1) {
    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp)) {
        Icon(icon, contentDescription = null, tint = MaterialTheme.colorScheme.primary, modifier = Modifier.size(16.dp))
        Text(text, style = MaterialTheme.typography.bodySmall, maxLines = lines, overflow = TextOverflow.Ellipsis)
    }
}

@Composable
fun TaskDetailScreen(
    task: CheckpointTask,
    unlocked: Boolean,
    uploadProgress: Float?,
    onScan: () -> Unit,
    onToggleItem: (itemId: String) -> Unit,
    onPhoto: (isBefore: Boolean, file: File) -> Unit,
    onSubmit: suspend (note: String) -> Result<Unit>,
    onBack: () -> Unit,
    officer: String = "",
    scannedAt: Long? = null,
    log: ExecutionLogItem? = null,
    distanceMeters: Int? = null,
    scanPhoto: String? = null,
    onReviewing: (Boolean) -> Unit = {}
) {
    val isPatrol = task.division == Division.SECURITY
    var condition by rememberSaveable { mutableStateOf("Aman") }
    var note by rememberSaveable { mutableStateOf("") }
    val done = task.status == TaskStatus.DONE
    val status = SipantauThemeTokens.status
    val checked = task.checklist.count { it.isChecked }
    var reviewing by rememberSaveable { mutableStateOf(false) }
    // Tugas berubah menjadi selesai sebelum pengiriman tuntas. Isi halaman dibekukan supaya tetap bisa kembali sendiri.
    var sending by remember { mutableStateOf<CheckpointTask?>(null) }
    val inReview = reviewing && (sending != null || (unlocked && !done))
    LaunchedEffect(inReview) { onReviewing(inReview) }
    DisposableEffect(Unit) { onDispose { onReviewing(false) } }
    if (inReview) {
        val task = sending ?: task
        val checked = task.checklist.count { it.isChecked }
        BackHandler { reviewing = false }
        Page {
            item { ScreenTitle("Kirim Laporan Kegiatan", { reviewing = false }, icon = Icons.AutoMirrored.Rounded.Send) }
            item {
                SectionPanel("Informasi Kegiatan", Icons.AutoMirrored.Rounded.Assignment, contentPadding = PaddingValues(horizontal = 14.dp)) {
                    InfoRow(if (isPatrol) Icons.Rounded.Security else Icons.Rounded.CleaningServices, "Jenis Kegiatan", task.division.label)
                    InfoRow(Icons.Rounded.LocationOn, "Lokasi", "${task.title}, ${task.area}")
                    InfoRow(Icons.Rounded.QrCode2, "Kode QR", task.qrCode)
                    InfoRow(Icons.Rounded.CalendarMonth, "Tanggal", WorkTime.fullDate())
                    InfoRow(Icons.Rounded.Timer, "Waktu", "${timeSpan(scannedAt?.let { WorkTime.timeLabel(it) }, WorkTime.timeLabel())} WIB", last = true)
                }
            }
            item {
                SectionPanel("Ringkasan Pekerjaan", Icons.Rounded.Checklist, trailing = "$checked / ${task.checklist.size}", contentPadding = PaddingValues(horizontal = 14.dp, vertical = 4.dp)) {
                    task.checklist.forEachIndexed { i, item ->
                        Row(Modifier.padding(vertical = 10.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                            Icon(
                                if (item.isChecked) Icons.Rounded.CheckBox else Icons.Rounded.CheckBoxOutlineBlank, contentDescription = if (item.isChecked) "Dikerjakan" else "Belum dikerjakan",
                                tint = if (item.isChecked) status.success else MaterialTheme.colorScheme.outline
                            )
                            Text(item.label, Modifier.weight(1f), style = MaterialTheme.typography.bodyMedium)
                        }
                        if (i < task.checklist.lastIndex) HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
                    }
                    if (isPatrol) Text("Kondisi: $condition", Modifier.padding(vertical = 10.dp), style = MaterialTheme.typography.titleSmall)
                }
            }
            item { EvidencePanel(task.title, task.beforePhotoPath, task.afterPhotoPath) }
            item { SectionPanel("Catatan", Icons.Rounded.EditNote, contentPadding = PaddingValues(14.dp)) { Text(note.trim().ifEmpty { "Tanpa catatan" }, style = MaterialTheme.typography.bodyMedium) } }
            item {
                SubmitButton(
                    text = "Kirim Laporan", enabled = true, uploadProgress = uploadProgress, containerColor = status.success, icon = Icons.AutoMirrored.Rounded.Send,
                    onSubmit = {
                        val text = note.trim()
                        sending = task
                        onSubmit(if (isPatrol) listOf(condition, text).filter { it.isNotEmpty() }.joinToString(". ") else text).onFailure { sending = null }
                    },
                    onSuccess = onBack
                )
            }
        }
        return
    }

    if (task.doneBy != null) {
        Page {
            item { ScreenTitle(if (isPatrol) "Patroli QR" else "Checklist Tugas (QR)", onBack, icon = Icons.Rounded.QrCode2) }
            item {
                SectionPanel(task.title, Icons.Rounded.CheckCircle, contentPadding = PaddingValues(horizontal = 14.dp)) {
                    InfoRow(Icons.Rounded.Person, "Dikerjakan", task.doneBy)
                    InfoRow(Icons.Rounded.Timer, "Waktu", task.completedAt.orEmpty())
                    InfoRow(Icons.Rounded.LocationOn, "Lokasi", task.area, last = true)
                }
            }
            item { MessageBox("Tugas ini sudah selesai, Anda tidak perlu mengerjakannya.", danger = false) }
        }
        return
    }

    val allChecked = task.checklist.all { it.isChecked }
    val needNote = !allChecked || (isPatrol && condition != "Aman")
    val missing = when {
        task.proofMode == ProofMode.BEFORE_AFTER && task.beforePhotoPath == null -> "Ambil foto sebelum"
        task.afterPhotoPath == null -> if (isPatrol) "Ambil foto kondisi" else "Ambil foto bukti"
        needNote && note.trim().length < 3 ->
            if (allChecked) "Tulis di catatan apa yang terjadi" else "Centang semua, atau tulis di catatan kenapa belum"
        else -> null
    }
    val scanned = isPatrol && unlocked && !done
    Column {
    Box(Modifier.weight(1f)) {
    Page {
        item {
            ScreenTitle(if (isPatrol) "Patroli QR" else "Checklist Tugas (QR)", onBack, icon = Icons.Rounded.QrCode2, subtitle = if (scanned) null else task.title, plain = true) {
                if (scanned) StatusPill("Berhasil", StatusTone.SUCCESS, icon = Icons.Rounded.Check) else TaskPill(task.status)
            }
        }
        if (task.status == TaskStatus.REJECTED) {
            item { MessageBox("Perlu diulang: ${task.rejectionReason ?: "foto atau hasilnya belum sesuai"}") }
        }
        if (scanned) {
            if (scanPhoto != null) item { LocalPhotoPreview(scanPhoto, "Stiker QR ${task.title}", height = 300.dp, modifier = Modifier.clip(MaterialTheme.shapes.large).scanCorners(line = true)) }
            item {
                Surface(shape = MaterialTheme.shapes.large, color = MaterialTheme.colorScheme.surface, shadowElevation = 2.dp) {
                    Column {
                        Row(Modifier.fillMaxWidth().background(status.successContainer).padding(14.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                            Icon(Icons.Rounded.CheckCircle, contentDescription = null, tint = status.success, modifier = Modifier.size(32.dp))
                            Text("QR Berhasil Dipindai", style = MaterialTheme.typography.titleLarge)
                        }
                        Column(Modifier.padding(horizontal = 14.dp)) {
                            InfoRow(Icons.AutoMirrored.Rounded.Assignment, "Titik Patroli", task.title)
                            InfoRow(Icons.Rounded.QrCode2, "Kode QR", task.qrCode)
                            InfoRow(Icons.Rounded.CalendarMonth, "Waktu Scan", "${WorkTime.dateLabel(scannedAt ?: System.currentTimeMillis())}, ${WorkTime.timeLabel(scannedAt ?: System.currentTimeMillis())}")
                            InfoRow(Icons.Rounded.LocationOn, "Lokasi", if (distanceMeters != null) "Dalam Geofence (± $distanceMeters meter)" else task.area, last = true)
                        }
                    }
                }
            }
        }
        if (!scanned) item {
            SectionPanel(if (isPatrol) "Informasi Titik" else "Informasi Tugas", Icons.AutoMirrored.Rounded.Assignment, contentPadding = PaddingValues(horizontal = 14.dp)) {
                InfoRow(Icons.Rounded.CalendarMonth, "Tanggal", WorkTime.fullDate())
                if (!unlocked && !done) InfoRow(Icons.Rounded.LocationOn, "Lokasi", task.area)
                if (scannedAt != null) InfoRow(Icons.Rounded.Timer, "Waktu Mulai", WorkTime.timeLabel(scannedAt))
                if (scannedAt == null && done && task.startedAt != null) InfoRow(Icons.Rounded.Timer, "Waktu Mulai", task.startedAt)
                if (distanceMeters != null && unlocked) InfoRow(Icons.Rounded.MyLocation, "Posisi", "Dalam Geofence (± $distanceMeters meter)", valueColor = status.successText)
                if (done) InfoRow(Icons.Rounded.Timer, "Waktu Selesai", task.completedAt.orEmpty())
                else if (unlocked) InfoRow(Icons.Rounded.Timer, "Waktu Selesai", "–")
                else InfoRow(Icons.Rounded.Repeat, "Dikerjakan", task.frequency.label)
                if (officer.isNotBlank()) InfoRow(Icons.Rounded.Person, "Petugas", officer)
                InfoRow(Icons.Rounded.QrCode2, "Kode QR", task.qrCode, last = true)
            }
        }

        if (!unlocked && !done) item {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text("Pindai stiker QR di lokasi untuk mulai", style = MaterialTheme.typography.bodyLarge)
                PrimaryFlatButton("Scan QR", onClick = onScan, containerColor = status.gold, contentColor = status.onGold, leadingIcon = Icons.Rounded.QrCodeScanner, modifier = Modifier.testTag("task_scan"))
            }
        }
        item {
            SectionPanel("Checklist SOP Pekerjaan", Icons.Rounded.Checklist, contentPadding = PaddingValues(vertical = 4.dp), trailing = if (unlocked || done) "${if (done) log?.checklistDone ?: checked else checked} / ${task.checklist.size}" else null) {
                task.checklist.forEachIndexed { idx, item ->
                    val row = if (unlocked && !done) Modifier.toggleable(item.isChecked, role = Role.Checkbox) { onToggleItem(item.id) } else Modifier
                    Row(row.fillMaxWidth().heightIn(min = 50.dp).padding(horizontal = 12.dp), verticalAlignment = Alignment.CenterVertically) {
                        if (unlocked && !done) Checkbox(checked = item.isChecked, onCheckedChange = null, modifier = Modifier.padding(8.dp), colors = CheckboxDefaults.colors(checkedColor = status.success, checkmarkColor = Color.White))
                        else if (done && log != null && log.checklistDone == log.checklistTotal) Icon(Icons.Rounded.CheckBox, contentDescription = "Dikerjakan", tint = status.success, modifier = Modifier.padding(8.dp))
                        else Box(Modifier.padding(16.dp).size(8.dp).background(MaterialTheme.colorScheme.primary, CircleShape))
                        Text(item.label, style = MaterialTheme.typography.bodyMedium, modifier = Modifier.weight(1f))
                    }
                    if (idx < task.checklist.lastIndex) HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
                }
            }
        }
        if (done) {
            if (!task.note.isNullOrBlank()) item { SectionPanel("Catatan Petugas", Icons.Rounded.EditNote) { Text(task.note, style = MaterialTheme.typography.bodyMedium) } }
            item { EvidencePanel(task.title, task.beforePhotoPath, task.afterPhotoPath) }
            if (log != null) item { ValidationPanel(log) }
            return@Page
        }
        if (!unlocked) return@Page

        if (isPatrol) item {
            Choices(listOf("Aman" to "Aman", "Perlu perhatian" to "Perlu perhatian", "Ada gangguan" to "Ada gangguan"), condition, { condition = it })
        }
        if (scanned) {
            if (task.afterPhotoPath != null) item { EvidencePanel(task.title, task.beforePhotoPath, task.afterPhotoPath) }
            if (task.proofMode == ProofMode.BEFORE_AFTER) item {
                SectionPanel("Foto Sebelum", Icons.Rounded.CameraAlt, contentPadding = PaddingValues(12.dp)) { PhotoField("", task.beforePhotoPath, "sebelum_${task.qrCode}") { onPhoto(true, it) } }
            }
        } else item {
            val pair = task.proofMode == ProofMode.BEFORE_AFTER
            SectionPanel(if (pair) "Foto Bukti (Sebelum & Sesudah)" else "Foto Bukti Kegiatan", Icons.Rounded.CameraAlt, contentPadding = PaddingValues(12.dp)) {
                if (pair) Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    PhotoTile("Sebelum", task.beforePhotoPath, "sebelum_${task.qrCode}", Modifier.weight(1f)) { onPhoto(true, it) }
                    PhotoTile("Sesudah", task.afterPhotoPath, "bukti_${task.qrCode}", Modifier.weight(1f)) { onPhoto(false, it) }
                } else PhotoField("", task.afterPhotoPath, "bukti_${task.qrCode}") { onPhoto(false, it) }
            }
        }
        item { SectionPanel("Catatan Petugas", Icons.Rounded.EditNote, contentPadding = PaddingValues(12.dp)) { FormField("Catatan", note, { note = it }, maxLength = 400, minLines = 2) } }
        if (!scanned) item {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                if (missing != null) Text(missing, color = MaterialTheme.colorScheme.onSurfaceVariant)
                PrimaryFlatButton(
                    "Selesai & Kirim Laporan", enabled = missing == null, onClick = { reviewing = true }, containerColor = status.success, contentColor = Color.White,
                    leadingIcon = Icons.Rounded.Check, modifier = Modifier.testTag("submit")
                )
            }
        }
    }
    }
    if (scanned) PatrolActions(task, missing, onPhoto = { onPhoto(false, it) }, onDone = { reviewing = true })
    }
}

/** Dua tombol hasil pindai yang selalu terlihat di bawah: foto kondisi, lalu selesai. */
@Composable
private fun PatrolActions(task: CheckpointTask, missing: String?, onPhoto: (File) -> Unit, onDone: () -> Unit) {
    val status = SipantauThemeTokens.status
    var error by remember { mutableStateOf<String?>(null) }
    val camera = rememberCamera("bukti_${task.qrCode}", onError = { error = it }) { error = null; onPhoto(it) }
    Column(Modifier.background(MaterialTheme.colorScheme.background).padding(horizontal = 16.dp, vertical = 10.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
        (error ?: missing)?.let { Text(it, style = MaterialTheme.typography.bodySmall, color = if (error != null) status.dangerText else MaterialTheme.colorScheme.onSurfaceVariant) }
        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            PrimaryFlatButton(
                "Foto Kondisi", onClick = camera, leadingIcon = Icons.Rounded.CameraAlt, containerColor = Color(0xFFC9D6E6), contentColor = Color(0xFF14315A),
                modifier = Modifier.weight(1f).testTag("photo_bukti_${task.qrCode}")
            )
            PrimaryFlatButton("Selesai", enabled = missing == null, onClick = onDone, leadingIcon = Icons.Rounded.Check, containerColor = status.gold, contentColor = status.onGold, modifier = Modifier.weight(1f).testTag("submit"))
        }
    }
}

/** Petak foto untuk dijajarkan; ketuk untuk mengambil, tanda silang untuk menghapus bila [onRemove] ada. */
@Composable
fun PhotoTile(label: String, path: String?, filePrefix: String, modifier: Modifier = Modifier, onRemove: (() -> Unit)? = null, onPhoto: (File) -> Unit) {
    var error by remember { mutableStateOf<String?>(null) }
    val open = rememberCamera(filePrefix, onError = { error = it }) { error = null; onPhoto(it) }
    Column(modifier, verticalArrangement = Arrangement.spacedBy(6.dp)) {
        Box(Modifier.fillMaxWidth().height(140.dp).clip(MaterialTheme.shapes.medium).background(SipantauThemeTokens.status.surface2).clickable(onClick = open).testTag("photo_$filePrefix"), contentAlignment = Alignment.Center) {
            if (path != null) LocalPhotoPreview(path, label.ifEmpty { "Foto bukti" }, height = 140.dp)
            else Column(horizontalAlignment = Alignment.CenterHorizontally) {
                Icon(Icons.Rounded.CameraAlt, contentDescription = null, tint = MaterialTheme.colorScheme.primary, modifier = Modifier.size(32.dp))
                Text("Ambil foto", style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.primary)
            }
            if (label.isNotEmpty()) Text(
                label, Modifier.align(Alignment.TopStart).padding(6.dp).background(if (label == "Sesudah") SipantauThemeTokens.status.success else Color(0xFF3B4654), RoundedCornerShape(6.dp)).padding(horizontal = 8.dp, vertical = 3.dp),
                style = MaterialTheme.typography.labelSmall, color = Color.White
            )
            if (path != null && onRemove != null) IconButton(onClick = onRemove, modifier = Modifier.align(Alignment.TopEnd)) {
                Icon(Icons.Rounded.Cancel, contentDescription = "Hapus foto", tint = SipantauThemeTokens.status.sosRed, modifier = Modifier.background(Color.White, CircleShape))
            }
        }
        error?.let { Text(it, style = MaterialTheme.typography.bodySmall, color = SipantauThemeTokens.status.dangerText) }
    }
}

/** Foto bukti bersisian, berlabel sebelum dan sesudah. */
@Composable
fun EvidencePanel(place: String, before: String?, after: String?) {
    SectionPanel(if (before != null) "Foto Bukti (Sebelum & Sesudah)" else "Foto Bukti", Icons.Rounded.CameraAlt, contentPadding = PaddingValues(12.dp)) {
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
            if (before != null) {
                EvidencePhoto("Sebelum", before, "Foto sebelum $place", Color(0xFF3B4654), Modifier.weight(1f), 170.dp)
                EvidencePhoto("Sesudah", after, "Foto sesudah $place", SipantauThemeTokens.status.success, Modifier.weight(1f), 170.dp)
            } else EvidencePhoto(null, after, "Foto bukti $place", Color.Unspecified, Modifier.weight(1f), 240.dp)
        }
    }
}

@Composable
private fun EvidencePhoto(label: String?, path: String?, description: String, color: Color, modifier: Modifier, height: Dp) {
    Box(modifier) {
        LocalPhotoPreview(photoPath = path, contentDescription = description, height = height)
        if (label != null) Text(
            label, Modifier.padding(6.dp).background(color, RoundedCornerShape(6.dp)).padding(horizontal = 8.dp, vertical = 3.dp),
            style = MaterialTheme.typography.labelSmall, color = Color.White
        )
    }
}

/** Hasil pemeriksaan pengawas. */
@Composable
fun ValidationPanel(log: ExecutionLogItem) {
    val status = SipantauThemeTokens.status
    val (icon, title, color) = when (log.verificationStatus) {
        VerificationStatus.APPROVED -> Triple(Icons.Rounded.CheckCircle, "Disetujui Supervisor", status.success)
        VerificationStatus.PENDING -> Triple(Icons.Rounded.WatchLater, "Menunggu Pemeriksaan", Color(0xFFE08A1E))
        VerificationStatus.REJECTED -> Triple(Icons.Rounded.Cancel, "Perlu Diulang", status.sosRed)
    }
    val bg = when (log.verificationStatus) {
        VerificationStatus.APPROVED -> status.successContainer
        VerificationStatus.PENDING -> status.warningContainer
        VerificationStatus.REJECTED -> MaterialTheme.colorScheme.errorContainer
    }
    SectionPanel("Status Validasi", Icons.Rounded.VerifiedUser, contentPadding = PaddingValues(0.dp)) {
        Row(Modifier.fillMaxWidth().background(bg).padding(14.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            Icon(icon, contentDescription = null, tint = color, modifier = Modifier.size(40.dp))
            Column(Modifier.weight(1f)) {
                Text(title, style = MaterialTheme.typography.titleMedium)
                val time = WorkTime.millisOfIso(log.verifiedAt)?.let(WorkTime::dateTime) ?: log.verifiedAt
                if (!log.verifiedByName.isNullOrBlank()) Text("Oleh : ${log.verifiedByName}", style = MaterialTheme.typography.bodySmall)
                if (log.verificationStatus != VerificationStatus.PENDING && !time.isNullOrBlank()) Text(time, style = MaterialTheme.typography.bodySmall)
                if (!log.rejectionReason.isNullOrBlank()) Text(log.rejectionReason, style = MaterialTheme.typography.bodySmall)
            }
        }
    }
}

/** Foto dengan tombol ambil / ulangi. */
@Composable
fun PhotoField(label: String, path: String?, filePrefix: String, selfie: Boolean = false, onPhoto: (File) -> Unit) {
    var error by remember { mutableStateOf<String?>(null) }
    val open = rememberCamera(filePrefix, selfie = selfie, onError = { error = it }) {
        error = null
        onPhoto(it)
    }
    val tag = Modifier.testTag("photo_$filePrefix")
    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        if (label.isNotEmpty()) Text(label, style = MaterialTheme.typography.titleMedium)
        if (path != null) {
            Box {
                LocalPhotoPreview(photoPath = path, contentDescription = label.ifEmpty { if (selfie) "Swafoto" else "Foto bukti" }, height = 240.dp, contentScale = if (selfie) ContentScale.Crop else ContentScale.Fit, modifier = if (selfie) Modifier.scanCorners() else Modifier)
                if (selfie) Icon(
                    Icons.Rounded.CheckCircle, contentDescription = null, tint = SipantauThemeTokens.status.success,
                    modifier = Modifier.align(Alignment.BottomEnd).padding(10.dp).size(40.dp).background(Color.White, CircleShape)
                )
            }
            SecondaryFlatButton("Foto ulang", onClick = open, leadingIcon = Icons.Rounded.CameraAlt, modifier = tag)
        } else {
            FlatCard(
                containerColor = SipantauThemeTokens.status.surface2,
                onClick = open,
                modifier = tag.border(1.dp, MaterialTheme.colorScheme.outline, MaterialTheme.shapes.medium)
            ) {
                Column(
                    Modifier.fillMaxWidth().padding(vertical = 20.dp),
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Icon(Icons.Rounded.CameraAlt, contentDescription = null, tint = MaterialTheme.colorScheme.primary, modifier = Modifier.size(32.dp))
                    Text("Ambil foto", style = MaterialTheme.typography.labelLarge, color = MaterialTheme.colorScheme.primary)
                }
            }
        }
        error?.let { MessageBox(it) }
    }
}

/** Isi satu laporan; dipakai riwayat petugas dan pemeriksaan pengawas. */
@Composable
fun ReportDetail(log: ExecutionLogItem) {
    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Column {
            Text(log.locationName, style = MaterialTheme.typography.headlineMedium)
            Text(
                listOf(log.userName, WorkTime.labelForKey(log.dateKey), "${log.timeSpan} WIB").filter { it.isNotBlank() }.joinToString(", "),
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
        }
        EvidencePanel(log.locationName, log.beforePhotoPath, log.afterPhotoPath)
        SectionPanel("Checklist Pekerjaan", Icons.Rounded.Checklist, trailing = "${log.checklistDone} / ${log.checklistTotal}") {
            Text(log.summary.ifBlank { "Tanpa catatan" }, style = MaterialTheme.typography.bodyLarge)
        }
        ValidationPanel(log)
    }
}

/** Laporan dalam lembar geser dari bawah. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ReportSheet(log: ExecutionLogItem, onDismiss: () -> Unit) {
    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true),
        containerColor = MaterialTheme.colorScheme.background
    ) {
        Column(Modifier.verticalScroll(rememberScrollState()).navigationBarsPadding().padding(start = 16.dp, end = 16.dp, bottom = 32.dp)) { ReportDetail(log) }
    }
}

/** Foto bukti kegiatan sendiri, terbaru di atas. */
@Composable
fun PhotoProofScreen(logs: List<ExecutionLogItem>, onBack: () -> Unit, start: ExecutionLogItem? = null) {
    var selected by remember { mutableStateOf(start) }
    selected?.let { log ->
        BackHandler { selected = null }
        Page {
            item { ScreenTitle("Foto Bukti Kegiatan", { selected = null }, icon = Icons.Rounded.CameraAlt, subtitle = "${log.locationName} (${log.qrCode})", plain = true) }
            val time = "${WorkTime.dayLabel(log.dateKey)}, "
            if (log.beforePhotoPath != null) {
                item { StackedPhoto("Sebelum Pekerjaan", log.beforePhotoPath, Color(0xFF3B4654), time + (log.startTimeLabel ?: log.timeLabel)) }
                item { Icon(Icons.Rounded.KeyboardDoubleArrowDown, contentDescription = null, tint = MaterialTheme.colorScheme.onPrimaryContainer, modifier = Modifier.fillMaxWidth()) }
            }
            item { StackedPhoto(if (log.beforePhotoPath != null) "Sesudah Pekerjaan" else "Hasil Pekerjaan", log.afterPhotoPath, SipantauThemeTokens.status.success, time + log.timeLabel) }
            item { ValidationPanel(log) }
        }
        return
    }
    val withPhoto = logs.filter { !it.afterPhotoPath.isNullOrBlank() }.take(40)
    Page {
        item { ScreenTitle("Foto Bukti Kegiatan", onBack, icon = Icons.Rounded.CameraAlt, plain = true) }
        if (withPhoto.isEmpty()) item { EmptyText("Belum ada foto. Foto muncul di sini setelah laporan terkirim.") }
        items(withPhoto, key = { it.id }) { log ->
            FlatCard(onClick = { selected = log }, contentPadding = PaddingValues(12.dp)) {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    if (log.beforePhotoPath != null) PhotoThumb(log.beforePhotoPath, Icons.Rounded.CameraAlt, Modifier.weight(1f).height(120.dp))
                    PhotoThumb(log.afterPhotoPath, Icons.Rounded.CameraAlt, Modifier.weight(1f).height(120.dp))
                }
                Row(Modifier.padding(top = 10.dp), verticalAlignment = Alignment.CenterVertically) {
                    Column(Modifier.weight(1f)) {
                        Text(log.locationName, style = MaterialTheme.typography.titleMedium)
                        Text("${WorkTime.labelForKey(log.dateKey)}, ${log.timeLabel}", style = MaterialTheme.typography.bodySmall)
                    }
                    VerificationPill(log.verificationStatus)
                }
            }
        }
    }
}

@Composable
private fun StackedPhoto(label: String, path: String?, color: Color, time: String) {
    Box(Modifier.clip(MaterialTheme.shapes.large)) {
        LocalPhotoPreview(path, label, height = 220.dp)
        Row(Modifier.background(color, RoundedCornerShape(bottomEnd = 12.dp)).padding(horizontal = 12.dp, vertical = 6.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Icon(Icons.Rounded.CameraAlt, contentDescription = null, tint = Color.White, modifier = Modifier.size(18.dp))
            Text(label, style = MaterialTheme.typography.labelMedium, color = Color.White)
        }
        Text(time, Modifier.align(Alignment.BottomStart).fillMaxWidth().background(Color.Black.copy(alpha = 0.5f)).padding(horizontal = 12.dp, vertical = 6.dp), style = MaterialTheme.typography.labelSmall, color = Color.White)
    }
}

@Composable
fun VerificationPill(status: VerificationStatus) = when (status) {
    VerificationStatus.APPROVED -> StatusPill("Disetujui", StatusTone.SUCCESS, icon = Icons.Rounded.Check)
    VerificationStatus.PENDING -> StatusPill("Menunggu", StatusTone.WARNING, icon = Icons.Rounded.Schedule)
    VerificationStatus.REJECTED -> StatusPill("Diulang", StatusTone.DANGER, icon = Icons.Rounded.Refresh)
}
