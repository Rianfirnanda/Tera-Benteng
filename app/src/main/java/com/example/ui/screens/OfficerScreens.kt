package com.example.ui.screens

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

private val List<CheckpointTask>.remaining: List<CheckpointTask>
    get() = filter { it.status != TaskStatus.DONE }.sortedBy { it.status != TaskStatus.REJECTED }

@Composable
fun OfficerHomeScreen(
    user: UserProfile,
    attendance: AttendanceState,
    tasks: List<CheckpointTask>,
    unread: Int,
    onOpenNotifications: () -> Unit,
    onOpenCheckIn: () -> Unit,
    onOpenCheckOut: () -> Unit,
    onOpenTask: (CheckpointTask) -> Unit,
    onOpenTasks: () -> Unit,
    onReportIncident: () -> Unit,
    loading: Boolean = false,
    shift: ShiftScheduleItem? = null,
    onOpenGuests: () -> Unit = {},
    onOpenSchedule: () -> Unit = {},
    onOpenPerformance: () -> Unit = {}
) {
    val status = SipantauThemeTokens.status
    val patrol = user.division == Division.SECURITY
    val remaining = tasks.remaining

    // Scan QR tidak diulang di sini: tombolnya selalu ada di tengah menu bawah.
    Page {
        item {
            HomeHeader(user, unread, onOpenNotifications, shift) {
                if (loading) {
                    FortLoader(Modifier.align(Alignment.CenterHorizontally).padding(bottom = 16.dp))
                } else if (attendance.checkInTime == null) {
                    HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
                    Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                        Text("Anda belum absen", style = MaterialTheme.typography.titleLarge)
                        PrimaryFlatButton(
                            "Absen masuk", onClick = onOpenCheckIn, containerColor = status.gold, contentColor = status.onGold,
                            modifier = Modifier.testTag("check_in")
                        )
                    }
                } else {
                    AttendanceBand(attendance)
                    if (attendance.isCheckedIn) Column(Modifier.padding(16.dp)) {
                        SecondaryFlatButton("Absen pulang", onClick = onOpenCheckOut, modifier = Modifier.testTag("check_out"))
                    }
                }
            }
        }
        item {
            Row(Modifier.height(IntrinsicSize.Min), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                if (patrol) QuickAction("Buku tamu", Icons.Rounded.Groups, onOpenGuests)
                else QuickAction("Daftar tugas", Icons.AutoMirrored.Rounded.Assignment, onOpenTasks)
                QuickAction("Jadwal shift", Icons.Rounded.CalendarMonth, onOpenSchedule)
                QuickAction("Kinerja saya", Icons.Rounded.BarChart, onOpenPerformance)
                QuickAction("Lapor kejadian", Icons.Rounded.Warning, onReportIncident, status.dangerText, Modifier.testTag("report_incident"))
            }
        }
        if (!loading) item { ProgressPanel(if (patrol) "Patroli hari ini" else "Tugas hari ini", tasks) }
        if (!loading && remaining.isNotEmpty()) {
            item { SectionHeader("Berikutnya", actionLabel = "Lihat semua", onActionClick = onOpenTasks) }
            groupedItems(remaining.take(4), key = { it.id }, onClick = onOpenTask) { TaskRow(it) }
        }
    }
}

/** Pita hijau di kartu pengguna: absen sudah tercatat. */
@Composable
private fun AttendanceBand(attendance: AttendanceState) {
    CompositionLocalProvider(LocalContentColor provides Color.White) {
        Row(
            Modifier.fillMaxWidth().background(SipantauThemeTokens.status.success).padding(16.dp),
            verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Icon(Icons.Rounded.CheckCircle, contentDescription = null, modifier = Modifier.size(32.dp))
            Column(Modifier.weight(1f)) {
                Text(if (attendance.isCheckedIn) "Sudah absen masuk" else "Sudah absen pulang", style = MaterialTheme.typography.titleMedium)
                if (attendance.isCheckedIn && attendance.isInsideGeofence) {
                    Text("${attendance.gpsDistanceMeters} m dari titik kantor", style = MaterialTheme.typography.bodySmall)
                }
            }
            val times = listOfNotNull(attendance.checkInTime, attendance.checkOutTime).joinToString("–") { it.removeSuffix(" WIB") }
            Text(times, style = if (attendance.isCheckedIn) MaterialTheme.typography.headlineMedium else MaterialTheme.typography.titleLarge)
        }
    }
}

