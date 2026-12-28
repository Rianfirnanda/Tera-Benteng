package com.example.ui.theme

import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color

// Warna merek TERA Benteng: navy 193F70, teal 217B91, hijau 39AD82, emas F5BD4D.
// Teal = tindakan, emas = absen dan scan, hijau = selesai, oranye = menunggu, merah = masalah.
val LightColors = lightColorScheme(
    primary = Color(0xFF1F7489),
    onPrimary = Color(0xFFFFFFFF),
    primaryContainer = Color(0xFFDFF0F3),
    onPrimaryContainer = Color(0xFF0F4453),
    secondary = Color(0xFF1F7489),
    onSecondary = Color(0xFFFFFFFF),
    secondaryContainer = Color(0xFFDFF0F3),
    onSecondaryContainer = Color(0xFF0F4453),
    background = Color(0xFFEEF3F9),
    onBackground = Color(0xFF14263D),
    surface = Color(0xFFFFFFFF),
    onSurface = Color(0xFF14263D),
    surfaceVariant = Color(0xFFEAEFF5),
    onSurfaceVariant = Color(0xFF4C5E73),
    outline = Color(0xFFC2CEDB),
    outlineVariant = Color(0xFFDCE4ED),
    error = Color(0xFFC4161C),
    onError = Color(0xFFFFFFFF),
    errorContainer = Color(0xFFFCE7E7),
    onErrorContainer = Color(0xFFA31116),
    surfaceContainerLowest = Color(0xFFFFFFFF),
    surfaceContainerLow = Color(0xFFF0F4F8),
    surfaceContainer = Color(0xFFFFFFFF),
    surfaceContainerHigh = Color(0xFFF0F4F8),
    surfaceContainerHighest = Color(0xFFEAEFF5)
)

val DarkColors = darkColorScheme(
    primary = Color(0xFF7CCADB),
    onPrimary = Color(0xFF06303A),
    primaryContainer = Color(0xFF154652),
    onPrimaryContainer = Color(0xFFD2EEF4),
    secondary = Color(0xFF7CCADB),
    onSecondary = Color(0xFF06303A),
    secondaryContainer = Color(0xFF154652),
    onSecondaryContainer = Color(0xFFD2EEF4),
    background = Color(0xFF0E141B),
    onBackground = Color(0xFFEDF2F7),
    surface = Color(0xFF151E27),
    onSurface = Color(0xFFEDF2F7),
    surfaceVariant = Color(0xFF1E2A36),
    onSurfaceVariant = Color(0xFFA4B3C2),
    outline = Color(0xFF2F3E4D),
    outlineVariant = Color(0xFF222F3C),
    error = Color(0xFFFF8A85),
    onError = Color(0xFF3A0608),
    errorContainer = Color(0xFF4A1A1D),
    onErrorContainer = Color(0xFFFFC9C6),
    surfaceContainerLowest = Color(0xFF0E141B),
    surfaceContainerLow = Color(0xFF151E27),
    surfaceContainer = Color(0xFF151E27),
    surfaceContainerHigh = Color(0xFF1D2834),
    surfaceContainerHighest = Color(0xFF1E2A36)
)

@Immutable
data class StatusColors(
    val success: Color,
    val successContainer: Color,
    val successText: Color,
    val warningContainer: Color,
    val warningText: Color,
    val dangerText: Color,
    val surface2: Color,
    /** Navy merek: kepala halaman, kepala panel, dan menu bawah. */
    val brand: Color,
    /** Emas merek untuk tombol absen dan scan; tulisannya selalu [onGold]. */
    val gold: Color = Color(0xFFF5BD4D),
    val onGold: Color = Color(0xFF14315A),
    val sosRed: Color = Color(0xFFC4161C)
)

val LightStatusColors = StatusColors(
    success = Color(0xFF167F33),
    successContainer = Color(0xFFDDF5E0),
    successText = Color(0xFF12672B),
    warningContainer = Color(0xFFFDEFDC),
    warningText = Color(0xFF8A4A00),
    dangerText = Color(0xFFA31116),
    surface2 = Color(0xFFF0F4F8),
    brand = Color(0xFF193F70)
)

val DarkStatusColors = StatusColors(
    success = Color(0xFF167F33),
    successContainer = Color(0xFF12401F),
    successText = Color(0xFF86DD98),
    warningContainer = Color(0xFF3B290D),
    warningText = Color(0xFFFFC98A),
    dangerText = Color(0xFFFFA4A0),
    surface2 = Color(0xFF1D2834),
    brand = Color(0xFF132F54)
)

val LocalStatusColors = staticCompositionLocalOf { LightStatusColors }
