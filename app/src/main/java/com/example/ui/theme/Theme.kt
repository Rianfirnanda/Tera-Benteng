package com.example.ui.theme

import androidx.compose.ui.unit.Density
import androidx.compose.ui.platform.LocalDensity
import android.app.Activity
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.ReadOnlyComposable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.unit.dp
import androidx.core.view.WindowCompat

enum class ThemeMode {
    LIGHT,
    DARK
}

val AppShapes = Shapes(
    extraSmall = RoundedCornerShape(4.dp),
    small = RoundedCornerShape(8.dp),
    medium = RoundedCornerShape(12.dp),
    large = RoundedCornerShape(16.dp),
    extraLarge = RoundedCornerShape(24.dp)
)

/** Tabel dan kartu berjajar masih utuh sampai ukuran ini; di atasnya kata-kata terpenggal di HP kecil. */
private const val MAX_FONT_SCALE = 1.15f

@Composable
fun SipantauTheme(
    themeMode: ThemeMode = ThemeMode.LIGHT,
    content: @Composable () -> Unit
) {
    val isDark = themeMode == ThemeMode.DARK
    val colorScheme = if (isDark) DarkColors else LightColors
    val statusColors = if (isDark) DarkStatusColors else LightStatusColors

    val view = LocalView.current
    DisposableEffect(isDark) {
        (view.context as? Activity)?.window?.let {
            WindowCompat.getInsetsController(it, view).apply {
                isAppearanceLightStatusBars = !isDark
                isAppearanceLightNavigationBars = !isDark
            }
        }
        onDispose {}
    }

    val density = LocalDensity.current
    CompositionLocalProvider(
        LocalStatusColors provides statusColors,
        LocalDensity provides Density(density.density, density.fontScale.coerceAtMost(MAX_FONT_SCALE))
    ) {
        MaterialTheme(
            colorScheme = colorScheme,
            typography = AppTypography,
            shapes = AppShapes,
            content = content
        )
    }
}

/** Ikon jam dan baterai menjadi putih selama bidang biru berada di belakangnya. */
@Composable
fun StatusBarOnBrand(active: Boolean) {
    val view = LocalView.current
    val lightPage = MaterialTheme.colorScheme.background.luminance() > 0.5f
    DisposableEffect(active, lightPage) {
        (view.context as? Activity)?.window?.let {
            WindowCompat.getInsetsController(it, view).isAppearanceLightStatusBars = lightPage && !active
        }
        onDispose {}
    }
}

object SipantauThemeTokens {
    val status: StatusColors
        @Composable
        @ReadOnlyComposable
        get() = LocalStatusColors.current
}
