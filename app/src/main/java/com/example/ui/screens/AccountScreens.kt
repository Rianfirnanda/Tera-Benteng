package com.example.ui.screens

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.rounded.Apartment
import androidx.compose.material.icons.rounded.BarChart
import androidx.compose.material.icons.rounded.CleaningServices
import androidx.compose.material.icons.rounded.Email
import androidx.compose.material.icons.rounded.LocationOn
import androidx.compose.material.icons.rounded.Person
import androidx.compose.material.icons.rounded.Schedule
import androidx.compose.material.icons.rounded.Work
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontStyle
import com.example.data.Performance
import com.example.data.WorkTime
import com.example.ui.components.InfoRow
import com.example.ui.components.StatusPill
import com.example.ui.components.StatusTone
import com.example.ui.components.WaveFooter
import androidx.compose.material.icons.Icons
import androidx.compose.material3.ButtonDefaults
import com.example.data.ShiftScheduleItem
import com.example.ui.components.BrandName
import com.example.ui.components.SectionPanel
import com.example.ui.components.TeraLogo
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.toggleable
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.ui.semantics.Role
import com.example.ui.theme.SipantauThemeTokens
import com.example.ui.theme.StatusBarOnBrand
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.example.BuildConfig
import com.example.R
import com.example.data.Division
import com.example.data.UserProfile
import com.example.data.firebase.AuthHelper
import com.example.ui.components.BpsLogo
import com.example.ui.components.Choices
import com.example.ui.components.FlatCard
import com.example.ui.components.FormField
import com.example.ui.components.GroupRow
import com.example.ui.components.LastCrashDiagnosticCard
import com.example.ui.components.MessageBox
import com.example.ui.components.PrimaryFlatButton
import com.example.ui.components.ScreenTitle
import com.example.ui.components.SecondaryFlatButton
import com.example.ui.theme.ThemeMode
import kotlinx.coroutines.launch

/** Isi di tengah layar; dipakai login, daftar, menunggu, dan pesan gagal. */
@Composable
fun CenteredPage(content: @Composable () -> Unit) {
    Box(
        Modifier.fillMaxSize().background(MaterialTheme.colorScheme.background).safeDrawingPadding().imePadding(),
        contentAlignment = Alignment.Center
    ) {
        Column(
            Modifier.widthIn(max = 420.dp).fillMaxWidth().verticalScroll(rememberScrollState()).padding(24.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(16.dp)
        ) { content() }
    }
}

@Composable
fun LoginScreen(
    isLoading: Boolean,
    errorMessage: String?,
    onGoogleIdToken: (String) -> Unit,
    onAuthError: (String) -> Unit,
    onClearError: () -> Unit
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var opening by remember { mutableStateOf(false) }

    LaunchedEffect(Unit) { AuthHelper.attemptAutoSignIn(context, onGoogleIdToken) }

    val status = SipantauThemeTokens.status
    StatusBarOnBrand(true)
    Box(Modifier.fillMaxSize().background(status.brand)) {
        WaveFooter(Modifier.align(Alignment.BottomCenter).height(170.dp))
        Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()), horizontalAlignment = Alignment.CenterHorizontally) {
            LoginHero()
            Text("Aplikasi Monitoring Alih Daya", style = MaterialTheme.typography.titleMedium, color = Color.White)
            Text(
                "Terpadu • Evaluatif • Responsif • Akuntabel", Modifier.padding(top = 6.dp),
                style = MaterialTheme.typography.bodySmall, color = Color.White, textAlign = TextAlign.Center
            )
        Column(
            Modifier.widthIn(max = 420.dp).fillMaxWidth().padding(start = 24.dp, end = 24.dp, top = 44.dp, bottom = 12.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            if (!errorMessage.isNullOrBlank()) MessageBox(errorMessage)
            val busy = isLoading || opening
            Button(
                onClick = {
                    onClearError()
                    opening = true
                    scope.launch {
                        AuthHelper.launchGoogleSignIn(
                            context = context,
                            onIdToken = onGoogleIdToken,
                            onCancelled = {},
                            onError = onAuthError
                        )
                        opening = false
                    }
                },
                enabled = !busy,
                shape = MaterialTheme.shapes.medium,
                colors = ButtonDefaults.buttonColors(
                    containerColor = status.gold, contentColor = status.onGold,
                    disabledContainerColor = status.gold.copy(alpha = 0.55f), disabledContentColor = status.onGold
                ),
                modifier = Modifier.fillMaxWidth().heightIn(min = 52.dp).testTag("google_sign_in_button")
            ) {
                if (!busy) {
                    Box(Modifier.size(24.dp).clip(CircleShape).background(Color.White), contentAlignment = Alignment.Center) {
                        Image(painterResource(R.drawable.ic_google_g), contentDescription = null, modifier = Modifier.size(16.dp))
                    }
                    Spacer(Modifier.width(8.dp))
                }
                Text(if (busy) "Memeriksa akun..." else "Masuk dengan Google", style = MaterialTheme.typography.labelLarge)
            }
            LastCrashDiagnosticCard()
        }
            Text(
                "\u201CDipantau dengan Cermat,\nDilaporkan secara Akuntabel.\u201D", Modifier.navigationBarsPadding().padding(top = 60.dp, bottom = 24.dp),
                style = MaterialTheme.typography.titleMedium.copy(fontStyle = FontStyle.Italic), color = Color.White, textAlign = TextAlign.Center
            )
        }
    }
}

