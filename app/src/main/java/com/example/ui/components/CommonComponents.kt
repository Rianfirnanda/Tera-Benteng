package com.example.ui.components

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.material.icons.automirrored.rounded.KeyboardArrowLeft
import androidx.compose.material.icons.automirrored.rounded.KeyboardArrowRight
import androidx.compose.material.icons.rounded.Check
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.TextButton
import androidx.compose.material3.TextField
import androidx.compose.material3.TextFieldDefaults
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.Badge
import androidx.compose.material3.BadgedBox
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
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

/** Kartu putih di atas latar abu-abu, tanpa garis tepi. [borderColor] hanya untuk menandai sesuatu yang penting. */
@Composable
fun FlatCard(
    modifier: Modifier = Modifier,
    containerColor: Color = MaterialTheme.colorScheme.surface,
    borderColor: Color? = null,
    onClick: (() -> Unit)? = null,
    contentPadding: PaddingValues = PaddingValues(16.dp),
    content: @Composable ColumnScope.() -> Unit
) {
    val shape = MaterialTheme.shapes.medium
    val border = borderColor?.let { BorderStroke(1.5.dp, it) }
    val body: @Composable () -> Unit = { Column(Modifier.padding(contentPadding), content = content) }
    if (onClick != null) Surface(onClick, modifier.fillMaxWidth(), shape = shape, color = containerColor, border = border, content = body)
    else Surface(modifier.fillMaxWidth(), shape = shape, color = containerColor, border = border, content = body)
}

/** Satu baris dalam kelompok; garis pemisah menjorok seperti daftar pengaturan di HP. */
@Composable
fun GroupRow(
    onClick: (() -> Unit)? = null,
    showDivider: Boolean,
    showChevron: Boolean = onClick != null,
    content: @Composable RowScope.() -> Unit
) {
    Column(if (onClick != null) Modifier.clickable(onClick = onClick) else Modifier) {
        Row(
            Modifier.fillMaxWidth().heightIn(min = 56.dp).padding(start = 16.dp, end = if (showChevron) 10.dp else 16.dp, top = 10.dp, bottom = 10.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            content()
            if (showChevron) {
                Icon(
                    Icons.AutoMirrored.Rounded.KeyboardArrowRight, contentDescription = null,
                    tint = MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.6f), modifier = Modifier.size(20.dp)
                )
            }
        }
        if (showDivider) HorizontalDivider(Modifier.padding(start = 16.dp), thickness = 0.5.dp, color = MaterialTheme.colorScheme.outline)
    }
}

/** Daftar dalam satu kartu. Dipotong per 25 baris supaya daftar panjang tetap ringan digulir. */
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
                    GroupRow(onClick = onClick?.let { { it(value) } }, showDivider = i < part.lastIndex) { content(value) }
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

/**
 * Capsule chip always pairing an icon and text label so status is never conveyed by color alone.
 */
@Composable
fun StatusChip(
    label: String,
    icon: ImageVector,
    tone: StatusTone,
    modifier: Modifier = Modifier
) {
    val status = SipantauThemeTokens.status
    val scheme = MaterialTheme.colorScheme
    val (bg, fg) = when (tone) {
        StatusTone.SUCCESS -> status.successContainer to status.successText
        StatusTone.WARNING -> status.warningContainer to status.warningText
        StatusTone.DANGER -> scheme.errorContainer to status.dangerText
        StatusTone.PRIMARY -> scheme.primaryContainer to scheme.primary
        StatusTone.NEUTRAL -> status.surface2 to scheme.onSurfaceVariant
    }

    Row(
        modifier = modifier
            .clip(CircleShape)
            .background(bg)
            .padding(horizontal = 10.dp, vertical = 4.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(4.dp)
    ) {
        Icon(
            imageVector = icon,
            contentDescription = null,
            tint = fg,
            modifier = Modifier.size(14.dp)
        )
        Text(
            text = label,
            style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.SemiBold),
            color = fg,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis
        )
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
    Button(
        onClick = onClick,
        enabled = enabled,
        modifier = modifier
            .fillMaxWidth()
            .heightIn(min = 52.dp),
        shape = RoundedCornerShape(14.dp),
        colors = ButtonDefaults.buttonColors(
            containerColor = containerColor,
            contentColor = contentColor
        ),
        elevation = ButtonDefaults.buttonElevation(
            defaultElevation = 0.dp,
            pressedElevation = 0.dp,
            disabledElevation = 0.dp
        )
    ) {
        if (leadingIcon != null) {
            Icon(
                imageVector = leadingIcon,
                contentDescription = null,
                modifier = Modifier.size(18.dp)
            )
            Spacer(modifier = Modifier.width(8.dp))
        }
        Text(text = text, style = MaterialTheme.typography.labelLarge)
    }
}

/** Tombol kedua: warna lembut tanpa garis tepi. */
@Composable
fun SecondaryFlatButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    leadingIcon: ImageVector? = null,
    contentColor: Color = MaterialTheme.colorScheme.primary
) {
    PrimaryFlatButton(
        text = text, onClick = onClick, modifier = modifier, enabled = enabled, leadingIcon = leadingIcon,
        containerColor = contentColor.copy(alpha = 0.12f).compositeOver(MaterialTheme.colorScheme.surface),
        contentColor = contentColor
    )
}

@Composable
fun SectionHeader(
    title: String,
    modifier: Modifier = Modifier,
    actionLabel: String? = null,
    onActionClick: (() -> Unit)? = null
) {
    Row(modifier.fillMaxWidth().padding(start = 4.dp, top = 8.dp), verticalAlignment = Alignment.CenterVertically) {
        Text(title, Modifier.weight(1f), style = MaterialTheme.typography.titleLarge)
        if (actionLabel != null && onActionClick != null) TextButton(onClick = onActionClick) { Text(actionLabel, style = MaterialTheme.typography.bodyLarge) }
    }
}

