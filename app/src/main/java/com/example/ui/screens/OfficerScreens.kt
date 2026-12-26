package com.example.ui.screens

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.toggleable
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.CameraAlt
import androidx.compose.material.icons.rounded.QrCodeScanner
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Checkbox
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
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
import com.example.data.SopStandards
import com.example.data.TaskStatus
import com.example.data.UserProfile
import com.example.data.WorkTime
import com.example.ui.components.Choices
import com.example.ui.components.EmptyText
import com.example.ui.components.FlatCard
import com.example.ui.components.FlatProgressBar
import com.example.ui.components.FormField
import com.example.ui.components.LocalPhotoPreview
import com.example.ui.components.MessageBox
import com.example.ui.components.NotificationBell
import com.example.ui.components.PrimaryFlatButton
import com.example.ui.components.ScreenTitle
import com.example.ui.components.SecondaryFlatButton
import com.example.ui.components.SectionHeader
import com.example.ui.components.SubmitButton
import com.example.ui.components.TaskStatusChip
import com.example.ui.components.VerificationStatusChip
import com.example.ui.components.rememberCamera
import com.example.ui.theme.SipantauThemeTokens
import java.io.File

private val List<CheckpointTask>.remaining: List<CheckpointTask>
    get() = filter { it.status != TaskStatus.DONE }.sortedBy { it.status != TaskStatus.REJECTED }

