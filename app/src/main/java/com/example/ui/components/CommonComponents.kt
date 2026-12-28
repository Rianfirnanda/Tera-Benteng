package com.example.ui.components

import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.material.icons.rounded.KeyboardArrowDown
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.role
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.material.icons.automirrored.rounded.KeyboardArrowRight
import androidx.compose.material.icons.rounded.Check
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.TextButton
import androidx.compose.foundation.border
import androidx.compose.material.icons.rounded.MoreHoriz
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.VerticalDivider
import androidx.compose.ui.unit.Dp
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.Badge
import androidx.compose.material3.BadgedBox
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.style.TextAlign
import kotlinx.coroutines.launch
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.ErrorOutline
import androidx.compose.material.icons.rounded.Notifications
import androidx.compose.material.icons.rounded.Schedule
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.example.R
import com.example.data.TaskStatus
import com.example.data.VerificationStatus
import com.example.ui.theme.SipantauThemeTokens

/** Kotak bergaris tepi untuk isi yang berdiri sendiri. Kotak berwarna tidak diberi garis. */
@Composable
fun FlatCard(
    modifier: Modifier = Modifier,
    containerColor: Color = MaterialTheme.colorScheme.surface,
    onClick: (() -> Unit)? = null,
    contentPadding: PaddingValues = PaddingValues(16.dp),
    content: @Composable ColumnScope.() -> Unit
) {
    val shape = MaterialTheme.shapes.large
    val lift = if (containerColor == MaterialTheme.colorScheme.surface) 2.dp else 0.dp
    val body: @Composable () -> Unit = { Column(Modifier.padding(contentPadding), content = content) }
    if (onClick != null) Surface(onClick, modifier.fillMaxWidth(), shape = shape, color = containerColor, shadowElevation = lift, content = body)
    else Surface(modifier.fillMaxWidth(), shape = shape, color = containerColor, shadowElevation = lift, content = body)
}

