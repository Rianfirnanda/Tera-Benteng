package com.example.utils

import android.Manifest
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.util.Log
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import com.example.MainActivity
import com.example.R
import com.example.data.BroadcastNotification

/**
 * Menangani saluran notifikasi Android, menampilkan broadcast custom dari Dashboard Web
 * ke layar notifikasi HP petugas tanpa duplikasi, serta memperbarui badge merah jumlah
 * notifikasi belum dibaca di ikon launcher.
 *
 * Seluruh pemanggilan API sistem dibungkus aman agar variasi ROM/OEM tidak pernah
 * menyebabkan aplikasi force close.
 */
object BroadcastNotificationHelper {
    private const val TAG = "BroadcastNotifHelper"
    private const val PREFS_NAME = "tb_broadcast_prefs"
    private const val KEY_DELIVERED_IDS = "delivered_ids"
    private const val KEY_BASELINED = "has_baselined"
    private const val KEY_READ_IDS = "read_ids"
    private const val MAX_STORED_IDS = 120
    private const val RECENT_WINDOW_MILLIS = 24L * 60L * 60L * 1000L // 24 jam

    private const val CHANNEL_NORMAL_ID = "tera_benteng_broadcast_normal"
    private const val CHANNEL_URGENT_ID = "tera_benteng_broadcast_urgent"
    private const val GROUP_KEY = "com.aistudio.sipantaubps.bengkulu.BROADCAST_GROUP"
    private const val SUMMARY_NOTIFICATION_ID = 700_001
    private const val BADGE_ACCENT_COLOR = 0xFFD32F2F.toInt() // Merah notifikasi

    const val EXTRA_OPEN_BROADCAST_INBOX = "open_broadcast_inbox"
    const val EXTRA_BROADCAST_ID = "broadcast_id"
    const val EXTRA_OPEN_ROUTE = "open_route"

    private fun stableNotificationId(id: String): Int {
        val raw = id.hashCode() and 0x7FFFFFFF
        return if (raw == 0 || raw == SUMMARY_NOTIFICATION_ID) raw + 1 else raw
    }

    private fun hasVibratePermission(context: Context): Boolean = runCatching {
        ContextCompat.checkSelfPermission(
            context,
            Manifest.permission.VIBRATE
        ) == PackageManager.PERMISSION_GRANTED
    }.getOrDefault(false)

