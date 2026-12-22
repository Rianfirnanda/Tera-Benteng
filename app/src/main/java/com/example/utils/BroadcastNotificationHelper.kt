package com.example.utils

import android.Manifest
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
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
 */
object BroadcastNotificationHelper {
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

    fun canPostNotifications(context: Context): Boolean {
        val manager = NotificationManagerCompat.from(context)
        if (!manager.areNotificationsEnabled()) return false
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            ContextCompat.checkSelfPermission(
                context,
                Manifest.permission.POST_NOTIFICATIONS
            ) == PackageManager.PERMISSION_GRANTED
        } else {
            true
        }
    }

    fun ensureChannels(context: Context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
        val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager
            ?: return

        val normalChannel = NotificationChannel(
            CHANNEL_NORMAL_ID,
            "Pengumuman Operasional",
            NotificationManager.IMPORTANCE_DEFAULT
        ).apply {
            description = "Pesan broadcast dan pengingat rutin dari Supervisor/Manajer."
            setShowBadge(true)
            enableLights(true)
            lightColor = BADGE_ACCENT_COLOR
        }

        val urgentChannel = NotificationChannel(
            CHANNEL_URGENT_ID,
            "Pengumuman Penting & Mendesak",
            NotificationManager.IMPORTANCE_HIGH
        ).apply {
            description = "Instruksi mendesak dari pimpinan yang muncul di atas layar."
            setShowBadge(true)
            enableLights(true)
            lightColor = BADGE_ACCENT_COLOR
            enableVibration(true)
        }

        manager.createNotificationChannel(normalChannel)
        manager.createNotificationChannel(urgentChannel)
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
     * - Hanya menandai `delivered_ids` ketika notifikasi BENAR-BENAR berhasil diposting
     *   (izin notifikasi aktif), sehingga pesan tidak pernah hilang saat dialog izin muncul.
     * - Memperbarui badge merah jumlah pesan belum dibaca di ikon launcher.
     */
    fun processIncoming(
        context: Context,
        items: List<BroadcastNotification>,
        nowMillis: Long = System.currentTimeMillis()
    ): List<BroadcastNotification> {
        ensureChannels(context)
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val readIds = prefs.getStringSet(KEY_READ_IDS, emptySet())?.toSet() ?: emptySet()
        val unreadItems = items.filter { it.id.isNotBlank() && it.id !in readIds }
        val unreadCount = unreadItems.size

        // Selalu sinkronkan badge launcher sesuai jumlah belum dibaca
        LauncherBadgeHelper.updateBadgeCount(context, unreadCount)

        if (items.isEmpty()) {
            cancelAllBroadcastNotifications(context)
            return emptyList()
        }

        if (!canPostNotifications(context)) {
            // Jangan tandai delivered agar begitu user klik Izinkan, notifikasi langsung muncul!
            return emptyList()
        }

        val hasBaselined = prefs.getBoolean(KEY_BASELINED, false)
        val storedDelivered = prefs.getStringSet(KEY_DELIVERED_IDS, emptySet())
            ?.toMutableSet() ?: mutableSetOf()

        // Pada baseline pertama, tandai arsip lama (>24 jam) sebagai sudah lewat agar tidak spam
        if (!hasBaselined) {
            items.forEach { item ->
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
        // Tampilkan paling banyak 5 item terbaru agar status bar tetap rapi
        candidates.take(5).forEach { notif ->
            if (showSystemNotification(context, notif, unreadCount)) {
                posted.add(notif)
            }
        }

        // Tandai semua kandidat yang diproses (termasuk sisanya bila > 5) sebagai delivered
        if (posted.isNotEmpty() || candidates.isEmpty()) {
            candidates.forEach { storedDelivered.add(it.id) }
            val trimmed = storedDelivered.toList().takeLast(MAX_STORED_IDS).toSet()
            prefs.edit()
                .putBoolean(KEY_BASELINED, true)
                .putStringSet(KEY_DELIVERED_IDS, trimmed)
                .apply()
        }

        // Perbarui summary notification agar badge merah Android 8+ selalu menampilkan jumlah belum dibaca
        if (unreadCount > 0) {
            postSummaryNotification(context, unreadItems, unreadCount)
        } else {
            cancelAllBroadcastNotifications(context)
        }

        return posted
    }

    fun getReadIds(context: Context): Set<String> {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        return prefs.getStringSet(KEY_READ_IDS, emptySet())?.toSet() ?: emptySet()
    }

    fun markAllRead(context: Context, ids: List<String>) {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val updated = (prefs.getStringSet(KEY_READ_IDS, emptySet())?.toSet() ?: emptySet())
            .plus(ids)
            .toList()
            .takeLast(MAX_STORED_IDS)
            .toSet()
        prefs.edit().putStringSet(KEY_READ_IDS, updated).apply()

        cancelAllBroadcastNotifications(context)
        LauncherBadgeHelper.updateBadgeCount(context, 0)
    }

    fun cancelAllBroadcastNotifications(context: Context) {
        val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager
            ?: return
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            runCatching {
                manager.activeNotifications.forEach { sbn ->
                    if (sbn.id == SUMMARY_NOTIFICATION_ID || sbn.notification.group == GROUP_KEY) {
                        manager.cancel(sbn.id)
                    }
                }
            }
        }
        runCatching { manager.cancel(SUMMARY_NOTIFICATION_ID) }
    }

    private fun buildOpenInboxPendingIntent(
        context: Context,
        requestCode: Int,
        broadcastId: String? = null
    ): PendingIntent {
        val intent = Intent(context, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
            putExtra(EXTRA_OPEN_BROADCAST_INBOX, true)
            if (!broadcastId.isNullOrBlank()) {
                putExtra(EXTRA_BROADCAST_ID, broadcastId)
            }
        }
        return PendingIntent.getActivity(
            context,
            requestCode,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
    }

    private fun postSummaryNotification(
        context: Context,
        unreadItems: List<BroadcastNotification>,
        unreadCount: Int
    ) {
        if (!canPostNotifications(context)) return
        val hasUrgent = unreadItems.any { it.isUrgent }
        val channelId = if (hasUrgent) CHANNEL_URGENT_ID else CHANNEL_NORMAL_ID
        val inboxStyle = NotificationCompat.InboxStyle()
            .setBigContentTitle("$unreadCount notifikasi belum dibaca")
            .setSummaryText("Tera Benteng · Pengumuman")
        unreadItems.take(5).forEach { item ->
            val prefix = if (item.isUrgent) "[PENTING] " else ""
            inboxStyle.addLine("$prefix${item.title}: ${item.body}")
        }

        val summary = NotificationCompat.Builder(context, channelId)
            .setSmallIcon(R.drawable.ic_notification_bell)
            .setColor(BADGE_ACCENT_COLOR)
            .setContentTitle("$unreadCount pengumuman belum dibaca")
            .setContentText(unreadItems.firstOrNull()?.title ?: "Ketuk untuk melihat pengumuman")
            .setStyle(inboxStyle)
            .setGroup(GROUP_KEY)
            .setGroupSummary(true)
            .setNumber(unreadCount)
            .setBadgeIconType(NotificationCompat.BADGE_ICON_SMALL)
            .setAutoCancel(true)
            .setOnlyAlertOnce(true)
            .setContentIntent(buildOpenInboxPendingIntent(context, SUMMARY_NOTIFICATION_ID))
            .build()

        LauncherBadgeHelper.applyXiaomiNotificationBadge(summary, unreadCount)
        runCatching {
            NotificationManagerCompat.from(context).notify(SUMMARY_NOTIFICATION_ID, summary)
        }
    }

    fun showSystemNotification(
        context: Context,
        notif: BroadcastNotification,
        badgeCount: Int = 1
    ): Boolean {
        if (!canPostNotifications(context)) return false

        val channelId = if (notif.isUrgent) CHANNEL_URGENT_ID else CHANNEL_NORMAL_ID
        val priority = if (notif.isUrgent) {
            NotificationCompat.PRIORITY_HIGH
        } else {
            NotificationCompat.PRIORITY_DEFAULT
        }

        val notification = NotificationCompat.Builder(context, channelId)
            .setSmallIcon(R.drawable.ic_notification_bell)
            .setColor(BADGE_ACCENT_COLOR)
            .setContentTitle(if (notif.isUrgent) "PENTING: ${notif.title}" else notif.title)
            .setContentText(notif.body)
            .setStyle(NotificationCompat.BigTextStyle().bigText(notif.body))
            .setSubText("Dari ${notif.senderName}")
            .setPriority(priority)
            .setGroup(GROUP_KEY)
            .setNumber(badgeCount.coerceAtLeast(1))
            .setBadgeIconType(NotificationCompat.BADGE_ICON_SMALL)
            .setAutoCancel(true)
            .setContentIntent(buildOpenInboxPendingIntent(context, notif.id.hashCode(), notif.id))
            .apply {
                if (notif.isUrgent) {
                    setDefaults(NotificationCompat.DEFAULT_ALL)
                }
            }
            .build()

        LauncherBadgeHelper.applyXiaomiNotificationBadge(notification, badgeCount.coerceAtLeast(1))
        return runCatching {
            NotificationManagerCompat.from(context).notify(notif.id.hashCode(), notification)
            true
        }.getOrDefault(false)
    }
}
