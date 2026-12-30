package com.example.data

import org.json.JSONObject
import java.io.File

/**
 * Satu kiriman yang disimpan di HP sampai benar-benar diterima server.
 * ID dokumennya ditentukan saat dibuat, jadi mengirim ulang tidak pernah menghasilkan catatan dobel.
 */
data class OutboxItem(
    val uid: String,
    val collection: String,
    val docId: String,
    /** Nama yang dimengerti pengguna, untuk pesan bila ditolak. */
    val label: String,
    val fields: Map<String, Any>,
    /** Nama isian ke jalur foto di HP. */
    val photos: Map<String, String> = emptyMap(),
    val folder: String = "",
    val dateKey: String? = null,
    /** Isian waktu pembuatan, hanya dikirim bila kirimannya terlambat. */
    val capturedField: String? = null,
    val capturedAt: Long = System.currentTimeMillis(),
    /** Melengkapi catatan yang sudah ada (check-out), bukan membuat baru. */
    val completes: Boolean = false
) {
    val fileName: String get() = "%015d_%s%s.json".format(capturedAt, docId, if (completes) "_u" else "")

    fun toJson(): String = JSONObject()
        .put("uid", uid).put("collection", collection).put("docId", docId).put("label", label)
        .put("fields", JSONObject(fields)).put("photos", JSONObject(photos as Map<*, *>)).put("folder", folder)
        .put("dateKey", dateKey).put("capturedField", capturedField).put("capturedAt", capturedAt).put("completes", completes)
        .toString()

    companion object {
        fun fromJson(text: String): OutboxItem {
            val o = JSONObject(text)
            fun map(name: String) = o.getJSONObject(name).let { m -> m.keys().asSequence().associateWith { m.get(it) } }
            return OutboxItem(
                uid = o.getString("uid"), collection = o.getString("collection"), docId = o.getString("docId"), label = o.getString("label"),
                fields = map("fields"), photos = map("photos").mapValues { it.value.toString() }, folder = o.getString("folder"),
                dateKey = o.optString("dateKey").ifBlank { null }, capturedField = o.optString("capturedField").ifBlank { null },
                capturedAt = o.getLong("capturedAt"), completes = o.getBoolean("completes")
            )
        }
    }
}

/** Satu berkas per kiriman; urutan namanya sama dengan urutan dibuat. */
class OutboxStore(private val dir: File) {
    fun all(): List<OutboxItem> = dir.listFiles { f -> f.extension == "json" }.orEmpty().sortedBy { it.name }
        .mapNotNull { f -> runCatching { OutboxItem.fromJson(f.readText()) }.getOrNull() }

    fun add(item: OutboxItem) {
        dir.mkdirs()
        // Ditulis ke berkas sementara dulu, supaya HP yang mati mendadak tidak meninggalkan berkas setengah jadi.
        val temp = File(dir, item.fileName + ".tmp")
        temp.writeText(item.toJson())
        check(temp.renameTo(File(dir, item.fileName))) { "Penyimpanan HP penuh." }
    }

    fun remove(item: OutboxItem) { File(dir, item.fileName).delete() }

    sealed interface Outcome {
        data object Sent : Outcome
        /** Belum ada internet; dicoba lagi nanti. */
        data object Waiting : Outcome
        data class Rejected(val error: Throwable) : Outcome
    }

    /** Mengirim berurutan. Berhenti di kiriman pertama yang belum bisa, supaya check-out tidak mendahului check-in. */
    suspend fun flush(uid: String, send: suspend (OutboxItem) -> Outcome): Map<OutboxItem, Outcome> {
        val result = linkedMapOf<OutboxItem, Outcome>()
        for (item in all().filter { it.uid == uid }) {
            val outcome = send(item)
            result[item] = outcome
            if (outcome == Outcome.Waiting) break
            remove(item)
        }
        return result
    }
}
