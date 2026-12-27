package com.example.ui.theme

import androidx.compose.material3.Typography
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp
import com.example.R

// Lexend untuk judul dan angka besar, Source Sans 3 untuk teks. Keduanya berlisensi OFL.
private val Heading = FontFamily(
    Font(R.font.lexend_medium, FontWeight.Medium),
    Font(R.font.lexend_semibold, FontWeight.SemiBold)
)
private val Body = FontFamily(
    Font(R.font.source_sans_regular, FontWeight.Normal),
    Font(R.font.source_sans_semibold, FontWeight.SemiBold),
    Font(R.font.source_sans_bold, FontWeight.Bold)
)

private fun heading(weight: FontWeight, size: Int, line: Int, tracking: Float = 0f) =
    TextStyle(
        fontFamily = Heading,
        fontWeight = weight,
        fontSize = size.sp,
        lineHeight = line.sp,
        letterSpacing = tracking.sp,
        fontFeatureSettings = "tnum"
    )

private fun body(weight: FontWeight, size: Int, line: Int) =
    TextStyle(
        fontFamily = Body,
        fontWeight = weight,
        fontSize = size.sp,
        lineHeight = line.sp,
        fontFeatureSettings = "tnum"
    )

val AppTypography = Typography(
    displaySmall = heading(FontWeight.SemiBold, 38, 44, tracking = -0.4f),
    headlineMedium = heading(FontWeight.SemiBold, 26, 32, tracking = -0.2f),
    headlineSmall = heading(FontWeight.Medium, 20, 26),
    titleLarge = heading(FontWeight.Medium, 19, 26),
    titleMedium = body(FontWeight.SemiBold, 18, 24),
    titleSmall = body(FontWeight.SemiBold, 16, 22),
    bodyLarge = body(FontWeight.Normal, 18, 26),
    bodyMedium = body(FontWeight.Normal, 16, 24),
    bodySmall = body(FontWeight.Normal, 14, 20),
    labelLarge = body(FontWeight.SemiBold, 18, 24),
    labelMedium = body(FontWeight.SemiBold, 16, 21),
    labelSmall = body(FontWeight.SemiBold, 14, 18)
)
