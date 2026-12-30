package com.example.data.firebase

import com.google.firebase.firestore.FirebaseFirestore
import com.example.R
import android.app.job.JobInfo
import android.app.job.JobParameters
import android.app.job.JobScheduler
import android.app.job.JobService
import android.content.ComponentName
import android.content.Context
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.util.Log
import com.example.data.BroadcastNotification
import com.example.data.OutboxItem
import com.example.data.OutboxStore
import com.example.push.PushMessage
import com.example.utils.BroadcastNotificationHelper
import com.google.firebase.Firebase
import com.google.firebase.Timestamp
import com.google.firebase.auth.auth
import com.google.firebase.firestore.FieldValue
import com.google.firebase.firestore.FirebaseFirestoreException
import com.google.firebase.storage.StorageException
import com.google.firebase.storage.storage
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.launch
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.tasks.await
import kotlinx.coroutines.withContext
import kotlinx.coroutines.withTimeoutOrNull
import java.io.File
import java.util.Date

/** Antrean kiriman: absen, laporan, tamu, dan kejadian tersimpan di HP dulu, lalu dikirim begitu ada internet. */
object Outbox {
    private const val TAG = "Outbox"
    private const val JOB_ID = 7301
    private const val SEND_LIMIT_MILLIS = 60_000L
    /** Lebih lama dari ini dianggap kiriman susulan, dan waktu pembuatannya ikut dikirim. */
    private const val LATE_MILLIS = 2 * 60_000L

    private val mutex = Mutex()
    private val _pending = MutableStateFlow<List<OutboxItem>>(emptyList())
    val pending: StateFlow<List<OutboxItem>> = _pending

    private fun store(context: Context) = OutboxStore(File(context.filesDir, "outbox"))

    suspend fun load(context: Context) = withContext(Dispatchers.IO) { _pending.value = store(context).all() }

    /** Disimpan dulu, baru dikirim: aplikasi yang tertutup di tengah jalan tidak menghilangkan pekerjaan. */
    suspend fun submit(context: Context, item: OutboxItem, onProgress: (Float) -> Unit): OutboxStore.Outcome {
        withContext(Dispatchers.IO) { store(context).add(item) }
        load(context)
        schedule(context)
        val outcome = flush(context, item.uid, onProgress)[item]
        // Tidak ada di hasil berarti sudah dikirim lebih dulu oleh tugas latar, atau kiriman sebelumnya masih menunggu.
        return outcome ?: if (_pending.value.any { it.fileName == item.fileName }) OutboxStore.Outcome.Waiting else OutboxStore.Outcome.Sent
    }

    suspend fun flush(context: Context, uid: String, onProgress: (Float) -> Unit = {}): Map<OutboxItem, OutboxStore.Outcome> = mutex.withLock {
        try {
            store(context).flush(uid) { if (isOnline(context)) send(context, it, onProgress) else OutboxStore.Outcome.Waiting }
        } finally {
            load(context)
        }
    }

    private suspend fun send(context: Context, item: OutboxItem, onProgress: (Float) -> Unit): OutboxStore.Outcome = try {
        withTimeoutOrNull(SEND_LIMIT_MILLIS) { deliver(context, item, onProgress) } ?: OutboxStore.Outcome.Waiting
    } catch (e: CancellationException) {
        throw e
    } catch (e: Exception) {
        Log.w(TAG, "Kiriman ${item.collection} belum berhasil", e)
        if (isFinal(e)) OutboxStore.Outcome.Rejected(e) else OutboxStore.Outcome.Waiting
    }

    /** Ditolak server atau fotonya hilang: mengulang tidak akan mengubah hasilnya. */
    internal fun isFinal(e: Throwable): Boolean = when (e) {
        is FirebaseFirestoreException -> e.code in setOf(
            FirebaseFirestoreException.Code.PERMISSION_DENIED, FirebaseFirestoreException.Code.INVALID_ARGUMENT, FirebaseFirestoreException.Code.NOT_FOUND
        )
        is StorageException -> e.errorCode == StorageException.ERROR_NOT_AUTHORIZED
        is IllegalArgumentException -> true
        else -> e.cause?.let(::isFinal) ?: false
    }

