package com.example.ui.screens.login

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.AccountCircle
import androidx.compose.material.icons.rounded.Badge
import androidx.compose.material.icons.rounded.CleaningServices
import androidx.compose.material.icons.rounded.CloudDone
import androidx.compose.material.icons.rounded.ErrorOutline
import androidx.compose.material.icons.rounded.GpsFixed
import androidx.compose.material.icons.rounded.LocationOn
import androidx.compose.material.icons.rounded.Person
import androidx.compose.material.icons.rounded.QrCodeScanner
import androidx.compose.material.icons.rounded.Schedule
import androidx.compose.material.icons.rounded.Security
import androidx.compose.material.icons.rounded.SupervisorAccount
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.example.R
import com.example.data.Division
import com.example.data.firebase.AuthHelper
import com.example.ui.components.BrandMark
import com.example.ui.components.FlatCard
import com.example.ui.components.PrimaryFlatButton
import com.example.ui.components.SecondaryFlatButton
import com.example.ui.components.StatusChip
import com.example.ui.components.StatusTone
import com.example.ui.theme.SipantauThemeTokens
import kotlinx.coroutines.launch

@Composable
fun LoginScreen(
    isLoading: Boolean,
    errorMessage: String?,
    onGoogleIdToken: (String) -> Unit,
    onAuthError: (String) -> Unit,
    onClearError: () -> Unit,
    modifier: Modifier = Modifier
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val statusColors = SipantauThemeTokens.status
    var isLaunchingSheet by remember { mutableStateOf(false) }

    // Silent auto sign-in for previously authorized accounts
    LaunchedEffect(Unit) {
        AuthHelper.attemptAutoSignIn(
            context = context,
            onIdToken = onGoogleIdToken
        )
    }

    Box(
        modifier = modifier
            .fillMaxSize()
            .background(MaterialTheme.colorScheme.background)
            .safeDrawingPadding(),
        contentAlignment = Alignment.TopCenter
    ) {
        Column(
            modifier = Modifier
                .widthIn(max = 520.dp)
                .fillMaxSize()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 20.dp, vertical = 28.dp),
            verticalArrangement = Arrangement.spacedBy(20.dp)
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                BrandMark(sizeDp = 48)
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = stringResource(R.string.app_name),
                        style = MaterialTheme.typography.headlineSmall,
                        color = MaterialTheme.colorScheme.onSurface
                    )
                    Text(
                        text = stringResource(R.string.app_tagline),
                        style = MaterialTheme.typography.labelSmall,
                        color = MaterialTheme.colorScheme.primary
                    )
                    Text(
                        text = stringResource(R.string.bps_office_name),
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
            }

            StatusChip(
                label = "Terhubung ke Firebase tera-benteng",
                icon = Icons.Rounded.CloudDone,
                tone = StatusTone.SUCCESS
            )

            FlatCard(contentPadding = PaddingValues(20.dp)) {
                Text(
                    text = "Masuk akun petugas",
                    style = MaterialTheme.typography.titleLarge,
                    color = MaterialTheme.colorScheme.onSurface
                )
                Spacer(modifier = Modifier.height(6.dp))
                Text(
                    text = "Gunakan akun Google Anda untuk mengakses absensi GPS, checklist QR, patroli, logbook tamu, dan pelaporan insiden secara real-time.",
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )

                Spacer(modifier = Modifier.height(16.dp))

                FeatureBullet(Icons.Rounded.GpsFixed, "Check-in GPS real-time (radius 50 m & Anti Fake GPS)")
                Spacer(modifier = Modifier.height(8.dp))
                FeatureBullet(Icons.Rounded.QrCodeScanner, "Checklist ruangan & patroli QR tersinkron ke Firestore")
                Spacer(modifier = Modifier.height(8.dp))
                FeatureBullet(Icons.Rounded.Security, "Satu database dengan Web Dashboard BPS Bengkulu Tengah")

                if (!errorMessage.isNullOrBlank()) {
                    Spacer(modifier = Modifier.height(14.dp))
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .background(
                                MaterialTheme.colorScheme.errorContainer,
                                RoundedCornerShape(8.dp)
                            )
                            .padding(10.dp),
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalAlignment = Alignment.Top
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.ErrorOutline,
                            contentDescription = null,
                            tint = statusColors.dangerText,
                            modifier = Modifier.size(18.dp)
                        )
                        Text(
                            text = errorMessage,
                            style = MaterialTheme.typography.bodySmall,
                            color = statusColors.dangerText
                        )
                    }
                }

                Spacer(modifier = Modifier.height(18.dp))

                if (isLoading || isLaunchingSheet) {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(50.dp),
                        contentAlignment = Alignment.Center
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            CircularProgressIndicator(
                                modifier = Modifier.size(20.dp),
                                strokeWidth = 2.dp,
                                color = MaterialTheme.colorScheme.primary
                            )
                            Text(
                                text = "Memverifikasi akun Google...",
                                style = MaterialTheme.typography.labelLarge,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                    }
                } else {
                    PrimaryFlatButton(
                        text = "Masuk dengan Google",
                        onClick = {
                            onClearError()
                            isLaunchingSheet = true
                            scope.launch {
                                AuthHelper.launchGoogleSignIn(
                                    context = context,
                                    onIdToken = { token ->
                                        isLaunchingSheet = false
                                        onGoogleIdToken(token)
                                    },
                                    onCancelled = {
                                        isLaunchingSheet = false
                                    },
                                    onError = { message ->
                                        isLaunchingSheet = false
                                        onAuthError(message)
                                    }
                                )
                            }
                        },
                        leadingIcon = Icons.Rounded.AccountCircle,
                        modifier = Modifier.testTag("google_sign_in_button")
                    )
                }
            }

            Text(
                text = "Aplikasi produksi aktif • Tanpa mode simulasi • Data tersimpan aman di Firebase Cloud Firestore.",
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
        }
    }
}

