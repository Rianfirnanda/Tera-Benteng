package com.example.ui.components

import android.graphics.Bitmap
import android.util.LruCache
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.graphics.vector.ImageVector
import android.graphics.BitmapFactory
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.CameraAlt
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.produceState
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.example.data.firebase.StorageUploadHelper
import com.example.ui.theme.SipantauThemeTokens
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.File
import java.net.URL

private sealed interface PhotoLoadState {
    data object Empty : PhotoLoadState
    data object Loading : PhotoLoadState
    data class Loaded(val bitmap: ImageBitmap) : PhotoLoadState
    data object Failed : PhotoLoadState
}

/** Foto yang sudah dibuka tidak diunduh ulang saat daftar digulir. */
private val photoCache = object : LruCache<String, Bitmap>(24 * 1024 * 1024) {
    override fun sizeOf(key: String, value: Bitmap) = value.byteCount
}

private fun decode(bytes: ByteArray, maxSide: Int): Bitmap? {
    val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    BitmapFactory.decodeByteArray(bytes, 0, bytes.size, bounds)
    var sample = 1
    while (bounds.outWidth / sample > maxSide || bounds.outHeight / sample > maxSide) sample *= 2
    return BitmapFactory.decodeByteArray(bytes, 0, bytes.size, BitmapFactory.Options().apply { inSampleSize = sample })
}

private suspend fun loadPhoto(path: String, maxSide: Int): Bitmap? = withContext(Dispatchers.IO) {
    runCatching {
        if (!StorageUploadHelper.isRemoteReference(path)) {
            return@runCatching File(path.removePrefix("file://")).takeIf { it.exists() }?.let { decode(it.readBytes(), maxSide) }
        }
        val url = StorageUploadHelper.resolveDownloadUrl(path) ?: return@runCatching null
        val conn = (URL(url).openConnection() as java.net.HttpURLConnection).apply { connectTimeout = 10_000; readTimeout = 15_000 }
        try { decode(conn.inputStream.use { it.readBytes() }, maxSide) } finally { conn.disconnect() }
    }.getOrNull()
}

@Composable
private fun rememberPhoto(path: String?, maxSide: Int): PhotoLoadState {
    val clean = path?.trim().orEmpty()
    val key = "$maxSide|$clean"
    val state by produceState(
        initialValue = when {
            clean.isEmpty() -> PhotoLoadState.Empty
            else -> photoCache.get(key)?.let { PhotoLoadState.Loaded(it.asImageBitmap()) } ?: PhotoLoadState.Loading
        }, key
    ) {
        value = if (clean.isEmpty()) PhotoLoadState.Empty else {
            val bitmap = photoCache.get(key) ?: loadPhoto(clean, maxSide)?.also { photoCache.put(key, it) }
            if (bitmap != null) PhotoLoadState.Loaded(bitmap.asImageBitmap()) else PhotoLoadState.Failed
        }
    }
    return state
}

/** Foto kecil untuk daftar dan kartu. Tanpa foto, [fallback] tampil di bidang biru muda. */
@Composable
fun PhotoThumb(path: String?, fallback: ImageVector, modifier: Modifier = Modifier, shape: Shape = RoundedCornerShape(10.dp), iconSize: Dp = 30.dp) {
    val state = rememberPhoto(path, 480)
    Box(modifier.clip(shape).background(MaterialTheme.colorScheme.primaryContainer), contentAlignment = Alignment.Center) {
        if (state is PhotoLoadState.Loaded) Image(state.bitmap, contentDescription = null, contentScale = ContentScale.Crop, modifier = Modifier.fillMaxSize())
        else Icon(fallback, contentDescription = null, tint = MaterialTheme.colorScheme.onPrimaryContainer, modifier = Modifier.size(iconSize))
    }
}

@Composable
fun LocalPhotoPreview(
    photoPath: String?,
    contentDescription: String = "Foto",
    placeholderText: String = "Belum ada foto",
    height: Dp = 180.dp,
    contentScale: ContentScale = ContentScale.Crop,
    modifier: Modifier = Modifier
) {
    val loadState = rememberPhoto(photoPath, 1280)

    Box(
        modifier = modifier
            .fillMaxWidth()
            .height(height)
            .clip(RoundedCornerShape(12.dp))
            .background(SipantauThemeTokens.status.surface2),
        contentAlignment = Alignment.Center
    ) {
        when (loadState) {
            is PhotoLoadState.Loaded -> {
                Image(
                    bitmap = loadState.bitmap,
                    contentDescription = contentDescription,
                    contentScale = contentScale,
                    modifier = Modifier.fillMaxSize()
                )
            }
            PhotoLoadState.Loading -> {
                CircularProgressIndicator(
                    modifier = Modifier.size(24.dp),
                    strokeWidth = 2.dp,
                    color = MaterialTheme.colorScheme.primary
                )
            }
            PhotoLoadState.Failed -> {
                Column(
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    Icon(
                        imageVector = Icons.Rounded.CameraAlt,
                        contentDescription = null,
                        tint = MaterialTheme.colorScheme.onSurfaceVariant,
                        modifier = Modifier.size(28.dp)
                    )
                    Text(
                        text = "Foto tidak dapat dimuat",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
            }
            PhotoLoadState.Empty -> {
                Column(
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    Icon(
                        imageVector = Icons.Rounded.CameraAlt,
                        contentDescription = null,
                        tint = MaterialTheme.colorScheme.onSurfaceVariant,
                        modifier = Modifier.size(28.dp)
                    )
                    Text(
                        text = placeholderText,
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
            }
        }
    }
}
