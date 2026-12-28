package com.example.ui.screens

import androidx.compose.ui.platform.LocalDensity
import androidx.compose.foundation.BorderStroke
import androidx.compose.material.icons.automirrored.rounded.TrendingUp
import androidx.compose.material.icons.rounded.Check
import androidx.compose.material.icons.rounded.EditCalendar
import androidx.compose.material.icons.rounded.FilterAlt
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material.icons.rounded.Bolt
import androidx.compose.material.icons.rounded.Diamond
import androidx.compose.material.icons.rounded.VerifiedUser
import androidx.compose.material.icons.rounded.Visibility
import androidx.compose.material3.Surface
import com.example.ui.components.headerBrush
import androidx.compose.foundation.layout.width
import androidx.compose.material.icons.automirrored.rounded.Assignment
import androidx.compose.material3.HorizontalDivider
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.sp
import com.example.data.CheckpointTask
import com.example.data.ExecutionLogItem
import com.example.data.VerificationStatus
import com.example.ui.components.GoldTabs
import com.example.ui.components.GroupRow
import com.example.ui.components.Picker
import com.example.ui.components.TaskMark
import com.example.ui.components.TaskPill
import kotlin.math.roundToInt
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.KeyboardArrowLeft
import androidx.compose.material.icons.automirrored.rounded.KeyboardArrowRight
import androidx.compose.material.icons.rounded.BarChart
import androidx.compose.material.icons.rounded.CalendarMonth
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.example.data.Division
import com.example.data.Measure
import com.example.data.Performance
import com.example.data.ShiftKind
import com.example.data.ShiftScheduleItem
import com.example.data.SopStandards
import com.example.data.UserProfile
import com.example.data.WorkRecords
import com.example.data.WorkTime
import com.example.ui.components.FlatCard
import com.example.ui.components.FlatProgressBar
import com.example.ui.components.ScreenTitle
import com.example.ui.components.SecondaryFlatButton
import com.example.ui.components.SectionPanel
import com.example.ui.theme.SipantauThemeTokens

/** Nama bulan dengan tombol mundur dan maju. */
@Composable
private fun MonthSwitcher(month: String, onChange: (String) -> Unit) {
    Row(verticalAlignment = Alignment.CenterVertically) {
        IconButton(onClick = { onChange(WorkTime.shiftMonth(month, -1)) }) {
            Icon(Icons.AutoMirrored.Rounded.KeyboardArrowLeft, contentDescription = "Bulan sebelumnya")
        }
        Text(WorkTime.monthLabel(month), Modifier.weight(1f), style = MaterialTheme.typography.titleLarge, textAlign = TextAlign.Center)
        IconButton(onClick = { onChange(WorkTime.shiftMonth(month, 1)) }) {
            Icon(Icons.AutoMirrored.Rounded.KeyboardArrowRight, contentDescription = "Bulan berikutnya")
        }
    }
}

private val ShiftKind.color: Color
    @Composable get() = when (this) {
        ShiftKind.MORNING -> Color(0xFF39AD82)
        ShiftKind.AFTERNOON -> Color(0xFF2F7FD0)
        ShiftKind.NIGHT -> Color(0xFFE08A1E)
        ShiftKind.OFF -> MaterialTheme.colorScheme.outline
    }