@Composable
private fun FeatureBullet(
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    text: String
) {
    Row(
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        Icon(
            imageVector = icon,
            contentDescription = null,
            tint = MaterialTheme.colorScheme.primary,
            modifier = Modifier.size(18.dp)
        )
        Text(
            text = text,
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurface
        )
    }
}

@Composable
fun ProfileOnboardingScreen(
    email: String,
    initialName: String,
    deviceId: String,
    isSaving: Boolean,
    errorMessage: String?,
    onSubmit: (
        nip: String,
        nama: String,
        division: Division,
        shiftCode: String,
        shiftTimeRange: String,
        zoneName: String,
        supervisorName: String
    ) -> Unit,
    onSignOut: () -> Unit,
    modifier: Modifier = Modifier
) {
    var nip by remember { mutableStateOf("") }
    var nama by remember { mutableStateOf(initialName) }
    var division by remember { mutableStateOf(Division.CLEANING) }
    var shiftCode by remember { mutableStateOf("Pagi") }
    var shiftTime by remember { mutableStateOf("07.00 - 15.00 WIB") }
    var zoneName by remember { mutableStateOf("Lantai 1 & Area Layanan") }
    var supervisor by remember { mutableStateOf("Supervisor BPS") }
    var localError by remember { mutableStateOf<String?>(null) }

    Box(
        modifier = modifier
            .fillMaxSize()
            .background(MaterialTheme.colorScheme.background)
            .safeDrawingPadding(),
        contentAlignment = Alignment.TopCenter
    ) {
        Column(
            modifier = Modifier
                .widthIn(max = 560.dp)
                .fillMaxSize()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 20.dp, vertical = 24.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            Text(
                text = "Lengkapi profil petugas",
                style = MaterialTheme.typography.headlineSmall,
                color = MaterialTheme.colorScheme.onSurface
            )
            Text(
                text = "Akun Google terverifikasi ($email). Data ini disimpan sekali ke Firestore tera-benteng dan terikat ke perangkat ($deviceId).",
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )

            FlatCard {
                Text(
                    text = "Pilih divisi kerja",
                    style = MaterialTheme.typography.labelLarge,
                    color = MaterialTheme.colorScheme.onSurface
                )
                Spacer(modifier = Modifier.height(6.dp))
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Division.entries.forEach { item ->
                        val selected = item == division
                        FilterChip(
                            selected = selected,
                            onClick = {
                                division = item
                                if (item == Division.SECURITY && zoneName == "Lantai 1 & Area Layanan") {
                                    zoneName = "Pos Gerbang & Area Parkir"
                                } else if (item == Division.CLEANING && zoneName == "Pos Gerbang & Area Parkir") {
                                    zoneName = "Lantai 1 & Area Layanan"
                                }
                            },
                            label = {
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                                ) {
                                    Icon(
                                        imageVector = if (item == Division.CLEANING) {
                                            Icons.Rounded.CleaningServices
                                        } else {
                                            Icons.Rounded.Security
                                        },
                                        contentDescription = null,
                                        modifier = Modifier.size(16.dp)
                                    )
                                    Text(item.label, style = MaterialTheme.typography.labelMedium)
                                }
                            },
                            shape = CircleShape,
                            modifier = Modifier
                                .weight(1f)
                                .heightIn(min = 48.dp)
                                .testTag("onboard_div_${item.name}"),
                            border = BorderStroke(
                                1.dp,
                                if (selected) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.outline
                            ),
                            colors = FilterChipDefaults.filterChipColors(
                                selectedContainerColor = MaterialTheme.colorScheme.primaryContainer,
                                selectedLabelColor = MaterialTheme.colorScheme.primary
                            )
                        )
                    }
                }

                Spacer(modifier = Modifier.height(12.dp))

                OutlinedTextField(
                    value = nip,
                    onValueChange = {
                        nip = it
                        localError = null
                    },
                    label = { Text("NIP / ID petugas") },
                    placeholder = { Text("Contoh: CS-017 atau SEC-004") },
                    leadingIcon = { Icon(Icons.Rounded.Badge, contentDescription = null) },
                    singleLine = true,
                    shape = RoundedCornerShape(8.dp),
                    colors = OutlinedTextFieldDefaults.colors(
                        unfocusedBorderColor = MaterialTheme.colorScheme.outline,
                        focusedBorderColor = MaterialTheme.colorScheme.primary
                    ),
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag("onboard_nip_input")
                )

                Spacer(modifier = Modifier.height(10.dp))

                OutlinedTextField(
                    value = nama,
                    onValueChange = {
                        nama = it
                        localError = null
                    },
                    label = { Text("Nama lengkap") },
                    leadingIcon = { Icon(Icons.Rounded.Person, contentDescription = null) },
                    singleLine = true,
                    shape = RoundedCornerShape(8.dp),
                    colors = OutlinedTextFieldDefaults.colors(
                        unfocusedBorderColor = MaterialTheme.colorScheme.outline,
                        focusedBorderColor = MaterialTheme.colorScheme.primary
                    ),
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag("onboard_name_input")
                )

                Spacer(modifier = Modifier.height(10.dp))

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    OutlinedTextField(
                        value = shiftCode,
                        onValueChange = { shiftCode = it },
                        label = { Text("Shift") },
                        singleLine = true,
                        shape = RoundedCornerShape(8.dp),
                        colors = OutlinedTextFieldDefaults.colors(
                            unfocusedBorderColor = MaterialTheme.colorScheme.outline,
                            focusedBorderColor = MaterialTheme.colorScheme.primary
                        ),
                        modifier = Modifier.weight(0.42f)
                    )
                    OutlinedTextField(
                        value = shiftTime,
                        onValueChange = { shiftTime = it },
                        label = { Text("Jam kerja") },
                        leadingIcon = { Icon(Icons.Rounded.Schedule, contentDescription = null) },
                        singleLine = true,
                        shape = RoundedCornerShape(8.dp),
                        colors = OutlinedTextFieldDefaults.colors(
                            unfocusedBorderColor = MaterialTheme.colorScheme.outline,
                            focusedBorderColor = MaterialTheme.colorScheme.primary
                        ),
                        modifier = Modifier.weight(0.58f)
                    )
                }

                Spacer(modifier = Modifier.height(10.dp))

                OutlinedTextField(
                    value = zoneName,
                    onValueChange = { zoneName = it },
                    label = { Text("Zona penempatan") },
                    leadingIcon = { Icon(Icons.Rounded.LocationOn, contentDescription = null) },
                    singleLine = true,
                    shape = RoundedCornerShape(8.dp),
                    colors = OutlinedTextFieldDefaults.colors(
                        unfocusedBorderColor = MaterialTheme.colorScheme.outline,
                        focusedBorderColor = MaterialTheme.colorScheme.primary
                    ),
                    modifier = Modifier.fillMaxWidth()
                )

                Spacer(modifier = Modifier.height(10.dp))

                OutlinedTextField(
                    value = supervisor,
                    onValueChange = { supervisor = it },
                    label = { Text("Nama supervisor") },
                    leadingIcon = { Icon(Icons.Rounded.SupervisorAccount, contentDescription = null) },
                    singleLine = true,
                    shape = RoundedCornerShape(8.dp),
                    colors = OutlinedTextFieldDefaults.colors(
                        unfocusedBorderColor = MaterialTheme.colorScheme.outline,
                        focusedBorderColor = MaterialTheme.colorScheme.primary
                    ),
                    modifier = Modifier.fillMaxWidth()
                )

                val displayError = localError ?: errorMessage
                if (!displayError.isNullOrBlank()) {
                    Spacer(modifier = Modifier.height(10.dp))
                    Text(
                        text = displayError,
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.error
                    )
                }

                Spacer(modifier = Modifier.height(16.dp))

                PrimaryFlatButton(
                    text = if (isSaving) "Menyimpan profil..." else "Simpan & mulai bertugas",
                    enabled = !isSaving,
                    onClick = {
                        if (nip.trim().length < 2 || nama.trim().length < 2) {
                            localError = "NIP/ID petugas dan nama lengkap wajib diisi (minimal 2 karakter)."
                        } else {
                            onSubmit(nip, nama, division, shiftCode, shiftTime, zoneName, supervisor)
                        }
                    },
                    modifier = Modifier.testTag("onboard_submit_button")
                )

                Spacer(modifier = Modifier.height(8.dp))

                SecondaryFlatButton(
                    text = "Ganti akun Google",
                    enabled = !isSaving,
                    onClick = onSignOut,
                    borderColor = MaterialTheme.colorScheme.outline,
                    contentColor = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
        }
    }
}