/** Gedung kantor di bawah lengkung navy, dengan perisai dan nama aplikasi di tepi bawahnya. */
@Composable
private fun LoginHero() {
    val brand = SipantauThemeTokens.status.brand
    Box(Modifier.fillMaxWidth()) {
        Image(
            painterResource(R.drawable.gedung_bps), contentDescription = "Kantor BPS Kabupaten Bengkulu Tengah",
            contentScale = ContentScale.Crop, modifier = Modifier.fillMaxWidth().statusBarsPadding().aspectRatio(1080f / 848f)
        )
        Canvas(Modifier.matchParentSize()) {
            val w = size.width
            val h = size.height
            fun arc(drop: Float) = Path().apply {
                moveTo(0f, 0f); lineTo(0f, h * (0.12f + drop))
                cubicTo(w * 0.2f, h * (0.34f + drop), w * 0.34f, h * (0.31f + drop), w * 0.55f, h * (0.31f + drop))
                cubicTo(w * 0.8f, h * (0.3f + drop), w * 0.9f, h * (0.37f + drop), w, h * (0.42f + drop))
                lineTo(w, 0f); close()
            }
            drawPath(arc(0.018f), Color(0xFF217B91))
            drawPath(arc(0f), brand)
            drawPath(Path().apply {
                moveTo(0f, h); lineTo(0f, h * 0.99f)
                cubicTo(w * 0.2f, h * 0.84f, w * 0.7f, h * 0.84f, w, h * 0.93f)
                lineTo(w, h); close()
            }, brand)
        }
        Row(
            Modifier.align(Alignment.TopCenter).statusBarsPadding().padding(top = 14.dp),
            verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            BpsLogo(heightDp = 40)
            Column {
                Text("Badan Pusat Statistik", style = MaterialTheme.typography.titleSmall, color = Color.White)
                Text("Kabupaten Bengkulu Tengah", style = MaterialTheme.typography.titleSmall, color = Color.White)
            }
        }
        TeraLogo(178.dp, Modifier.align(Alignment.BottomCenter).padding(bottom = 2.dp))
    }
    BrandName(MaterialTheme.typography.displaySmall)
}

@Composable
fun RegisterScreen(
    email: String,
    initialName: String,
    isSaving: Boolean,
    errorMessage: String?,
    onSubmit: (nip: String, nama: String, division: Division) -> Unit,
    onSignOut: () -> Unit
) {
    var name by rememberSaveable { mutableStateOf(initialName) }
    var nip by rememberSaveable { mutableStateOf("") }
    var division by rememberSaveable { mutableStateOf(Division.CLEANING) }
    CenteredPage {
        Text("Daftar", style = MaterialTheme.typography.displaySmall)
        Text(email, color = MaterialTheme.colorScheme.onSurfaceVariant)
        FormField("Nama lengkap", name, { name = it })
        FormField("NIP atau nomor petugas", nip, { nip = it }, maxLength = 40)
        Text("Bekerja sebagai", Modifier.fillMaxWidth(), style = MaterialTheme.typography.titleMedium)
        Choices(listOf(Division.CLEANING to "Cleaning Service", Division.SECURITY to "Security (satpam)"), division, { division = it })
        errorMessage?.let { MessageBox(it) }
        PrimaryFlatButton(
            text = if (isSaving) "Mengirim..." else "Daftar",
            enabled = !isSaving && name.trim().length >= 2 && nip.trim().length >= 2,
            onClick = { onSubmit(nip, name, division) }
        )
        TextButton(onClick = onSignOut) { Text("Pakai akun lain") }
    }
}

/** Akun belum disetujui, dinonaktifkan, atau dibuka di HP lain. */
@Composable
fun BlockedScreen(title: String, message: String, onSignOut: () -> Unit) {
    CenteredPage {
        TeraLogo(96.dp)
        Text(title, style = MaterialTheme.typography.headlineMedium, textAlign = TextAlign.Center)
        Text(
            message,
            style = MaterialTheme.typography.bodyLarge,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
            textAlign = TextAlign.Center
        )
        Spacer(Modifier.height(8.dp))
        SecondaryFlatButton("Pakai akun lain", onClick = onSignOut, modifier = Modifier.testTag("blocked_sign_out"))
    }
}