@Composable
fun Greeting(name: String, unread: Int, onOpenNotifications: () -> Unit) {
    Row(verticalAlignment = Alignment.CenterVertically) {
        Column(Modifier.weight(1f)) {
            Text("${WorkTime.greeting()}, ${name.trim().substringBefore(' ')}", style = MaterialTheme.typography.headlineMedium)
            Text(WorkTime.longDate(), color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
        NotificationBell(unread, onOpenNotifications)
    }
}

@Composable
fun OfficerHomeScreen(
    user: UserProfile,
    attendance: AttendanceState,
    tasks: List<CheckpointTask>,
    unread: Int,
    onOpenNotifications: () -> Unit,
    onOpenCheckIn: () -> Unit,
    onCheckOut: () -> Unit,
    onScan: () -> Unit,
    onOpenTask: (CheckpointTask) -> Unit,
    onOpenTasks: () -> Unit,
    onReportIncident: () -> Unit
) {
    var confirmOut by remember { mutableStateOf(false) }
    val remaining = tasks.remaining
    val done = tasks.size - remaining.size

    Page {
        item { Greeting(user.name, unread, onOpenNotifications) }
        item {
            FlatCard {
                if (attendance.checkInTime == null) {
                    Text("Anda belum absen", style = MaterialTheme.typography.titleLarge)
                    Spacer(Modifier.height(12.dp))
                    PrimaryFlatButton("Absen masuk", onClick = onOpenCheckIn, modifier = Modifier.testTag("check_in"))
                } else {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        TimeCell("Masuk", attendance.checkInTime, Modifier.weight(1f))
                        TimeCell("Pulang", attendance.checkOutTime ?: "–", Modifier.weight(1f))
                    }
                    if (attendance.isCheckedIn) {
                        Spacer(Modifier.height(12.dp))
                        SecondaryFlatButton("Absen pulang", onClick = { confirmOut = true }, modifier = Modifier.testTag("check_out"))
                    }
                }
            }
        }
        item {
            FlatCard {
                Text(
                    when {
                        tasks.isEmpty() -> "Belum ada tugas"
                        remaining.isEmpty() -> "Semua tugas selesai"
                        else -> "${remaining.size} tugas belum selesai"
                    },
                    style = MaterialTheme.typography.titleLarge
                )
                if (tasks.isNotEmpty()) {
                    Spacer(Modifier.height(10.dp))
                    FlatProgressBar(done.toFloat() / tasks.size)
                }
                Spacer(Modifier.height(14.dp))
                PrimaryFlatButton("Scan QR", onClick = onScan, leadingIcon = Icons.Rounded.QrCodeScanner, modifier = Modifier.testTag("home_scan"))
            }
        }
        if (remaining.isNotEmpty()) {
            item { SectionHeader("Berikutnya", actionLabel = "Semua tugas", onActionClick = onOpenTasks) }
            items(remaining.take(4), key = { it.id }) { TaskRow(it) { onOpenTask(it) } }
        }
        item {
            SecondaryFlatButton(
                "Laporkan kejadian", onClick = onReportIncident,
                contentColor = SipantauThemeTokens.status.dangerText, modifier = Modifier.testTag("report_incident")
            )
        }
    }

    if (confirmOut) {
        AlertDialog(
            onDismissRequest = { confirmOut = false },
            title = { Text("Absen pulang sekarang?") },
            text = if (remaining.isEmpty()) null else { { Text("Masih ada ${remaining.size} tugas yang belum selesai.") } },
            confirmButton = { TextButton(onClick = { confirmOut = false; onCheckOut() }) { Text("Absen pulang") } },
            dismissButton = { TextButton(onClick = { confirmOut = false }) { Text("Batal") } }
        )
    }
}

@Composable
private fun TimeCell(label: String, value: String, modifier: Modifier) {
    Column(modifier) {
        Text(label, color = MaterialTheme.colorScheme.onSurfaceVariant)
        Text(value.removeSuffix(" WIB"), style = MaterialTheme.typography.displaySmall)
    }
}

@Composable
fun TaskRow(task: CheckpointTask, onClick: () -> Unit) {
    FlatCard(onClick = onClick) {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            Column(Modifier.weight(1f)) {
                Text(task.title, style = MaterialTheme.typography.titleMedium)
                Text(
                    if (task.status == TaskStatus.DONE) "${task.area}, ${task.completedAt.orEmpty()}" else "${task.area}, ${task.frequency.label.lowercase()}",
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
            TaskStatusChip(task.status)
        }
    }
}

@Composable
fun TaskListScreen(tasks: List<CheckpointTask>, onOpenTask: (CheckpointTask) -> Unit) {
    val remaining = tasks.remaining
    val done = tasks.filter { it.status == TaskStatus.DONE }
    Page {
        item { ScreenTitle("Tugas") }
        if (tasks.isEmpty()) item { EmptyText("Belum ada tugas. Titik QR dibuat oleh Supervisor.") }
        items(remaining, key = { it.id }) { TaskRow(it) { onOpenTask(it) } }
        if (done.isNotEmpty()) item { SectionHeader("Selesai") }
        items(done, key = { it.id }) { TaskRow(it) { onOpenTask(it) } }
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
            item { MessageBox("Perlu diulang: ${task.rejectionReason ?: "foto atau hasilnya belum sesuai."}") }
        }

        if (done) {
            item { TaskStatusChip(task.status) }
            item { Text("Dikirim ${task.completedAt.orEmpty()}", style = MaterialTheme.typography.bodyLarge) }
            if (!task.note.isNullOrBlank()) item { Text(task.note) }
            listOfNotNull(task.beforePhotoPath, task.afterPhotoPath).forEach { path ->
                item { LocalPhotoPreview(photoPath = path, height = 260.dp) }
            }
            return@Page
        }

        if (!unlocked) {
            item {
                FlatCard {
                    Text("Pindai stiker QR di lokasi untuk mulai.", style = MaterialTheme.typography.bodyLarge)
                    Spacer(Modifier.height(14.dp))
                    PrimaryFlatButton("Scan QR", onClick = onScan, leadingIcon = Icons.Rounded.QrCodeScanner, modifier = Modifier.testTag("task_scan"))
                }
            }
            item { SectionHeader("Yang dikerjakan") }
            items(task.checklist, key = { it.id }) { Text("•  ${it.label}", style = MaterialTheme.typography.bodyLarge) }
            return@Page
        }

        if (task.proofMode == ProofMode.BEFORE_AFTER) {
            item { PhotoField("Foto sebelum", task.beforePhotoPath, "sebelum_${task.qrCode}") { onPhoto(true, it) } }
        }
        item {
            FlatCard(contentPadding = androidx.compose.foundation.layout.PaddingValues(vertical = 4.dp)) {
                task.checklist.forEach { item ->
                    Row(
                        Modifier.fillMaxWidth()
                            .toggleable(item.isChecked, role = Role.Checkbox) { onToggleItem(item.id) }
                            .heightIn(min = 56.dp).padding(horizontal = 12.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Checkbox(checked = item.isChecked, onCheckedChange = null, modifier = Modifier.padding(8.dp))
                        Text(item.label, style = MaterialTheme.typography.bodyLarge, modifier = Modifier.weight(1f))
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
                task.proofMode == ProofMode.BEFORE_AFTER && task.beforePhotoPath == null -> "Ambil foto sebelum."
                task.afterPhotoPath == null -> "Ambil foto bukti."
                needNote && note.trim().length < 3 ->
                    if (allChecked) "Tulis di catatan apa yang terjadi." else "Centang semua, atau tulis di catatan kenapa belum."
                else -> null
            }
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                if (missing != null) Text(missing, color = MaterialTheme.colorScheme.onSurfaceVariant)
                SubmitButton(
                    text = "Kirim laporan",
                    enabled = missing == null,
                    uploadProgress = uploadProgress,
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
    FlatCard {
        Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Text(label, style = MaterialTheme.typography.titleMedium)
            if (path != null) LocalPhotoPreview(photoPath = path, height = 220.dp, contentScale = ContentScale.Fit)
            error?.let { MessageBox(it) }
            SecondaryFlatButton(
                if (path == null) "Ambil foto" else "Foto ulang", onClick = open,
                leadingIcon = Icons.Rounded.CameraAlt, modifier = Modifier.testTag("photo_$filePrefix")
            )
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun HistoryScreen(logs: List<ExecutionLogItem>, onBack: (() -> Unit)?) {
    var selected by remember { mutableStateOf<ExecutionLogItem?>(null) }
    Page {
        item { ScreenTitle("Riwayat", onBack = onBack) }
        if (logs.isEmpty()) item { EmptyText("Belum ada laporan.") }
        logs.take(200).groupBy { it.dateKey }.forEach { (day, list) ->
            item(key = "h_$day") { SectionHeader(WorkTime.labelForKey(day)) }
            itemsIndexed(list, key = { i, l -> "${l.id}_$i" }) { _, log ->
                FlatCard(onClick = { selected = log }) {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        Column(Modifier.weight(1f)) {
                            Text(log.locationName, style = MaterialTheme.typography.titleMedium)
                            Text(log.timeLabel, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        }
                        VerificationStatusChip(log.verificationStatus)
                    }
                }
            }
        }
    }
    selected?.let { log ->
        ModalBottomSheet(
            onDismissRequest = { selected = null },
            sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true),
            containerColor = MaterialTheme.colorScheme.surface
        ) {
            Column(Modifier.verticalScroll(rememberScrollState()).padding(start = 20.dp, end = 20.dp, bottom = 32.dp)) { ReportDetail(log) }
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
            LocalPhotoPreview(photoPath = it, height = 320.dp, contentScale = ContentScale.Fit)
            Text("Sesudah", style = MaterialTheme.typography.titleMedium)
        }
        LocalPhotoPreview(photoPath = log.afterPhotoPath, height = 320.dp, contentScale = ContentScale.Fit)
        Text("Checklist: ${log.checklistDone} dari ${log.checklistTotal}", style = MaterialTheme.typography.bodyLarge)
        if (log.summary.isNotBlank()) Text(log.summary, style = MaterialTheme.typography.bodyLarge)
    }
}

@Composable
fun ScheduleScreen(user: UserProfile, shifts: List<ShiftScheduleItem>, onBack: () -> Unit) {
    val steps = if (user.division == Division.SECURITY) SopStandards.securitySteps else SopStandards.cleaningSteps
    var showSteps by rememberSaveable { mutableStateOf(false) }
    Page {
        item { ScreenTitle("Jadwal", onBack = onBack) }
        if (shifts.isEmpty()) item { EmptyText("Jadwal belum diisi Manajer.") }
        itemsIndexed(shifts, key = { i, s -> "${s.id}_$i" }) { _, s ->
            val bg = if (s.isToday) MaterialTheme.colorScheme.primaryContainer else MaterialTheme.colorScheme.surface
            FlatCard(containerColor = bg) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Column(Modifier.weight(1f)) {
                        Text(s.dayLabel, style = MaterialTheme.typography.titleMedium)
                        if (s.isToday) Text("Hari ini", color = MaterialTheme.colorScheme.primary)
                    }
                    Column(horizontalAlignment = Alignment.End) {
                        Text(s.shiftName, style = MaterialTheme.typography.titleMedium)
                        if (s.timeRange != s.shiftName) Text(s.timeRange, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                }
            }
        }
        item {
            Box(Modifier.padding(top = 8.dp)) {
                SecondaryFlatButton(if (showSteps) "Tutup panduan kerja" else "Panduan kerja", onClick = { showSteps = !showSteps })
            }
        }
        if (showSteps) items(steps, key = { it.no }) { step ->
            FlatCard {
                Text("${step.no}. ${step.tahapan}", style = MaterialTheme.typography.titleMedium)
                Text(step.waktu, color = MaterialTheme.colorScheme.onSurfaceVariant)
                Spacer(Modifier.height(6.dp))
                Text(step.prosedur)
            }
        }
    }
}