/** Satu baris daftar, rata dengan tepi halaman. [inset] dipakai di dalam kotak. */
@Composable
fun GroupRow(
    onClick: (() -> Unit)? = null,
    showDivider: Boolean,
    showChevron: Boolean = onClick != null,
    inset: Dp = 0.dp,
    content: @Composable RowScope.() -> Unit
) {
    Column(if (onClick != null) Modifier.clickable(onClick = onClick) else Modifier) {
        Row(
            Modifier.fillMaxWidth().heightIn(min = 64.dp).padding(horizontal = inset, vertical = 12.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            content()
            if (showChevron) {
                Icon(
                    Icons.AutoMirrored.Rounded.KeyboardArrowRight, contentDescription = null,
                    tint = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.size(22.dp)
                )
            }
        }
        if (showDivider) HorizontalDivider(Modifier.padding(horizontal = inset), color = MaterialTheme.colorScheme.outlineVariant)
    }
}

/** Daftar dalam satu panel, bergaris pemisah. Dipotong per 25 baris supaya daftar panjang tetap ringan digulir. */
fun <T> LazyListScope.groupedItems(
    list: List<T>,
    key: (T) -> Any,
    onClick: ((T) -> Unit)? = null,
    content: @Composable RowScope.(T) -> Unit
) {
    list.chunked(25).forEach { part ->
        item(key = "group_${key(part.first())}") {
            FlatCard(contentPadding = PaddingValues(0.dp)) {
                part.forEachIndexed { i, value ->
                    GroupRow(onClick = onClick?.let { { it(value) } }, showDivider = i < part.lastIndex, inset = 16.dp) { content(value) }
                }
            }
        }
    }
}

enum class StatusTone {
    SUCCESS,
    WARNING,
    DANGER,
    PRIMARY,
    NEUTRAL
}

/** Status: ikon dan teks, supaya tidak hanya dibedakan warna. */
@Composable
fun StatusChip(label: String, icon: ImageVector, tone: StatusTone, modifier: Modifier = Modifier) {
    val status = SipantauThemeTokens.status
    val color = when (tone) {
        StatusTone.SUCCESS -> status.successText
        StatusTone.WARNING -> status.warningText
        StatusTone.DANGER -> status.dangerText
        StatusTone.PRIMARY -> MaterialTheme.colorScheme.primary
        StatusTone.NEUTRAL -> MaterialTheme.colorScheme.onSurfaceVariant
    }
    Row(modifier.semantics(mergeDescendants = true) {}, verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
        Icon(icon, contentDescription = null, tint = color, modifier = Modifier.size(18.dp))
        Text(label, style = MaterialTheme.typography.labelMedium, color = color, maxLines = 1, overflow = TextOverflow.Ellipsis)
    }
}

/** Kotak tanda seperti di lembar kontrol: kosong, dikerjakan, selesai, atau perlu diulang. */
@Composable
fun TaskMark(status: TaskStatus, size: Dp = 32.dp, contentDescription: String? = status.label) {
    val colors = SipantauThemeTokens.status
    val scheme = MaterialTheme.colorScheme
    val (icon, tint, line) = when (status) {
        TaskStatus.DONE -> Triple(Icons.Rounded.Check, Color.White, colors.success)
        TaskStatus.IN_PROGRESS -> Triple(Icons.Rounded.MoreHoriz, scheme.primary, scheme.primary)
        TaskStatus.REJECTED -> Triple(Icons.Rounded.Refresh, colors.dangerText, colors.dangerText)
        TaskStatus.PENDING -> Triple(null, scheme.outline, scheme.outline)
    }
    val shape = RoundedCornerShape(size * 0.28f)
    Box(
        Modifier.size(size).clip(shape).background(if (status == TaskStatus.DONE) colors.success else scheme.surface).border(2.dp, line, shape)
            .semantics { if (contentDescription != null) this.contentDescription = contentDescription },
        contentAlignment = Alignment.Center
    ) {
        if (icon != null) Icon(icon, contentDescription = null, tint = tint, modifier = Modifier.size(size * 0.65f))
    }
}

/** Garis tiga warna logo BPS: biru, hijau, oranye. */
@Composable
fun BpsTricolorBar(modifier: Modifier = Modifier) {
    Row(modifier.fillMaxWidth().height(4.dp)) {
        Box(Modifier.weight(1f).fillMaxHeight().background(Color(0xFF0093DD)))
        Box(Modifier.weight(1f).fillMaxHeight().background(Color(0xFF68B92E)))
        Box(Modifier.weight(1f).fillMaxHeight().background(Color(0xFFEB891B)))
    }
}

@Composable
fun PrimaryFlatButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    leadingIcon: ImageVector? = null,
    containerColor: Color = MaterialTheme.colorScheme.primary,
    contentColor: Color = MaterialTheme.colorScheme.onPrimary
) {
    val scheme = MaterialTheme.colorScheme
    Surface(
        onClick = onClick, enabled = enabled, modifier = modifier.fillMaxWidth(), shape = MaterialTheme.shapes.medium,
        color = if (enabled) containerColor else scheme.surfaceVariant, contentColor = if (enabled) contentColor else scheme.onSurfaceVariant,
        shadowElevation = if (enabled) 3.dp else 0.dp
    ) {
        Row(
            Modifier.then(if (enabled) Modifier.background(sheen(containerColor)) else Modifier).heightIn(min = 54.dp).padding(horizontal = 10.dp, vertical = 8.dp)
                .semantics { role = Role.Button },
            verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.Center
        ) {
            if (leadingIcon != null) {
                Icon(leadingIcon, contentDescription = null, modifier = Modifier.size(24.dp))
                Spacer(Modifier.width(10.dp))
            }
            Text(text, style = MaterialTheme.typography.labelLarge, textAlign = TextAlign.Center)
        }
    }
}

/** Tombol kedua: garis tepi tanpa isi warna. */
@Composable
fun SecondaryFlatButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    leadingIcon: ImageVector? = null,
    contentColor: Color = MaterialTheme.colorScheme.primary
) {
    OutlinedButton(
        onClick = onClick,
        enabled = enabled,
        modifier = modifier.fillMaxWidth().heightIn(min = 52.dp),
        shape = MaterialTheme.shapes.medium,
        border = BorderStroke(1.dp, contentColor.copy(alpha = if (enabled) 0.55f else 0.2f)),
        colors = ButtonDefaults.outlinedButtonColors(containerColor = MaterialTheme.colorScheme.surface, contentColor = contentColor)
    ) {
        if (leadingIcon != null) {
            Icon(leadingIcon, contentDescription = null, modifier = Modifier.size(20.dp))
            Spacer(Modifier.width(8.dp))
        }
        Text(text, style = MaterialTheme.typography.labelLarge, textAlign = TextAlign.Center)
    }
}

@Composable
fun SectionHeader(
    title: String,
    modifier: Modifier = Modifier,
    actionLabel: String? = null,
    onActionClick: (() -> Unit)? = null
) {
    Row(modifier.fillMaxWidth().padding(top = 12.dp), verticalAlignment = Alignment.CenterVertically) {
        Text(title, Modifier.weight(1f).semantics { heading() }, style = MaterialTheme.typography.titleLarge)
        if (actionLabel != null && onActionClick != null) TextButton(onClick = onActionClick, contentPadding = PaddingValues(start = 12.dp)) { Text(actionLabel, style = MaterialTheme.typography.labelMedium) }
    }
}