    fun canPostNotifications(context: Context): Boolean = runCatching {
        val manager = NotificationManagerCompat.from(context)
        if (!manager.areNotificationsEnabled()) return@runCatching false
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            ContextCompat.checkSelfPermission(
                context,
                Manifest.permission.POST_NOTIFICATIONS
            ) == PackageManager.PERMISSION_GRANTED
        } else {
            true
        }
    }.getOrDefault(false)

    fun ensureChannels(context: Context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
        try {
            val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager
                ?: return

            val normalChannel = NotificationChannel(
                CHANNEL_NORMAL_ID,
                "Pengumuman",
                NotificationManager.IMPORTANCE_DEFAULT
            ).apply {
                description = "Pengumuman dari Supervisor atau Admin."
                setShowBadge(true)
                enableLights(true)
                lightColor = BADGE_ACCENT_COLOR
            }

            val urgentChannel = NotificationChannel(
                CHANNEL_URGENT_ID,
                "Penting dan darurat",
                NotificationManager.IMPORTANCE_HIGH
            ).apply {
                description = "Kejadian darurat dan pengumuman penting."
                setShowBadge(true)
                enableLights(true)
                lightColor = BADGE_ACCENT_COLOR
                if (hasVibratePermission(context)) {
                    enableVibration(true)
                }
            }

            manager.createNotificationChannel(normalChannel)
            manager.createNotificationChannel(urgentChannel)
        } catch (t: Throwable) {
            Log.w(TAG, "Gagal membuat notification channel", t)
        }
    }

    /**
     * Memilih broadcast baru yang belum pernah dikirim ke status bar HP.
     * Pada sinkronisasi pertama di perangkat baru, pesan lebih lama dari 24 jam dilewati
     * agar petugas tidak dibanjiri arsip lama.
     */
    fun filterNewToDeliver(
        items: List<BroadcastNotification>,
        alreadyDeliveredIds: Set<String>,
        hasBaselined: Boolean,
        nowMillis: Long = System.currentTimeMillis()
    ): List<BroadcastNotification> {
        return items.filter { item ->
            if (item.id.isBlank() || item.id in alreadyDeliveredIds) return@filter false
            if (!hasBaselined) {
                item.createdAtMillis <= 0L || (nowMillis - item.createdAtMillis) <= RECENT_WINDOW_MILLIS
            } else {
                true
            }
        }
    }

    /**
     * Memproses daftar broadcast terbaru dari Firestore:
     * - Hanya menandai `delivered_ids` ketika notifikasi BENAR-BENAR berhasil diposting.
     * - Memperbarui badge merah jumlah pesan belum dibaca di ikon launcher.
     * - Aman dipanggil dari thread background (IO) maupun berulang kali secara paralel.
     */
    @Synchronized
    fun processIncoming(
        context: Context,
        items: List<BroadcastNotification>,
        nowMillis: Long = System.currentTimeMillis()
    ): List<BroadcastNotification> {
        return try {
            ensureChannels(context)
            val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            val readIds = prefs.getStringSet(KEY_READ_IDS, emptySet())?.toSet() ?: emptySet()
            val cleanItems = items
                .filter { it.id.isNotBlank() }
                .distinctBy { it.id }
            val unreadItems = cleanItems.filter { it.id !in readIds }
            val unreadCount = unreadItems.size

            // Selalu sinkronkan badge launcher sesuai jumlah belum dibaca
            LauncherBadgeHelper.updateBadgeCount(context, unreadCount)

            if (cleanItems.isEmpty()) {
                cancelAllBroadcastNotifications(context)
                return emptyList()
            }

            if (!canPostNotifications(context)) {
                // Jangan tandai delivered agar begitu user klik Izinkan, notifikasi langsung muncul
                return emptyList()
            }

            val hasBaselined = prefs.getBoolean(KEY_BASELINED, false)
            val storedDelivered = prefs.getStringSet(KEY_DELIVERED_IDS, emptySet())
                ?.toMutableSet() ?: mutableSetOf()

            if (!hasBaselined) {
                cleanItems.forEach { item ->
                    val isOld = item.createdAtMillis > 0L && (nowMillis - item.createdAtMillis) > RECENT_WINDOW_MILLIS
                    if (isOld) {
                        storedDelivered.add(item.id)
                    }
                }
            }

            val candidates = filterNewToDeliver(
                items = unreadItems,
                alreadyDeliveredIds = storedDelivered,
                hasBaselined = hasBaselined,
                nowMillis = nowMillis
            )

            val posted = mutableListOf<BroadcastNotification>()
            candidates.take(5).forEach { notif ->
                if (showSystemNotification(context, notif, unreadCount)) {
                    posted.add(notif)
                }
            }

            if (posted.isNotEmpty() || candidates.isEmpty()) {
                candidates.forEach { storedDelivered.add(it.id) }
                val trimmed = storedDelivered.toList().takeLast(MAX_STORED_IDS).toSet()
                prefs.edit()
                    .putBoolean(KEY_BASELINED, true)
                    .putStringSet(KEY_DELIVERED_IDS, trimmed)
                    .apply()
            }

            if (unreadCount >= 2) {
                postSummaryNotification(context, unreadItems, unreadCount)
            } else {
                // Jangan tampilkan summary ganda untuk 0 atau 1 pesan
                runCatching {
                    val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager
                    manager?.cancel(SUMMARY_NOTIFICATION_ID)
                }
                if (unreadCount == 0) {
                    cancelAllBroadcastNotifications(context)
                }
            }

            posted
        } catch (t: Throwable) {
            Log.e(TAG, "Error memproses broadcast masuk (dicegah agar tidak force close)", t)
            CrashReportStore.saveNonFatal(context, "BroadcastNotificationHelper.processIncoming", t)
            emptyList()
        }
    }

    /**
     * Pesan dari FCM. ID notifikasi berasal dari ID dokumen, jadi pesan yang sama lewat
     * listener Firestore tidak muncul dua kali.
     */
    @Synchronized
    fun showPush(context: Context, notif: BroadcastNotification, route: String?): Boolean {
        ensureChannels(context)
        if (route != null) return showSystemNotification(context, notif, route = route)
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val delivered = prefs.getStringSet(KEY_DELIVERED_IDS, emptySet()).orEmpty()
        if (notif.id in delivered) return false
        val shown = showSystemNotification(context, notif)
        if (shown) prefs.edit().putStringSet(KEY_DELIVERED_IDS, delivered + notif.id).apply()
        return shown
    }

    fun getReadIds(context: Context): Set<String> = try {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        prefs.getStringSet(KEY_READ_IDS, emptySet())?.toSet() ?: emptySet()
    } catch (t: Throwable) {
        Log.w(TAG, "Gagal membaca read_ids", t)
        emptySet()
    }

    @Synchronized
    fun markAllRead(context: Context, ids: List<String>) {
        try {
            val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            val updated = (prefs.getStringSet(KEY_READ_IDS, emptySet())?.toSet() ?: emptySet())
                .plus(ids)
                .toList()
                .takeLast(MAX_STORED_IDS)
                .toSet()
            prefs.edit().putStringSet(KEY_READ_IDS, updated).apply()

            cancelAllBroadcastNotifications(context)
            LauncherBadgeHelper.updateBadgeCount(context, 0)
        } catch (t: Throwable) {
            Log.w(TAG, "Gagal menandai broadcast sudah dibaca", t)
        }
    }

    fun cancelAllBroadcastNotifications(context: Context) {
        try {
            val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager
                ?: return
            runCatching {
                manager.activeNotifications.forEach { sbn ->
                    if (sbn.id == SUMMARY_NOTIFICATION_ID || sbn.notification.group == GROUP_KEY) {
                        manager.cancel(sbn.id)
                    }
                }
            }
            runCatching { manager.cancel(SUMMARY_NOTIFICATION_ID) }
        } catch (t: Throwable) {
            Log.w(TAG, "Gagal membersihkan notifikasi broadcast", t)
        }
    }

    private fun buildOpenInboxPendingIntent(
        context: Context,
        requestCode: Int,
        broadcastId: String? = null,
        route: String? = null
    ): PendingIntent? = try {
        val intent = Intent(context, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
            if (route != null) putExtra(EXTRA_OPEN_ROUTE, route) else putExtra(EXTRA_OPEN_BROADCAST_INBOX, true)
            if (!broadcastId.isNullOrBlank()) {
                putExtra(EXTRA_BROADCAST_ID, broadcastId)
            }
        }
        PendingIntent.getActivity(
            context,
            requestCode,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
    } catch (t: Throwable) {
        Log.w(TAG, "Gagal membuat PendingIntent notifikasi", t)
        null
    }

    private fun postSummaryNotification(
        context: Context,
        unreadItems: List<BroadcastNotification>,
        unreadCount: Int
    ) {
        if (!canPostNotifications(context)) return
        try {
            val hasUrgent = unreadItems.any { it.isUrgent }
            val channelId = if (hasUrgent) CHANNEL_URGENT_ID else CHANNEL_NORMAL_ID
            val inboxStyle = NotificationCompat.InboxStyle()
                .setBigContentTitle("$unreadCount pengumuman belum dibaca")
            unreadItems.take(5).forEach { item ->
                val prefix = if (item.isUrgent) "[PENTING] " else ""
                val safeTitle = item.title.take(100)
                val safeBody = item.body.take(160)
                inboxStyle.addLine("$prefix$safeTitle: $safeBody")
            }

            val builder = NotificationCompat.Builder(context, channelId)
                .setSmallIcon(R.drawable.ic_notification_bell)
                .setColor(BADGE_ACCENT_COLOR)
                .setContentTitle("$unreadCount pengumuman belum dibaca")
                .setContentText(unreadItems.firstOrNull()?.title?.take(100) ?: "Ketuk untuk melihat pengumuman")
                .setStyle(inboxStyle)
                .setGroup(GROUP_KEY)
                .setGroupSummary(true)
                .setNumber(unreadCount)
                .setBadgeIconType(NotificationCompat.BADGE_ICON_SMALL)
                .setAutoCancel(true)
                .setOnlyAlertOnce(true)

            buildOpenInboxPendingIntent(context, SUMMARY_NOTIFICATION_ID)?.let {
                builder.setContentIntent(it)
            }

            val summary = builder.build()
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
                ContextCompat.checkSelfPermission(
                    context,
                    Manifest.permission.POST_NOTIFICATIONS
                ) != PackageManager.PERMISSION_GRANTED
            ) {
                return
            }
            NotificationManagerCompat.from(context).notify(SUMMARY_NOTIFICATION_ID, summary)
        } catch (se: SecurityException) {
            Log.w(TAG, "Izin notifikasi dicabut saat menampilkan summary", se)
        } catch (t: Throwable) {
            Log.w(TAG, "Gagal menampilkan summary notifikasi", t)
            CrashReportStore.saveNonFatal(context, "BroadcastNotificationHelper.postSummary", t)
        }
    }

    fun showSystemNotification(
        context: Context,
        notif: BroadcastNotification,
        badgeCount: Int = 1,
        route: String? = null,
        silent: Boolean = false
    ): Boolean {
        if (!canPostNotifications(context)) return false
        return try {
            val channelId = if (notif.isUrgent) CHANNEL_URGENT_ID else CHANNEL_NORMAL_ID
            val priority = if (notif.isUrgent) {
                NotificationCompat.PRIORITY_HIGH
            } else {
                NotificationCompat.PRIORITY_DEFAULT
            }
            val notifId = stableNotificationId(notif.id)
            val safeTitle = notif.title.take(100)
            val safeBody = notif.body.take(500)
            val safeDefaults = if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O && notif.isUrgent) {
                if (hasVibratePermission(context)) {
                    NotificationCompat.DEFAULT_SOUND or
                        NotificationCompat.DEFAULT_LIGHTS or
                        NotificationCompat.DEFAULT_VIBRATE
                } else {
                    NotificationCompat.DEFAULT_SOUND or NotificationCompat.DEFAULT_LIGHTS
                }
            } else {
                0
            }

            val builder = NotificationCompat.Builder(context, channelId)
                .setSmallIcon(R.drawable.ic_notification_bell)
                .setColor(BADGE_ACCENT_COLOR)
                .setContentTitle(safeTitle)
                .setContentText(safeBody)
                .setStyle(NotificationCompat.BigTextStyle().bigText(safeBody))
                .setSubText(notif.senderName.take(60).ifBlank { null })
                .setPriority(priority)
                .setGroup(GROUP_KEY)
                .setNumber(badgeCount.coerceAtLeast(1))
                .setBadgeIconType(NotificationCompat.BADGE_ICON_SMALL)
                .setAutoCancel(true)
                .setSilent(silent)

            if (safeDefaults != 0) {
                builder.setDefaults(safeDefaults)
            }

            buildOpenInboxPendingIntent(context, notifId, notif.id, route)?.let {
                builder.setContentIntent(it)
            }

            val notification = builder.build()
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
                ContextCompat.checkSelfPermission(
                    context,
                    Manifest.permission.POST_NOTIFICATIONS
                ) != PackageManager.PERMISSION_GRANTED
            ) {
                return false
            }
            NotificationManagerCompat.from(context).notify(notifId, notification)
            true
        } catch (se: SecurityException) {
            Log.w(TAG, "Izin notifikasi dicabut saat menampilkan ${notif.id}", se)
            false
        } catch (t: Throwable) {
            Log.w(TAG, "Gagal menampilkan notifikasi broadcast ${notif.id}", t)
            CrashReportStore.saveNonFatal(context, "BroadcastNotificationHelper.showNotification", t)
            false
        }
    }
}
