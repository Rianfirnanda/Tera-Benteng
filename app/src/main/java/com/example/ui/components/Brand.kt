package com.example.ui.components

import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.unit.sp
import androidx.compose.foundation.selection.selectable
import androidx.compose.ui.semantics.Role
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.rounded.Check
import androidx.compose.material.icons.rounded.Menu
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Schedule
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LocalContentColor
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.lerp
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.layout
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.offset
import com.example.R
import com.example.data.TaskStatus
import com.example.ui.theme.SipantauThemeTokens

/** Yang selalu ada di kepala halaman: menu, lonceng, dan foto pengguna. Diisi sekali di kerangka aplikasi. */
data class Chrome(
    val unread: Int = 0,
    val onMenu: (() -> Unit)? = null,
    val onNotifications: (() -> Unit)? = null,
    val avatar: String? = null
)

val LocalChrome = staticCompositionLocalOf { Chrome() }

/** Warna sedikit terang ke sedikit gelap, dari atas ke bawah, seperti permukaan tombol di dokumen rancangan. */
fun sheen(color: Color): Brush = Brush.verticalGradient(listOf(lerp(color, Color.White, 0.05f), lerp(color, Color.Black, if (color.luminance() > 0.5f) 0.05f else 0.16f)))

/** Bidang kepala: navy ke teal. */
@Composable
fun headerBrush(): Brush {
    val brand = SipantauThemeTokens.status.brand
    return Brush.horizontalGradient(listOf(lerp(brand, Color.Black, 0.22f), brand, Color(0xFF1C5F83)))
}

/** Perisai TERA. Ukuran paling kecil 32 dp menurut pedoman merek. */
@Composable
fun TeraLogo(size: Dp, modifier: Modifier = Modifier) {
    Image(painterResource(R.drawable.logo_tera), contentDescription = null, modifier = modifier.size(size))
}

/** Nama aplikasi untuk bidang navy: TERA putih, Benteng emas. */
@Composable
fun BrandName(style: TextStyle, modifier: Modifier = Modifier, slanted: Boolean = false) {
    val gold = SipantauThemeTokens.status.gold
    Text(
        buildAnnotatedString {
            append("TERA ")
            withStyle(SpanStyle(color = gold)) { append("Benteng") }
        },
        modifier = modifier, color = Color.White, maxLines = 1,
        style = style.copy(fontWeight = FontWeight.Bold, fontStyle = if (slanted) FontStyle.Italic else FontStyle.Normal)
    )
}

/** Melebar sampai tepi layar walau daftar pembungkusnya berjarak 16 dp di kiri dan kanan. */
fun Modifier.fullBleed(edge: Dp = 16.dp): Modifier = layout { measurable, constraints ->
    val px = edge.roundToPx()
    val placeable = measurable.measure(constraints.offset(horizontal = px * 2))
    layout(constraints.maxWidth, placeable.height) { placeable.place(-px, 0) }
}

/** Baris merek paling atas. [home] menaruh lambang BPS di samping perisai, dipisah garis tipis. */
@Composable
fun BrandBar(onBack: (() -> Unit)? = null, home: Boolean = false) {
    val chrome = LocalChrome.current
    CompositionLocalProvider(LocalContentColor provides Color.White) {
        Row(Modifier.fillMaxWidth().padding(horizontal = 4.dp, vertical = 6.dp), verticalAlignment = Alignment.CenterVertically) {
            when {
                onBack != null -> IconButton(onClick = onBack, modifier = Modifier.testTag("back")) {
                    Icon(Icons.AutoMirrored.Rounded.ArrowBack, contentDescription = "Kembali")
                }
                chrome.onMenu != null -> IconButton(onClick = chrome.onMenu, modifier = Modifier.testTag("menu")) {
                    Icon(Icons.Rounded.Menu, contentDescription = "Menu")
                }
                else -> Spacer(Modifier.width(48.dp))
            }
            Row(
                Modifier.weight(1f).semantics(mergeDescendants = true) {}, verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp, Alignment.CenterHorizontally)
            ) {
                if (home) {
                    BpsLogo(heightDp = 30)
                    Box(Modifier.width(1.dp).height(32.dp).background(Color.White.copy(alpha = 0.45f)))
                }
                TeraLogo(44.dp)
                Column {
                    BrandName(MaterialTheme.typography.headlineMedium.copy(fontSize = if (home) 20.sp else 22.sp, lineHeight = 26.sp), slanted = true)
                    Text(
                        "Aplikasi Monitoring Alih Daya", style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Normal, fontSize = if (home) 11.sp else 13.sp),
                        maxLines = 1, softWrap = false, overflow = TextOverflow.Ellipsis
                    )
                }
            }
            if (chrome.onNotifications != null) NotificationBell(chrome.unread, chrome.onNotifications) else Spacer(Modifier.width(48.dp))
        }
    }
}

