package com.example.ui.components

import android.graphics.BitmapFactory
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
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

@Composable
fun LocalPhotoPreview(
    photoPath: String?,
    contentDescription: String = "Foto",
    placeholderText: String = "Belum ada foto",
    height: Dp = 180.dp,
    contentScale: ContentScale = ContentScale.Crop,
    modifier: Modifier = Modifier
) {
    val loadState by produceState<PhotoLoadState>(initialValue = if (photoPath.isNullOrBlank()) PhotoLoadState.Empty else PhotoLoadState.Loading, key1 = photoPath) {
        val clean = photoPath?.trim().orEmpty()
        if (clean.isEmpty()) {
            value = PhotoLoadState.Empty
            return@produceState
        }

        if (StorageUploadHelper.isRemoteReference(clean)) {
            value = PhotoLoadState.Loading
            val remoteBitmap = withContext(Dispatchers.IO) {
                runCatching {
                    val downloadUrl = StorageUploadHelper.resolveDownloadUrl(clean) ?: return@runCatching null
                    val conn = (URL(downloadUrl).openConnection() as java.net.HttpURLConnection).apply {
                        connectTimeout = 10_000
                        readTimeout = 15_000
                        doInput = true
                    }
                    try {
                        val bytes = conn.inputStream.use { it.readBytes() }
                        val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
                        BitmapFactory.decodeByteArray(bytes, 0, bytes.size, bounds)
                        var sample = 1
                        while (bounds.outWidth / sample > 1280 || bounds.outHeight / sample > 1280) {
                            sample *= 2
                        }
                        val opts = BitmapFactory.Options().apply { inSampleSize = sample }
                        BitmapFactory.decodeByteArray(bytes, 0, bytes.size, opts)?.asImageBitmap()
                    } finally {
                        conn.disconnect()
                    }
                }.getOrNull()
            }
            value = if (remoteBitmap != null) PhotoLoadState.Loaded(remoteBitmap) else PhotoLoadState.Failed
        } else {
            value = PhotoLoadState.Loading
            val localBitmap = withContext(Dispatchers.IO) {
                runCatching {
                    val file = File(clean.removePrefix("file://"))
                    if (!file.exists()) return@runCatching null
                    val opts = BitmapFactory.Options()
                    BitmapFactory.decodeFile(file.absolutePath, opts)?.asImageBitmap()
                }.getOrNull()
            }
            value = if (localBitmap != null) PhotoLoadState.Loaded(localBitmap) else PhotoLoadState.Failed
        }
    }

    Box(
        modifier = modifier
            .fillMaxWidth()
            .height(height)
            .clip(RoundedCornerShape(10.dp))
            .background(SipantauThemeTokens.status.surface2)
            .border(1.dp, MaterialTheme.colorScheme.outline, RoundedCornerShape(10.dp)),
        contentAlignment = Alignment.Center
    ) {
        when (val state = loadState) {
            is PhotoLoadState.Loaded -> {
                Image(
                    bitmap = state.bitmap,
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