@Composable
fun FlatProgressBar(
    progress: Float,
    modifier: Modifier = Modifier,
    trackColor: Color = SipantauThemeTokens.status.surface2,
    indicatorColor: Color = SipantauThemeTokens.status.success,
    height: Dp = 8.dp
) {
    val clamped = progress.coerceIn(0f, 1f)
    Box(
        modifier = modifier
            .fillMaxWidth()
            .height(height)
            .clip(CircleShape)
            .background(trackColor)
    ) {
        Box(
            modifier = Modifier
                .fillMaxWidth(clamped)
                .fillMaxHeight()
                .clip(CircleShape)
                .background(indicatorColor)
        )
    }
}

@Composable
fun BpsLogo(modifier: Modifier = Modifier, heightDp: Int = 32) {
    Image(
        painter = painterResource(id = R.drawable.logo_bps),
        contentDescription = "Logo Badan Pusat Statistik",
        contentScale = ContentScale.Fit,
        modifier = modifier.height(heightDp.dp)
    )
}

@Composable
fun VerificationStatusChip(status: VerificationStatus, modifier: Modifier = Modifier) {
    val (icon, tone) = when (status) {
        VerificationStatus.APPROVED -> Icons.Rounded.CheckCircle to StatusTone.SUCCESS
        VerificationStatus.PENDING -> Icons.Rounded.Schedule to StatusTone.WARNING
        VerificationStatus.REJECTED -> Icons.Rounded.ErrorOutline to StatusTone.DANGER
    }
    StatusChip(status.label, icon, tone, modifier)
}

@Composable
fun NotificationBell(count: Int, onClick: () -> Unit) {
    IconButton(onClick = onClick, modifier = Modifier.testTag("header_notifications_button")) {
        BadgedBox(badge = { if (count > 0) Badge { Text(if (count > 99) "99+" else "$count") } }) {
            Icon(
                Icons.Rounded.Notifications,
                contentDescription = if (count > 0) "Notifikasi, $count belum dibaca" else "Notifikasi"
            )
        }
    }
}

@Composable
fun EmptyText(text: String) {
    Text(
        text,
        style = MaterialTheme.typography.bodyLarge,
        color = MaterialTheme.colorScheme.onSurfaceVariant,
        textAlign = TextAlign.Center,
        modifier = Modifier.fillMaxWidth().padding(vertical = 40.dp, horizontal = 16.dp)
    )
}

/** Kotak pesan. [danger] untuk masalah yang harus diperbaiki pengguna. */
@Composable
fun MessageBox(text: String, danger: Boolean = true, onClick: (() -> Unit)? = null) {
    val status = SipantauThemeTokens.status
    val bg = if (danger) MaterialTheme.colorScheme.errorContainer else status.warningContainer
    val fg = if (danger) status.dangerText else status.warningText
    FlatCard(
        modifier = Modifier.semantics(mergeDescendants = true) {},
        containerColor = bg,
        onClick = onClick,
        contentPadding = PaddingValues(16.dp)
    ) {
        Row(horizontalArrangement = Arrangement.spacedBy(10.dp), verticalAlignment = Alignment.Top) {
            Icon(Icons.Rounded.ErrorOutline, contentDescription = null, tint = fg, modifier = Modifier.padding(top = 1.dp).size(20.dp))
            Text(text, style = MaterialTheme.typography.bodyMedium, color = fg)
        }
    }
}

/** Pilihan tunggal pendek, berjajar dalam satu kotak. */
@Composable
fun <T> Choices(options: List<Pair<T, String>>, selected: T, onSelect: (T) -> Unit, modifier: Modifier = Modifier) {
    val scheme = MaterialTheme.colorScheme
    val shape = MaterialTheme.shapes.medium
    Row(modifier.fillMaxWidth().clip(shape).border(1.dp, scheme.outline, shape).height(IntrinsicSize.Min)) {
        options.forEachIndexed { i, (value, label) ->
            val on = value == selected
            if (i > 0) VerticalDivider(color = scheme.outline)
            Surface(
                onClick = { onSelect(value) },
                color = if (on) scheme.primary else scheme.surface,
                contentColor = if (on) scheme.onPrimary else scheme.onSurface,
                modifier = Modifier.weight(1f).fillMaxHeight().semantics { this.selected = on }
            ) {
                Box(Modifier.heightIn(min = 48.dp).padding(horizontal = 8.dp, vertical = 8.dp), contentAlignment = Alignment.Center) {
                    Text(label, style = MaterialTheme.typography.labelMedium, textAlign = TextAlign.Center, maxLines = 2, overflow = TextOverflow.Ellipsis)
                }
            }
        }
    }
}