/**
 * Kepala halaman: baris merek, lalu judul. [plain] menaruh judul di lembar putih (absensi, tugas),
 * selain itu judul berada di pita berwarna [color]. Dipakai di dalam isi yang berjarak 16 dp dari tepi.
 */
@Composable
fun ScreenTitle(
    title: String,
    onBack: (() -> Unit)? = null,
    color: Color? = null,
    icon: ImageVector? = null,
    subtitle: String? = null,
    plain: Boolean = false,
    trailing: @Composable () -> Unit = {}
) {
    val page = MaterialTheme.colorScheme.background
    val band = if (color == null) headerBrush() else sheen(color)
    val under = color?.let { lerp(it, Color.Black, 0.16f) } ?: SipantauThemeTokens.status.brand
    val sheet = RoundedCornerShape(topStart = 18.dp, topEnd = 18.dp)
    Column(Modifier.fullBleed()) {
        Box(Modifier.background(headerBrush()).fortBackdrop()) { BrandBar(onBack) }
        if (!plain) Row(
            Modifier.fillMaxWidth().background(band).padding(horizontal = 16.dp, vertical = 12.dp),
            verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            if (icon != null) Icon(icon, contentDescription = null, tint = Color.White, modifier = Modifier.size(34.dp))
            TitleText(title, subtitle, Color.White, Color.White, Modifier.weight(1f))
            trailing()
        }
        Box(Modifier.fillMaxWidth().height(if (plain) 16.dp else 12.dp).background(if (plain) SipantauThemeTokens.status.brand else under)) {
            Box(Modifier.matchParentSize().background(page, sheet))
        }
        if (plain) Row(
            Modifier.fillMaxWidth().padding(horizontal = 16.dp),
            verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            if (icon != null) IconTile(icon, SipantauThemeTokens.status.brand, 48.dp)
            TitleText(title, subtitle, MaterialTheme.colorScheme.onSurface, MaterialTheme.colorScheme.onSurfaceVariant, Modifier.weight(1f))
            trailing()
        }
    }
}

@Composable
private fun TitleText(title: String, subtitle: String?, color: Color, soft: Color, modifier: Modifier) = Column(modifier) {
    Text(title, Modifier.semantics { heading() }, style = MaterialTheme.typography.headlineSmall, color = color)
    if (subtitle != null) Text(subtitle, style = MaterialTheme.typography.bodySmall, color = soft)
}

/** Ikon putih di kotak berwarna. */
@Composable
fun IconTile(icon: ImageVector, color: Color, size: Dp = 44.dp) {
    Box(Modifier.size(size).background(sheen(color), RoundedCornerShape(size * 0.24f)), contentAlignment = Alignment.Center) {
        Icon(icon, contentDescription = null, tint = Color.White, modifier = Modifier.size(size * 0.6f))
    }
}

