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
                "Ditolak server. Pastikan jam HP benar dan akun Anda aktif, lalu coba lagi."
            msg.contains("UNAVAILABLE", ignoreCase = true) ->
                "Tidak ada internet. Coba lagi setelah tersambung."
            exception is IllegalStateException || exception is IllegalArgumentException -> msg
            else -> "Terjadi gangguan. Coba lagi."
        }
    }
}
