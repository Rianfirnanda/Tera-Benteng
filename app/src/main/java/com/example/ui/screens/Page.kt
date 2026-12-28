package com.example.ui.screens

import androidx.compose.foundation.shape.CircleShape
import androidx.compose.ui.text.style.TextOverflow
import com.example.data.ShiftScheduleItem
import com.example.ui.components.BpsLogo
import com.example.ui.components.TeraLogo
import com.example.ui.components.BrandName
import com.example.ui.components.fullBleed
import androidx.compose.foundation.layout.size
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.CleaningServices
import androidx.compose.material.icons.rounded.Security
import androidx.compose.material.icons.rounded.SupervisorAccount
import androidx.compose.material3.Icon
import com.example.data.Division
import com.example.data.UserProfile
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Surface
import androidx.compose.ui.Alignment
import com.example.ui.components.fortBackdrop
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.LocalContentColor
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import com.example.data.WorkTime
import com.example.ui.components.NotificationBell
import com.example.ui.theme.SipantauThemeTokens

/** Kerangka layar yang bisa digulir, jarak seragam di semua layar. */
@Composable
fun Page(content: LazyListScope.() -> Unit) {
    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 0.dp, bottom = 48.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
        content = content
    )
}

/**
 * Kepala Beranda: merek di bidang navy, dengan kartu pengguna yang menumpang di tepinya.
 * [content] berada di bawah nama, di kartu yang sama.
 */
@Composable
fun HomeHeader(
    user: UserProfile,
    unread: Int,
    onOpenNotifications: () -> Unit,
    shift: ShiftScheduleItem? = null,
    content: @Composable ColumnScope.() -> Unit
) {
    val brand = SipantauThemeTokens.status.brand
    Box(Modifier.fullBleed()) {
        Box(Modifier.matchParentSize().padding(bottom = 72.dp).background(brand).fortBackdrop())
        Column(Modifier.fillMaxWidth().padding(horizontal = 16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            CompositionLocalProvider(LocalContentColor provides Color.White) {
                Row(Modifier.padding(top = 8.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    BpsLogo(heightDp = 30)
                    TeraLogo(42.dp)
                    Column(Modifier.weight(1f)) {
                        BrandName(MaterialTheme.typography.headlineSmall)
                        Text("BPS Bengkulu Tengah", style = MaterialTheme.typography.labelSmall, color = Color.White.copy(alpha = 0.86f), maxLines = 1)
                    }
                    NotificationBell(unread, onOpenNotifications)
                }
                Text(WorkTime.longDate(), style = MaterialTheme.typography.bodyMedium)
            }
            Surface(
                Modifier.fillMaxWidth(), shape = RoundedCornerShape(16.dp), color = MaterialTheme.colorScheme.surface,
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant)
            ) {
                Column {
                    PersonRow(user, shift, Modifier.padding(16.dp))
                    content()
                }
            }
        }
    }
}

/** Nama, peran, dan nomor petugas, dengan shift hari ini di kanan. */
@Composable
fun PersonRow(user: UserProfile, shift: ShiftScheduleItem?, modifier: Modifier = Modifier) {
    val brand = SipantauThemeTokens.status.brand
    Row(modifier, verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
        Box(Modifier.size(52.dp).background(MaterialTheme.colorScheme.primaryContainer, CircleShape), contentAlignment = Alignment.Center) {
            val icon = when {
                user.isStaff -> Icons.Rounded.SupervisorAccount
                user.division == Division.SECURITY -> Icons.Rounded.Security
                else -> Icons.Rounded.CleaningServices
            }
            Icon(icon, contentDescription = null, tint = MaterialTheme.colorScheme.onPrimaryContainer, modifier = Modifier.size(28.dp))
        }
        Column(Modifier.weight(1f)) {
            Text(user.name.trim(), style = MaterialTheme.typography.titleLarge, maxLines = 2, overflow = TextOverflow.Ellipsis)
            Text(user.roleName, style = MaterialTheme.typography.bodySmall)
            if (user.nip.isNotBlank()) Text("ID ${user.nip}", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
        if (shift != null) Column(
            Modifier.background(brand, RoundedCornerShape(10.dp)).padding(horizontal = 10.dp, vertical = 8.dp),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Text(shift.shiftName, style = MaterialTheme.typography.labelMedium, color = Color.White)
            if (shift.timeRange != shift.shiftName) {
                Text(shift.timeRange.removeSuffix(" WIB").replace(" - ", "–"), style = MaterialTheme.typography.labelSmall, color = Color.White)
            }
        }
    }
}

/** Keterangan kecil dengan nilai besar di bawahnya, untuk [HomeHeader]. */
@Composable
fun HeaderFigure(label: String, value: String, modifier: Modifier = Modifier) {
    Column(modifier) {
        Text(label, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        Text(value, style = MaterialTheme.typography.headlineMedium)
    }
}