data class ProfileLink(val label: String, val onClick: () -> Unit)

@Composable
fun ProfileScreen(
    user: UserProfile,
    links: List<ProfileLink>,
    themeMode: ThemeMode,
    onToggleTheme: (ThemeMode) -> Unit,
    onLogout: () -> Unit,
    shift: ShiftScheduleItem? = null,
    performance: Performance? = null,
    onOpenPerformance: () -> Unit = {}
) {
    var confirm by remember { mutableStateOf(false) }
    val isDark = themeMode == ThemeMode.DARK
    Page {
        item { ScreenTitle(if (user.isStaff) "Profil" else "Profil Petugas", icon = Icons.Rounded.Person) }
        item {
            FlatCard {
                Row(horizontalArrangement = Arrangement.spacedBy(16.dp), verticalAlignment = Alignment.CenterVertically) {
                    UserPhoto(user, Modifier.size(width = 104.dp, height = 124.dp), RoundedCornerShape(12.dp))
                    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Text(user.name, style = MaterialTheme.typography.headlineSmall)
                        Text(user.roleName, style = MaterialTheme.typography.bodyMedium)
                        StatusPill(if (user.isActive) "Aktif" else user.statusLabel, if (user.isActive) StatusTone.SUCCESS else StatusTone.WARNING)
                        Text("ID : ${user.nip}", style = MaterialTheme.typography.bodyMedium)
                    }
                }
            }
        }
        item {
            SectionPanel("Informasi Penugasan", Icons.Rounded.Work, contentPadding = PaddingValues(horizontal = 14.dp, vertical = 4.dp)) {
                InfoRow(Icons.Rounded.Apartment, "Unit Kerja", "BPS Kabupaten Bengkulu Tengah")
                if (!user.isStaff) InfoRow(Icons.Rounded.CleaningServices, "Jenis Layanan", user.division.label)
                if (!user.isStaff && user.zoneName.isNotBlank()) InfoRow(Icons.Rounded.LocationOn, "Area Tugas", user.zoneName)
                if (shift != null) InfoRow(Icons.Rounded.Schedule, "Shift Hari Ini", listOf(shift.shiftName, shift.timeRange).distinct().joinToString(", "))
                InfoRow(Icons.Rounded.Email, "Email", user.email, last = true)
            }
        }
        if (performance != null) item {
            SectionPanel("Kinerja Pribadi (${WorkTime.shortMonth(WorkTime.dateKey().take(7))})", Icons.Rounded.BarChart, trailing = "Detail", onTrailing = onOpenPerformance) { PerformanceRings(performance) }
        }
        if (links.isNotEmpty()) {
            item {
                FlatCard(contentPadding = PaddingValues(0.dp)) {
                    links.forEachIndexed { i, link ->
                        GroupRow(onClick = link.onClick, showDivider = i < links.lastIndex, inset = 16.dp) {
                            Text(link.label, Modifier.weight(1f), style = MaterialTheme.typography.bodyLarge)
                        }
                    }
                }
            }
        }
        item {
            FlatCard(contentPadding = PaddingValues(0.dp)) {
                Row(
                    Modifier
                        .fillMaxWidth()
                        .heightIn(min = 64.dp)
                        .toggleable(
                            value = isDark,
                            role = Role.Switch,
                            onValueChange = { onToggleTheme(if (it) ThemeMode.DARK else ThemeMode.LIGHT) }
                        )
                        .padding(horizontal = 16.dp, vertical = 8.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text("Tampilan gelap", Modifier.weight(1f), style = MaterialTheme.typography.bodyLarge)
                    Switch(
                        checked = isDark,
                        onCheckedChange = null,
                        thumbContent = {},
                        colors = SwitchDefaults.colors(
                            checkedThumbColor = Color.White,
                            checkedTrackColor = SipantauThemeTokens.status.brand,
                            uncheckedThumbColor = Color.White,
                            uncheckedBorderColor = Color.Transparent
                        )
                    )
                }
            }
        }
        item { LastCrashDiagnosticCard() }
        item {
            SecondaryFlatButton(
                "Keluar",
                onClick = { confirm = true },
                contentColor = SipantauThemeTokens.status.dangerText,
                modifier = Modifier.padding(top = 12.dp).testTag("logout")
            )
        }
        item {
            Text(
                "Versi ${BuildConfig.VERSION_NAME}",
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                textAlign = TextAlign.Center,
                modifier = Modifier.fillMaxWidth()
            )
        }
    }
    if (confirm) {
        AlertDialog(
            onDismissRequest = { confirm = false },
            title = { Text("Keluar dari akun?") },
            confirmButton = { TextButton(onClick = { confirm = false; onLogout() }) { Text("Keluar") } },
            dismissButton = { TextButton(onClick = { confirm = false }) { Text("Batal") } }
        )
    }
}
