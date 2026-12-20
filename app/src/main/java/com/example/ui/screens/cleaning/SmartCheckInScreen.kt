package com.example.ui.screens.cleaning

import android.Manifest
import android.content.pm.PackageManager
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.automirrored.rounded.Logout
import androidx.compose.material.icons.rounded.CameraAlt
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.ErrorOutline
import androidx.compose.material.icons.rounded.GpsFixed
import androidx.compose.material.icons.rounded.LocationOff
import androidx.compose.material.icons.rounded.MyLocation
import androidx.compose.material.icons.rounded.Shield
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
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
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.core.content.ContextCompat
import com.example.data.AttendanceState
import com.example.data.GpsTestMode
import com.example.data.LiveGpsReading
import com.example.data.OfficeConfig
import com.example.ui.components.FlatCard
import com.example.ui.components.LocalPhotoPreview
import com.example.ui.components.PrimaryFlatButton
import com.example.ui.components.SecondaryFlatButton
import com.example.ui.components.StatusChip
import com.example.ui.components.StatusTone
import com.example.ui.theme.SipantauThemeTokens
import com.example.ui.theme.tabular
import com.example.utils.PhotoWatermarkHelper
import kotlinx.coroutines.launch
import java.io.File

@Composable
fun SmartCheckInScreen(
    attendance: AttendanceState,
    gpsReading: LiveGpsReading,
    gpsTestMode: GpsTestMode,
    onChangeGpsMode: (GpsTestMode) -> Unit,
    onCaptureSelfie: suspend (sourceFile: File?, simulateOnly: Boolean) -> String,
    onConfirmCheckIn: (selfiePhotoPath: String) -> Unit,
    onCheckOut: () -> Unit,
    onBack: () -> Unit,
    modifier: Modifier = Modifier
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val statusColors = SipantauThemeTokens.status

    var selfiePath by remember { mutableStateOf(attendance.selfiePhotoPath) }
    var pendingTempFile by remember { mutableStateOf<File?>(null) }
    var cameraWarning by remember { mutableStateOf<String?>(null) }

    val takePictureLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.TakePicture()
    ) { success ->
        val file = pendingTempFile
        if (success && file != null) {
            scope.launch {
                selfiePath = onCaptureSelfie(file, false)
                cameraWarning = null
            }
        } else {
            cameraWarning = "Pengambilan swafoto dibatalkan atau kamera tidak tersedia di emulator."
        }
    }

    val cameraPermissionLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestPermission()
    ) { granted ->
        if (granted) {
            runCatching {
                val (file, uri) = PhotoWatermarkHelper.createTempCameraUri(context, "selfie")
                pendingTempFile = file
                takePictureLauncher.launch(uri)
            }.onFailure {
                cameraWarning = "Kamera perangkat tidak dapat dibuka. Gunakan tombol simulasi kamera untuk pengujian."
            }
        } else {
            cameraWarning = "Izin kamera wajib diberikan untuk mengambil swafoto langsung (tanpa galeri)."
        }
    }

    val locationPermissionLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestMultiplePermissions()
    ) {
        onChangeGpsMode(GpsTestMode.REAL_GPS)
    }

    LaunchedEffect(Unit) {
        onChangeGpsMode(gpsTestMode)
    }

    val canCheckIn = !gpsReading.isMockDetected &&
        gpsReading.isInsideGeofence &&
        !selfiePath.isNullOrBlank()

    LazyColumn(
        modifier = modifier
            .fillMaxSize()
            .background(MaterialTheme.colorScheme.background),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(4.dp)
            ) {
                IconButton(onClick = onBack) {
                    Icon(
                        imageVector = Icons.AutoMirrored.Rounded.ArrowBack,
                        contentDescription = "Kembali"
                    )
                }
                Column {
                    Text(
                        text = "Smart Shift Check-in",
                        style = MaterialTheme.typography.headlineSmall,
                        color = MaterialTheme.colorScheme.onSurface
                    )
                    Text(
                        text = "Validasi radius Haversine ≤ 50 m & Anti Fake GPS",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
            }
        }

        // GPS Test Mode Switcher (for testing inside streaming emulator)
        item {
            FlatCard(contentPadding = PaddingValues(12.dp)) {
                Text(
                    text = "Sumber koordinat GPS (pengujian emulator)",
                    style = MaterialTheme.typography.labelLarge,
                    color = MaterialTheme.colorScheme.onSurface
                )
                Spacer(modifier = Modifier.height(6.dp))
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    GpsTestMode.entries.forEach { mode ->
                        val selected = mode == gpsTestMode
                        FilterChip(
                            selected = selected,
                            onClick = {
                                if (mode == GpsTestMode.REAL_GPS) {
                                    locationPermissionLauncher.launch(
                                        arrayOf(
                                            Manifest.permission.ACCESS_FINE_LOCATION,
                                            Manifest.permission.ACCESS_COARSE_LOCATION
                                        )
                                    )
                                } else {
                                    onChangeGpsMode(mode)
                                }
                            },
                            label = {
                                Text(
                                    text = when (mode) {
                                        GpsTestMode.REAL_GPS -> "GPS perangkat"
                                        GpsTestMode.SIM_INSIDE -> "Dalam area (12 m)"
                                        GpsTestMode.SIM_OUTSIDE -> "Luar area (148 m)"
                                        GpsTestMode.SIM_MOCK -> "Fake GPS aktif"
                                    },
                                    style = MaterialTheme.typography.labelMedium
                                )
                            },
                            shape = CircleShape,
                            modifier = Modifier
                                .heightIn(min = 48.dp)
                                .testTag("gps_mode_${mode.name}"),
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
            }
        }

        // Geofence & Anti Fake GPS validation card
        item {
            val isInvalid = gpsReading.isMockDetected || !gpsReading.isInsideGeofence
            FlatCard(
                containerColor = if (isInvalid) MaterialTheme.colorScheme.errorContainer else statusColors.successContainer,
                borderColor = if (isInvalid) MaterialTheme.colorScheme.error.copy(alpha = 0.55f) else statusColors.success.copy(alpha = 0.45f)
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Icon(
                        imageVector = when {
                            gpsReading.isMockDetected -> Icons.Rounded.ErrorOutline
                            !gpsReading.isInsideGeofence -> Icons.Rounded.LocationOff
                            else -> Icons.Rounded.GpsFixed
                        },
                        contentDescription = null,
                        tint = if (isInvalid) statusColors.dangerText else statusColors.successText,
                        modifier = Modifier.size(24.dp)
                    )
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = when {
                                gpsReading.isMockDetected -> "Peringatan: Fake GPS / Mock Location terdeteksi"
                                !gpsReading.isInsideGeofence -> "Peringatan: Di luar radius kantor (${gpsReading.distanceMeters} m)"
                                else -> "Lokasi valid • Dalam area kantor (${gpsReading.distanceMeters} m)"
                            },
                            style = MaterialTheme.typography.titleSmall.tabular().copy(fontWeight = FontWeight.SemiBold),
                            color = if (isInvalid) statusColors.dangerText else statusColors.successText
                        )
                        Text(
                            text = when {
                                gpsReading.isMockDetected -> "Matikan aplikasi lokasi palsu / Mock Location. Tombol Check-in dinonaktifkan."
                                !gpsReading.isInsideGeofence -> "Dekati kantor BPS (maksimal ${OfficeConfig.MAX_GEOFENCE_RADIUS_METERS.toInt()} m). Tombol Check-in dinonaktifkan."
                                else -> "Anti Fake GPS aman • Jarak Haversine ${gpsReading.distanceMeters} m ≤ 50 m."
                            },
                            style = MaterialTheme.typography.bodySmall,
                            color = if (isInvalid) statusColors.dangerText else statusColors.successText
                        )
                    }
                }

                Spacer(modifier = Modifier.height(10.dp))

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = "Koordinat: ${OfficeConfig.formatCoordinates(gpsReading.latitude, gpsReading.longitude)}",
                        style = MaterialTheme.typography.labelSmall.tabular(),
                        color = if (isInvalid) statusColors.dangerText else statusColors.successText
                    )
                    StatusChip(
                        label = if (gpsReading.isMockDetected) "Mock aktif" else "GPS asli",
                        icon = Icons.Rounded.Shield,
                        tone = if (gpsReading.isMockDetected) StatusTone.DANGER else StatusTone.SUCCESS
                    )
                }

                Spacer(modifier = Modifier.height(4.dp))
                Text(
                    text = "Titik pusat kantor: ${OfficeConfig.formatCoordinates(OfficeConfig.OFFICE_LAT, OfficeConfig.OFFICE_LNG)}",
                    style = MaterialTheme.typography.labelSmall.tabular(),
                    color = if (isInvalid) statusColors.dangerText.copy(alpha = 0.85f) else statusColors.successText.copy(alpha = 0.85f)
                )
            }
        }

        // Camera-only Selfie capture card (no gallery)
        item {
            FlatCard {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = "Swafoto Check-in (wajib)",
                            style = MaterialTheme.typography.titleMedium,
                            color = MaterialTheme.colorScheme.onSurface
                        )
                        Text(
                            text = "Diambil langsung dari kamera tanpa akses galeri, ber-watermark permanen.",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                    if (!selfiePath.isNullOrBlank()) {
                        StatusChip("Siap", Icons.Rounded.CheckCircle, StatusTone.SUCCESS)
                    }
                }

                Spacer(modifier = Modifier.height(10.dp))

                LocalPhotoPreview(
                    photoPath = selfiePath,
                    contentDescription = "Pratinjau swafoto check-in ber-watermark",
                    placeholderText = "Belum ada swafoto check-in",
                    height = 200.dp
                )

                if (cameraWarning != null) {
                    Spacer(modifier = Modifier.height(8.dp))
                    Text(
                        text = cameraWarning!!,
                        style = MaterialTheme.typography.bodySmall,
                        color = statusColors.warningText
                    )
                }

                Spacer(modifier = Modifier.height(12.dp))

                PrimaryFlatButton(
                    text = if (selfiePath.isNullOrBlank()) "Ambil swafoto dari kamera" else "Ambil ulang swafoto",
                    onClick = {
                        val hasCam = ContextCompat.checkSelfPermission(
                            context,
                            Manifest.permission.CAMERA
                        ) == PackageManager.PERMISSION_GRANTED
                        if (hasCam) {
                            runCatching {
                                val (file, uri) = PhotoWatermarkHelper.createTempCameraUri(context, "selfie")
                                pendingTempFile = file
                                takePictureLauncher.launch(uri)
                            }.onFailure {
                                cameraWarning = "Kamera tidak tersedia di perangkat ini. Gunakan simulasi kamera."
                            }
                        } else {
                            cameraPermissionLauncher.launch(Manifest.permission.CAMERA)
                        }
                    },
                    leadingIcon = Icons.Rounded.CameraAlt,
                    modifier = Modifier.testTag("checkin_take_selfie_button")
                )

                Spacer(modifier = Modifier.height(8.dp))

                SecondaryFlatButton(
                    text = "Simulasi kamera swafoto (emulator)",
                    onClick = {
                        scope.launch {
                            selfiePath = onCaptureSelfie(null, true)
                            cameraWarning = null
                        }
                    },
                    leadingIcon = Icons.Rounded.MyLocation,
                    modifier = Modifier.testTag("checkin_simulate_selfie_button")
                )
            }
        }

        // Submit Check-in / Check-out
        item {
            PrimaryFlatButton(
                text = "Konfirmasi Check-in",
                onClick = {
                    val path = selfiePath ?: return@PrimaryFlatButton
                    onConfirmCheckIn(path)
                    onBack()
                },
                enabled = canCheckIn,
                leadingIcon = Icons.Rounded.CheckCircle,
                containerColor = statusColors.success,
                modifier = Modifier.testTag("checkin_confirm_button")
            )

            if (!canCheckIn) {
                Spacer(modifier = Modifier.height(6.dp))
                Text(
                    text = when {
                        gpsReading.isMockDetected -> "Dinonaktifkan: nonaktifkan Fake GPS / Mock Location terlebih dahulu."
                        !gpsReading.isInsideGeofence -> "Dinonaktifkan: perangkat berada di luar radius 50 meter."
                        selfiePath.isNullOrBlank() -> "Dinonaktifkan: ambil swafoto langsung terlebih dahulu."
                        else -> ""
                    },
                    style = MaterialTheme.typography.bodySmall,
                    color = statusColors.dangerText
                )
            }

            if (attendance.isCheckedIn) {
                Spacer(modifier = Modifier.height(10.dp))
                SecondaryFlatButton(
                    text = "Check-out shift hari ini",
                    onClick = {
                        onCheckOut()
                        onBack()
                    },
                    leadingIcon = Icons.AutoMirrored.Rounded.Logout,
                    borderColor = MaterialTheme.colorScheme.outline,
                    contentColor = MaterialTheme.colorScheme.onSurfaceVariant,
                    modifier = Modifier.testTag("checkin_checkout_button")
                )
            }
            Spacer(modifier = Modifier.height(16.dp))
        }
    }
}
