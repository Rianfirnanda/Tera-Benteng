package com.example.ui.screens

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.toggleable
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.MyLocation
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Checkbox
import androidx.compose.material3.CircularProgressIndicator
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
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.unit.dp
import com.example.data.CheckpointTask
import com.example.data.Division
import com.example.data.ExecutionLogItem
import com.example.data.IncidentPriority
import com.example.data.IncidentTicket
import com.example.data.LiveGpsReading
import com.example.data.PersonToday
import com.example.data.SopStandards
import com.example.data.TaskFrequency
import com.example.data.UserProfile
import com.example.data.VerificationStatus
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
import com.example.ui.components.SubmitButton
import com.example.ui.components.VerificationStatusChip
import com.example.ui.theme.SipantauThemeTokens
import kotlinx.coroutines.launch

@Composable
fun StaffHomeScreen(
    user: UserProfile,
    people: List<PersonToday>?,
    progress: Pair<Int, Int>?,
    reports: List<ExecutionLogItem>?,
    incidents: List<IncidentTicket>?,
    waitingAccounts: Int,
    unread: Int,
    onOpenNotifications: () -> Unit,
    onOpenReports: () -> Unit,
    onOpenPeople: () -> Unit,
    onOpenIncidents: () -> Unit,
    onAnnounce: () -> Unit
) {
    val toCheck = reports?.count { it.verificationStatus == VerificationStatus.PENDING }
    val open = incidents?.filter { !it.isResolved }
    val sosRed = SipantauThemeTokens.status.sosRed
    Page {
        item { Greeting(user.name, unread, onOpenNotifications) }
        items(open.orEmpty().filter { it.priority == IncidentPriority.SOS }, key = { it.id }) { t ->
            FlatCard(containerColor = sosRed, borderColor = sosRed, onClick = onOpenIncidents) {
                Text("DARURAT: ${t.title}", color = Color.White, style = MaterialTheme.typography.titleLarge)
                Text("${t.location}, ${t.reporterName}", color = Color.White)
            }
        }
        if (user.isManager && waitingAccounts > 0) {
            item { MessageBox("$waitingAccounts petugas baru menunggu persetujuan", danger = false, onClick = onOpenPeople) }
        }
        item {
            Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                NumberCard("Petugas hadir", people?.let { p -> "${p.count { it.checkIn != null }} / ${p.size}" }, Modifier.weight(1f), onOpenPeople)
                NumberCard("Titik dikerjakan", progress?.let { "${it.first} / ${it.second}" }, Modifier.weight(1f), onOpenReports)
            }
        }
        item {
            Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                NumberCard("Perlu dicek", toCheck?.toString(), Modifier.weight(1f), onOpenReports)
                NumberCard("Kejadian terbuka", open?.size?.toString(), Modifier.weight(1f), onOpenIncidents, alert = !open.isNullOrEmpty())
            }
        }
        item { PrimaryFlatButton("Kirim pengumuman", onClick = onAnnounce, modifier = Modifier.testTag("announce")) }
        val latest = reports.orEmpty().filter { it.dateKey == WorkTime.dateKey() }.take(5)
        if (latest.isNotEmpty()) {
            item { SectionHeader("Laporan terbaru") }
            items(latest, key = { it.id }) { ReportRow(it, onOpenReports) }
        }
    }
}

@Composable
private fun NumberCard(label: String, value: String?, modifier: Modifier, onClick: () -> Unit, alert: Boolean = false) {
    FlatCard(
        modifier = modifier, onClick = onClick,
        borderColor = if (alert) MaterialTheme.colorScheme.error else MaterialTheme.colorScheme.outline
    ) {
        Text(label, color = MaterialTheme.colorScheme.onSurfaceVariant)
        Text(
            value ?: "–", style = MaterialTheme.typography.displaySmall,
            color = if (alert) MaterialTheme.colorScheme.error else MaterialTheme.colorScheme.onSurface
        )
    }
}