@Composable
fun ScheduleScreen(
    user: UserProfile,
    shifts: List<ShiftScheduleItem>,
    onBack: () -> Unit,
    tasks: List<CheckpointTask> = emptyList(),
    onOpenTask: (CheckpointTask) -> Unit = {}
) {
    var assignments by rememberSaveable { mutableStateOf(false) }
    val today = WorkTime.dateKey()
    var month by rememberSaveable { mutableStateOf(today.take(7)) }
    var selected by rememberSaveable { mutableStateOf(today) }
    var showSteps by rememberSaveable { mutableStateOf(false) }
    val byDay = remember(shifts) { shifts.associateBy { it.dateKey } }
    val steps = if (user.division == Division.SECURITY) SopStandards.securitySteps else SopStandards.cleaningSteps
    Page {
        item { ScreenTitle("Jadwal Shift", onBack = onBack, icon = Icons.Rounded.CalendarMonth, subtitle = "Jadwal kerja, penugasan, dan rotasi petugas") { Icon(Icons.Rounded.EditCalendar, contentDescription = null, tint = SipantauThemeTokens.status.gold, modifier = Modifier.size(36.dp)) } }
        item { GoldTabs(listOf(false to "Kalender Shift", true to "Daftar Penugasan"), assignments) { assignments = it } }
        if (assignments) {
            item { AssignmentPanel(user, tasks, onOpenTask) }
            return@Page
        }
        item {
            FlatCard(contentPadding = PaddingValues(8.dp)) {
                MonthSwitcher(month, onChange = { month = it; selected = if (today.startsWith(it)) today else "$it-01" })
                Row(Modifier.clearAndSetSemantics {}) {
                    listOf("Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min").forEach {
                        Text(it, Modifier.weight(1f), style = MaterialTheme.typography.labelMedium, color = if (it == "Min") SipantauThemeTokens.status.dangerText else MaterialTheme.colorScheme.onSurface, textAlign = TextAlign.Center)
                    }
                }
                val days = WorkTime.monthDays(month)
                val before = WorkTime.monthDays(WorkTime.shiftMonth(month, -1)).takeLast(WorkTime.weekday(days.first()))
                val after = WorkTime.monthDays(WorkTime.shiftMonth(month, 1)).take((7 - (before.size + days.size) % 7) % 7)
                (before + days + after).chunked(7).forEach { week ->
                    Row(Modifier.padding(top = 4.dp)) {
                        repeat(7) { i ->
                            val day = week[i]
                            if (!day.startsWith(month)) Box(Modifier.weight(1f).heightIn(min = 48.dp).clearAndSetSemantics {}, contentAlignment = Alignment.Center) {
                                Text(day.takeLast(2).trimStart('0'), style = MaterialTheme.typography.titleSmall, color = MaterialTheme.colorScheme.outline)
                            }
                            else DayCell(day, byDay[day]?.kind, day == selected, day == today, Modifier.weight(1f)) { selected = day }
                        }
                    }
                }
                Row(Modifier.fillMaxWidth().padding(top = 12.dp, bottom = 4.dp), horizontalArrangement = Arrangement.SpaceEvenly) {
                    ShiftKind.entries.forEach {
                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            Box(Modifier.size(8.dp).background(it.color, CircleShape))
                            Text(it.label, style = MaterialTheme.typography.labelSmall)
                        }
                    }
                }
            }
        }
        item {
            val shift = byDay[selected]
            SectionPanel("Detail Jadwal : ${WorkTime.labelForKey(selected)}", Icons.Rounded.CalendarMonth, trailing = if (selected == today) "Hari ini" else null) {
                if (shift == null) Text("Belum ada jadwal", color = MaterialTheme.colorScheme.onSurfaceVariant)
                else Row(horizontalArrangement = Arrangement.spacedBy(14.dp)) {
                    ShiftBadge(shift)
                    Column(Modifier.weight(1f)) {
                        Text(if (shift.kind == ShiftKind.OFF) "Tidak bertugas" else "Penugasan (${user.division.label})", style = MaterialTheme.typography.titleSmall)
                        if (shift.kind != ShiftKind.OFF) {
                            val points = tasks.sortedBy { it.routeOrder }
                            points.take(4).forEachIndexed { i, t ->
                                GroupRow(onClick = { onOpenTask(t) }, showDivider = i < minOf(3, points.lastIndex)) {
                                    if (selected == today) TaskMark(t.status, 22.dp, contentDescription = null)
                                    Text(t.title, Modifier.weight(1f), style = MaterialTheme.typography.bodySmall)
                                }
                            }
                            if (points.size > 4) TextButton(onClick = { assignments = true }) { Text("Lihat semua ${points.size} titik") }
                            if (points.isEmpty()) Text("Belum ada penugasan", style = MaterialTheme.typography.bodySmall)
                        }
                    }
                }
            }
        }
        item { SecondaryFlatButton(if (showSteps) "Tutup panduan kerja" else "Panduan kerja", onClick = { showSteps = !showSteps }) }
        if (showSteps) items(steps, key = { it.no }) { step ->
            FlatCard {
                Text("${step.no}. ${step.tahapan}", style = MaterialTheme.typography.titleMedium)
                Text(step.waktu, color = MaterialTheme.colorScheme.onSurfaceVariant)
                Spacer(Modifier.height(8.dp))
                Text(step.prosedur)
            }
        }
    }
}

