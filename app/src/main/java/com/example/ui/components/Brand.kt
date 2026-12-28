package com.example.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.layout
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.offset
import com.example.R
import com.example.ui.theme.SipantauThemeTokens

/** Perisai TERA. Ukuran paling kecil 32 dp menurut pedoman merek. */
@Composable
fun TeraLogo(size: Dp, modifier: Modifier = Modifier) {
    Image(painterResource(R.drawable.logo_tera), contentDescription = null, modifier = modifier.size(size))
}

/** Nama aplikasi untuk bidang navy: TERA putih, Benteng emas. */
@Composable
fun BrandName(style: TextStyle, modifier: Modifier = Modifier) {
    val gold = SipantauThemeTokens.status.gold
    Text(
        buildAnnotatedString {
            append("TERA ")
            withStyle(SpanStyle(color = gold)) { append("Benteng") }
        },
        modifier = modifier, style = style, color = Color.White, maxLines = 1
    )
}

/** Melebar sampai tepi layar walau daftar pembungkusnya berjarak 16 dp di kiri dan kanan. */
fun Modifier.fullBleed(edge: Dp = 16.dp): Modifier = layout { measurable, constraints ->
    val px = edge.roundToPx()
    val placeable = measurable.measure(constraints.offset(horizontal = px * 2))
    layout(constraints.maxWidth, placeable.height) { placeable.place(-px, 0) }
}

/** Panel berkepala navy. Judulnya menamai isi, [trailing] untuk hitungan singkat di kanan. */
@Composable
fun SectionPanel(
    title: String,
    icon: ImageVector,
    modifier: Modifier = Modifier,
    trailing: String? = null,
    contentPadding: PaddingValues = PaddingValues(16.dp),
    content: @Composable ColumnScope.() -> Unit
) {
    Surface(
        modifier.fillMaxWidth(), shape = MaterialTheme.shapes.large, color = MaterialTheme.colorScheme.surface,
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant)
    ) {
        Column {
            Row(
                Modifier.fillMaxWidth().background(SipantauThemeTokens.status.brand).heightIn(min = 44.dp).padding(horizontal = 16.dp, vertical = 8.dp),
                verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Icon(icon, contentDescription = null, tint = Color.White, modifier = Modifier.size(20.dp))
                Text(title, Modifier.weight(1f).semantics { heading() }, style = MaterialTheme.typography.titleSmall, color = Color.White)
                if (trailing != null) Text(trailing, style = MaterialTheme.typography.titleSmall, color = Color.White)
            }
            Column(Modifier.fillMaxWidth().padding(contentPadding), content = content)
        }
    }
}
