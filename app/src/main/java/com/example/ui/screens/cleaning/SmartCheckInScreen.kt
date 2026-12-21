package com.example.ui.screens.cleaning

import android.Manifest
import android.content.pm.PackageManager
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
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
import com.example.utils.LocationHelper
import com.example.utils.PhotoWatermarkHelper
import kotlinx.coroutines.launch
import java.io.File

@Composable
fun SmartCheckInScreen(
    attendance: AttendanceState,
    gpsReading: LiveGpsReading,
    uploadProgress: Float?,
    uploadStatusText: String?,
    onRefreshGps: suspend () -> Unit,
    onCaptureSelfie: suspend (sourceFile: File) -> String?,
    onConfirmCheckIn: suspend (selfiePhotoPath: String) -> Result<Unit>,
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
    var submitError by remember { mutableStateOf<String?>(null) }
    var isSubmitting by remember { mutableStateOf(false) }
    var isRefreshingGps by remember { mutableStateOf(false) }

    val takePictureLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.TakePicture()
    ) { success ->
        val file = pendingTempFile
        if (success && file != null) {
            scope.launch {
                val saved = onCaptureSelfie(file)
                if (saved != null) {
                    selfiePath = saved
                    cameraWarning = null
                } else {
                    cameraWarning = "Foto gagal diproses. Ulangi pengambilan swafoto dari kamera."
                }
            }
        } else {
            cameraWarning = "Pengambilan swafoto dibatalkan."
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
                cameraWarning = "Kamera perangkat tidak dapat dibuka."
            }
        } else {
            cameraWarning = "Izin kamera wajib diberikan untuk mengambil swafoto langsung (tanpa galeri)."
        }
    }

    val locationPermissionLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestMultiplePermissions()
    ) {
        scope.launch {
            isRefreshingGps = true
            onRefreshGps()
            isRefreshingGps = false
        }
    }

    LaunchedEffect(Unit) {
        if (!LocationHelper.hasLocationPermission(context)) {
            locationPermissionLauncher.launch(
                arrayOf(
                    Manifest.permission.ACCESS_FINE_LOCATION,
                    Manifest.permission.ACCESS_COARSE_LOCATION
                )
            )
        } else {
            isRefreshingGps = true
            onRefreshGps()
            isRefreshingGps = false
        }
    }

    val canCheckIn = gpsReading.isPermissionGranted &&
        gpsReading.hasFix &&
        !gpsReading.isMockDetected &&
        gpsReading.isInsideGeofence &&
        !selfiePath.isNullOrBlank()

    LazyColumn(
        modifier = modifier
            .fillMaxSize()
            .background(MaterialTheme.colorScheme.background),
        contentPadding = androidx.compose.foundation.layout.PaddingValues(16.dp),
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
                        text = "Validasi GPS asli Haversine ≤ ${OfficeConfig.activeRadiusMeters.toInt()} m & Anti Fake GPS",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
            }
        }

        // Real GPS Geofence & Anti Fake GPS validation card
        item {
            val isInvalid = !gpsReading.isPermissionGranted ||
                !gpsReading.hasFix ||
                gpsReading.isMockDetected ||
                !gpsReading.isInsideGeofence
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
                            !gpsReading.isPermissionGranted || !gpsReading.hasFix || !gpsReading.isInsideGeofence -> Icons.Rounded.LocationOff
                            else -> Icons.Rounded.GpsFixed
                        },
                        contentDescription = null,
                        tint = if (isInvalid) statusColors.dangerText else statusColors.successText,
                        modifier = Modifier.size(24.dp)
                    )
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = when {
                                !gpsReading.isPermissionGranted -> "Izin lokasi GPS belum diaktifkan"
                                !gpsReading.hasFix -> gpsReading.sourceLabel
                                gpsReading.isMockDetected -> "Peringatan: Fake GPS / Mock Location terdeteksi"
                                !gpsReading.isInsideGeofence -> "Di luar radius kantor (${gpsReading.distanceMeters} m)"
                                else -> "Lokasi valid • Dalam area kantor (${gpsReading.distanceMeters} m)"
                            },
                            style = MaterialTheme.typography.titleSmall.tabular().copy(fontWeight = FontWeight.SemiBold),
                            color = if (isInvalid) statusColors.dangerText else statusColors.successText
                        )
                        Text(
                            text = when {
                                !gpsReading.isPermissionGranted -> "Berikan izin lokasi agar jarak dari kantor BPS dapat divalidasi."
                                !gpsReading.hasFix -> "Pastikan layanan lokasi perangkat aktif lalu tekan perbarui."
                                gpsReading.isMockDetected -> "Matikan aplikasi lokasi palsu / Mock Location. Check-in dinonaktifkan."
                                !gpsReading.isInsideGeofence -> "Dekati kantor BPS (maksimal ${OfficeConfig.activeRadiusMeters.toInt()} m). Check-in dinonaktifkan."
                                else -> "Anti Fake GPS aman • Jarak Haversine ${gpsReading.distanceMeters} m ≤ ${OfficeConfig.activeRadiusMeters.toInt()} m."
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
                        text = if (gpsReading.hasFix) {
                            "GPS: ${OfficeConfig.formatCoordinates(gpsReading.latitude, gpsReading.longitude)}"
                        } else {
                            "GPS: belum terkunci"
                        },
                        style = MaterialTheme.typography.labelSmall.tabular(),
                        color = if (isInvalid) statusColors.dangerText else statusColors.successText
                    )
                    StatusChip(
                        label = when {
                            gpsReading.isMockDetected -> "Mock aktif"
                            gpsReading.hasFix -> "GPS asli"
                            else -> "Menunggu"
                        },
                        icon = Icons.Rounded.Shield,
                        tone = when {
                            gpsReading.isMockDetected -> StatusTone.DANGER
                            gpsReading.hasFix -> StatusTone.SUCCESS
                            else -> StatusTone.WARNING
                        }
                    )
                }

                Spacer(modifier = Modifier.height(4.dp))
                Text(
                    text = "Titik pusat kantor: ${OfficeConfig.formatCoordinates(OfficeConfig.activeLat, OfficeConfig.activeLng)}",
                    style = MaterialTheme.typography.labelSmall.tabular(),
                    color = if (isInvalid) statusColors.dangerText.copy(alpha = 0.85f) else statusColors.successText.copy(alpha = 0.85f)
                )

                Spacer(modifier = Modifier.height(10.dp))
                SecondaryFlatButton(
                    text = if (isRefreshingGps) "Memperbarui GPS..." else "Perbarui lokasi GPS",
                    enabled = !isRefreshingGps,
                    onClick = {
                        if (!LocationHelper.hasLocationPermission(context)) {
                            locationPermissionLauncher.launch(
                                arrayOf(
                                    Manifest.permission.ACCESS_FINE_LOCATION,
                                    Manifest.permission.ACCESS_COARSE_LOCATION
                                )
                            )
                        } else {
                            scope.launch {
                                isRefreshingGps = true
                                onRefreshGps()
                                isRefreshingGps = false
                            }
                        }
                    },
                    leadingIcon = Icons.Rounded.MyLocation,
                    modifier = Modifier.testTag("checkin_refresh_gps_button")
                )
            }
        }

        // Camera-only Selfie capture card (no gallery, no simulation)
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
                            text = "Diambil langsung dari kamera perangkat tanpa akses galeri, ber-watermark permanen.",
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
                                cameraWarning = "Kamera tidak tersedia pada perangkat ini."
                            }
                        } else {
                            cameraPermissionLauncher.launch(Manifest.permission.CAMERA)
                        }
                    },
                    leadingIcon = Icons.Rounded.CameraAlt,
                    modifier = Modifier.testTag("checkin_take_selfie_button")
                )
            }
        }

        // Submit Check-in / Check-out
        item {
            if (isSubmitting || uploadStatusText != null) {
                FlatCard {
                    Text(
                        text = uploadStatusText ?: "Mengunggah swafoto...",
                        style = MaterialTheme.typography.bodySmall.copy(fontWeight = FontWeight.SemiBold),
                        color = MaterialTheme.colorScheme.primary
                    )
                    Spacer(modifier = Modifier.height(8.dp))
                    com.example.ui.components.FlatProgressBar(
                        progress = uploadProgress ?: 0.15f,
                        indicatorColor = MaterialTheme.colorScheme.primary
                    )
                }
                Spacer(modifier = Modifier.height(10.dp))
            }

            if (submitError != null) {
                Text(
                    text = submitError!!,
                    style = MaterialTheme.typography.bodySmall,
                    color = statusColors.dangerText
                )
                Spacer(modifier = Modifier.height(6.dp))
            }

            PrimaryFlatButton(
                text = when {
                    isSubmitting -> "Mengunggah & menyimpan..."
                    submitError != null -> "Coba lagi Konfirmasi Check-in"
                    else -> "Konfirmasi Check-in"
                },
                onClick = {
                    val path = selfiePath ?: return@PrimaryFlatButton
                    scope.launch {
                        isSubmitting = true
                        submitError = null
                        val res = onConfirmCheckIn(path)
                        isSubmitting = false
                        if (res.isSuccess) {
                            onBack()
                        } else {
                            submitError = res.exceptionOrNull()?.message
                                ?: "Gagal menyimpan check-in. Silakan coba lagi."
                        }
                    }
                },
                enabled = canCheckIn && !isSubmitting,
                leadingIcon = Icons.Rounded.CheckCircle,
                containerColor = statusColors.success,
                modifier = Modifier.testTag("checkin_confirm_button")
            )

            if (!canCheckIn && !isSubmitting) {
                Spacer(modifier = Modifier.height(6.dp))
                Text(
                    text = when {
                        !gpsReading.isPermissionGranted -> "Dinonaktifkan: aktifkan izin lokasi GPS terlebih dahulu."
                        !gpsReading.hasFix -> "Dinonaktifkan: tunggu sinyal GPS perangkat terkunci."
                        gpsReading.isMockDetected -> "Dinonaktifkan: nonaktifkan Fake GPS / Mock Location."
                        !gpsReading.isInsideGeofence -> "Dinonaktifkan: perangkat berada di luar radius ${OfficeConfig.activeRadiusMeters.toInt()} meter."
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