    private suspend fun deliver(context: Context, item: OutboxItem, onProgress: (Float) -> Unit): OutboxStore.Outcome {
        val refs = item.photos.entries.mapIndexed { i, (field, path) ->
            field to upload(item, path) { onProgress((i + it) / item.photos.size) }
        }
        val db = FirebaseFirestore.getInstance(context.getString(R.string.firestore_database_id))
        val ref = db.collection(item.collection).document(item.docId)
        val late = item.capturedField != null && System.currentTimeMillis() - item.capturedAt > LATE_MILLIS
        val data = item.fields + refs + ("updatedAt" to FieldValue.serverTimestamp()) +
            (if (item.completes) emptyMap() else mapOf("createdAt" to FieldValue.serverTimestamp())) +
            (if (late) mapOf(item.capturedField!! to Timestamp(Date(item.capturedAt))) else emptyMap())
        // Transaksi langsung ke server dan memeriksa dulu isinya, jadi kiriman yang jawabannya hilang di jalan tidak tercatat dua kali.
        db.runTransaction { tx ->
            val now = tx.get(ref)
            when {
                !item.completes -> if (!now.exists()) tx.set(ref, data)
                now.getString("status") != item.fields["status"] -> tx.update(ref, data)
            }
            null
        }.await()
        return OutboxStore.Outcome.Sent
    }

    private suspend fun upload(item: OutboxItem, path: String, onProgress: (Float) -> Unit): String {
        val folder = StorageUploadHelper.Folder.valueOf(item.folder)
        return StorageUploadHelper.uploadEvidencePhoto(folder, item.uid, item.dateKey, path, onProgress).getOrElse { e ->
            // Foto yang sudah sampai tidak boleh ditimpa, jadi unggahan ulangnya ditolak: periksa apakah memang sudah ada.
            val target = StorageUploadHelper.storagePath(folder, item.uid, item.dateKey, path)
            val there = e is StorageException && e.errorCode == StorageException.ERROR_NOT_AUTHORIZED &&
                runCatching { Firebase.storage.reference.child(target).metadata.await() }.isSuccess
            if (there) target else throw e
        }
    }

    fun isOnline(context: Context): Boolean {
        val cm = context.getSystemService(Context.CONNECTIVITY_SERVICE) as? ConnectivityManager ?: return true
        val caps = cm.getNetworkCapabilities(cm.activeNetwork ?: return false) ?: return false
        return caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
    }

    /** Android menjalankannya sendiri saat ada internet, juga setelah HP dinyalakan ulang. */
    fun schedule(context: Context) {
        val jobs = context.getSystemService(Context.JOB_SCHEDULER_SERVICE) as? JobScheduler ?: return
        runCatching {
            jobs.schedule(
                JobInfo.Builder(JOB_ID, ComponentName(context, OutboxJobService::class.java))
                    .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setPersisted(true)
                    .setBackoffCriteria(30_000L, JobInfo.BACKOFF_POLICY_EXPONENTIAL).build()
            )
        }.onFailure { Log.w(TAG, "Tugas latar tidak bisa dipasang", it) }
    }

    /** Ditolak saat dikirim di latar: pengguna harus tahu, karena ia mengira sudah selesai. */
    internal fun notifyRejected(context: Context, item: OutboxItem) {
        BroadcastNotificationHelper.ensureChannels(context)
        BroadcastNotificationHelper.showSystemNotification(
            context,
            BroadcastNotification(
                id = "tolak_${item.docId}", title = "${item.label} ditolak server", body = "Kirim ulang, atau hubungi pengawas.", targetDivision = "ALL",
                priority = "URGENT", senderName = "", senderRole = "", createdAtMillis = System.currentTimeMillis(), sentAtLabel = ""
            ),
            route = PushMessage.ROUTE_TASKS
        )
    }
}

class OutboxJobService : JobService() {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private var running: Job? = null

    override fun onStartJob(params: JobParameters): Boolean {
        running = scope.launch {
            val uid = Firebase.auth.currentUser?.uid
            val result = if (uid == null) emptyMap() else Outbox.flush(applicationContext, uid)
            result.forEach { (item, outcome) -> if (outcome is OutboxStore.Outcome.Rejected) Outbox.notifyRejected(applicationContext, item) }
            jobFinished(params, Outbox.pending.value.any { it.uid == uid })
        }
        return true
    }

    override fun onStopJob(params: JobParameters): Boolean {
        running?.cancel()
        return true
    }

    override fun onDestroy() {
        scope.cancel()
        super.onDestroy()
    }
}
