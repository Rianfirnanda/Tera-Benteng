package com.example.data.firebase

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.util.Log
import com.google.firebase.Firebase
import com.google.firebase.FirebaseApp
import com.google.firebase.storage.StorageMetadata
import com.google.firebase.storage.storage
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.tasks.await
import kotlinx.coroutines.withContext
import java.io.ByteArrayOutputStream
import java.io.File
import java.util.concurrent.ConcurrentHashMap

/**
 * Mengunggah foto bukti ber-watermark ke Firebase Storage proyek `tera-benteng`
 * dan menyimpan path objek pendek (kompatibel penuh dengan `useStorageUrl` di Dashboard Web
 * serta batas 500 karakter di `firestore.rules`).
 */
object StorageUploadHelper {
    private const val TAG = "StorageUploadHelper"
    private const val MAX_DIMENSION_PX = 1280
    private const val JPEG_QUALITY = 82

    private val downloadUrlCache = ConcurrentHashMap<String, String>()
    private val uploaded = ConcurrentHashMap<String, String>()

    enum class Folder(val pathSegment: String) {
        ATTENDANCE("attendance"),
        EXECUTIONS("executions"),
        GUESTS("guests"),
        INCIDENTS("incidents"),
        PROFILES("profiles")
    }

    fun isRemoteReference(path: String?): Boolean {
        if (path.isNullOrBlank()) return false
        val p = path.trim()
        return p.startsWith("http://", ignoreCase = true) ||
            p.startsWith("https://", ignoreCase = true) ||
            p.startsWith("gs://", ignoreCase = true) ||
            p.startsWith("attendance/") ||
            p.startsWith("executions/") ||
            p.startsWith("guests/") ||
            p.startsWith("incidents/") ||
            p.startsWith("profiles/")
    }

    fun isLocalFilePath(path: String?): Boolean {
        if (path.isNullOrBlank()) return false
        val p = path.trim()
        return p.startsWith("/data/") ||
            p.startsWith("/storage/") ||
            p.startsWith("/sdcard/") ||
            p.startsWith("file://")
    }

    fun storagePath(folder: Folder, userId: String, dateKey: String?, localPath: String): String {
        val safeName = File(localPath).name.replace(Regex("[^A-Za-z0-9._-]"), "_")
        return listOfNotNull(folder.pathSegment, userId, dateKey?.ifBlank { null }, safeName).joinToString("/")
    }

    /**
     * Mengunggah file JPEG lokal (dengan kompresi aman bila terlalu besar) ke Firebase Storage.
     * Mengembalikan **storage path** (mis. `executions/{uid}/{dateKey}/{fileName}`).
     */
    suspend fun uploadEvidencePhoto(
        folder: Folder,
        userId: String,
        dateKey: String?,
        localPath: String,
        onProgress: ((Float) -> Unit)? = null
    ): Result<String> {
        if (isRemoteReference(localPath)) {
            return Result.success(localPath.trim())
        }
        val cleanPath = localPath.removePrefix("file://")
        val file = File(cleanPath)
        if (!file.exists() || file.length() == 0L) {
            return Result.failure(IllegalArgumentException("File foto bukti tidak ditemukan di perangkat."))
        }

        val appAvailable = runCatching { FirebaseApp.getInstance() }.isSuccess
        if (!appAvailable) {
            return Result.failure(IllegalStateException("Firebase belum terkonfigurasi pada build ini."))
        }

        val storagePath = storagePath(folder, userId, dateKey, localPath)

        return try {
            val bytes = withContext(Dispatchers.IO) { readAndCompressJpeg(file) }
            Firebase.storage.maxUploadRetryTimeMillis = 30_000L
            val ref = Firebase.storage.reference.child(storagePath)
            // Kirim ulang setelah gagal menyimpan laporan: fotonya mungkin sudah sampai.
            uploaded[localPath]?.let { return Result.success(it) }
            val metadata = StorageMetadata.Builder()
                .setContentType("image/jpeg")
                .build()

            val task = ref.putBytes(bytes, metadata)
            if (onProgress != null) {
                task.addOnProgressListener { snapshot ->
                    val total = snapshot.totalByteCount
                    if (total > 0L) {
                        val fraction = (snapshot.bytesTransferred.toFloat() / total.toFloat()).coerceIn(0f, 1f)
                        onProgress(fraction)
                    }
                }
            }
            task.await()
            onProgress?.invoke(1f)
            uploaded[localPath] = storagePath
            // Cache download URL optimistically so previews render instantly without extra roundtrip
            runCatching { ref.downloadUrl.await().toString() }
                .onSuccess { url -> downloadUrlCache[storagePath] = url }
            Result.success(storagePath)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            Log.e(TAG, "Failed uploading $storagePath", e)
            Result.failure(e)
        }
    }

    /**
     * Mengambil URL unduhan sementara untuk path Firebase Storage (atau meneruskan URL `https://`).
     */
    suspend fun resolveDownloadUrl(path: String): String? {
        val clean = path.trim()
        if (clean.isEmpty()) return null
        if (clean.startsWith("https://", ignoreCase = true) || clean.startsWith("http://", ignoreCase = true)) {
            return clean
        }
        downloadUrlCache[clean]?.let { return it }
        return try {
            val ref = if (clean.startsWith("gs://", ignoreCase = true)) {
                Firebase.storage.getReferenceFromUrl(clean)
            } else {
                Firebase.storage.reference.child(clean)
            }
            val url = ref.downloadUrl.await().toString()
            downloadUrlCache[clean] = url
            url
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            Log.w(TAG, "Failed resolving download URL for $clean", e)
            null
        }
    }

    /** Foto profil lama dibuang setelah diganti; gagal menghapus tidak mengganggu pengguna. */
    suspend fun discard(path: String?) {
        if (path != null && path.startsWith("profiles/")) runCatching { Firebase.storage.reference.child(path).delete().await() }
    }

    fun friendlyUploadError(error: Throwable): String {
        val msg = error.message.orEmpty()
        return when {
            msg.contains("tidak ditemukan") -> "Foto tidak ditemukan. Ambil ulang fotonya."
            msg.contains("permission", ignoreCase = true) || msg.contains("403") ->
                "Foto ditolak server. Hubungi Admin."
            else -> "Foto gagal terkirim. Periksa internet, lalu coba lagi."
        }
    }

    private fun readAndCompressJpeg(file: File): ByteArray {
        val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        BitmapFactory.decodeFile(file.absolutePath, bounds)
        var sample = 1
        while (bounds.outWidth / sample > MAX_DIMENSION_PX || bounds.outHeight / sample > MAX_DIMENSION_PX) {
            sample *= 2
        }
        val bitmap = BitmapFactory.decodeFile(
            file.absolutePath,
            BitmapFactory.Options().apply { inSampleSize = sample }
        ) ?: return file.readBytes()

        val out = ByteArrayOutputStream()
        bitmap.compress(Bitmap.CompressFormat.JPEG, JPEG_QUALITY, out)
        bitmap.recycle()
        return out.toByteArray()
    }
}