/** Panel berkepala navy. [trailing] untuk hitungan atau tautan singkat di kanan. */
@Composable
fun SectionPanel(
    title: String,
    icon: ImageVector,
    modifier: Modifier = Modifier,
    trailing: String? = null,
    onTrailing: (() -> Unit)? = null,
    contentPadding: PaddingValues = PaddingValues(16.dp),
    badge: (@Composable () -> Unit)? = null,
    content: @Composable ColumnScope.() -> Unit
) {
    Surface(modifier.fillMaxWidth(), shape = MaterialTheme.shapes.large, color = MaterialTheme.colorScheme.surface, shadowElevation = 2.dp) {
        Column {
            Row(
                Modifier.fillMaxWidth().background(headerBrush()).then(if (onTrailing != null) Modifier.clickable(onClick = onTrailing) else Modifier)
                    .heightIn(min = if (onTrailing != null) 48.dp else 44.dp).padding(horizontal = 14.dp, vertical = 8.dp),
                verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Icon(icon, contentDescription = null, tint = Color.White, modifier = Modifier.size(22.dp))
                Text(title, Modifier.weight(1f).semantics { heading() }, style = MaterialTheme.typography.titleSmall, color = Color.White)
                if (trailing != null) Text(trailing + if (onTrailing != null) "  ›" else "", style = MaterialTheme.typography.labelMedium, color = Color.White)
                badge?.invoke()
            }
            Column(Modifier.fillMaxWidth().padding(contentPadding), content = content)
        }
    }
}

/** Label status berwarna penuh dengan ikon, seperti "Selesai" di dokumen rancangan. */
@Composable
fun StatusPill(label: String, tone: StatusTone, modifier: Modifier = Modifier, icon: ImageVector? = null, small: Boolean = false) {
    val status = SipantauThemeTokens.status
    val scheme = MaterialTheme.colorScheme
    val (bg, fg) = when (tone) {
        StatusTone.SUCCESS -> status.success to Color.White
        StatusTone.WARNING -> status.gold to status.onGold
        StatusTone.DANGER -> status.sosRed to Color.White
        StatusTone.PRIMARY -> Color(0xFF1D63B8) to Color.White
        StatusTone.NEUTRAL -> scheme.surfaceVariant to scheme.onSurfaceVariant
    }
    Row(
        modifier.background(if (tone == StatusTone.NEUTRAL) Brush.verticalGradient(listOf(bg, bg)) else sheen(bg), CircleShape).padding(horizontal = if (small) 7.dp else 10.dp, vertical = if (small) 4.dp else 5.dp),
        verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp)
    ) {
        if (icon != null) Icon(icon, contentDescription = null, tint = fg, modifier = Modifier.size(15.dp))
        Text(label, style = if (small) MaterialTheme.typography.labelSmall.copy(fontSize = 11.sp) else MaterialTheme.typography.labelSmall, color = fg, maxLines = 1, softWrap = false)
    }
}

@Composable
fun TaskPill(status: TaskStatus) = when (status) {
    TaskStatus.DONE -> StatusPill("Selesai", StatusTone.SUCCESS, icon = Icons.Rounded.Check)
    TaskStatus.IN_PROGRESS -> StatusPill("Proses", StatusTone.WARNING, icon = Icons.Rounded.Schedule)
    TaskStatus.REJECTED -> StatusPill("Diulang", StatusTone.DANGER, icon = Icons.Rounded.Refresh)
    TaskStatus.PENDING -> StatusPill("Belum", StatusTone.NEUTRAL, icon = Icons.Rounded.Schedule)
}

/** Satu baris keterangan: ikon, nama, titik dua, nilai. */
@Composable
fun InfoRow(icon: ImageVector, label: String, value: String, last: Boolean = false, valueColor: Color = MaterialTheme.colorScheme.onSurface) {
    Row(
        Modifier.fillMaxWidth().semantics(mergeDescendants = true) {}.padding(vertical = 9.dp),
        horizontalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        Icon(icon, contentDescription = null, tint = MaterialTheme.colorScheme.primary, modifier = Modifier.size(20.dp))
        Text(label, Modifier.width(114.dp), style = MaterialTheme.typography.bodySmall)
        Text(":", Modifier.clearAndSetSemantics {}, style = MaterialTheme.typography.bodySmall)
        Text(value, Modifier.weight(1f), style = MaterialTheme.typography.bodySmall.copy(fontWeight = FontWeight.SemiBold), color = valueColor)
    }
    if (!last) HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
}

