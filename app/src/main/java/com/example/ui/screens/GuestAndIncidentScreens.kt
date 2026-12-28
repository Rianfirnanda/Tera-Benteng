package com.example.ui.screens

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
import com.example.ui.components.ChoiceList
import com.example.ui.components.Choices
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
import com.example.ui.components.groupedItems
import com.example.ui.theme.SipantauThemeTokens
import kotlinx.coroutines.launch
import java.io.File

/** Daftar tamu. [onAdd] dan [onCheckOut] null untuk pengawas yang hanya melihat. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun GuestListScreen(
    guests: List<GuestLogEntry>,
    onAdd: (() -> Unit)?,
    onCheckOut: ((GuestLogEntry) -> Unit)?,
    onBack: (() -> Unit)? = null
) {
    var selected by remember { mutableStateOf<GuestLogEntry?>(null) }
    val (inside, left) = guests.partition { it.status == GuestStatus.INSIDE }
    Page {
        item { ScreenTitle("Buku tamu", onBack = onBack) }
        if (onAdd != null) item { PrimaryFlatButton("Catat tamu masuk", onClick = onAdd, modifier = Modifier.testTag("add_guest")) }
        item { SectionHeader("Di dalam (${inside.size})") }
        if (inside.isEmpty()) item { Text("Tidak ada tamu", color = MaterialTheme.colorScheme.onSurfaceVariant) }
        itemsIndexed(inside, key = { i, g -> "${g.id}_$i" }) { _, g ->
            FlatCard(onClick = { selected = g }) {
                GuestSummary(g)
                if (onCheckOut != null) SecondaryFlatButton("Tamu keluar", onClick = { onCheckOut(g) }, modifier = Modifier.padding(top = 12.dp))
            }
        }
        if (left.isNotEmpty()) item { SectionHeader("Sudah keluar") }
        groupedItems(left, key = { it.id }, onClick = { selected = it }) { g -> Column(Modifier.weight(1f)) { GuestSummary(g) } }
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
            }
        }
    }
}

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
    onBack: () -> Unit
) {
    val scope = rememberCoroutineScope()
    var name by rememberSaveable { mutableStateOf("") }
    var purpose by rememberSaveable { mutableStateOf("") }
    var badge by rememberSaveable { mutableStateOf("") }
    var photo by rememberSaveable { mutableStateOf<String?>(null) }
    var photoError by remember { mutableStateOf<String?>(null) }
    Page {
        item { ScreenTitle("Tamu masuk", onBack = onBack) }
        item { FormField("Nama", name, { name = it }) }
        item { FormField("Instansi dan keperluan", purpose, { purpose = it }, maxLength = 240) }
        item { FormField("Nomor kartu tamu", badge, { badge = it }, maxLength = 30) }
        item {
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
            if (!ticket.photoPath.isNullOrBlank()) {
                LocalPhotoPreview(photoPath = ticket.photoPath, contentDescription = "Foto kejadian ${ticket.title}", height = 200.dp)
            }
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
    onSubmit: suspend (title: String, location: String, priority: IncidentPriority, description: String, photo: String?) -> Result<Unit>,
    onBack: () -> Unit
) {
    val scope = rememberCoroutineScope()
    var type by rememberSaveable { mutableStateOf(incidentTypes.first()) }
    var priority by rememberSaveable { mutableStateOf(IncidentPriority.HIGH) }
    var location by rememberSaveable { mutableStateOf("") }
    var description by rememberSaveable { mutableStateOf("") }
    var photo by rememberSaveable { mutableStateOf<String?>(null) }
    var photoError by remember { mutableStateOf<String?>(null) }
    val urgent = priority == IncidentPriority.SOS
    Page {
        item { ScreenTitle("Laporkan kejadian", onBack = onBack, color = SipantauThemeTokens.status.sosRed) }
        item { ChoiceList(incidentTypes.map { it to it }, type, { type = it }) }
        item { FormField("Lokasi", location, { location = it }) }
        item { FormField("Apa yang terjadi?", description, { description = it }, maxLength = 1000, minLines = 2) }
        item { SectionHeader("Seberapa mendesak?") }
        item { Choices(IncidentPriority.entries.map { it to it.label }, priority, { priority = it }) }
        item {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                PhotoField("Foto (boleh dilewati)", photo, "kejadian") { file ->
                    scope.launch {
                        val saved = onPhoto(type, file)
                        photo = saved
                        photoError = if (saved == null) "Foto gagal diproses. Ambil ulang." else null
                    }
                }
                photoError?.let { MessageBox(it) }
            }
        }
        item {
            SubmitButton(
                text = if (urgent) "Kirim darurat" else "Kirim laporan",
                enabled = location.trim().length >= 2 && (urgent || description.trim().length >= 2),
                uploadProgress = uploadProgress,
                containerColor = if (urgent) SipantauThemeTokens.status.sosRed else MaterialTheme.colorScheme.primary,
                onSubmit = { onSubmit(type, location, priority, description, photo) },
                onSuccess = onBack
            )
        }
        if (tickets.isNotEmpty()) {
            item { SectionHeader("Laporan saya") }
            itemsIndexed(tickets.take(20), key = { i, t -> "${t.id}_$i" }) { _, t -> IncidentCard(t.copy(reporterName = "")) }
        }
    }
}
