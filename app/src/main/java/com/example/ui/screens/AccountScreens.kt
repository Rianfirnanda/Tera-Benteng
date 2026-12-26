package com.example.ui.screens

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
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
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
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
            verticalArrangement = Arrangement.spacedBy(14.dp)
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

    CenteredPage {
        BpsLogo(heightDp = 64)
        Text("Tera Benteng", style = MaterialTheme.typography.displaySmall)
        Text(
            "BPS Kabupaten Bengkulu Tengah",
            style = MaterialTheme.typography.bodyLarge,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )
        Spacer(Modifier.height(20.dp))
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
            shape = RoundedCornerShape(14.dp),
            modifier = Modifier.fillMaxWidth().heightIn(min = 52.dp).testTag("google_sign_in_button")
        ) {
            if (!busy) {
                Box(Modifier.size(24.dp).clip(CircleShape).background(Color.White), contentAlignment = Alignment.Center) {
                    Image(painterResource(R.drawable.ic_google_g), contentDescription = null, modifier = Modifier.size(15.dp))
                }
                Spacer(Modifier.width(10.dp))
            }
            Text(if (busy) "Memeriksa akun..." else "Masuk dengan Google", style = MaterialTheme.typography.labelLarge)
        }
        LastCrashDiagnosticCard()
    }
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
        Choices(listOf(Division.CLEANING to "Cleaning", Division.SECURITY to "Security"), division, { division = it })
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
        BpsLogo(heightDp = 56)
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
    onLogout: () -> Unit
) {
    var confirm by remember { mutableStateOf(false) }
    Page {
        item { ScreenTitle("Profil") }
        item {
            FlatCard {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(14.dp)) {
                    Box(
                        Modifier.size(60.dp).clip(CircleShape).background(MaterialTheme.colorScheme.primaryContainer),
                        contentAlignment = Alignment.Center
                    ) {
                        Text(
                            user.name.split(" ").filter { it.isNotBlank() }.take(2).joinToString("") { it.take(1).uppercase() },
                            style = MaterialTheme.typography.titleLarge, color = MaterialTheme.colorScheme.primary
                        )
                    }
                    Column(Modifier.weight(1f)) {
                        Text(user.name, style = MaterialTheme.typography.titleLarge)
                        Text(user.roleLabel, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        Text("NIP ${user.nip}", style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                }
            }
        }
        if (links.isNotEmpty()) {
            item {
                FlatCard(contentPadding = androidx.compose.foundation.layout.PaddingValues(0.dp)) {
                    links.forEachIndexed { i, link ->
                        GroupRow(onClick = link.onClick, showDivider = i < links.lastIndex) {
                            Text(link.label, Modifier.weight(1f), style = MaterialTheme.typography.bodyLarge)
                        }
                    }
                }
            }
        }
        item {
            FlatCard {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text("Tampilan gelap", Modifier.weight(1f), style = MaterialTheme.typography.bodyLarge)
                    Switch(
                        checked = themeMode == ThemeMode.DARK,
                        onCheckedChange = { onToggleTheme(if (it) ThemeMode.DARK else ThemeMode.LIGHT) },
                        thumbContent = {},
                        colors = SwitchDefaults.colors(
                            checkedThumbColor = Color.White, checkedTrackColor = Color(0xFF34C759),
                            uncheckedThumbColor = Color.White, uncheckedBorderColor = Color.Transparent
                        )
                    )
                }
            }
        }
        item { LastCrashDiagnosticCard() }
        item { SecondaryFlatButton("Keluar", onClick = { confirm = true }, contentColor = MaterialTheme.colorScheme.error, modifier = Modifier.testTag("logout")) }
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