/** Pilihan tunggal yang lebih banyak atau labelnya panjang: daftar dengan tanda centang. */
@Composable
fun <T> ChoiceList(options: List<Pair<T, String>>, selected: T, onSelect: (T) -> Unit) {
    FlatCard(contentPadding = PaddingValues(0.dp)) {
        options.forEachIndexed { i, (value, label) ->
            val on = value == selected
            Box(Modifier.semantics { this.selected = on }) {
                GroupRow(onClick = { onSelect(value) }, showDivider = i < options.lastIndex, showChevron = false, inset = 16.dp) {
                    Text(label, Modifier.weight(1f), style = MaterialTheme.typography.bodyLarge)
                    if (on) Icon(Icons.Rounded.Check, contentDescription = null, tint = MaterialTheme.colorScheme.primary)
                }
            }
        }
    }
}

@Composable
fun FormField(
    label: String,
    value: String,
    onValueChange: (String) -> Unit,
    modifier: Modifier = Modifier,
    maxLength: Int = 100,
    minLines: Int = 1,
    keyboard: KeyboardType = KeyboardType.Text,
    transform: VisualTransformation = VisualTransformation.None,
    trailing: (@Composable () -> Unit)? = null
) {
    OutlinedTextField(
        value = value,
        onValueChange = { onValueChange(it.take(maxLength)) },
        label = { Text(label) },
        singleLine = minLines == 1,
        minLines = minLines,
        shape = MaterialTheme.shapes.medium,
        colors = OutlinedTextFieldDefaults.colors(
            focusedContainerColor = MaterialTheme.colorScheme.surface, unfocusedContainerColor = MaterialTheme.colorScheme.surface,
            unfocusedBorderColor = MaterialTheme.colorScheme.outline),
        keyboardOptions = KeyboardOptions(capitalization = if (keyboard == KeyboardType.Text) KeyboardCapitalization.Sentences else KeyboardCapitalization.None, keyboardType = keyboard),
        visualTransformation = transform,
        trailingIcon = trailing,
        modifier = modifier.fillMaxWidth()
    )
}

/** Tombol kirim dengan progres unggah dan pesan gagal di atasnya. */
@Composable
fun SubmitButton(
    text: String,
    enabled: Boolean,
    uploadProgress: Float?,
    onSubmit: suspend () -> Result<Unit>,
    onSuccess: () -> Unit,
    modifier: Modifier = Modifier,
    containerColor: Color = MaterialTheme.colorScheme.primary,
    contentColor: Color = if (containerColor == MaterialTheme.colorScheme.primary) MaterialTheme.colorScheme.onPrimary else Color.White,
    icon: ImageVector? = null
) {
    val scope = rememberCoroutineScope()
    var sending by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf<String?>(null) }
    Column(modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        error?.let { MessageBox(it) }
        if (sending && uploadProgress != null) FlatProgressBar(uploadProgress, indicatorColor = MaterialTheme.colorScheme.primary)
        PrimaryFlatButton(
            text = if (sending) "Mengirim..." else text,
            leadingIcon = if (sending) null else icon,
            enabled = enabled && !sending,
            containerColor = containerColor,
            contentColor = contentColor,
            modifier = Modifier.testTag("submit"),
            onClick = {
                scope.launch {
                    sending = true
                    error = null
                    onSubmit().onSuccess { onSuccess() }.onFailure { error = it.message ?: "Gagal mengirim. Coba lagi." }
                    sending = false
                }
            }
        )
    }
}

/** Kotak pilihan bertanda panah; daftarnya terbuka di bawah kotak. */
@Composable
fun <T> Picker(label: String, selected: T, options: List<Pair<T, String>>, onSelect: (T) -> Unit, modifier: Modifier = Modifier, icon: ImageVector? = null) {
    var open by remember { mutableStateOf(false) }
    val scheme = MaterialTheme.colorScheme
    Box(modifier) {
        Surface(
            onClick = { open = true }, shape = MaterialTheme.shapes.medium, color = scheme.surface, border = BorderStroke(1.dp, scheme.outline),
            modifier = Modifier.fillMaxWidth().semantics { role = Role.DropdownList }
        ) {
            Row(Modifier.heightIn(min = 52.dp).padding(start = 12.dp, end = 6.dp, top = 6.dp, bottom = 6.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                if (icon != null) Icon(icon, contentDescription = null, tint = scheme.primary, modifier = Modifier.size(20.dp))
                Column(Modifier.weight(1f)) {
                    if (label.isNotEmpty()) Text(label, maxLines = 1, style = MaterialTheme.typography.labelSmall, color = scheme.onSurfaceVariant)
                    Text(options.firstOrNull { it.first == selected }?.second.orEmpty(), style = MaterialTheme.typography.labelMedium, maxLines = 1, overflow = TextOverflow.Ellipsis)
                }
                Icon(Icons.Rounded.KeyboardArrowDown, contentDescription = null)
            }
        }
        DropdownMenu(open, onDismissRequest = { open = false }) {
            options.forEach { (value, text) -> DropdownMenuItem(text = { Text(text) }, onClick = { open = false; onSelect(value) }) }
        }
    }
}
