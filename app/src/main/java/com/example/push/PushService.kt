package com.example.push

import android.annotation.SuppressLint
import android.content.Context
import android.provider.Settings
import android.util.Log
import com.example.data.BroadcastNotification
import com.example.data.firebase.SipantauFirestoreRepository
import com.example.utils.BroadcastNotificationHelper
import com.google.firebase.Firebase
import com.google.firebase.auth.auth
import com.google.firebase.messaging.FirebaseMessaging
import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.tasks.await
import kotlinx.coroutines.withTimeoutOrNull

/** Menerima push dari Cloud Functions, termasuk saat aplikasi tertutup. */
class PushService : FirebaseMessagingService() {
    override fun onNewToken(token: String) {
        CoroutineScope(Dispatchers.IO).launch { PushTokens.save(applicationContext, token) }
    }

    override fun onMessageReceived(message: RemoteMessage) {
        SosAlarm.parse(message.data)?.let { return SosAlarm.ring(applicationContext, it) }
        if (message.data["type"] == "sos_stop") return SosAlarm.handled(applicationContext, message.data, Firebase.auth.currentUser?.uid)
        val push = PushMessage.parse(message.data) ?: return
        BroadcastNotificationHelper.showPush(applicationContext, push.notification, push.route)
    }
}

class PushMessage private constructor(val notification: BroadcastNotification, val route: String?) {
    companion object {
        const val ROUTE_INCIDENTS = "incidents"
        const val ROUTE_REPORT_INCIDENT = "report_incident"
        const val ROUTE_TASKS = "tasks"
        const val ROUTE_PEOPLE = "people"

        fun parse(data: Map<String, String>): PushMessage? {
            val id = data["id"]?.takeIf { it.isNotBlank() } ?: return null
            val title = data["title"]?.takeIf { it.isNotBlank() } ?: return null
            val route = when (data["type"]) {
                "broadcast" -> null
                "incident" -> ROUTE_INCIDENTS
                "rejected" -> ROUTE_TASKS
                "new_user", "late" -> ROUTE_PEOPLE
                "patrol" -> ROUTE_TASKS
                else -> return null
            }
            return PushMessage(
                BroadcastNotification(
                    id = id, title = title, body = data["body"].orEmpty(), targetDivision = "ALL",
                    priority = data["priority"] ?: "NORMAL", senderName = data["sender"].orEmpty(),
                    senderRole = "", createdAtMillis = System.currentTimeMillis(), sentAtLabel = ""
                ),
                route
            )
        }
    }
}

object PushTokens {
    private const val TAG = "PushTokens"

    @SuppressLint("HardwareIds")
    fun installId(context: Context): String =
        runCatching { Settings.Secure.getString(context.contentResolver, Settings.Secure.ANDROID_ID) }
            .getOrNull()?.takeIf { it.isNotBlank() }?.uppercase() ?: "ANDROID-DEVICE"

    /** Dipanggil setelah login; aman dipanggil berulang. */
    suspend fun register(context: Context) {
        runCatching { save(context, FirebaseMessaging.getInstance().token.await()) }
            .onFailure { Log.w(TAG, "Token push belum tersedia", it) }
    }

    suspend fun save(context: Context, token: String) {
        runCatching {
            val uid = Firebase.auth.currentUser?.uid ?: return
            SipantauFirestoreRepository(context).saveDeviceToken(uid, installId(context), token)
        }.onFailure { Log.w(TAG, "Token push gagal disimpan", it) }
    }

    /** Sebelum keluar akun, supaya HP ini tidak lagi menerima pesan untuk akun tersebut. */
    suspend fun unregister(context: Context) {
        withTimeoutOrNull(4_000L) {
            runCatching { SipantauFirestoreRepository(context).removeDeviceToken(installId(context)) }
            runCatching { FirebaseMessaging.getInstance().deleteToken().await() }
        }
    }
}