@Composable
private fun RowScope.QuickAction(
    label: String, icon: ImageVector, onClick: () -> Unit, tint: Color = MaterialTheme.colorScheme.primary, modifier: Modifier = Modifier
) {
    Surface(
        onClick, modifier.weight(1f).fillMaxHeight(), shape = MaterialTheme.shapes.medium, color = MaterialTheme.colorScheme.surface,
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant)
    ) {
        Column(
            Modifier.padding(horizontal = 4.dp, vertical = 12.dp),
            horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            Icon(icon, contentDescription = null, tint = tint, modifier = Modifier.size(28.dp))
            Text(label, style = MaterialTheme.typography.labelSmall, textAlign = TextAlign.Center)
        }
    }
}

/** Kemajuan hari ini: bilah persen dan jumlah tiap status. */
@Composable
private fun ProgressPanel(title: String, tasks: List<CheckpointTask>) {
    val status = SipantauThemeTokens.status
    val scheme = MaterialTheme.colorScheme
    val done = tasks.count { it.status == TaskStatus.DONE }
    SectionPanel(title, Icons.Rounded.TaskAlt, trailing = if (tasks.isEmpty()) null else "$done dari ${tasks.size} selesai") {
        if (tasks.isEmpty()) {
            Text("Belum ada tugas. Titik QR dibuat oleh pengawas.", color = scheme.onSurfaceVariant)
            return@SectionPanel
        }
        FlatProgressBar(done.toFloat() / tasks.size)
        Row(Modifier.padding(top = 14.dp)) {
            listOf(
                TaskStatus.DONE to status.successText, TaskStatus.IN_PROGRESS to scheme.primary,
                TaskStatus.PENDING to scheme.onSurface, TaskStatus.REJECTED to status.dangerText
            ).forEach { (kind, color) ->
                val n = tasks.count { it.status == kind }
                Column(Modifier.weight(1f).semantics(mergeDescendants = true) {}, horizontalAlignment = Alignment.CenterHorizontally) {
                    Text("$n", style = MaterialTheme.typography.headlineMedium, color = if (n > 0) color else scheme.onSurfaceVariant)
                    Text(if (kind == TaskStatus.REJECTED) "Diulang" else kind.label, style = MaterialTheme.typography.labelSmall, color = scheme.onSurfaceVariant)
                }
            }
        }
    }
}

@Composable
private fun RowScope.TaskRow(task: CheckpointTask) {
    TaskMark(task.status, contentDescription = null)
    Column(Modifier.weight(1f)) {
        Text(task.title, style = MaterialTheme.typography.titleMedium)
        Text(
            if (task.status == TaskStatus.DONE) "${task.area}, ${task.completedAt.orEmpty()}" else "${task.area}, ${task.frequency.label.lowercase()}",
            style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant
        )
    }
    if (task.status == TaskStatus.REJECTED || task.status == TaskStatus.IN_PROGRESS) {
        Text(
            task.status.label, style = MaterialTheme.typography.labelMedium,
            color = if (task.status == TaskStatus.REJECTED) SipantauThemeTokens.status.dangerText else MaterialTheme.colorScheme.primary
        )
    }
}

