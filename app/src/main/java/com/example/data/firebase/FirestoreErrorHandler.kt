package com.example.data.firebase

import android.util.Log
import com.google.firebase.Firebase
import com.google.firebase.auth.auth
import org.json.JSONArray
import org.json.JSONObject

enum class OperationType(val value: String) {
    CREATE("create"),
    UPDATE("update"),
    DELETE("delete"),
    LIST("list"),
    GET("get"),
    WRITE("write")
}

object FirestoreErrorHandler {
    private const val TAG = "FirestoreError"

    fun handleFirestoreError(
        exception: Exception,
        operationType: OperationType,
        path: String?
    ) {
        val currentUser = runCatching { Firebase.auth.currentUser }.getOrNull()
        val providerArray = JSONArray()
        currentUser?.providerData?.forEach { info ->
            providerArray.put(
                JSONObject().apply {
                    put("providerId", info.providerId)
                    put("email", info.email ?: JSONObject.NULL)
                    put("displayName", info.displayName ?: JSONObject.NULL)
                }
            )
        }

        val payload = JSONObject().apply {
            put("error", exception.message ?: exception.javaClass.simpleName)
            put("operationType", operationType.value)
            put("path", path ?: JSONObject.NULL)
            put(
                "authInfo",
                JSONObject().apply {
                    put("userId", currentUser?.uid ?: JSONObject.NULL)
                    put("email", currentUser?.email ?: JSONObject.NULL)
                    put("emailVerified", currentUser?.isEmailVerified ?: false)
                    put("providerInfo", providerArray)
                }
            )
        }
        Log.e(TAG, payload.toString(), exception)
    }

    fun friendlyMessage(exception: Throwable): String {
        val msg = exception.message.orEmpty()
        return when {
            msg.contains("PERMISSION_DENIED", ignoreCase = true) ->
                "Akses ditolak oleh aturan keamanan database. Pastikan akun sudah masuk dan data valid."
            msg.contains("UNAVAILABLE", ignoreCase = true) ->
                "Koneksi ke server Firebase terganggu. Periksa internet lalu coba lagi."
            msg.contains("FAILED_PRECONDITION", ignoreCase = true) ->
                "Konfigurasi indeks atau database belum siap."
            else -> msg.ifBlank { "Terjadi kesalahan saat memproses data Firebase." }
        }
    }
}