@Composable
fun FlatProgressBar(
    progress: Float,
    modifier: Modifier = Modifier,
    trackColor: Color = SipantauThemeTokens.status.surface2,
    indicatorColor: Color = SipantauThemeTokens.status.success
) {
    val clamped = progress.coerceIn(0f, 1f)
    Box(
        modifier = modifier
            .fillMaxWidth()
            .height(6.dp)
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
fun TaskStatusChip(status: TaskStatus, modifier: Modifier = Modifier) {
    val (icon, tone) = when (status) {
        TaskStatus.DONE -> Icons.Rounded.CheckCircle to StatusTone.SUCCESS
        TaskStatus.IN_PROGRESS -> Icons.Rounded.Schedule to StatusTone.PRIMARY
        TaskStatus.PENDING -> Icons.Rounded.Schedule to StatusTone.NEUTRAL
        TaskStatus.REJECTED -> Icons.Rounded.ErrorOutline to StatusTone.DANGER
    }
    StatusChip(status.label, icon, tone, modifier)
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

/** Judul besar. Dengan [onBack] menjadi layar turunan. */
@Composable
fun ScreenTitle(title: String, onBack: (() -> Unit)? = null) {
    Column(Modifier.fillMaxWidth()) {
        if (onBack != null) {
            Row(
                Modifier.offset(x = (-8).dp).clip(RoundedCornerShape(10.dp)).clickable(onClick = onBack).heightIn(min = 48.dp).padding(end = 10.dp).testTag("back"),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Icon(Icons.AutoMirrored.Rounded.KeyboardArrowLeft, contentDescription = null, tint = MaterialTheme.colorScheme.primary, modifier = Modifier.size(30.dp))
                Text("Kembali", style = MaterialTheme.typography.bodyLarge, color = MaterialTheme.colorScheme.primary)
            }
        }
        Text(
            title, modifier = Modifier.padding(start = 4.dp, top = if (onBack == null) 12.dp else 0.dp, bottom = 4.dp),
            style = if (onBack == null) MaterialTheme.typography.displaySmall else MaterialTheme.typography.headlineMedium
        )
    }
}

@Composable
fun NotificationBell(count: Int, onClick: () -> Unit) {
    IconButton(onClick = onClick, modifier = Modifier.testTag("header_notifications_button")) {
        BadgedBox(badge = { if (count > 0) Badge { Text(if (count > 99) "99+" else "$count") } }) {
            Icon(
                Icons.Rounded.Notifications,
                contentDescription = if (count > 0) "Pengumuman, $count belum dibaca" else "Pengumuman"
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
    FlatCard(containerColor = bg, onClick = onClick, contentPadding = PaddingValues(14.dp)) {
        Text(text, style = MaterialTheme.typography.bodyMedium, color = if (danger) status.dangerText else status.warningText)
    }
}

/** Pilihan tunggal pendek, berjajar dalam satu jalur. */
@Composable
fun <T> Choices(options: List<Pair<T, String>>, selected: T, onSelect: (T) -> Unit, modifier: Modifier = Modifier) {
    Row(
        modifier.fillMaxWidth().clip(RoundedCornerShape(12.dp)).background(SipantauThemeTokens.status.surface2).padding(3.dp)
            .height(IntrinsicSize.Min)
    ) {
        options.forEach { (value, label) ->
            val on = value == selected
            Surface(
                onClick = { onSelect(value) },
                shape = RoundedCornerShape(10.dp),
                color = if (on) MaterialTheme.colorScheme.surfaceContainerHigh else Color.Transparent,
                contentColor = MaterialTheme.colorScheme.onSurface,
                shadowElevation = if (on) 2.dp else 0.dp,
                modifier = Modifier.weight(1f).fillMaxHeight().semantics { this.selected = on }
            ) {
                Box(Modifier.heightIn(min = 44.dp).padding(horizontal = 4.dp, vertical = 6.dp), contentAlignment = Alignment.Center) {
                    Text(label, style = MaterialTheme.typography.labelMedium.copy(fontWeight = if (on) FontWeight.SemiBold else FontWeight.Medium), textAlign = TextAlign.Center)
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
                GroupRow(onClick = { onSelect(value) }, showDivider = i < options.lastIndex, showChevron = false) {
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
    onSheet: Boolean = false
) {
    val fill = if (onSheet) SipantauThemeTokens.status.surface2.copy(alpha = 0.6f) else MaterialTheme.colorScheme.surface
    TextField(
        value = value,
        onValueChange = { onValueChange(it.take(maxLength)) },
        label = { Text(label) },
        singleLine = minLines == 1,
        minLines = minLines,
        shape = RoundedCornerShape(14.dp),
        colors = TextFieldDefaults.colors(
            focusedContainerColor = fill, unfocusedContainerColor = fill,
            focusedIndicatorColor = Color.Transparent, unfocusedIndicatorColor = Color.Transparent
        ),
        keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Sentences),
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
    containerColor: Color = MaterialTheme.colorScheme.primary
) {
    val scope = rememberCoroutineScope()
    var sending by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf<String?>(null) }
    Column(modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        error?.let { MessageBox(it) }
        if (sending && uploadProgress != null) FlatProgressBar(uploadProgress, indicatorColor = MaterialTheme.colorScheme.primary)
        PrimaryFlatButton(
            text = if (sending) "Mengirim..." else text,
            enabled = enabled && !sending,
            containerColor = containerColor,
            contentColor = if (containerColor == MaterialTheme.colorScheme.primary) MaterialTheme.colorScheme.onPrimary else Color.White,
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