@Composable
private fun DayCell(day: String, kind: ShiftKind?, selected: Boolean, today: Boolean, modifier: Modifier, onClick: () -> Unit) {
    val brand = SipantauThemeTokens.status.brand
    val scheme = MaterialTheme.colorScheme
    val shape = RoundedCornerShape(12.dp)
    Column(
        modifier.clip(shape)
            .then(if (selected) Modifier.background(brand) else if (today) Modifier.border(1.5.dp, scheme.primary, shape) else Modifier)
            .selectable(selected, onClick = onClick).heightIn(min = 48.dp)
            .semantics { contentDescription = "${WorkTime.labelForKey(day)}, ${kind?.let { "shift ${it.label}" } ?: "belum ada jadwal"}" },
        horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(3.dp, Alignment.CenterVertically)
    ) {
        Text(
            day.takeLast(2).trimStart('0'), Modifier.clearAndSetSemantics {}, style = MaterialTheme.typography.titleSmall,
            color = if (selected) Color.White else if (WorkTime.weekday(day) == 6) SipantauThemeTokens.status.dangerText else scheme.onSurface
        )
        Box(Modifier.size(7.dp).background(kind?.color ?: Color.Transparent, CircleShape))
    }
}

/** 92,3% */
private fun percent(ratio: Float): String {
    val tenths = (ratio * 1000).roundToInt()
    return "${tenths / 10},${tenths % 10}%"
}

