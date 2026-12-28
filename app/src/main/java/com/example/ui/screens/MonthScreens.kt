package com.example.ui.screens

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
import java.util.Locale

/** Nama bulan dengan tombol mundur dan maju. */
@Composable
private fun MonthSwitcher(month: String, onChange: (String) -> Unit, last: String? = null) {
    Row(verticalAlignment = Alignment.CenterVertically) {
        IconButton(onClick = { onChange(WorkTime.shiftMonth(month, -1)) }) {
            Icon(Icons.AutoMirrored.Rounded.KeyboardArrowLeft, contentDescription = "Bulan sebelumnya")
        }
        Text(WorkTime.monthLabel(month), Modifier.weight(1f), style = MaterialTheme.typography.titleLarge, textAlign = TextAlign.Center)
        IconButton(onClick = { onChange(WorkTime.shiftMonth(month, 1)) }, enabled = last == null || month < last) {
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
fun ScheduleScreen(user: UserProfile, shifts: List<ShiftScheduleItem>, onBack: () -> Unit) {
    val today = WorkTime.dateKey()
    var month by rememberSaveable { mutableStateOf(today.take(7)) }
    var selected by rememberSaveable { mutableStateOf(today) }
    var showSteps by rememberSaveable { mutableStateOf(false) }
    val byDay = remember(shifts) { shifts.associateBy { it.dateKey } }
    val steps = if (user.division == Division.SECURITY) SopStandards.securitySteps else SopStandards.cleaningSteps
    Page {
        item { ScreenTitle("Jadwal shift", onBack = onBack) }
        item {
            FlatCard(contentPadding = PaddingValues(8.dp)) {
                MonthSwitcher(month, onChange = { month = it; selected = if (today.startsWith(it)) today else "$it-01" })
                Row(Modifier.clearAndSetSemantics {}) {
                    listOf("Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min").forEach {
                        Text(it, Modifier.weight(1f), style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant, textAlign = TextAlign.Center)
                    }
                }
                val days = WorkTime.monthDays(month)
                (List<String?>(WorkTime.weekday(days.first())) { null } + days).chunked(7).forEach { week ->
                    Row(Modifier.padding(top = 4.dp)) {
                        repeat(7) { i ->
                            val day = week.getOrNull(i)
                            if (day == null) Spacer(Modifier.weight(1f))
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
            SectionPanel(WorkTime.labelForKey(selected), Icons.Rounded.CalendarMonth, trailing = if (selected == today) "Hari ini" else null) {
                if (shift == null) Text("Belum ada jadwal", color = MaterialTheme.colorScheme.onSurfaceVariant)
                else {
                    Text(shift.shiftName, style = MaterialTheme.typography.titleLarge)
                    if (shift.timeRange != shift.shiftName) Text(shift.timeRange, color = MaterialTheme.colorScheme.onSurfaceVariant)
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

private fun percent(ratio: Float) = "%.0f%%".format(Locale.US, ratio * 100)

@Composable
fun PerformanceScreen(records: WorkRecords, onBack: () -> Unit) {
    val current = WorkTime.dateKey().take(7)
    var month by rememberSaveable { mutableStateOf(current) }
    val result = remember(records, month) { Performance.of(records, month) }
    Page {
        item { ScreenTitle("Kinerja saya", onBack = onBack) }
        item {
            FlatCard {
                MonthSwitcher(month, { month = it }, last = current)
                ScoreRing(result.score, Modifier.align(Alignment.CenterHorizontally).padding(vertical = 16.dp))
            }
        }
        item {
            SectionPanel("Rincian", Icons.Rounded.BarChart) {
                Column(verticalArrangement = Arrangement.spacedBy(20.dp)) {
                    MeasureRow("Kehadiran", result.attendance, "hari kerja")
                    MeasureRow("Kelengkapan pekerjaan", result.sop, "langkah dicentang")
                    MeasureRow("Laporan disetujui", result.quality, "laporan yang sudah dicek")
                }
            }
        }
    }
}

@Composable
private fun ScoreRing(score: Float?, modifier: Modifier = Modifier) {
    val track = MaterialTheme.colorScheme.surfaceVariant
    val color = SipantauThemeTokens.status.success
    Box(modifier.size(168.dp).semantics(mergeDescendants = true) {}, contentAlignment = Alignment.Center) {
        Canvas(Modifier.matchParentSize().padding(8.dp)) {
            val line = Stroke(14.dp.toPx(), cap = StrokeCap.Round)
            drawArc(track, 0f, 360f, false, style = line)
            if (score != null && score > 0f) drawArc(color, -90f, 360f * score, false, style = line)
        }
        Column(horizontalAlignment = Alignment.CenterHorizontally) {
            Text(score?.let(::percent) ?: "–", style = MaterialTheme.typography.displaySmall)
            Text(if (score == null) "Belum ada laporan" else "Nilai Anda", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
    }
}

@Composable
private fun MeasureRow(label: String, measure: Measure, unit: String) {
    val ratio = measure.ratio
    Column(Modifier.semantics(mergeDescendants = true) {}, verticalArrangement = Arrangement.spacedBy(6.dp)) {
        Row {
            Text(label, Modifier.weight(1f), style = MaterialTheme.typography.titleMedium)
            Text(ratio?.let(::percent) ?: "–", style = MaterialTheme.typography.titleMedium)
        }
        FlatProgressBar(ratio ?: 0f)
        Text(
            if (ratio == null) "Belum ada data" else "${minOf(measure.done, measure.total)} dari ${measure.total} $unit",
            style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant
        )
    }
}
