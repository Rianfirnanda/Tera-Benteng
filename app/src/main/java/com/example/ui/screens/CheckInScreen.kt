package com.example.ui.screens

import android.Manifest
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.LocationOff
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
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
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import com.example.data.LiveGpsReading
import com.example.ui.SipantauSessionViewModel
import com.example.ui.components.FlatCard
import com.example.ui.components.ScreenTitle
import com.example.ui.components.SecondaryFlatButton
import com.example.ui.components.SubmitButton
import com.example.ui.theme.SipantauThemeTokens
import com.example.utils.LocationHelper
import kotlinx.coroutines.launch
import java.io.File

@Composable
fun CheckInScreen(
    gps: LiveGpsReading,
    uploadProgress: Float?,
    onRefreshGps: suspend () -> Unit,
    onSelfie: suspend (File) -> String?,
    onSubmit: suspend (selfiePath: String) -> Result<Unit>,
    onError: (String) -> Unit,
    onBack: () -> Unit
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val status = SipantauThemeTokens.status
    var selfie by rememberSaveable { mutableStateOf<String?>(null) }
    var searching by remember { mutableStateOf(false) }

    fun refresh() = scope.launch {
        searching = true
        onRefreshGps()
        searching = false
    }

    val permission = rememberLauncherForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { refresh() }
    val locate: () -> Unit = {
        if (LocationHelper.hasLocationPermission(context)) refresh()
        else permission.launch(arrayOf(Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION))
    }
    LaunchedEffect(Unit) { locate() }

    val problem = SipantauSessionViewModel.gpsProblem(gps)
    Page {
        item { ScreenTitle("Absen masuk", onBack = onBack) }
        item {
            FlatCard(
                containerColor = when {
                    searching -> status.surface2
                    problem == null -> status.successContainer
                    else -> MaterialTheme.colorScheme.errorContainer
                }
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    when {
                        searching -> CircularProgressIndicator(Modifier.size(24.dp), strokeWidth = 3.dp)
                        problem == null -> Icon(Icons.Rounded.CheckCircle, null, tint = status.successText, modifier = Modifier.size(24.dp))
                        else -> Icon(Icons.Rounded.LocationOff, null, tint = status.dangerText, modifier = Modifier.size(24.dp))
                    }
                    Spacer(Modifier.width(12.dp))
                    Text(
                        when {
                            searching -> "Mencari lokasi..."
                            problem == null -> "Anda di kantor"
                            else -> problem
                        },
                        style = MaterialTheme.typography.bodyLarge
                    )
                }
                if (!searching && problem != null) {
                    Spacer(Modifier.height(12.dp))
                    SecondaryFlatButton("Cari lokasi lagi", onClick = locate, contentColor = status.dangerText)
                }
            }
        }
        item {
            PhotoField("Swafoto", selfie, "selfie", selfie = true) { file ->
                scope.launch {
                    selfie = onSelfie(file)
                    if (selfie == null) onError("Foto gagal diproses. Ambil ulang.")
                }
            }
        }
        item {
            SubmitButton(
                text = "Absen masuk",
                enabled = problem == null && !searching && selfie != null,
                uploadProgress = uploadProgress,
                onSubmit = { onSubmit(selfie.orEmpty()) },
                onSuccess = onBack
            )
        }
    }
}
