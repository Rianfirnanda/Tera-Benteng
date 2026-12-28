package com.example.ui.theme

import androidx.compose.material3.Typography
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp
import com.example.R

// Poppins untuk judul dan angka besar, Inter untuk teks. Keduanya berlisensi OFL.
private val Heading = FontFamily(
    Font(R.font.poppins_medium, FontWeight.Medium),
    Font(R.font.poppins_semibold, FontWeight.SemiBold)
)
private val Body = FontFamily(
    Font(R.font.inter_regular, FontWeight.Normal),
    Font(R.font.inter_semibold, FontWeight.SemiBold),
    Font(R.font.inter_bold, FontWeight.Bold)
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
    displaySmall = heading(FontWeight.SemiBold, 32, 40),
    headlineMedium = heading(FontWeight.SemiBold, 22, 30),
    headlineSmall = heading(FontWeight.SemiBold, 18, 26),
    titleLarge = heading(FontWeight.SemiBold, 17, 24),
    titleMedium = body(FontWeight.SemiBold, 16, 22),
    titleSmall = body(FontWeight.SemiBold, 15, 20),
    bodyLarge = body(FontWeight.Normal, 16, 24),
    bodyMedium = body(FontWeight.Normal, 15, 21),
    bodySmall = body(FontWeight.Normal, 14, 20),
    labelLarge = body(FontWeight.SemiBold, 16, 22),
    labelMedium = body(FontWeight.SemiBold, 14, 19),
    labelSmall = body(FontWeight.SemiBold, 13, 17)
)
