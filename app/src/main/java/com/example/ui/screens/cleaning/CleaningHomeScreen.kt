package com.example.ui.screens.cleaning

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.Assignment
import androidx.compose.material.icons.automirrored.rounded.KeyboardArrowRight
import androidx.compose.material.icons.rounded.CameraAlt
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.ErrorOutline
import androidx.compose.material.icons.rounded.History
import androidx.compose.material.icons.rounded.LocationOn
import androidx.compose.material.icons.rounded.QrCodeScanner
import androidx.compose.material.icons.rounded.Schedule
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.example.data.AttendanceState
import com.example.data.CheckpointTask
import com.example.data.TaskStatus
import com.example.data.UserProfile
import com.example.ui.components.BrandMark
import com.example.ui.components.FlatCard
import com.example.ui.components.FlatProgressBar
import com.example.ui.components.SectionHeader
import com.example.ui.components.StatusChip
import com.example.ui.components.StatusTone
import com.example.ui.components.TaskStatusChip
import com.example.ui.theme.SipantauThemeTokens
import com.example.ui.theme.tabular

@Composable
fun CleaningHomeScreen(
    user: UserProfile,
    attendance: AttendanceState,
    tasks: List<CheckpointTask>,
    onOpenSmartCheckIn: () -> Unit,
    onNavigateToScanQr: () -> Unit,
    onNavigateToTasks: () -> Unit,
    onNavigateToHistory: () -> Unit,
    onOpenTaskChecklist: (CheckpointTask) -> Unit,
    modifier: Modifier = Modifier
) {
    val statusColors = SipantauThemeTokens.status
    val doneCount = tasks.count { it.status == TaskStatus.DONE }
    val totalCount = tasks.size
    val progress = if (totalCount > 0) doneCount.toFloat() / totalCount else 0f
    val lastCompletedTask = tasks
        .filter { !it.completedAt.isNullOrBlank() }
        .maxByOrNull { it.completedAt ?: "" }

    val initials = user.name
        .split(" ")
        .filter { it.isNotBlank() }
        .take(2)
        .joinToString("") { it.first().uppercase() }

    LazyColumn(
        modifier = modifier
            .fillMaxSize()
            .background(MaterialTheme.colorScheme.background),
        contentPadding = PaddingValues(horizontal = 16.dp, vertical = 12.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        // 1. Header "BPS Kabupaten Bengkulu Tengah" + judul "Beranda"
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                BrandMark(sizeDp = 36)
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = "BPS Kabupaten Bengkulu Tengah",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                    Text(
                        text = "Beranda",
                        style = MaterialTheme.typography.headlineMedium,
                        color = MaterialTheme.colorScheme.onSurface
                    )
                }
            }
        }

        // 2. Kartu status Check-in GPS berada di paling atas (ketuk untuk Smart Shift Check-in)
        item {
            val isOk = attendance.isCheckedIn && attendance.isInsideGeofence && attendance.isMockLocationClean
            val statusBg = when {
                isOk -> statusColors.successContainer
                !attendance.isMockLocationClean || !attendance.isInsideGeofence -> MaterialTheme.colorScheme.errorContainer
                else -> statusColors.warningContainer
            }
            val statusBorder = when {
                isOk -> statusColors.success.copy(alpha = 0.45f)
                !attendance.isMockLocationClean || !attendance.isInsideGeofence -> MaterialTheme.colorScheme.error.copy(alpha = 0.5f)
                else -> statusColors.warning.copy(alpha = 0.45f)
            }
            val statusFg = when {
                isOk -> statusColors.successText
                !attendance.isMockLocationClean || !attendance.isInsideGeofence -> statusColors.dangerText
                else -> statusColors.warningText
            }
            val statusIcon = when {
                isOk -> Icons.Rounded.CheckCircle
                !attendance.isMockLocationClean || !attendance.isInsideGeofence -> Icons.Rounded.ErrorOutline
                else -> Icons.Rounded.LocationOn
            }

            FlatCard(
                onClick = onOpenSmartCheckIn,
                containerColor = statusBg,
                borderColor = statusBorder,
                contentPadding = PaddingValues(horizontal = 12.dp, vertical = 10.dp),
                modifier = Modifier.testTag("cs_attendance_card")
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Icon(
                        imageVector = statusIcon,
                        contentDescription = null,
                        tint = statusFg,
                        modifier = Modifier.size(22.dp)
                    )
                    Column(modifier = Modifier.weight(1f)) {
                        val headline = if (attendance.isCheckedIn && attendance.checkInTime != null) {
                            "Check-in berhasil • ${attendance.checkInTime} • dalam area kantor (${attendance.gpsDistanceMeters} m)"
                        } else {
                            "Belum check-in • Ketuk untuk verifikasi GPS & swafoto"
                        }
                        Text(
                            text = headline,
                            style = MaterialTheme.typography.labelLarge.tabular(),
                            color = statusFg
                        )
                        Text(
                            text = if (attendance.isCheckedIn) {
                                "Anti Fake GPS aktif • Ketuk untuk detail atau check-out"
                            } else {
                                "Radius maksimal 50 m • Kamera langsung (tanpa galeri)"
                            },
                            style = MaterialTheme.typography.bodySmall,
                            color = statusFg.copy(alpha = 0.85f)
                        )
                    }
                    Icon(
                        imageVector = Icons.AutoMirrored.Rounded.KeyboardArrowRight,
                        contentDescription = "Buka Smart Shift Check-in",
                        tint = statusFg,
                        modifier = Modifier.size(20.dp)
                    )
                }
            }
        }

        // 3. Kartu profil ringkas (inisial, nama, jabatan, badge shift & jam kerja)
        item {
            FlatCard(contentPadding = PaddingValues(12.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    Box(
                        modifier = Modifier
                            .size(44.dp)
                            .clip(CircleShape)
                            .background(MaterialTheme.colorScheme.primaryContainer),
                        contentAlignment = Alignment.Center
                    ) {
                        Text(
                            text = initials,
                            style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.SemiBold),
                            color = MaterialTheme.colorScheme.primary
                        )
                    }
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = user.name,
                            style = MaterialTheme.typography.titleMedium,
                            color = MaterialTheme.colorScheme.onSurface,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                        Text(
                            text = "${user.roleLabel} • ${user.nip}",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                            maxLines = 1
                        )
                    }
                    Column(horizontalAlignment = Alignment.End) {
                        StatusChip(
                            label = user.shiftCode,
                            icon = Icons.Rounded.Schedule,
                            tone = StatusTone.PRIMARY
                        )
                        Spacer(modifier = Modifier.height(2.dp))
                        Text(
                            text = user.shiftTimeRange,
                            style = MaterialTheme.typography.labelSmall.tabular(),
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                }
            }
        }

        // 4. Baris 4 aksi cepat: "Scan QR" solid primary, "Tugas", "Foto", "Riwayat" outline
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                QuickActionButton(
                    label = "Scan QR",
                    icon = Icons.Rounded.QrCodeScanner,
                    isPrimarySolid = true,
                    onClick = onNavigateToScanQr,
                    modifier = Modifier
                        .weight(1f)
                        .testTag("cs_quick_scan_qr")
                )
                QuickActionButton(
                    label = "Tugas",
                    icon = Icons.AutoMirrored.Rounded.Assignment,
                    isPrimarySolid = false,
                    onClick = onNavigateToTasks,
                    modifier = Modifier
                        .weight(1f)
                        .testTag("cs_quick_tasks")
                )
                QuickActionButton(
                    label = "Foto",
                    icon = Icons.Rounded.CameraAlt,
                    isPrimarySolid = false,
                    onClick = {
                        val target = tasks.firstOrNull { it.status == TaskStatus.REJECTED }
                            ?: tasks.firstOrNull { it.status != TaskStatus.DONE }
                            ?: tasks.firstOrNull()
                        if (target != null) onOpenTaskChecklist(target)
                    },
                    modifier = Modifier
                        .weight(1f)
                        .testTag("cs_quick_photo")
                )
                QuickActionButton(
                    label = "Riwayat",
                    icon = Icons.Rounded.History,
                    isPrimarySolid = false,
                    onClick = onNavigateToHistory,
                    modifier = Modifier
                        .weight(1f)
                        .testTag("cs_quick_history")
                )
            }
        }

        // 5. Kartu "Progres hari ini" + aktivitas terakhir
        item {
            FlatCard(contentPadding = PaddingValues(12.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Text(
                        text = "Progres hari ini",
                        style = MaterialTheme.typography.titleMedium,
                        color = MaterialTheme.colorScheme.onSurface
                    )
                    Text(
                        text = "$doneCount dari $totalCount selesai",
                        style = MaterialTheme.typography.labelLarge.tabular(),
                        color = statusColors.successText
                    )
                }
                Spacer(modifier = Modifier.height(8.dp))
                FlatProgressBar(
                    progress = progress,
                    indicatorColor = statusColors.success
                )
                Spacer(modifier = Modifier.height(8.dp))
                Text(
                    text = if (lastCompletedTask != null) {
                        "Aktivitas terakhir: ${lastCompletedTask.title} • ${lastCompletedTask.completedAt}"
                    } else {
                        "Belum ada aktivitas selesai hari ini."
                    },
                    style = MaterialTheme.typography.bodySmall.tabular(),
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }
        }

        // 6. Daftar "Tugas hari ini" langsung terlihat tanpa scroll jauh
        item {
            SectionHeader(
                title = "Tugas hari ini",
                actionLabel = "Lihat semua",
                onActionClick = onNavigateToTasks
            )
        }

        item {
            FlatCard(contentPadding = PaddingValues(0.dp)) {
                tasks.forEachIndexed { index, task ->
                    val statusIcon = when (task.status) {
                        TaskStatus.DONE -> Icons.Rounded.CheckCircle
                        TaskStatus.IN_PROGRESS -> Icons.Rounded.Schedule
                        TaskStatus.REJECTED -> Icons.Rounded.ErrorOutline
                        TaskStatus.PENDING -> Icons.Rounded.Schedule
                    }
                    val iconTint = when (task.status) {
                        TaskStatus.DONE -> statusColors.success
                        TaskStatus.IN_PROGRESS -> MaterialTheme.colorScheme.primary
                        TaskStatus.REJECTED -> MaterialTheme.colorScheme.error
                        TaskStatus.PENDING -> MaterialTheme.colorScheme.onSurfaceVariant
                    }

                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clickable { onOpenTaskChecklist(task) }
                            .heightIn(min = 56.dp)
                            .padding(horizontal = 12.dp, vertical = 8.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Icon(
                            imageVector = statusIcon,
                            contentDescription = task.status.label,
                            tint = iconTint,
                            modifier = Modifier.size(20.dp)
                        )
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = task.title,
                                style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.SemiBold),
                                color = MaterialTheme.colorScheme.onSurface,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                            Text(
                                text = "${task.scheduleWindow} • ${task.qrCode} • ${task.frequency.label}",
                                style = MaterialTheme.typography.bodySmall.tabular(),
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                                maxLines = 1
                            )
                        }
                        TaskStatusChip(status = task.status)
                    }
                    if (index < tasks.lastIndex) {
                        HorizontalDivider(
                            thickness = 1.dp,
                            color = MaterialTheme.colorScheme.outline
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun QuickActionButton(
    label: String,
    icon: ImageVector,
    isPrimarySolid: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    val bgColor = if (isPrimarySolid) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.surface
    val fgColor = if (isPrimarySolid) MaterialTheme.colorScheme.onPrimary else MaterialTheme.colorScheme.onSurface
    val iconColor = if (isPrimarySolid) MaterialTheme.colorScheme.onPrimary else MaterialTheme.colorScheme.primary
    val border = if (isPrimarySolid) {
        BorderStroke(1.dp, MaterialTheme.colorScheme.primary)
    } else {
        BorderStroke(1.dp, MaterialTheme.colorScheme.outline)
    }

    Surface(
        onClick = onClick,
        modifier = modifier.heightIn(min = 68.dp),
        shape = RoundedCornerShape(8.dp),
        color = bgColor,
        border = border,
        tonalElevation = 0.dp,
        shadowElevation = 0.dp
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 4.dp, vertical = 10.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.Center
        ) {
            Icon(
                imageVector = icon,
                contentDescription = label,
                tint = iconColor,
                modifier = Modifier.size(22.dp)
            )
            Spacer(modifier = Modifier.height(4.dp))
            Text(
                text = label,
                style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.SemiBold),
                color = fgColor,
                textAlign = TextAlign.Center,
                maxLines = 1
            )
        }
    }
}
