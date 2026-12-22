package com.example.ui.screens.security

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.gestures.waitForUpOrCancellation
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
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
import androidx.compose.material.icons.rounded.CalendarMonth
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.Groups
import androidx.compose.material.icons.rounded.QrCodeScanner
import androidx.compose.material.icons.rounded.RadioButtonUnchecked
import androidx.compose.material.icons.rounded.ReportProblem
import androidx.compose.material.icons.rounded.Schedule
import androidx.compose.material.icons.rounded.Shield
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.example.data.CheckpointTask
import com.example.data.TaskStatus
import com.example.data.UserProfile
import com.example.ui.components.BpsInstitutionalHeader
import com.example.ui.components.CardSectionBanner
import com.example.ui.components.FlatCard
import com.example.ui.components.FlatProgressBar
import com.example.ui.components.StatusChip
import com.example.ui.components.StatusTone
import com.example.ui.theme.SipantauThemeTokens
import com.example.ui.theme.tabular
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

@Composable
fun SecurityHomeScreen(
    user: UserProfile,
    patrols: List<CheckpointTask>,
    onNavigateToPatrol: () -> Unit,
    onNavigateToGuests: () -> Unit,
    onNavigateToSchedule: () -> Unit,
    onOpenSosReport: () -> Unit,
    unreadBroadcastCount: Int = 0,
    onOpenNotifications: () -> Unit = {},
    modifier: Modifier = Modifier
) {
    val statusColors = SipantauThemeTokens.status
    val donePatrols = patrols.count { it.status == TaskStatus.DONE }
    val remainingPatrols = patrols.count { it.status != TaskStatus.DONE }
    val totalPatrols = patrols.size
    val progress = if (totalPatrols > 0) donePatrols.toFloat() / totalPatrols else 0f
    val progressPct = if (totalPatrols > 0) (donePatrols * 100) / totalPatrols else 0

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
        // 1. Header Biru Institusional BPS (Hal. 2)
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
            // 2. Kartu Profil Security + Status Aktif + Tombol Cepat QR + Shift Hari Ini (Hal. 2)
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
                                text = "${user.roleLabel} • NIP ${user.nip}",
                                style = MaterialTheme.typography.bodySmall.tabular(),
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                                maxLines = 1
                            )
                            Spacer(modifier = Modifier.height(4.dp))
                            StatusChip(
                                label = user.statusLabel,
                                icon = Icons.Rounded.CheckCircle,
                                tone = StatusTone.SUCCESS
                            )
                        }
                        Surface(
                            onClick = onNavigateToPatrol,
                            shape = RoundedCornerShape(10.dp),
                            color = MaterialTheme.colorScheme.primary,
                            modifier = Modifier.size(46.dp)
                        ) {
                            Box(contentAlignment = Alignment.Center) {
                                Icon(
                                    imageVector = Icons.Rounded.QrCodeScanner,
                                    contentDescription = "Scan QR Patroli",
                                    tint = Color.White,
                                    modifier = Modifier.size(24.dp)
                                )
                            }
                        }
                    }

                    Spacer(modifier = Modifier.height(10.dp))
                    HorizontalDivider(thickness = 1.dp, color = MaterialTheme.colorScheme.outline)
                    Spacer(modifier = Modifier.height(8.dp))

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Column {
                            Text(
                                text = "Shift ${user.shiftCode}",
                                style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.SemiBold),
                                color = MaterialTheme.colorScheme.onSurface
                            )
                            Text(
                                text = user.shiftTimeRange,
                                style = MaterialTheme.typography.labelSmall.tabular(),
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                        StatusChip(
                            label = "Sedang Bertugas",
                            icon = Icons.Rounded.Shield,
                            tone = StatusTone.SUCCESS
                        )
                    }
                }
            }

            // 3. Baris 4 Aksi Cepat: Patroli QR, Log Pengunjung, Lapor Insiden, Jadwal Shift (Hal. 2)
            item {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    SecurityQuickActionButton(
                        label = "Patroli\nQR",
                        icon = Icons.Rounded.QrCodeScanner,
                        isPrimarySolid = true,
                        iconTintOverride = null,
                        onClick = onNavigateToPatrol,
                        modifier = Modifier
                            .weight(1f)
                            .testTag("sec_quick_patrol")
                    )
                    SecurityQuickActionButton(
                        label = "Log\nPengunjung",
                        icon = Icons.Rounded.Groups,
                        isPrimarySolid = false,
                        iconTintOverride = null,
                        onClick = onNavigateToGuests,
                        modifier = Modifier
                            .weight(1f)
                            .testTag("sec_quick_guests")
                    )
                    SecurityQuickActionButton(
                        label = "Lapor\nInsiden",
                        icon = Icons.Rounded.ReportProblem,
                        isPrimarySolid = false,
                        iconTintOverride = statusColors.sosRed,
                        onClick = onOpenSosReport,
                        modifier = Modifier
                            .weight(1f)
                            .testTag("sec_quick_incident")
                    )
                    SecurityQuickActionButton(
                        label = "Jadwal\nShift",
                        icon = Icons.Rounded.CalendarMonth,
                        isPrimarySolid = false,
                        iconTintOverride = null,
                        onClick = onNavigateToSchedule,
                        modifier = Modifier
                            .weight(1f)
                            .testTag("sec_quick_schedule")
                    )
                }
            }

            // 4. Kartu Progress Patroli Hari Ini + Daftar Titik QR (Hal. 2)
            item {
                FlatCard(contentPadding = PaddingValues(0.dp)) {
                    CardSectionBanner(
                        title = "Progress Patroli Hari Ini",
                        trailing = "$donePatrols / $totalPatrols Titik ($progressPct%)",
                        icon = Icons.Rounded.Shield
                    )
                    Column(modifier = Modifier.padding(horizontal = 12.dp, vertical = 10.dp)) {
                        FlatProgressBar(
                            progress = progress,
                            indicatorColor = statusColors.success
                        )
                    }
                    HorizontalDivider(thickness = 1.dp, color = MaterialTheme.colorScheme.outline)
                    if (patrols.isEmpty()) {
                        Text(
                            text = "Belum ada titik patroli terdaftar.",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                            modifier = Modifier.padding(16.dp)
                        )
                    } else {
                        patrols.forEachIndexed { index, point ->
                            val isDone = point.status == TaskStatus.DONE
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clickable { onNavigateToPatrol() }
                                    .heightIn(min = 58.dp)
                                    .padding(horizontal = 12.dp, vertical = 8.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(10.dp)
                            ) {
                                Icon(
                                    imageVector = if (isDone) Icons.Rounded.CheckCircle else Icons.Rounded.RadioButtonUnchecked,
                                    contentDescription = if (isDone) "Sudah dipindai" else "Belum dipindai",
                                    tint = if (isDone) statusColors.success else MaterialTheme.colorScheme.onSurfaceVariant,
                                    modifier = Modifier.size(22.dp)
                                )
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(
                                        text = "Titik: ${point.title}",
                                        style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.SemiBold),
                                        color = MaterialTheme.colorScheme.onSurface,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                    Text(
                                        text = "Kode QR: ${point.qrCode}",
                                        style = MaterialTheme.typography.labelSmall.tabular(),
                                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                                        maxLines = 1
                                    )
                                    Text(
                                        text = if (isDone) {
                                            "Waktu Scan: ${point.completedAt ?: "-"}"
                                        } else {
                                            "Status: Belum dipindai (urutan #${point.routeOrder})"
                                        },
                                        style = MaterialTheme.typography.labelSmall.tabular(),
                                        color = if (isDone) statusColors.successText else MaterialTheme.colorScheme.onSurfaceVariant,
                                        maxLines = 1
                                    )
                                }
                                if (isDone) {
                                    StatusChip("Selesai", Icons.Rounded.CheckCircle, StatusTone.SUCCESS)
                                } else {
                                    StatusChip("Belum", Icons.Rounded.Schedule, StatusTone.NEUTRAL)
                                }
                            }
                            if (index < patrols.lastIndex) {
                                HorizontalDivider(thickness = 1.dp, color = MaterialTheme.colorScheme.outline)
                            }
                        }
                    }
                }
            }
        }

        // 5. Area terpisah di bagian bawah: Tombol merah solid "Lapor insiden (SOS)" tekan & tahan 2 detik
        HorizontalDivider(thickness = 1.dp, color = MaterialTheme.colorScheme.outline)
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .background(MaterialTheme.colorScheme.surface)
                .padding(horizontal = 16.dp, vertical = 12.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            HoldToTriggerSosButton(
                onTriggered = onOpenSosReport,
                modifier = Modifier.testTag("sec_sos_hold_button")
            )
            Text(
                text = "Tekan dan tahan 2 detik untuk mengirim",
                style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                textAlign = TextAlign.Center
            )
        }
    }
}

