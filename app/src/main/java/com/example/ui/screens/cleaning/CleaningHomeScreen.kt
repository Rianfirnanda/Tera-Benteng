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
import androidx.compose.material.icons.rounded.CleaningServices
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
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.example.data.AttendanceState
import com.example.data.CheckpointTask
import com.example.data.OfficeConfig
import com.example.data.TaskStatus
import com.example.data.UserProfile
import com.example.ui.components.BpsInstitutionalHeader
import com.example.ui.components.CardSectionBanner
import com.example.ui.components.FlatCard
import com.example.ui.components.FlatProgressBar
import com.example.ui.components.MetricCell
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
    unreadBroadcastCount: Int = 0,
    onOpenNotifications: () -> Unit = {},
    modifier: Modifier = Modifier
) {
    val statusColors = SipantauThemeTokens.status
    val doneCount = tasks.count { it.status == TaskStatus.DONE }
    val inProgressCount = tasks.count { it.status == TaskStatus.IN_PROGRESS }
    val pendingCount = tasks.count { it.status == TaskStatus.PENDING || it.status == TaskStatus.REJECTED }
    val totalCount = tasks.size
    val progress = if (totalCount > 0) doneCount.toFloat() / totalCount else 0f

    val initials = user.name
        .split(" ")
        .filter { it.isNotBlank() }
        .take(2)
        .joinToString("") { it.first().uppercase() }

    Column(
        modifier = modifier
            .fillMaxSize()
            .background(MaterialTheme.colorScheme.background)
    ) {
        // 1. Header Biru Institusional BPS (Hal. 1)
        BpsInstitutionalHeader(
            badgeCount = unreadBroadcastCount,
            onNotificationsClick = onOpenNotifications
        )

        LazyColumn(
            modifier = Modifier
                .weight(1f)
                .fillMaxWidth(),
            contentPadding = PaddingValues(horizontal = 16.dp, vertical = 12.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            // 2. Kartu Profil Petugas + Badge Shift (Hal. 1)
            item {
                FlatCard(contentPadding = PaddingValues(12.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        Box(
                            modifier = Modifier
                                .size(48.dp)
                                .clip(CircleShape)
                                .background(MaterialTheme.colorScheme.primaryContainer),
                            contentAlignment = Alignment.Center
                        ) {
                            Text(
                                text = initials,
                                style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                                color = MaterialTheme.colorScheme.primary
                            )
                        }
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = user.name,
                                style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                                color = MaterialTheme.colorScheme.onSurface,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                            Text(
                                text = user.roleLabel,
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                                maxLines = 1
                            )
                            Text(
                                text = "NIP: ${user.nip}",
                                style = MaterialTheme.typography.labelSmall.tabular(),
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                                maxLines = 1
                            )
                        }
                        Column(horizontalAlignment = Alignment.End) {
                            StatusChip(
                                label = "Shift ${user.shiftCode}",
                                icon = Icons.Rounded.Schedule,
                                tone = StatusTone.PRIMARY
                            )
                            Spacer(modifier = Modifier.height(3.dp))
                            Text(
                                text = user.shiftTimeRange,
                                style = MaterialTheme.typography.labelSmall.tabular(),
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                    }
                }
            }

            // 3. Banner Hijau Absensi Hari Ini / Check-in Berhasil (Hal. 1)
            item {
                val isOk = attendance.isCheckedIn && attendance.isInsideGeofence && attendance.isMockLocationClean
                val bannerBg = when {
                    isOk -> statusColors.success
                    !attendance.isMockLocationClean || !attendance.isInsideGeofence -> MaterialTheme.colorScheme.error
                    else -> statusColors.warning
                }

                FlatCard(
                    onClick = onOpenSmartCheckIn,
                    containerColor = bannerBg,
                    borderColor = bannerBg,
                    contentPadding = PaddingValues(horizontal = 14.dp, vertical = 12.dp),
                    modifier = Modifier.testTag("cs_attendance_card")
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        Box(
                            modifier = Modifier
                                .size(38.dp)
                                .clip(CircleShape)
                                .background(Color.White.copy(alpha = 0.2f)),
                            contentAlignment = Alignment.Center
                        ) {
                            Icon(
                                imageVector = if (isOk) Icons.Rounded.CheckCircle else Icons.Rounded.LocationOn,
                                contentDescription = null,
                                tint = Color.White,
                                modifier = Modifier.size(22.dp)
                            )
                        }
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = "Absensi Hari Ini",
                                style = MaterialTheme.typography.labelSmall,
                                color = Color.White.copy(alpha = 0.9f)
                            )
                            Text(
                                text = if (attendance.isCheckedIn) "Check-in Berhasil" else "Belum Check-in",
                                style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                                color = Color.White
                            )
                            Text(
                                text = if (attendance.isCheckedIn && attendance.checkInTime != null) {
                                    "${attendance.dateLabel} • ${attendance.checkInTime}"
                                } else {
                                    "Ketuk untuk verifikasi GPS ≤ ${OfficeConfig.activeRadiusMeters.toInt()} m"
                                },
                                style = MaterialTheme.typography.labelSmall.tabular(),
                                color = Color.White.copy(alpha = 0.9f)
                            )
                        }
                        Column(horizontalAlignment = Alignment.End) {
                            Icon(
                                imageVector = Icons.Rounded.LocationOn,
                                contentDescription = null,
                                tint = Color.White,
                                modifier = Modifier.size(18.dp)
                            )
                            Text(
                                text = if (attendance.isCheckedIn) "Dalam Area Kantor" else "Smart Check-in",
                                style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.SemiBold),
                                color = Color.White,
                                textAlign = TextAlign.End
                            )
                            if (attendance.isCheckedIn) {
                                Text(
                                    text = "(± ${attendance.gpsDistanceMeters} m)",
                                    style = MaterialTheme.typography.labelSmall.tabular(),
                                    color = Color.White.copy(alpha = 0.9f)
                                )
                            }
                        }
                        Icon(
                            imageVector = Icons.AutoMirrored.Rounded.KeyboardArrowRight,
                            contentDescription = "Buka Smart Shift Check-in",
                            tint = Color.White,
                            modifier = Modifier.size(20.dp)
                        )
                    }
                }
            }

            // 4. Grid 4 Tombol Aksi Cepat (Hal. 1)
            item {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    QuickActionButton(
                        label = "Scan QR\nRuangan",
                        icon = Icons.Rounded.QrCodeScanner,
                        isPrimarySolid = true,
                        onClick = onNavigateToScanQr,
                        modifier = Modifier
                            .weight(1f)
                            .testTag("cs_quick_scan_qr")
                    )
                    QuickActionButton(
                        label = "Daftar\nTugas",
                        icon = Icons.AutoMirrored.Rounded.Assignment,
                        isPrimarySolid = false,
                        onClick = onNavigateToTasks,
                        modifier = Modifier
                            .weight(1f)
                            .testTag("cs_quick_tasks")
                    )
                    QuickActionButton(
                        label = "Foto\nBukti",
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
                        label = "Riwayat\nPekerjaan",
                        icon = Icons.Rounded.History,
                        isPrimarySolid = false,
                        onClick = onNavigateToHistory,
                        modifier = Modifier
                            .weight(1f)
                            .testTag("cs_quick_history")
                    )
                }
            }

            // 5. Kartu Progress Pekerjaan Hari Ini + 4 Kotak Angka (Hal. 1)
            item {
                FlatCard(contentPadding = PaddingValues(0.dp)) {
                    CardSectionBanner(
                        title = "Progress Pekerjaan Hari Ini",
                        trailing = "$doneCount / $totalCount Selesai",
                        icon = Icons.Rounded.CleaningServices
                    )
                    Column(
                        modifier = Modifier.padding(12.dp),
                        verticalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        FlatProgressBar(
                            progress = progress,
                            indicatorColor = statusColors.success
                        )
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            MetricCell(
                                value = doneCount.toString(),
                                label = "Selesai",
                                valueColor = statusColors.successText,
                                icon = Icons.Rounded.CheckCircle,
                                modifier = Modifier.weight(1f)
                            )
                            MetricCell(
                                value = inProgressCount.toString(),
                                label = "Proses",
                                valueColor = statusColors.warningText,
                                icon = Icons.Rounded.Schedule,
                                modifier = Modifier.weight(1f)
                            )
                            MetricCell(
                                value = pendingCount.toString(),
                                label = "Tertunda",
                                valueColor = statusColors.dangerText,
                                icon = Icons.Rounded.ErrorOutline,
                                modifier = Modifier.weight(1f)
                            )
                            MetricCell(
                                value = totalCount.toString(),
                                label = "Total",
                                valueColor = MaterialTheme.colorScheme.primary,
                                modifier = Modifier.weight(1f)
                            )
                        }
                    }
                }
            }

            // 6. Kartu Daftar Tugas Hari Ini (Hal. 1)
            item {
                FlatCard(contentPadding = PaddingValues(0.dp)) {
                    CardSectionBanner(
                        title = "Daftar Tugas Hari Ini",
                        trailing = "Lihat Semua >",
                        icon = Icons.AutoMirrored.Rounded.Assignment,
                        onTrailingClick = onNavigateToTasks
                    )
                    if (tasks.isEmpty()) {
                        Text(
                            text = "Belum ada daftar tugas untuk hari ini.",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                            modifier = Modifier.padding(16.dp)
                        )
                    } else {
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
                                        text = "${task.scheduleWindow} • ${task.qrCode}",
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
        modifier = modifier.heightIn(min = 76.dp),
        shape = RoundedCornerShape(10.dp),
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
            Spacer(modifier = Modifier.height(5.dp))
            Text(
                text = label,
                style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.SemiBold),
                color = fgColor,
                textAlign = TextAlign.Center,
                maxLines = 2
            )
        }
    }
}
