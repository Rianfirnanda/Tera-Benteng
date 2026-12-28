package com.example.ui.screens

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Matrix
import android.media.ExifInterface
import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.CameraAlt
import androidx.compose.material.icons.rounded.Delete
import androidx.compose.material.icons.rounded.PhotoLibrary
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.unit.dp
import com.example.data.UserProfile
import com.example.ui.components.FortLoader
import com.example.ui.components.GroupRow
import com.example.ui.components.rememberCamera
import com.example.ui.theme.SipantauThemeTokens
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.File
import java.io.InputStream

/** Foto profil dengan tombol kamera kecil; mengetuknya membuka pilihan ambil, pilih, atau hapus. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ProfilePhotoEditor(user: UserProfile, onSave: suspend (String) -> Result<Unit>, onRemove: suspend () -> Result<Unit>) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var choosing by remember { mutableStateOf(false) }
    var busy by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf<String?>(null) }

    fun save(open: () -> InputStream?) = scope.launch {
        busy = true
        error = null
        val file = withContext(Dispatchers.IO) { runCatching { squarePhoto(context, open) }.getOrNull() }
        if (file == null) error = "Gambar ini tidak bisa dibuka"
        else onSave(file.absolutePath).onFailure { error = it.message }
        file?.delete()
        busy = false
    }
    val camera = rememberCamera("profil", selfie = true, onError = { error = it }) { shot -> save { shot.inputStream() } }
    val gallery = rememberLauncherForActivityResult(ActivityResultContracts.PickVisualMedia()) { uri: Uri? ->
        if (uri != null) save { context.contentResolver.openInputStream(uri) }
    }

    Column(horizontalAlignment = Alignment.CenterHorizontally) {
        Box(
            Modifier.clip(RoundedCornerShape(12.dp)).clickable(enabled = !busy, onClickLabel = "Ganti foto profil") { choosing = true }.testTag("profile_photo"),
            contentAlignment = Alignment.Center
        ) {
            UserPhoto(user, Modifier.size(width = 100.dp, height = 124.dp), RoundedCornerShape(12.dp))
            Box(
                Modifier.align(Alignment.BottomEnd).padding(6.dp).size(32.dp).background(SipantauThemeTokens.status.brand, CircleShape),
                contentAlignment = Alignment.Center
            ) { Icon(Icons.Rounded.CameraAlt, contentDescription = "Ganti foto profil", tint = Color.White, modifier = Modifier.size(18.dp)) }
            if (busy) Box(Modifier.matchParentSize().background(Color.Black.copy(alpha = 0.45f)), contentAlignment = Alignment.Center) { FortLoader(size = 40.dp, color = Color.White) }
        }
        error?.let { Text(it, Modifier.padding(top = 4.dp).size(width = 100.dp, height = 48.dp), style = MaterialTheme.typography.labelSmall, color = SipantauThemeTokens.status.dangerText) }
    }

    if (choosing) ModalBottomSheet(onDismissRequest = { choosing = false }, containerColor = MaterialTheme.colorScheme.surface) {
        Column(Modifier.navigationBarsPadding().padding(bottom = 16.dp)) {
            val options = listOfNotNull<Triple<String, ImageVector, () -> Unit>>(
                Triple("Ambil foto", Icons.Rounded.CameraAlt, camera),
                Triple("Pilih dari galeri", Icons.Rounded.PhotoLibrary) { gallery.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)) },
                if (user.photoRef == null) null else Triple("Hapus foto", Icons.Rounded.Delete) {
                    scope.launch { busy = true; onRemove().onFailure { error = it.message }; busy = false }
                }
            )
            options.forEachIndexed { i, (label, icon, act) ->
                GroupRow(onClick = { choosing = false; act() }, showDivider = i < options.lastIndex, showChevron = false, inset = 20.dp) {
                    Icon(icon, contentDescription = null, tint = MaterialTheme.colorScheme.primary)
                    Text(label, Modifier.weight(1f), style = MaterialTheme.typography.bodyLarge)
                }
            }
        }
    }
}

private const val SIDE = 640

/** Dipotong persegi di tengah, ditegakkan, dan diperkecil sebelum dikirim. */
internal fun squarePhoto(context: Context, open: () -> InputStream?): File? {
    val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    open()?.use { BitmapFactory.decodeStream(it, null, bounds) }
    if (bounds.outWidth <= 0) return null
    val short = minOf(bounds.outWidth, bounds.outHeight)
    var sample = 1
    while (short / (sample * 2) >= SIDE) sample *= 2
    val raw = open()?.use { BitmapFactory.decodeStream(it, null, BitmapFactory.Options().apply { inSampleSize = sample }) } ?: return null
    val turn = when (runCatching { open()?.use { ExifInterface(it).getAttributeInt(ExifInterface.TAG_ORIENTATION, 1) } }.getOrNull()) {
        ExifInterface.ORIENTATION_ROTATE_90 -> 90f
        ExifInterface.ORIENTATION_ROTATE_180 -> 180f
        ExifInterface.ORIENTATION_ROTATE_270 -> 270f
        else -> 0f
    }
    val side = minOf(raw.width, raw.height)
    val scale = minOf(1f, SIDE.toFloat() / side)
    val square = Bitmap.createBitmap(raw, (raw.width - side) / 2, (raw.height - side) / 2, side, side, Matrix().apply { postScale(scale, scale); postRotate(turn) }, true)
    return File.createTempFile("profil_", ".jpg", context.cacheDir).also { f -> f.outputStream().use { square.compress(Bitmap.CompressFormat.JPEG, 88, it) } }
}
