package com.example.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.CleaningServices
import androidx.compose.material.icons.rounded.Security
import androidx.compose.material.icons.rounded.SupervisorAccount
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.example.data.Division
import com.example.data.ShiftScheduleItem
import com.example.data.UserProfile
import com.example.ui.components.BrandBar
import com.example.ui.components.LocalChrome
import com.example.ui.components.PhotoThumb
import com.example.ui.components.fortBackdrop
import com.example.ui.components.fullBleed
import com.example.ui.components.headerBrush
import com.example.ui.components.sheen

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

/** Kepala Beranda: merek dan BPS di bidang navy, lalu kartu pengguna yang menumpang di tepinya. */
@Composable
fun HomeHeader(user: UserProfile, shift: ShiftScheduleItem? = null, onShift: (() -> Unit)? = null, content: @Composable ColumnScope.() -> Unit = {}) {
    Box(Modifier.fullBleed()) {
        Box(Modifier.matchParentSize().padding(bottom = 44.dp).background(headerBrush()).fortBackdrop())
        Column {
            BrandBar(home = true)
            Surface(
                Modifier.fillMaxWidth().padding(horizontal = 16.dp).padding(top = 4.dp, bottom = 4.dp),
                shape = RoundedCornerShape(16.dp), color = MaterialTheme.colorScheme.surface, shadowElevation = 3.dp
            ) {
                Column {
                    PersonRow(user, shift, Modifier.padding(14.dp), onShift)
                    content()
                }
            }
        }
    }
}

private val UserProfile.icon
    get() = when {
        isStaff -> Icons.Rounded.SupervisorAccount
        division == Division.SECURITY -> Icons.Rounded.Security
        else -> Icons.Rounded.CleaningServices
    }

/** Foto pengguna diambil dari swafoto absen terbaru; sebelum pernah absen berupa ikon unit. */
@Composable
fun UserPhoto(user: UserProfile, modifier: Modifier = Modifier, shape: Shape = CircleShape) =
    PhotoThumb(LocalChrome.current.avatar, user.icon, modifier, shape, iconSize = 32.dp)

/** Foto, nama, peran, dan nomor petugas, dengan shift hari ini di kanan. */
@Composable
fun PersonRow(user: UserProfile, shift: ShiftScheduleItem?, modifier: Modifier = Modifier, onShift: (() -> Unit)? = null) {
    Row(modifier, verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
        UserPhoto(user, Modifier.size(64.dp))
        Column(Modifier.weight(1f)) {
            Text(user.name.trim(), style = MaterialTheme.typography.titleLarge, maxLines = 2, overflow = TextOverflow.Ellipsis)
            Text(if (user.isStaff) user.roleName else user.division.label, style = MaterialTheme.typography.bodySmall)
            if (user.nip.isNotBlank()) Text("ID : ${user.nip}", style = MaterialTheme.typography.bodySmall)
        }
        if (shift != null) ShiftBadge(shift, onShift)
    }
}

/** Nama shift di bidang biru, jamnya di bidang putih. */
@Composable
fun ShiftBadge(shift: ShiftScheduleItem, onClick: (() -> Unit)? = null, modifier: Modifier = Modifier) {
    Surface(
        modifier.then(if (onClick != null) Modifier.clip(RoundedCornerShape(10.dp)).clickable(onClick = onClick) else Modifier),
        shape = RoundedCornerShape(10.dp), color = MaterialTheme.colorScheme.surface, border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant), shadowElevation = 1.dp
    ) {
        Column(Modifier.width(IntrinsicSize.Max), horizontalAlignment = Alignment.CenterHorizontally) {
            Text(
                shift.shiftName, Modifier.fillMaxWidth().background(sheen(Color(0xFF1D56A8))).padding(horizontal = 12.dp, vertical = 5.dp),
                style = MaterialTheme.typography.labelMedium, color = Color.White, textAlign = TextAlign.Center
            )
            if (shift.timeRange != shift.shiftName) Text(
                shift.timeRange.removeSuffix(" WIB").replace(" - ", " – "), Modifier.padding(horizontal = 10.dp, vertical = 5.dp), style = MaterialTheme.typography.labelSmall
            )
        }
    }
}

/** Tombol cepat berjajar empat. [filled] untuk tindakan utama. */
@Composable
fun RowScope.QuickAction(label: String, icon: ImageVector, onClick: () -> Unit, modifier: Modifier = Modifier, filled: Boolean = false, tint: Color = MaterialTheme.colorScheme.onPrimaryContainer) {
    val scheme = MaterialTheme.colorScheme
    Surface(
        onClick, modifier.weight(1f).fillMaxHeight(), shape = MaterialTheme.shapes.medium, color = scheme.surface,
        contentColor = if (filled) Color.White else scheme.onSurface, shadowElevation = 2.dp
    ) {
        Column(
            Modifier.then(if (filled) Modifier.background(sheen(Color(0xFF1D56A8))) else Modifier).padding(horizontal = 4.dp, vertical = 12.dp),
            horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            Icon(icon, contentDescription = null, tint = if (filled) Color.White else tint, modifier = Modifier.size(32.dp))
            Text(label, style = MaterialTheme.typography.labelSmall, textAlign = TextAlign.Center)
        }
    }
}

/** Keterangan kecil dengan nilai besar di bawahnya, untuk kartu Beranda pengawas. */
@Composable
fun HeaderFigure(label: String, value: String, modifier: Modifier = Modifier) {
    Column(modifier) {
        Text(label, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        Text(value, style = MaterialTheme.typography.headlineMedium)
    }
}
