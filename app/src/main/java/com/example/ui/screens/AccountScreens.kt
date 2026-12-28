package com.example.ui.screens

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.clickable
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.automirrored.rounded.Login
import androidx.compose.material.icons.rounded.Badge
import androidx.compose.material.icons.rounded.Cake
import androidx.compose.material.icons.rounded.CalendarMonth
import androidx.compose.material.icons.rounded.Check
import androidx.compose.material.icons.rounded.Face
import androidx.compose.material.icons.rounded.Fingerprint
import androidx.compose.material.icons.rounded.Lock
import androidx.compose.material.icons.rounded.Phone
import androidx.compose.material.icons.rounded.SupervisorAccount
import androidx.compose.material.icons.rounded.Visibility
import androidx.compose.material.icons.rounded.VisibilityOff
import androidx.compose.material3.Checkbox
import androidx.compose.material3.CheckboxDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.TextField
import androidx.compose.material3.TextFieldDefaults
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.window.Dialog
import androidx.fragment.app.FragmentActivity
import com.example.data.PrivateInfo
import com.example.data.firebase.PasswordLogin
import com.example.ui.components.SubmitButton
import com.example.utils.PersonCode
import com.google.firebase.Firebase
import com.google.firebase.auth.auth
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.rounded.Apartment
import androidx.compose.material.icons.rounded.BarChart
import androidx.compose.material.icons.rounded.CleaningServices
import androidx.compose.material.icons.rounded.Email
import androidx.compose.material.icons.rounded.LocationOn
import androidx.compose.material.icons.rounded.Person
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
    onClearError: () -> Unit,
    onPasswordLogin: suspend (id: String, password: String) -> String? = { _, _ -> null },
    onForgotPassword: suspend (id: String) -> String = { "" }
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var opening by remember { mutableStateOf(false) }

    LaunchedEffect(Unit) { AuthHelper.attemptAutoSignIn(context, onGoogleIdToken) }

    val status = SipantauThemeTokens.status
    StatusBarOnBrand(true)
    Box(Modifier.fillMaxSize().background(status.brand)) {
        Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()), horizontalAlignment = Alignment.CenterHorizontally) {
            LoginHero()
            Text("Aplikasi Monitoring Alih Daya", style = MaterialTheme.typography.titleMedium, color = Color.White)
            Text(
                "Terpadu • Evaluatif • Responsif • Akuntabel", Modifier.padding(top = 6.dp),
                style = MaterialTheme.typography.bodySmall, color = Color.White, textAlign = TextAlign.Center
            )
        Column(
            Modifier.widthIn(max = 420.dp).fillMaxWidth().padding(start = 24.dp, end = 24.dp, top = 18.dp, bottom = 0.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            var id by rememberSaveable { mutableStateOf(PasswordLogin.savedId(context)) }
            var password by remember { mutableStateOf("") }
            var show by remember { mutableStateOf(false) }
            var remember by rememberSaveable { mutableStateOf(PasswordLogin.remembers(context)) }
            var info by remember { mutableStateOf<String?>(null) }
            val busy = isLoading || opening
            fun signIn(who: String, secret: String) = scope.launch {
                onClearError()
                info = null
                opening = true
                PasswordLogin.setRemember(context, remember)
                onPasswordLogin(who, secret)?.let(onAuthError)
                opening = false
            }
            if (!errorMessage.isNullOrBlank()) MessageBox(errorMessage)
            info?.let { MessageBox(it, danger = false) }
            LoginField(id, { id = it.take(120) }, "ID Petugas atau email", Icons.Rounded.Person, KeyboardOptions(imeAction = ImeAction.Next, keyboardType = KeyboardType.Email), Modifier.testTag("login_id"))
            LoginField(
                password, { password = it.take(100) }, "Kata sandi", Icons.Rounded.Lock, KeyboardOptions(imeAction = ImeAction.Done, keyboardType = KeyboardType.Password),
                Modifier.testTag("login_password"), if (show) VisualTransformation.None else PasswordVisualTransformation()
            ) {
                IconButton(onClick = { show = !show }) {
                    Icon(if (show) Icons.Rounded.VisibilityOff else Icons.Rounded.Visibility, contentDescription = if (show) "Sembunyikan kata sandi" else "Tampilkan kata sandi", tint = Color(0xFF4C5E73))
                }
            }
            Row(verticalAlignment = Alignment.CenterVertically) {
                Row(
                    Modifier.weight(1f).heightIn(min = 48.dp).toggleable(remember, role = Role.Checkbox) { remember = it },
                    verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Checkbox(remember, onCheckedChange = null, colors = CheckboxDefaults.colors(checkedColor = Color(0xFF2F7FD0), checkmarkColor = Color.White, uncheckedColor = Color.White))
                    Text("Ingat Saya", style = MaterialTheme.typography.bodySmall, color = Color.White)
                }
                TextButton(enabled = !busy, onClick = { scope.launch { onClearError(); info = onForgotPassword(id) } }) {
                    Text("Lupa Kata Sandi?", style = MaterialTheme.typography.bodySmall, color = Color.White)
                }
            }
            PrimaryFlatButton(
                if (busy) "Memeriksa akun..." else "Masuk", enabled = !busy,
                onClick = { if (id.isBlank() || password.isEmpty()) onAuthError("Isi ID petugas dan kata sandi dulu.") else signIn(id, password) },
                leadingIcon = Icons.AutoMirrored.Rounded.Login, containerColor = status.gold, contentColor = status.onGold, modifier = Modifier.testTag("password_login")
            )
            val activity = context as? FragmentActivity
            Row(
                Modifier.align(Alignment.CenterHorizontally), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(20.dp)
            ) {
                val scan = {
                    if (activity != null && PasswordLogin.hasBiometricLogin(context)) PasswordLogin.unlockWithBiometric(activity, onError = { it?.let(onAuthError) }) { email, secret -> signIn(email, secret) }
                    else info = "Sidik jari dan wajah diaktifkan di Profil, bagian Keamanan Akun."
                }
                IconButton(onClick = scan, enabled = !busy, modifier = Modifier.size(56.dp)) { Icon(Icons.Rounded.Fingerprint, contentDescription = "Masuk dengan sidik jari", tint = Color.White, modifier = Modifier.size(44.dp)) }
                Box(Modifier.width(1.dp).height(28.dp).background(Color.White.copy(alpha = 0.6f)))
                IconButton(onClick = scan, enabled = !busy, modifier = Modifier.size(56.dp)) { Icon(Icons.Rounded.Face, contentDescription = "Masuk dengan wajah", tint = Color.White, modifier = Modifier.size(44.dp)) }
            }
            OutlinedButton(
                onClick = {
                    onClearError()
                    opening = true
                    scope.launch {
                        AuthHelper.launchGoogleSignIn(context = context, onIdToken = onGoogleIdToken, onCancelled = {}, onError = onAuthError)
                        opening = false
                    }
                },
                enabled = !busy, shape = MaterialTheme.shapes.medium, border = BorderStroke(1.dp, Color.White.copy(alpha = 0.7f)),
                colors = ButtonDefaults.outlinedButtonColors(containerColor = status.brand, contentColor = Color.White, disabledContentColor = Color.White.copy(alpha = 0.6f)),
                modifier = Modifier.fillMaxWidth().heightIn(min = 52.dp).testTag("google_sign_in_button")
            ) {
                Box(Modifier.size(24.dp).clip(CircleShape).background(Color.White), contentAlignment = Alignment.Center) {
                    Image(painterResource(R.drawable.ic_google_g), contentDescription = null, modifier = Modifier.size(16.dp))
                }
                Spacer(Modifier.width(8.dp))
                Text("Masuk dengan Google", style = MaterialTheme.typography.labelLarge)
            }
            LastCrashDiagnosticCard()
        }
            WaveFooter(Modifier.padding(top = 10.dp).height(84.dp))
            Text(
                "\u201CDipantau dengan Cermat,\nDilaporkan secara Akuntabel.\u201D", Modifier.navigationBarsPadding().padding(top = 4.dp, bottom = 20.dp),
                style = MaterialTheme.typography.titleMedium.copy(fontStyle = FontStyle.Italic), color = Color.White, textAlign = TextAlign.Center
            )
        }
    }
}

