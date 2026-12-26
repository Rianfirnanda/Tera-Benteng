package com.example.data

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject

data class TaskDraft(
    val checkedItemIds: Set<String> = emptySet(),
    val beforePhotoPath: String? = null,
    val afterPhotoPath: String? = null,
    /** Kapan QR di lokasi dipindai; null berarti tugas masih terkunci. */
    val scannedAtMillis: Long? = null
) {
    fun isUnlocked(nowMillis: Long = System.currentTimeMillis()): Boolean =
        scannedAtMillis != null && nowMillis - scannedAtMillis < SCAN_VALID_MILLIS

    companion object {
        const val SCAN_VALID_MILLIS = 60L * 60L * 1000L
    }
}

/**
 * Pekerjaan yang belum dikirim. Disimpan di HP karena Android sering mematikan aplikasi
 * saat kamera terbuka pada HP dengan memori kecil.
 */
class TaskDraftStore(context: Context, userId: String) {
    private val prefs = context.getSharedPreferences("tb_task_drafts_$userId", Context.MODE_PRIVATE)

    fun load(): Map<String, TaskDraft> = runCatching {
        val root = JSONObject(prefs.getString(KEY, null) ?: return emptyMap())
        root.keys().asSequence().associateWith { id ->
            val o = root.getJSONObject(id)
            val checked = o.getJSONArray("checked")
            TaskDraft(
                checkedItemIds = (0 until checked.length()).map(checked::getString).toSet(),
                beforePhotoPath = o.optString("before").ifBlank { null },
                afterPhotoPath = o.optString("after").ifBlank { null },
                scannedAtMillis = o.optLong("scanned").takeIf { it > 0L }
            )
        }.filterValues { it.isUnlocked() }
    }.getOrDefault(emptyMap())

    fun save(drafts: Map<String, TaskDraft>) {
        val root = JSONObject()
        drafts.forEach { (id, d) ->
            root.put(
                id,
                JSONObject()
                    .put("checked", JSONArray(d.checkedItemIds.toList()))
                    .put("before", d.beforePhotoPath.orEmpty())
                    .put("after", d.afterPhotoPath.orEmpty())
                    .put("scanned", d.scannedAtMillis ?: 0L)
            )
        }
        prefs.edit().putString(KEY, root.toString()).apply()
    }

    private companion object {
        const val KEY = "drafts"
    }
}