@Composable
private fun AssignmentPanel(user: UserProfile, tasks: List<CheckpointTask>, onOpenTask: (CheckpointTask) -> Unit) {
    SectionPanel("Penugasan (${user.division.label})", Icons.AutoMirrored.Rounded.Assignment, trailing = "${tasks.size} titik", contentPadding = PaddingValues(0.dp)) {
        if (tasks.isEmpty()) Text("Belum ada penugasan", Modifier.padding(16.dp), color = MaterialTheme.colorScheme.onSurfaceVariant)
        val ordered = tasks.sortedBy { it.routeOrder }
        ordered.forEachIndexed { i, t ->
            GroupRow(onClick = { onOpenTask(t) }, showDivider = i < ordered.lastIndex, inset = 14.dp) {
                TaskMark(t.status, 26.dp, contentDescription = null)
                Column(Modifier.weight(1f)) {
                    Text(t.title, style = MaterialTheme.typography.titleSmall)
                    Text("${t.area}, ${t.frequency.label.lowercase()}", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
                TaskPill(t.status)
            }
        }
    }
}

enum class HistoryTab(val label: String) { WORK("Riwayat Pekerjaan"), KPI("KPI & SLA"), MONTHS("Rekap Bulanan") }

@Composable
fun HistoryScreen(records: WorkRecords, onBack: (() -> Unit)? = null, startTab: HistoryTab = HistoryTab.WORK, unit: String = "Semua") {
    var place by rememberSaveable { mutableStateOf<String?>(null) }
    var filtering by remember { mutableStateOf(false) }
    val current = WorkTime.dateKey().take(7)
    val months = remember(current) { (0..11).map { WorkTime.shiftMonth(current, -it) } }
    var tab by rememberSaveable { mutableStateOf(startTab) }
    var month by rememberSaveable { mutableStateOf(current) }
    var filter by rememberSaveable { mutableStateOf<VerificationStatus?>(null) }
    var selected by remember { mutableStateOf<ExecutionLogItem?>(null) }
    var shown by rememberSaveable(month, filter, place) { mutableIntStateOf(10) }
    val result = remember(records, month) { Performance.of(records, month) }
    val monthPicker: @Composable (Modifier) -> Unit = { m ->
        Picker("Periode", month, months.map { it to WorkTime.shortMonth(it) }, { month = it }, m, Icons.Rounded.CalendarMonth)
    }
    Page {
        item { ScreenTitle("Riwayat Pekerjaan & KPI", onBack = onBack, icon = Icons.Rounded.BarChart, subtitle = "Rekam aktivitas, hasil pekerjaan, dan capaian kinerja") { Icon(Icons.AutoMirrored.Rounded.TrendingUp, contentDescription = null, tint = Color.White, modifier = Modifier.size(36.dp)) } }
        item { GoldTabs(HistoryTab.entries.map { it to it.label }, tab) { tab = it } }
        when (tab) {
            HistoryTab.WORK -> {
                item {
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Picker("Periode", month, months.map { it to WorkTime.shortMonth(it) }, { month = it }, Modifier.weight(1f))
                        val places = records.reports.map { it.locationName }.distinct().sorted()
                        Picker("Jenis", place, listOf<Pair<String?, String>>(null to unit) + places.map { it to it }, { place = it }, Modifier.weight(1.4f))
                        Box {
                            val on = filter != null
                            Surface(
                                onClick = { filtering = true }, shape = MaterialTheme.shapes.medium, border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                                color = if (on) Color(0xFF1D63B8) else MaterialTheme.colorScheme.surface, contentColor = if (on) Color.White else MaterialTheme.colorScheme.onSurface
                            ) { Icon(Icons.Rounded.FilterAlt, contentDescription = "Saring menurut status", modifier = Modifier.padding(horizontal = 12.dp, vertical = 16.dp)) }
                            DropdownMenu(filtering, onDismissRequest = { filtering = false }) {
                                listOf<Pair<VerificationStatus?, String>>(null to "Semua status", VerificationStatus.APPROVED to "Disetujui", VerificationStatus.PENDING to "Menunggu", VerificationStatus.REJECTED to "Diulang").forEach { (value, label) ->
                                    DropdownMenuItem(text = { Text(label) }, onClick = { filter = value; filtering = false }, trailingIcon = { if (value == filter) Icon(Icons.Rounded.Check, contentDescription = null) })
                                }
                            }
                        }
                    }
                }
                val rows = records.reports.filter { it.dateKey.startsWith(month) && (filter == null || it.verificationStatus == filter) && (place == null || it.locationName == place) }
                item {
                    // Huruf HP besar: status pindah ke bawah nama lokasi.
                    val tight = LocalDensity.current.fontScale > 1.05f
                    Surface(shape = MaterialTheme.shapes.large, color = MaterialTheme.colorScheme.surface, shadowElevation = 2.dp) {
                    Column {
                        Row(Modifier.fillMaxWidth().background(headerBrush()).heightIn(min = 42.dp).padding(horizontal = 12.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                            listOfNotNull("Tanggal" to Modifier.width(if (tight) 64.dp else 58.dp), "Tugas / Lokasi" to Modifier.weight(1f), if (tight) null else "Status" to Modifier.width(110.dp), "Aksi" to Modifier.width(if (tight) 36.dp else 30.dp)).forEach { (label, m) ->
                                Text(label, m, style = MaterialTheme.typography.labelSmall, color = Color.White)
                            }
                        }
                        if (rows.isEmpty()) Text("Belum ada laporan", Modifier.padding(16.dp), color = MaterialTheme.colorScheme.onSurfaceVariant)
                        val visible = rows.take(shown)
                        visible.forEachIndexed { i, log ->
                            GroupRow(onClick = { selected = log }, showDivider = i < visible.lastIndex, showChevron = false, inset = 12.dp) {
                                Column(Modifier.width(if (tight) 64.dp else 58.dp)) {
                                    Text("${log.dateKey.takeLast(2).trimStart('0')} ${WorkTime.shortMonth(month).take(3)}", style = MaterialTheme.typography.labelMedium)
                                    Text(log.timeLabel.removeSuffix(" WIB"), style = MaterialTheme.typography.bodySmall)
                                }
                                Column(Modifier.weight(1f)) {
                                    Text(log.locationName, style = MaterialTheme.typography.titleSmall)
                                    Text("(${log.qrCode})", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                    if (tight) Box(Modifier.padding(top = 4.dp)) { VerificationPill(log.verificationStatus) }
                                }
                                if (!tight) Box(Modifier.width(110.dp)) { VerificationPill(log.verificationStatus) }
                                Icon(Icons.Rounded.Visibility, contentDescription = "Lihat laporan", tint = Color(0xFF1D63B8), modifier = Modifier.width(if (tight) 36.dp else 30.dp))
                            }
                        }
                        if (rows.size > shown) TextButton(onClick = { shown += 30 }, modifier = Modifier.fillMaxWidth()) { Text("Tampilkan lagi") }
                    }
                    }
                }
                item { KpiPanel(result, month, previous = Performance.of(records, WorkTime.shiftMonth(month, -1)).score) }
            }
            HistoryTab.KPI -> {
                item { monthPicker(Modifier.fillMaxWidth()) }
                item { KpiPanel(result, month, previous = Performance.of(records, WorkTime.shiftMonth(month, -1)).score) }
                item {
                    SectionPanel("Rincian", Icons.Rounded.BarChart) {
                        Column(verticalArrangement = Arrangement.spacedBy(20.dp)) {
                            MeasureRow("Kehadiran, target 98%", result.attendance, "hari kerja")
                            MeasureRow("Kepatuhan SOP, target 100%", result.sop, "langkah dicentang")
                            MeasureRow("Kualitas pekerjaan, target 95%", result.quality, "laporan yang sudah dicek")
                            MeasureRow("Respons kejadian", result.response, "kejadian yang Anda laporkan selesai")
                        }
                    }
                }
            }
            HistoryTab.MONTHS -> item {
                SectionPanel("Rekap Enam Bulan", Icons.Rounded.CalendarMonth, contentPadding = PaddingValues(0.dp)) {
                    months.take(6).forEachIndexed { i, m ->
                        val p = Performance.of(records, m)
                        val sent = records.reports.count { it.dateKey.startsWith(m) }
                        GroupRow(onClick = { month = m; tab = HistoryTab.KPI }, showDivider = i < 5, inset = 14.dp) {
                            Column(Modifier.weight(1f)) {
                                Text(WorkTime.monthLabel(m), style = MaterialTheme.typography.titleSmall)
                                Text("Hadir ${p.attendance.done} hari, $sent laporan", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            }
                            Text(p.score?.let(::percent) ?: "–", style = MaterialTheme.typography.titleLarge)
                        }
                    }
                }
            }
        }
    }
    selected?.let { ReportSheet(it) { selected = null } }
}

@Composable
private fun KpiPanel(result: Performance, month: String, previous: Float?) {
    SectionPanel("Capaian KPI (${WorkTime.monthLabel(month)})", Icons.Rounded.BarChart, contentPadding = PaddingValues(14.dp)) {
        val tight = LocalDensity.current.fontScale > 1.05f
        if (tight) Box(Modifier.fillMaxWidth(), contentAlignment = Alignment.Center) { ScoreRing(result.score, result.rating) }
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(14.dp)) {
            if (!tight) ScoreRing(result.score, result.rating)
            Column(Modifier.weight(1f)) {
                listOf(
                    Triple("Kehadiran", result.attendance, Icons.Rounded.CalendarMonth), Triple("Kepatuhan", result.sop, Icons.Rounded.VerifiedUser),
                    Triple("Kualitas", result.quality, Icons.Rounded.Diamond), Triple("Respons", result.response, Icons.Rounded.Bolt)
                ).forEachIndexed { i, (label, m, icon) ->
                    if (i > 0) HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
                    Row(Modifier.padding(vertical = 8.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        Icon(icon, contentDescription = null, tint = Color(0xFF1D63B8), modifier = Modifier.size(18.dp))
                        Text(label, Modifier.weight(1f), style = MaterialTheme.typography.bodySmall)
                        Text(m.ratio?.let(::percent) ?: "–", style = MaterialTheme.typography.labelMedium)
                    }
                }
            }
        }
        val now = result.score
        if (now != null && previous != null) {
            val change = ((now - previous) * 100).roundToInt()
            Text(
                (if (change > 0) "▲ Naik $change%" else if (change < 0) "▼ Turun ${-change}%" else "Sama") + " dari bulan lalu (${percent(previous)})",
                Modifier.padding(top = 10.dp), style = MaterialTheme.typography.labelMedium,
                color = if (change < 0) SipantauThemeTokens.status.dangerText else SipantauThemeTokens.status.successText
            )
        }
    }
}

/** Empat cincin kecil untuk halaman Profil. */
@Composable
fun PerformanceRings(result: Performance, tasks: Pair<Int, Int>) {
    Row {
        listOf(
            Triple("Kehadiran", result.attendance.ratio, Color(0xFF39AD82)), Triple("Tugas Selesai", if (tasks.second > 0) tasks.first.toFloat() / tasks.second else null, Color(0xFF2F7FD0)),
            Triple("Kualitas", result.quality.ratio, Color(0xFFE08A1E)), Triple("Total KPI", result.score, Color(0xFF7C3AED))
        ).forEach { (label, value, color) ->
            Column(Modifier.weight(1f).semantics(mergeDescendants = true) {}, horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(6.dp)) {
                Ring(value, color, 64.dp, 6.dp) {
                    Text(if (label == "Tugas Selesai") "${tasks.first}/${tasks.second}" else value?.let { "${(it * 100).roundToInt()}%" } ?: "–", style = MaterialTheme.typography.labelMedium)
                }
                Text(label, textAlign = TextAlign.Center, style = MaterialTheme.typography.labelSmall)
            }
        }
    }
}

@Composable
private fun Ring(value: Float?, color: Color, size: Dp, width: Dp, content: @Composable () -> Unit) {
    val track = MaterialTheme.colorScheme.surfaceVariant
    Box(Modifier.size(size), contentAlignment = Alignment.Center) {
        Canvas(Modifier.matchParentSize().padding(width / 2)) {
            val line = Stroke(width.toPx(), cap = StrokeCap.Round)
            drawArc(track, 0f, 360f, false, style = line)
            if (value != null && value > 0f) drawArc(color, -90f, 360f * value, false, style = line)
        }
        content()
    }
}

@Composable
private fun ScoreRing(score: Float?, rating: String) = Ring(score, SipantauThemeTokens.status.success, 136.dp, 14.dp) {
    Column(Modifier.semantics(mergeDescendants = true) {}, horizontalAlignment = Alignment.CenterHorizontally) {
        Text(score?.let(::percent) ?: "–", style = MaterialTheme.typography.displaySmall.copy(fontSize = 28.sp))
        Text(rating, Modifier.width(92.dp), style = MaterialTheme.typography.labelSmall, textAlign = TextAlign.Center)
    }
}

@Composable
private fun MeasureRow(label: String, measure: Measure, unit: String) {
    val ratio = measure.ratio
    Column(Modifier.semantics(mergeDescendants = true) {}, verticalArrangement = Arrangement.spacedBy(6.dp)) {
        Row {
            Text(label, Modifier.weight(1f), style = MaterialTheme.typography.titleSmall)
            Text(ratio?.let(::percent) ?: "–", style = MaterialTheme.typography.titleMedium)
        }
        FlatProgressBar(ratio ?: 0f)
        Text(
            if (ratio == null) "Belum ada data" else "${minOf(measure.done, measure.total)} dari ${measure.total} $unit",
            style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant
        )
    }
}