@Composable
private fun LoginField(
    value: String, onChange: (String) -> Unit, label: String, icon: ImageVector, keyboard: KeyboardOptions, modifier: Modifier = Modifier,
    transform: VisualTransformation = VisualTransformation.None, trailing: @Composable (() -> Unit)? = null
) {
    val ink = Color(0xFF14263D)
    TextField(
        value, onChange, modifier.fillMaxWidth(), singleLine = true, placeholder = { Text(label) }, shape = MaterialTheme.shapes.medium,
        leadingIcon = { Icon(icon, contentDescription = null, tint = SipantauThemeTokens.status.brand) }, trailingIcon = trailing,
        keyboardOptions = keyboard, visualTransformation = transform,
        colors = TextFieldDefaults.colors(
            focusedContainerColor = Color.White, unfocusedContainerColor = Color.White, focusedTextColor = ink, unfocusedTextColor = ink, cursorColor = ink,
            focusedPlaceholderColor = Color(0xFF4C5E73), unfocusedPlaceholderColor = Color(0xFF4C5E73),
            focusedIndicatorColor = Color.Transparent, unfocusedIndicatorColor = Color.Transparent
        )
    )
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
    onOpenPerformance: () -> Unit = {},
    privateInfo: PrivateInfo? = null,
    onSavePrivate: suspend (PrivateInfo) -> Result<Unit> = { Result.success(Unit) },
    tasksToday: Pair<Int, Int> = 0 to 0
) {
    var confirm by remember { mutableStateOf(false) }
    var editing by rememberSaveable { mutableStateOf(false) }
    var bigCode by remember { mutableStateOf(false) }
    if (editing && privateInfo != null) {
        EditPrivateScreen(privateInfo, onSavePrivate) { editing = false }
        return
    }
    if (bigCode) Dialog(onDismissRequest = { bigCode = false }) {
        val code = remember { PersonCode.qr(PersonCode.of(user.nip, user.name, user.roleName), 720).asImageBitmap() }
        Column(Modifier.background(Color.White, RoundedCornerShape(16.dp)).padding(20.dp), horizontalAlignment = Alignment.CenterHorizontally) {
            Image(code, contentDescription = "Kode QR kartu petugas", Modifier.size(240.dp))
            Text("${user.name}, ${user.nip}", style = MaterialTheme.typography.titleMedium, color = Color(0xFF14263D), textAlign = TextAlign.Center)
        }
    }
    val isDark = themeMode == ThemeMode.DARK
    Page {
        item { ScreenTitle(if (user.isStaff) "Profil" else "Profil Petugas", icon = Icons.Rounded.Person) }
        item {
            FlatCard {
                Row(horizontalArrangement = Arrangement.spacedBy(14.dp), verticalAlignment = Alignment.CenterVertically) {
                    UserPhoto(user, Modifier.size(width = 100.dp, height = 124.dp), RoundedCornerShape(12.dp))
                    Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(5.dp)) {
                        Text(user.name, style = MaterialTheme.typography.headlineSmall)
                        Text(if (user.isStaff) user.roleName else user.division.label, style = MaterialTheme.typography.bodyMedium)
                        StatusPill(if (user.isActive) "Aktif" else user.statusLabel, if (user.isActive) StatusTone.SUCCESS else StatusTone.WARNING)
                        Text("ID : ${user.nip}", style = MaterialTheme.typography.bodySmall)
                        if (privateInfo?.vendor?.isNotBlank() == true) Text("Vendor : ${privateInfo.vendor}", style = MaterialTheme.typography.bodySmall)
                    }
                    val code = remember(user.nip, user.name) { PersonCode.qr(PersonCode.of(user.nip, user.name, user.roleName)).asImageBitmap() }
                    Image(code, contentDescription = "Kode QR kartu petugas, ketuk untuk memperbesar", Modifier.size(64.dp).clip(RoundedCornerShape(8.dp)).clickable { bigCode = true })
                }
            }
        }
        if (privateInfo != null) item {
            SectionPanel("Informasi Pribadi", Icons.Rounded.Badge, trailing = "Ubah", onTrailing = { editing = true }, contentPadding = PaddingValues(horizontal = 14.dp, vertical = 4.dp)) {
                InfoRow(Icons.Rounded.Badge, "NIK", privateInfo.nik.ifBlank { "Belum diisi" })
                InfoRow(Icons.Rounded.Cake, "Tempat, Tgl Lahir", privateInfo.birth.ifBlank { "Belum diisi" })
                InfoRow(Icons.Rounded.Phone, "No. HP", privateInfo.phone.ifBlank { "Belum diisi" })
                InfoRow(Icons.Rounded.LocationOn, "Alamat", privateInfo.address.ifBlank { "Belum diisi" }, last = true)
            }
        }
        item {
            SectionPanel("Informasi Penugasan", Icons.Rounded.Work, contentPadding = PaddingValues(horizontal = 14.dp, vertical = 4.dp)) {
                InfoRow(Icons.Rounded.Apartment, "Unit Kerja", "BPS Kab. Bengkulu Tengah")
                if (!user.isStaff) {
                    InfoRow(Icons.Rounded.CleaningServices, "Jenis Layanan", user.division.label)
                    if (user.zoneName.isNotBlank()) InfoRow(Icons.Rounded.LocationOn, "Area Tugas", user.zoneName)
                    if (privateInfo?.contractStart?.isNotBlank() == true || privateInfo?.contractEnd?.isNotBlank() == true) InfoRow(
                        Icons.Rounded.CalendarMonth, "Masa Kontrak",
                        listOf(privateInfo.contractStart, privateInfo.contractEnd).joinToString(" – ") { if (it.isBlank()) "…" else WorkTime.dayLabel(it) }
                    )
                    if (user.supervisorName.trim().length > 1) InfoRow(Icons.Rounded.SupervisorAccount, "Supervisor", user.supervisorName)
                }
                InfoRow(Icons.Rounded.Email, "Email", user.email, last = true)
            }
        }
        if (performance != null) item {
            SectionPanel("Kinerja Pribadi (${WorkTime.shortMonth(WorkTime.dateKey().take(7))})", Icons.Rounded.BarChart, trailing = "Lihat Detail", onTrailing = onOpenPerformance) { PerformanceRings(performance, tasksToday) }
        }
        item { SecurityPanel() }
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

@Composable
private fun EditPrivateScreen(info: PrivateInfo, onSave: suspend (PrivateInfo) -> Result<Unit>, onBack: () -> Unit) {
    var nik by rememberSaveable { mutableStateOf(info.nik) }
    var birth by rememberSaveable { mutableStateOf(info.birth) }
    var phone by rememberSaveable { mutableStateOf(info.phone) }
    var address by rememberSaveable { mutableStateOf(info.address) }
    val nikOk = nik.isEmpty() || nik.length == 16
    BackHandler(onBack = onBack)
    Page {
        item { ScreenTitle("Informasi Pribadi", onBack, icon = Icons.Rounded.Badge, plain = true) }
        item { Text("Hanya Anda dan Manajer yang bisa melihat data ini.", color = MaterialTheme.colorScheme.onSurfaceVariant) }
        item { FormField("NIK (16 angka)", nik, { v -> nik = v.filter { it.isDigit() } }, maxLength = 16, keyboard = KeyboardType.Number) }
        if (!nikOk) item { Text("NIK harus 16 angka, sekarang ${nik.length}", color = SipantauThemeTokens.status.dangerText) }
        item { FormField("Tempat, tanggal lahir", birth, { birth = it }, maxLength = 80) }
        item { FormField("No. HP", phone, { v -> phone = v.filter { it.isDigit() || it in "+- " } }, maxLength = 30, keyboard = KeyboardType.Phone) }
        item { FormField("Alamat", address, { address = it }, maxLength = 300, minLines = 2) }
        item {
            SubmitButton("Simpan", enabled = nikOk, uploadProgress = null, icon = Icons.Rounded.Check, onSubmit = { onSave(info.copy(nik = nik, birth = birth, phone = phone, address = address)) }, onSuccess = onBack)
        }
    }
}

/** Kata sandi dan pemindai sidik jari atau wajah, sebagai pilihan selain Google. */
@Composable
private fun SecurityPanel() {
    val context = LocalContext.current
    val auth = remember { runCatching { Firebase.auth }.getOrNull() } ?: return
    val scope = rememberCoroutineScope()
    var has by remember { mutableStateOf(PasswordLogin.hasPassword(auth)) }
    var scanOn by remember { mutableStateOf(PasswordLogin.hasBiometricLogin(context)) }
    var asking by remember { mutableStateOf(false) }
    var message by remember { mutableStateOf<String?>(null) }
    SectionPanel("Keamanan Akun", Icons.Rounded.Lock, contentPadding = PaddingValues(0.dp)) {
        GroupRow(onClick = { asking = true }, showDivider = true, inset = 14.dp) {
            Text(if (has) "Ganti kata sandi" else "Buat kata sandi", Modifier.weight(1f), style = MaterialTheme.typography.bodyMedium)
        }
        Row(Modifier.padding(horizontal = 14.dp, vertical = 12.dp), verticalAlignment = Alignment.CenterVertically) {
            Text("Masuk dengan sidik jari atau wajah", Modifier.weight(1f), style = MaterialTheme.typography.bodyMedium)
            if (scanOn) TextButton(onClick = { PasswordLogin.forgetBiometric(context); scanOn = false }) { Text("Matikan") }
            else Text(if (PasswordLogin.canUseBiometric(context)) "Atur lewat kata sandi" else "Belum ada di HP ini", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
        message?.let { Text(it, Modifier.padding(start = 14.dp, end = 14.dp, bottom = 12.dp), style = MaterialTheme.typography.bodySmall) }
    }
    if (asking) {
        var first by remember { mutableStateOf("") }
        var again by remember { mutableStateOf("") }
        var error by remember { mutableStateOf<String?>(null) }
        var saving by remember { mutableStateOf(false) }
        AlertDialog(
            onDismissRequest = { if (!saving) asking = false },
            title = { Text(if (has) "Ganti kata sandi" else "Buat kata sandi") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    FormField("Kata sandi baru", first, { first = it }, keyboard = KeyboardType.Password, transform = PasswordVisualTransformation())
                    FormField("Ulangi kata sandi", again, { again = it }, keyboard = KeyboardType.Password, transform = PasswordVisualTransformation())
                    Text("Minimal ${PasswordLogin.MIN_LENGTH} huruf atau angka", style = MaterialTheme.typography.bodySmall)
                    error?.let { Text(it, color = SipantauThemeTokens.status.dangerText, style = MaterialTheme.typography.bodySmall) }
                }
            },
            confirmButton = {
                TextButton(enabled = !saving && first.length >= PasswordLogin.MIN_LENGTH, onClick = {
                    if (first != again) error = "Kedua kata sandi tidak sama."
                    else scope.launch {
                        saving = true
                        PasswordLogin.setPassword(auth, first).onSuccess {
                            has = true
                            asking = false
                            message = "Kata sandi tersimpan. Masuk berikutnya bisa memakai ID petugas."
                            val activity = context as? FragmentActivity
                            if (activity != null && PasswordLogin.canUseBiometric(context)) PasswordLogin.enableBiometric(activity, first) { e ->
                                scanOn = e == null
                                if (e == null) message = "Sidik jari atau wajah sudah aktif."
                            }
                        }.onFailure { error = it.message }
                        saving = false
                    }
                }) { Text("Simpan") }
            },
            dismissButton = { TextButton(enabled = !saving, onClick = { asking = false }) { Text("Batal") } }
        )
    }
}