@Composable
fun TaskListScreen(tasks: List<CheckpointTask>, loading: Boolean = false, onOpenTask: (CheckpointTask) -> Unit) {
    val remaining = tasks.remaining
    val done = tasks.filter { it.status == TaskStatus.DONE }
    Page {
        item { ScreenTitle("Tugas") }
        if (loading) item { LoadingBlock() } else item { ProgressPanel("Hari ini", tasks) }
        groupedItems(remaining, key = { it.id }, onClick = onOpenTask) { TaskRow(it) }
        if (done.isNotEmpty()) item { SectionHeader("Selesai") }
        groupedItems(done, key = { it.id }, onClick = onOpenTask) { TaskRow(it) }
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
    onBack: () -> Unit
) {
    val isPatrol = task.division == Division.SECURITY
    var condition by rememberSaveable { mutableStateOf("Aman") }
    var note by rememberSaveable { mutableStateOf("") }
    val done = task.status == TaskStatus.DONE

    Page {
        item { ScreenTitle(task.title, onBack = onBack) }
        item { Text("${task.area}, ${task.frequency.label.lowercase()}", color = MaterialTheme.colorScheme.onSurfaceVariant) }
        if (task.status == TaskStatus.REJECTED) {
            item { MessageBox("Perlu diulang: ${task.rejectionReason ?: "foto atau hasilnya belum sesuai"}") }
        }

        if (done) {
            item { StatusChip("Selesai, dikirim ${task.completedAt.orEmpty()}", Icons.Rounded.CheckCircle, StatusTone.SUCCESS) }
            if (!task.note.isNullOrBlank()) item { Text(task.note) }
            task.beforePhotoPath?.let { path ->
                item { LocalPhotoPreview(photoPath = path, contentDescription = "Foto sebelum ${task.title}", height = 260.dp) }
            }
            task.afterPhotoPath?.let { path ->
                val desc = if (task.beforePhotoPath != null) "Foto sesudah ${task.title}" else "Foto bukti ${task.title}"
                item { LocalPhotoPreview(photoPath = path, contentDescription = desc, height = 260.dp) }
            }
            return@Page
        }

        if (!unlocked) {
            item {
                Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    Text("Pindai stiker QR di lokasi untuk mulai", style = MaterialTheme.typography.bodyLarge)
                    PrimaryFlatButton("Scan QR", onClick = onScan, containerColor = SipantauThemeTokens.status.gold, contentColor = SipantauThemeTokens.status.onGold, leadingIcon = Icons.Rounded.QrCodeScanner, modifier = Modifier.testTag("task_scan"))
                }
            }
            item {
                SectionPanel("Yang dikerjakan", Icons.Rounded.Checklist, contentPadding = PaddingValues(0.dp)) {
                    task.checklist.forEachIndexed { i, it -> GroupRow(showDivider = i < task.checklist.lastIndex, inset = 16.dp) { Text(it.label, Modifier.weight(1f)) } }
                }
            }
            return@Page
        }

        if (task.proofMode == ProofMode.BEFORE_AFTER) {
            item { PhotoField("Foto sebelum", task.beforePhotoPath, "sebelum_${task.qrCode}") { onPhoto(true, it) } }
        }
        item {
            SectionPanel(
                "Yang dikerjakan", Icons.Rounded.Checklist, contentPadding = PaddingValues(vertical = 4.dp),
                trailing = "${task.checklist.count { it.isChecked }} dari ${task.checklist.size}"
            ) {
                task.checklist.forEachIndexed { idx, item ->
                    Row(
                        Modifier.fillMaxWidth()
                            .toggleable(item.isChecked, role = Role.Checkbox) { onToggleItem(item.id) }
                            .heightIn(min = 56.dp).padding(horizontal = 12.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Checkbox(checked = item.isChecked, onCheckedChange = null, modifier = Modifier.padding(8.dp))
                        Text(item.label, style = MaterialTheme.typography.bodyLarge, modifier = Modifier.weight(1f))
                    }
                    if (idx < task.checklist.lastIndex) {
                        HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
                    }
                }
            }
        }
        if (isPatrol) {
            item {
                Choices(listOf("Aman" to "Aman", "Perlu perhatian" to "Perlu perhatian", "Ada gangguan" to "Ada gangguan"), condition, { condition = it })
            }
        }
        item {
            PhotoField(if (task.proofMode == ProofMode.BEFORE_AFTER) "Foto sesudah" else "Foto bukti", task.afterPhotoPath, "bukti_${task.qrCode}") { onPhoto(false, it) }
        }
        item { FormField("Catatan", note, { note = it }, maxLength = 400, minLines = 2) }
        item {
            val allChecked = task.checklist.all { it.isChecked }
            val needNote = !allChecked || (isPatrol && condition != "Aman")
            val missing = when {
                task.proofMode == ProofMode.BEFORE_AFTER && task.beforePhotoPath == null -> "Ambil foto sebelum"
                task.afterPhotoPath == null -> "Ambil foto bukti"
                needNote && note.trim().length < 3 ->
                    if (allChecked) "Tulis di catatan apa yang terjadi" else "Centang semua, atau tulis di catatan kenapa belum"
                else -> null
            }
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                if (missing != null) Text(missing, color = MaterialTheme.colorScheme.onSurfaceVariant)
                SubmitButton(
                    text = "Kirim laporan",
                    enabled = missing == null,
                    uploadProgress = uploadProgress,
                    containerColor = SipantauThemeTokens.status.success,
                    onSubmit = {
                        val text = note.trim()
                        onSubmit(if (isPatrol) listOf(condition, text).filter { it.isNotEmpty() }.joinToString(". ") else text)
                    },
                    onSuccess = onBack
                )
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
        Text(label, style = MaterialTheme.typography.titleMedium)
        if (path != null) {
            LocalPhotoPreview(photoPath = path, contentDescription = label, height = 240.dp, contentScale = ContentScale.Fit)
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

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun HistoryScreen(logs: List<ExecutionLogItem>, onBack: (() -> Unit)?) {
    var selected by remember { mutableStateOf<ExecutionLogItem?>(null) }
    Page {
        item { ScreenTitle("Riwayat", onBack = onBack) }
        if (logs.isEmpty()) item { EmptyText("Belum ada laporan") }
        logs.take(200).groupBy { it.dateKey }.forEach { (day, list) ->
            item(key = "h_$day") { SectionHeader(WorkTime.labelForKey(day)) }
            groupedItems(list, key = { it.id }, onClick = { selected = it }) { log ->
                Column(Modifier.weight(1f)) {
                    Text(log.locationName, style = MaterialTheme.typography.titleMedium)
                    Text(log.timeLabel, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
                VerificationStatusChip(log.verificationStatus)
            }
        }
    }
    selected?.let { log ->
        ModalBottomSheet(
            onDismissRequest = { selected = null },
            sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true),
            containerColor = MaterialTheme.colorScheme.surface
        ) {
            Column(Modifier.verticalScroll(rememberScrollState()).navigationBarsPadding().padding(start = 20.dp, end = 20.dp, bottom = 32.dp)) { ReportDetail(log) }
        }
    }
}

/** Isi satu laporan; dipakai riwayat petugas dan pemeriksaan pengawas. */
@Composable
fun ReportDetail(log: ExecutionLogItem) {
    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            Column(Modifier.weight(1f)) {
                Text(log.locationName, style = MaterialTheme.typography.headlineMedium)
                Text(
                    listOf(log.userName, WorkTime.labelForKey(log.dateKey), log.timeLabel).filter { it.isNotBlank() }.joinToString(", "),
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
            VerificationStatusChip(log.verificationStatus)
        }
        if (!log.rejectionReason.isNullOrBlank()) MessageBox("Perlu diulang: ${log.rejectionReason}")
        log.beforePhotoPath?.let {
            Text("Sebelum", style = MaterialTheme.typography.titleMedium)
            LocalPhotoPreview(photoPath = it, contentDescription = "Foto sebelum ${log.locationName}", height = 320.dp, contentScale = ContentScale.Fit)
            Text("Sesudah", style = MaterialTheme.typography.titleMedium)
        }
        LocalPhotoPreview(
            photoPath = log.afterPhotoPath,
            contentDescription = if (log.beforePhotoPath != null) "Foto sesudah ${log.locationName}" else "Foto bukti ${log.locationName}",
            height = 320.dp,
            contentScale = ContentScale.Fit
        )
        Text("Checklist: ${log.checklistDone} dari ${log.checklistTotal}", style = MaterialTheme.typography.bodyLarge)
        if (log.summary.isNotBlank()) Text(log.summary, style = MaterialTheme.typography.bodyLarge)
    }
}
