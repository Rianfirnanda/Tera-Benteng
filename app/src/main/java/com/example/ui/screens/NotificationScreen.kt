package com.example.ui.screens

import com.example.push.SosAlarm
import com.example.push.Sos
import androidx.compose.ui.platform.LocalContext
import android.net.Uri
import android.content.Intent
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp
import androidx.compose.material.icons.automirrored.rounded.Assignment
import androidx.compose.material.icons.rounded.Warning
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.rememberScrollState
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.KeyboardArrowRight
import androidx.compose.material.icons.rounded.CalendarMonth
import androidx.compose.material.icons.rounded.Campaign
import androidx.compose.material.icons.rounded.Check
import androidx.compose.material.icons.rounded.NotificationsActive
import androidx.compose.material.icons.rounded.PriorityHigh
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import com.example.data.Notice
import com.example.data.NoticeKind
import com.example.data.WorkTime
import com.example.ui.components.EmptyText
import com.example.ui.components.FlatCard
import com.example.ui.components.IconTile
import com.example.ui.components.ScreenTitle
import com.example.ui.components.SecondaryFlatButton
import com.example.ui.components.StatusPill
import com.example.ui.components.StatusTone
import com.example.ui.components.WaveFooter
import com.example.ui.theme.SipantauThemeTokens

@Composable
fun NotificationScreen(
    notices: List<Notice>,
    enabled: Boolean,
    onEnable: () -> Unit,
    onBack: () -> Unit,
    onOpen: ((Notice) -> Unit)? = null,
    canTestSos: Boolean = false
) {
    val context = LocalContext.current
    var tab by rememberSaveable { mutableStateOf<String?>(null) }
    val tabs = listOf<String?>(null) + if (onOpen == null) listOf("Peringatan", "Sistem") else listOf("Penugasan", "Verifikasi", "Sistem")
    val shown = notices.filter { tab == null || it.kind.tab == tab }
    val status = SipantauThemeTokens.status
    Box(Modifier.fillMaxSize()) {
        WaveFooter(Modifier.align(Alignment.BottomCenter).height(110.dp))
        Page {
            item { ScreenTitle("Notifikasi", onBack, icon = Icons.Rounded.NotificationsActive, subtitle = "Informasi, penugasan, dan status pekerjaan") }
            if (!enabled) item { SecondaryFlatButton("Nyalakan notifikasi", onClick = onEnable, modifier = Modifier.testTag("enable_notifications_button")) }
            if (canTestSos && enabled) item {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    if (!SosAlarm.canFillScreen(context)) SecondaryFlatButton("Izinkan alarm SOS di layar terkunci", onClick = {
                        runCatching { context.startActivity(Intent("android.settings.MANAGE_APP_USE_FULL_SCREEN_INTENT", Uri.fromParts("package", context.packageName, null))) }
                    })
                    SecondaryFlatButton("Tes alarm SOS", onClick = {
                        SosAlarm.ring(context.applicationContext, Sos(Sos.TEST, "Ini hanya percobaan", "HP ini", "", System.currentTimeMillis()))
                    }, modifier = Modifier.testTag("test_sos"))
                }
            }
            item {
                Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    tabs.forEach { t ->
                        val on = t == tab
                        Surface(
                            onClick = { tab = t }, shape = MaterialTheme.shapes.medium, shadowElevation = 2.dp,
                            color = if (on) Color(0xFF1D63B8) else MaterialTheme.colorScheme.surface,
                            contentColor = if (on) Color.White else MaterialTheme.colorScheme.onSurface,
                            modifier = Modifier.semantics { selected = on }
                        ) {
                            Box(Modifier.heightIn(min = 48.dp).padding(horizontal = 10.dp), contentAlignment = Alignment.Center) {
                                Text("${t ?: "Semua"} (${notices.count { t == null || it.kind.tab == t }})", style = MaterialTheme.typography.labelSmall.copy(fontSize = 12.sp))
                            }
                        }
                    }
                }
            }
            if (shown.isEmpty()) item { EmptyText("Belum ada notifikasi") }
            itemsIndexed(shown, key = { i, n -> "${n.id}_$i" }) { _, n ->
                val open = onOpen?.takeIf { n.target != null || n.kind == NoticeKind.SHIFT }
                FlatCard(onClick = open?.let { { it(n) } }, contentPadding = PaddingValues(12.dp)) {
                    Row(horizontalArrangement = Arrangement.spacedBy(12.dp), verticalAlignment = Alignment.CenterVertically) {
                        val (icon, color) = when (n.kind) {
                            NoticeKind.APPROVED -> Icons.Rounded.Check to status.success
                            NoticeKind.REDO -> Icons.Rounded.PriorityHigh to Color(0xFFD9730D)
                            NoticeKind.ALERT -> Icons.Rounded.Warning to status.sosRed
                            NoticeKind.NEW_TASK -> Icons.AutoMirrored.Rounded.Assignment to Color(0xFF1D63B8)
                            NoticeKind.SHIFT -> Icons.Rounded.CalendarMonth to Color(0xFF1D63B8)
                            NoticeKind.ANNOUNCEMENT -> Icons.Rounded.Campaign to Color(0xFF7C3AED)
                        }
                        IconTile(icon, color, 52.dp)
                        Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Text(n.title, Modifier.weight(1f), style = MaterialTheme.typography.titleMedium)
                                Text(if (n.kind == NoticeKind.SHIFT) "Hari ini" else WorkTime.relative(n.millis), style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Normal))
                            }
                            Text(n.body, style = MaterialTheme.typography.bodyMedium)
                            if (n.urgent) StatusPill("Penting", StatusTone.DANGER)
                        }
                        if (open != null) Icon(Icons.AutoMirrored.Rounded.KeyboardArrowRight, contentDescription = null)
                    }
                }
            }
        }
    }
}
