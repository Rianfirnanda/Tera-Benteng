package com.example.ui.theme

import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color

// Tiga warna logo BPS dengan arti tetap: biru = tindakan, oranye = menunggu, hijau = selesai. Merah hanya untuk masalah.
val LightColors = lightColorScheme(
    primary = Color(0xFF005A9C),
    onPrimary = Color(0xFFFFFFFF),
    primaryContainer = Color(0xFFE4F0F9),
    onPrimaryContainer = Color(0xFF003A66),
    secondary = Color(0xFF005A9C),
    onSecondary = Color(0xFFFFFFFF),
    secondaryContainer = Color(0xFFE4F0F9),
    onSecondaryContainer = Color(0xFF003A66),
    background = Color(0xFFF5F7FA),
    onBackground = Color(0xFF0D1B2E),
    surface = Color(0xFFFFFFFF),
    onSurface = Color(0xFF0D1B2E),
    surfaceVariant = Color(0xFFEAEFF5),
    onSurfaceVariant = Color(0xFF47586B),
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
    primary = Color(0xFF7CBCEC),
    onPrimary = Color(0xFF00263F),
    primaryContainer = Color(0xFF12395A),
    onPrimaryContainer = Color(0xFFD3E9FA),
    secondary = Color(0xFF7CBCEC),
    onSecondary = Color(0xFF00263F),
    secondaryContainer = Color(0xFF12395A),
    onSecondaryContainer = Color(0xFFD3E9FA),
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
    /** Bidang biru di bagian atas Beranda dan halaman masuk. */
    val brand: Color,
    val sosRed: Color = Color(0xFFC4161C)
)

val LightStatusColors = StatusColors(
    success = Color(0xFF2F7D1E),
    successContainer = Color(0xFFE8F4E2),
    successText = Color(0xFF256418),
    warningContainer = Color(0xFFFDEFDC),
    warningText = Color(0xFF8A4A00),
    dangerText = Color(0xFFA31116),
    surface2 = Color(0xFFF0F4F8),
    brand = Color(0xFF0B2E59)
)

val DarkStatusColors = StatusColors(
    success = Color(0xFF2B7A22),
    successContainer = Color(0xFF1B3A15),
    successText = Color(0xFF9AD48A),
    warningContainer = Color(0xFF3B290D),
    warningText = Color(0xFFFFC98A),
    dangerText = Color(0xFFFFA4A0),
    surface2 = Color(0xFF1D2834),
    brand = Color(0xFF0A2442)
)

val LocalStatusColors = staticCompositionLocalOf { LightStatusColors }