/** Angka dengan ikon di atasnya, berjajar rata. */
@Composable
fun RowScope.StatTile(icon: ImageVector, tint: Color, value: String, label: String, boxed: Boolean = false) {
    val body: @Composable () -> Unit = {
        Column(
            Modifier.fillMaxWidth().semantics(mergeDescendants = true) {}.padding(vertical = 10.dp),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            if (boxed) {
                Icon(icon, contentDescription = null, tint = tint, modifier = Modifier.size(28.dp))
                Text(value, style = MaterialTheme.typography.headlineSmall)
            } else Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                Icon(icon, contentDescription = null, tint = tint, modifier = Modifier.size(22.dp))
                Text(value, style = MaterialTheme.typography.headlineSmall)
            }
            Text(label, style = MaterialTheme.typography.labelSmall, textAlign = TextAlign.Center, maxLines = 1, overflow = TextOverflow.Ellipsis)
        }
    }
    if (boxed) Surface(Modifier.weight(1f), shape = MaterialTheme.shapes.medium, color = MaterialTheme.colorScheme.surface, shadowElevation = 2.dp, content = body)
    else Box(Modifier.weight(1f)) { body() }
}

/** Gelombang teal dan emas di kaki halaman masuk dan notifikasi. */
@Composable
fun WaveFooter(modifier: Modifier = Modifier) {
    val status = SipantauThemeTokens.status
    Canvas(modifier.fillMaxWidth()) {
        val w = size.width
        val h = size.height
        fun wave(lift: Float, thickness: Float?, color: Color) {
            val p = Path().apply {
                moveTo(0f, h * (0.42f - lift))
                cubicTo(w * 0.3f, h * (0.95f - lift), w * 0.62f, h * (0.55f - lift), w, h * (0.12f - lift))
                if (thickness == null) { lineTo(w, h); lineTo(0f, h) }
                else {
                    lineTo(w, h * (0.12f - lift + thickness))
                    cubicTo(w * 0.62f, h * (0.55f - lift + thickness * 0.5f), w * 0.3f, h * (0.95f - lift + thickness * 0.9f), 0f, h * (0.42f - lift + thickness * 0.3f))
                }
                close()
            }
            drawPath(p, color)
        }
        wave(0f, null, status.brand)
        wave(-0.14f, 0.16f, Color(0xFF217B91))
        wave(0f, 0.13f, status.gold)
    }
}

/** Pilihan tab; yang aktif emas. */
@Composable
fun <T> GoldTabs(options: List<Pair<T, String>>, selected: T, onSelect: (T) -> Unit) {
    val status = SipantauThemeTokens.status
    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        options.forEach { (value, label) ->
            val on = value == selected
            Surface(
                Modifier.weight(1f).clip(RoundedCornerShape(10.dp)).selectable(on, role = Role.Tab) { onSelect(value) },
                shape = RoundedCornerShape(10.dp), color = MaterialTheme.colorScheme.surface, shadowElevation = 2.dp
            ) {
                Box(
                    Modifier.then(if (on) Modifier.background(sheen(status.gold)) else Modifier).heightIn(min = 48.dp).padding(horizontal = 2.dp),
                    contentAlignment = Alignment.Center
                ) {
                    Text(label, style = if (options.size > 2) MaterialTheme.typography.labelSmall.copy(fontSize = 12.sp) else MaterialTheme.typography.labelMedium, textAlign = TextAlign.Center, color = if (on) status.onGold else MaterialTheme.colorScheme.onSurface)
                }
            }
        }
    }
}

/** Siku hijau di empat pojok, seperti bingkai pemindai; [line] menambah garis pindai di tengah. */
fun Modifier.scanCorners(line: Boolean = false): Modifier = drawWithContent {
    drawContent()
    val green = Color(0xFF4ADE50)
    val w = size.minDimension * 0.62f
    val arm = w * 0.2f
    val left = (size.width - w) / 2
    val top = (size.height - w) / 2
    for (x in 0..1) for (y in 0..1) {
        val corner = Offset(left + x * w, top + y * w)
        val dx = if (x == 0) arm else -arm
        val dy = if (y == 0) arm else -arm
        drawLine(green, corner, corner + Offset(dx, 0f), 4.dp.toPx(), StrokeCap.Round)
        drawLine(green, corner, corner + Offset(0f, dy), 4.dp.toPx(), StrokeCap.Round)
    }
    if (line) drawLine(green.copy(alpha = 0.8f), Offset(left, size.height / 2), Offset(left + w, size.height / 2), 3.dp.toPx(), StrokeCap.Round)
}