@Composable
private fun ReportRow(log: ExecutionLogItem, onClick: () -> Unit) {
    FlatCard(onClick = onClick) {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            Column(Modifier.weight(1f)) {
                Text(log.locationName, style = MaterialTheme.typography.titleMedium)
                Text(
                    "${log.userName}, " + (if (log.dateKey == WorkTime.dateKey()) "" else "${WorkTime.labelForKey(log.dateKey)}, ") + log.timeLabel.removeSuffix(" WIB"),
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
            VerificationStatusChip(log.verificationStatus)
        }
    }
}

@Composable
private fun Loading() {
    Column(Modifier.padding(40.dp)) { CircularProgressIndicator() }
}

private val askAgainReasons = listOf("Foto buram atau gelap", "Area belum bersih", "Foto tidak sesuai lokasi")

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun StaffReportsScreen(
    reports: List<ExecutionLogItem>?,
    onAccept: suspend (ExecutionLogItem) -> Result<Unit>,
    onAskAgain: suspend (ExecutionLogItem, String) -> Result<Unit>,
    onMessage: (String) -> Unit
) {
    var onlyPending by rememberSaveable { mutableStateOf(true) }
    var selectedId by rememberSaveable { mutableStateOf<String?>(null) }
    val list = reports?.filter { !onlyPending || it.verificationStatus == VerificationStatus.PENDING }
    Page {
        item { ScreenTitle("Laporan") }
        item {
            val n = reports.orEmpty().count { it.verificationStatus == VerificationStatus.PENDING }
            Choices(listOf(true to "Perlu dicek ($n)", false to "7 hari terakhir"), onlyPending, { onlyPending = it })
        }
        when {
            list == null -> item { Loading() }
            list.isEmpty() -> item { EmptyText(if (onlyPending) "Semua laporan sudah dicek." else "Belum ada laporan.") }
            else -> items(list, key = { it.id }) { ReportRow(it) { selectedId = it.id } }
        }
    }

    // Dicari dari data terbaru supaya status di lembar ini ikut berubah.
    reports?.firstOrNull { it.id == selectedId }?.let { log ->
        val scope = rememberCoroutineScope()
        var asking by remember(log.id) { mutableStateOf(false) }
        var reason by remember(log.id) { mutableStateOf("") }
        var saving by remember(log.id) { mutableStateOf(false) }
        fun act(message: String, block: suspend () -> Result<Unit>) = scope.launch {
            saving = true
            block().onSuccess { selectedId = null; onMessage(message) }.onFailure { onMessage(it.message.orEmpty()) }
            saving = false
        }
        ModalBottomSheet(
            onDismissRequest = { selectedId = null },
            sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true),
            containerColor = MaterialTheme.colorScheme.surface
        ) {
            Column(
                Modifier.verticalScroll(rememberScrollState()).padding(start = 20.dp, end = 20.dp, bottom = 32.dp),
                verticalArrangement = Arrangement.spacedBy(14.dp)
            ) {
                ReportDetail(log)
                if (log.verificationStatus == VerificationStatus.PENDING) {
                    if (!asking) {
                        Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                            SecondaryFlatButton("Minta ulang", { asking = true }, Modifier.weight(1f).testTag("ask_again"), enabled = !saving)
                            PrimaryFlatButton(
                                "Terima", { act("Laporan ${log.locationName} diterima") { onAccept(log) } },
                                Modifier.weight(1f).testTag("accept"), enabled = !saving,
                                containerColor = SipantauThemeTokens.status.success
                            )
                        }
                    } else {
                        Text("Apa yang perlu diperbaiki?", style = MaterialTheme.typography.titleMedium)
                        askAgainReasons.forEach { SecondaryFlatButton(it, { reason = it }) }
                        FormField("Alasan", reason, { reason = it }, maxLength = 300, minLines = 2)
                        PrimaryFlatButton(
                            "Kirim ke petugas", { act("${log.userName} diminta mengulang") { onAskAgain(log, reason) } },
                            Modifier.testTag("send_reason"), enabled = !saving && reason.trim().length >= 3,
                            containerColor = SipantauThemeTokens.status.sosRed, contentColor = Color.White
                        )
                    }
                }
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun StaffPeopleScreen(
    isManager: Boolean,
    people: List<PersonToday>?,
    otherAccounts: List<UserProfile>,
    reports: List<ExecutionLogItem>,
    onSetStatus: suspend (UserProfile, String) -> Result<Unit>,
    onResetDevice: suspend (UserProfile) -> Result<Unit>,
    onMessage: (String) -> Unit
) {
    val scope = rememberCoroutineScope()
    var selectedId by rememberSaveable { mutableStateOf<String?>(null) }
    var confirm by remember { mutableStateOf<Triple<String, String, suspend () -> Result<Unit>>?>(null) }
    fun act(message: String, block: suspend () -> Result<Unit>) {
        scope.launch { block().onSuccess { onMessage(message) }.onFailure { onMessage(it.message.orEmpty()) } }
    }
    val (waiting, inactive) = otherAccounts.partition { it.isPending }
    Page {
        item { ScreenTitle("Petugas") }
        if (isManager && waiting.isNotEmpty()) {
            item { SectionHeader("Menunggu persetujuan") }
            items(waiting, key = { it.userId }) { u ->
                FlatCard {
                    Text(u.name, style = MaterialTheme.typography.titleMedium)
                    Text("${u.division.label}, NIP ${u.nip}")
                    Text(u.email, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    Spacer(Modifier.height(12.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                        SecondaryFlatButton("Tolak", {
                            confirm = Triple("Tolak ${u.name}?", "${u.name} ditolak") { onSetStatus(u, "INACTIVE") }
                        }, Modifier.weight(1f))
                        PrimaryFlatButton("Setujui", { act("${u.name} disetujui") { onSetStatus(u, "ACTIVE") } }, Modifier.weight(1f).testTag("approve_${u.userId}"))
                    }
                }
            }
        }
        when {
            people == null -> item { Loading() }
            people.isEmpty() -> item { EmptyText("Belum ada petugas aktif.") }
            else -> people.groupBy { it.profile.division }.forEach { (division, list) ->
                item(key = division.name) { SectionHeader(division.label) }
                items(list, key = { it.profile.userId }) { p ->
                    FlatCard(onClick = { selectedId = p.profile.userId }) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Column(Modifier.weight(1f)) {
                                Text(p.profile.name, style = MaterialTheme.typography.titleMedium)
                                Text(p.attendanceText(), color = MaterialTheme.colorScheme.onSurfaceVariant)
                            }
                            Text("${p.reportCount} tugas", style = MaterialTheme.typography.titleMedium)
                        }
                    }
                }
            }
        }
        if (isManager && inactive.isNotEmpty()) {
            item { SectionHeader("Nonaktif") }
            items(inactive, key = { it.userId }) { u ->
                FlatCard {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Text(u.name, Modifier.weight(1f), style = MaterialTheme.typography.titleMedium)
                        TextButton(onClick = { act("${u.name} aktif lagi") { onSetStatus(u, "ACTIVE") } }) { Text("Aktifkan") }
                    }
                }
            }
        }
    }

    people?.firstOrNull { it.profile.userId == selectedId }?.let { p ->
        ModalBottomSheet(
            onDismissRequest = { selectedId = null },
            sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true),
            containerColor = MaterialTheme.colorScheme.surface
        ) {
            Column(
                Modifier.verticalScroll(rememberScrollState()).padding(start = 20.dp, end = 20.dp, bottom = 32.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Text(p.profile.name, style = MaterialTheme.typography.headlineMedium)
                Text("${p.profile.division.label}, NIP ${p.profile.nip}", color = MaterialTheme.colorScheme.onSurfaceVariant)
                Text(p.attendanceText(), style = MaterialTheme.typography.bodyLarge)
                if (p.selfiePath != null) LocalPhotoPreview(photoPath = p.selfiePath, height = 260.dp, contentScale = ContentScale.Fit)
                val today = reports.filter { it.userId == p.profile.userId && it.dateKey == WorkTime.dateKey() }
                if (today.isNotEmpty()) SectionHeader("Tugas hari ini")
                today.forEach { r ->
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Text("${r.locationName}, ${r.timeLabel}", Modifier.weight(1f))
                        VerificationStatusChip(r.verificationStatus)
                    }
                }
                if (isManager) {
                    SecondaryFlatButton("Izinkan ganti HP", {
                        confirm = Triple("${p.profile.name} ganti HP? HP lama tidak bisa dipakai absen lagi.", "${p.profile.name} bisa masuk dari HP baru") { onResetDevice(p.profile) }
                    })
                    SecondaryFlatButton("Nonaktifkan akun", {
                        confirm = Triple("Nonaktifkan ${p.profile.name}?", "${p.profile.name} dinonaktifkan") { onSetStatus(p.profile, "INACTIVE") }
                    }, contentColor = SipantauThemeTokens.status.dangerText)
                }
            }
        }
    }
    confirm?.let { (question, message, block) ->
        AlertDialog(
            onDismissRequest = { confirm = null },
            text = { Text(question, style = MaterialTheme.typography.bodyLarge) },
            confirmButton = { TextButton(onClick = { confirm = null; selectedId = null; act(message, block) }) { Text("Ya") } },
            dismissButton = { TextButton(onClick = { confirm = null }) { Text("Batal") } }
        )
    }
}

private fun PersonToday.attendanceText(): String = when {
    checkIn == null -> "Belum absen"
    checkOut == null -> "Masuk ${checkIn.removeSuffix(" WIB")}"
    else -> "Masuk ${checkIn.removeSuffix(" WIB")}, pulang ${checkOut.removeSuffix(" WIB")}"
}

@Composable
fun StaffIncidentsScreen(
    incidents: List<IncidentTicket>?,
    onResolve: suspend (IncidentTicket) -> Result<Unit>,
    onMessage: (String) -> Unit
) {
    val scope = rememberCoroutineScope()
    var confirm by remember { mutableStateOf<IncidentTicket?>(null) }
    val (closed, open) = incidents.orEmpty().partition { it.isResolved }
    Page {
        item { ScreenTitle("Kejadian") }
        if (incidents == null) item { Loading() }
        else if (open.isEmpty()) item { EmptyText("Tidak ada kejadian yang perlu ditangani.") }
        items(open, key = { it.id }) { t ->
            IncidentCard(t) { PrimaryFlatButton("Tandai selesai", { confirm = t }, Modifier.testTag("resolve_${t.id}")) }
        }
        if (closed.isNotEmpty()) item { SectionHeader("Selesai") }
        items(closed.take(30), key = { it.id }) { IncidentCard(it) }
    }
    confirm?.let { t ->
        AlertDialog(
            onDismissRequest = { confirm = null },
            text = { Text("${t.title} di ${t.location} sudah selesai ditangani?", style = MaterialTheme.typography.bodyLarge) },
            confirmButton = {
                TextButton(onClick = {
                    confirm = null
                    scope.launch { onResolve(t).onSuccess { onMessage("Kejadian ditandai selesai") }.onFailure { onMessage(it.message.orEmpty()) } }
                }) { Text("Ya, selesai") }
            },
            dismissButton = { TextButton(onClick = { confirm = null }) { Text("Batal") } }
        )
    }
}

@Composable
fun AnnounceScreen(
    onSubmit: suspend (title: String, body: String, division: Division?, urgent: Boolean) -> Result<Unit>,
    onSent: () -> Unit,
    onBack: () -> Unit
) {
    var title by rememberSaveable { mutableStateOf("") }
    var body by rememberSaveable { mutableStateOf("") }
    var division by rememberSaveable { mutableStateOf<Division?>(null) }
    var urgent by rememberSaveable { mutableStateOf(false) }
    Page {
        item { ScreenTitle("Kirim pengumuman", onBack = onBack) }
        item { Choices(listOf(null to "Semua", Division.CLEANING to "Cleaning", Division.SECURITY to "Security"), division, { division = it }) }
        item { FormField("Judul", title, { title = it }) }
        item { FormField("Isi", body, { body = it }, maxLength = 500, minLines = 4) }
        item {
            Row(Modifier.toggleable(urgent, role = Role.Checkbox) { urgent = it }.padding(vertical = 8.dp), verticalAlignment = Alignment.CenterVertically) {
                Checkbox(urgent, onCheckedChange = null, Modifier.padding(8.dp))
                Text("Penting", style = MaterialTheme.typography.bodyLarge)
            }
        }
        item {
            SubmitButton(
                text = "Kirim", enabled = title.trim().length >= 2 && body.trim().length >= 2, uploadProgress = null,
                onSubmit = { onSubmit(title, body, division, urgent) }, onSuccess = onSent
            )
        }
    }
}

@Composable
fun CheckpointListScreen(checkpoints: List<CheckpointTask>?, onAdd: () -> Unit, onBack: () -> Unit) {
    Page {
        item { ScreenTitle("Titik QR", onBack = onBack) }
        item { PrimaryFlatButton("Tambah titik", onClick = onAdd, modifier = Modifier.testTag("add_checkpoint")) }
        item { Text("Stiker QR dicetak dari web.", color = MaterialTheme.colorScheme.onSurfaceVariant) }
        if (checkpoints == null) item { Loading() }
        else if (checkpoints.isEmpty()) item { EmptyText("Belum ada titik QR.") }
        items(checkpoints.orEmpty(), key = { it.id }) { c ->
            FlatCard {
                Text(c.title, style = MaterialTheme.typography.titleMedium)
                Text("${c.area}, ${c.division.label}, ${c.frequency.label.lowercase()}", color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
        }
    }
}

@Composable
fun AddCheckpointScreen(
    onReadGps: suspend () -> LiveGpsReading,
    onSubmit: suspend (title: String, area: String, division: Division, frequency: TaskFrequency, checklist: List<String>, lat: Double?, lng: Double?) -> Result<Unit>,
    onSaved: () -> Unit,
    onBack: () -> Unit
) {
    val scope = rememberCoroutineScope()
    var title by rememberSaveable { mutableStateOf("") }
    var area by rememberSaveable { mutableStateOf("") }
    var division by rememberSaveable { mutableStateOf(Division.CLEANING) }
    var frequency by rememberSaveable { mutableStateOf(TaskFrequency.DAILY) }
    fun sample(d: Division) = SopStandards.qrPresets.first { it.division == d }.checklistItems.joinToString("\n")
    var checklist by rememberSaveable { mutableStateOf(sample(Division.CLEANING)) }
    var lat by rememberSaveable { mutableStateOf<Double?>(null) }
    var lng by rememberSaveable { mutableStateOf<Double?>(null) }
    var gpsNote by remember { mutableStateOf<String?>(null) }
    var reading by remember { mutableStateOf(false) }
    Page {
        item { ScreenTitle("Tambah titik QR", onBack = onBack) }
        item { FormField("Nama ruangan / titik", title, { title = it }) }
        item { FormField("Lantai / area", area, { area = it }) }
        item {
            Choices(listOf(Division.CLEANING to "Cleaning", Division.SECURITY to "Security"), division, {
                if (checklist == sample(division)) checklist = sample(it)
                division = it
            })
        }
        item {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                TaskFrequency.entries.chunked(2).forEach { row -> Choices(row.map { it to it.label }, frequency, { frequency = it }) }
            }
        }
        item { FormField("Checklist, satu baris satu pekerjaan", checklist, { checklist = it }, maxLength = 2000, minLines = 4) }
        item {
            FlatCard {
                Text(if (lat == null) "QR bisa dipindai di mana saja" else "QR hanya bisa dipindai di sini", style = MaterialTheme.typography.titleMedium)
                gpsNote?.let { Text(it, color = MaterialTheme.colorScheme.onSurfaceVariant) }
                Spacer(Modifier.height(10.dp))
                SecondaryFlatButton(
                    when { reading -> "Mencari lokasi..."; lat != null -> "Batalkan kunci lokasi"; else -> "Kunci ke lokasi saya sekarang" },
                    leadingIcon = Icons.Rounded.MyLocation, enabled = !reading,
                    onClick = {
                        if (lat != null) { lat = null; lng = null } else scope.launch {
                            reading = true
                            val g = onReadGps()
                            reading = false
                            if (g.hasFix && !g.isMockDetected) { lat = g.latitude; lng = g.longitude; gpsNote = null } else gpsNote = g.sourceLabel
                        }
                    }
                )
            }
        }
        item {
            val items = checklist.lines().map { it.trim() }.filter { it.isNotEmpty() }
            SubmitButton(
                text = "Simpan", enabled = title.trim().length >= 2 && area.trim().length >= 2 && items.size in 1..20, uploadProgress = null,
                onSubmit = { onSubmit(title, area, division, frequency, items, lat, lng) }, onSuccess = onSaved
            )
        }
    }
}
