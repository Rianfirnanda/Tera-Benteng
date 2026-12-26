package com.example.ui.components

import android.Manifest
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.platform.LocalContext
import androidx.core.content.ContextCompat
import com.example.utils.PhotoWatermarkHelper
import java.io.File

private class TakePhoto(private val selfie: Boolean) : ActivityResultContracts.TakePicture() {
    override fun createIntent(context: Context, input: Uri): Intent = super.createIntent(context, input).apply {
        if (selfie) {
            // Tidak resmi, tetapi dipatuhi kebanyakan aplikasi kamera bawaan.
            putExtra("android.intent.extras.CAMERA_FACING", 1)
            putExtra("android.intent.extra.USE_FRONT_CAMERA", true)
        }
    }
}

/**
 * Mengembalikan fungsi untuk membuka kamera. Lokasi file ikut disimpan lewat rememberSaveable
 * supaya foto tidak hilang ketika Android memuat ulang layar selama kamera terbuka.
 */
@Composable
fun rememberCamera(
    prefix: String,
    selfie: Boolean = false,
    onError: (String) -> Unit,
    onPhoto: (File) -> Unit
): () -> Unit {
    val context = LocalContext.current
    var pendingPath by rememberSaveable { mutableStateOf<String?>(null) }
    val currentOnPhoto by rememberUpdatedState(onPhoto)
    val currentOnError by rememberUpdatedState(onError)

    val camera = rememberLauncherForActivityResult(TakePhoto(selfie)) { ok ->
        val file = pendingPath?.let(::File)
        pendingPath = null
        // Beberapa HP melaporkan "batal" padahal fotonya tersimpan.
        if (file != null && file.length() > 0L) currentOnPhoto(file)
        else if (ok) currentOnError("Foto tidak tersimpan. Coba lagi.")
    }

    fun open() {
        runCatching {
            val (file, uri) = PhotoWatermarkHelper.createTempCameraUri(context, prefix.replace(Regex("[^A-Za-z0-9_-]"), "_"))
            pendingPath = file.absolutePath
            camera.launch(uri)
        }.onFailure { currentOnError("Kamera tidak bisa dibuka.") }
    }

    val permission = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        if (granted) open() else currentOnError("Izinkan kamera di pengaturan HP untuk mengambil foto.")
    }

    return {
        if (ContextCompat.checkSelfPermission(context, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) open()
        else permission.launch(Manifest.permission.CAMERA)
    }
}