@Composable
private fun HoldToTriggerSosButton(
    onTriggered: () -> Unit,
    modifier: Modifier = Modifier
) {
    val statusColors = SipantauThemeTokens.status
    val scope = rememberCoroutineScope()
    var rawProgress by remember { mutableFloatStateOf(0f) }
    var isHolding by remember { mutableStateOf(false) }

    val animatedProgress by animateFloatAsState(
        targetValue = rawProgress,
        animationSpec = tween(durationMillis = if (isHolding) 40 else 180),
        label = "sos_hold_progress"
    )

    val shape = RoundedCornerShape(8.dp)
    val baseRed = statusColors.sosRed
    val darkerRed = Color(0xFF912C27)

    Box(
        modifier = modifier
            .fillMaxWidth()
            .height(52.dp)
            .clip(shape)
            .background(baseRed)
            .pointerInput(Unit) {
                awaitEachGesture {
                    awaitFirstDown(requireUnconsumed = false)
                    isHolding = true
                    val startTime = System.currentTimeMillis()
                    val durationMs = 2000L

                    val tickerJob = scope.launch {
                        while (isHolding) {
                            val elapsed = System.currentTimeMillis() - startTime
                            val p = (elapsed.toFloat() / durationMs).coerceIn(0f, 1f)
                            rawProgress = p
                            if (p >= 1f) {
                                isHolding = false
                                rawProgress = 0f
                                onTriggered()
                                break
                            }
                            delay(25L)
                        }
                    }

                    waitForUpOrCancellation()
                    isHolding = false
                    tickerJob.cancel()
                    rawProgress = 0f
                }
            },
        contentAlignment = Alignment.Center
    ) {
        if (animatedProgress > 0f) {
            Box(
                modifier = Modifier
                    .align(Alignment.CenterStart)
                    .fillMaxWidth(animatedProgress)
                    .fillMaxHeight()
                    .background(darkerRed)
            )
        }

        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Icon(
                imageVector = Icons.Rounded.ReportProblem,
                contentDescription = null,
                tint = statusColors.onSosRed,
                modifier = Modifier.size(20.dp)
            )
            Text(
                text = if (isHolding) {
                    "Tahan terus… ${(animatedProgress * 100).toInt()}%"
                } else {
                    "Lapor insiden (SOS)"
                },
                style = MaterialTheme.typography.labelLarge.tabular(),
                color = statusColors.onSosRed
            )
        }
    }
}

@Composable
private fun SecurityQuickActionButton(
    label: String,
    icon: ImageVector,
    isPrimarySolid: Boolean,
    iconTintOverride: Color?,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    val bgColor = if (isPrimarySolid) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.surface
    val fgColor = if (isPrimarySolid) MaterialTheme.colorScheme.onPrimary else MaterialTheme.colorScheme.onSurface
    val iconColor = iconTintOverride ?: if (isPrimarySolid) MaterialTheme.colorScheme.onPrimary else MaterialTheme.colorScheme.primary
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
