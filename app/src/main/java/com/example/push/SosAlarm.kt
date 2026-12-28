package com.example.push

import android.app.ActivityManager
import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.media.AudioAttributes
import android.media.RingtoneManager
import android.os.Build
import android.util.Log
import androidx.core.app.NotificationCompat
import com.example.R
import com.example.SosActivity
import com.example.data.BroadcastNotification
import com.example.utils.BroadcastNotificationHelper

/** Satu tanda darurat dari petugas. */
data class Sos(val id: String, val title: String, val place: String, val reporter: String, val at: Long) {
    val isTest: Boolean get() = id == TEST

    fun into(intent: Intent): Intent = intent.putExtra("id", id).putExtra("title", title).putExtra("place", place).putExtra("reporter", reporter).putExtra("at", at)

    companion object {
        const val TEST = "tes"

        fun from(intent: Intent?): Sos? = intent?.getStringExtra("id")?.let {
            Sos(it, intent.getStringExtra("title").orEmpty(), intent.getStringExtra("place").orEmpty(), intent.getStringExtra("reporter").orEmpty(), intent.getLongExtra("at", 0L))
        }
    }
}

/**
 * Alarm SOS di HP pengawas: bunyi alarm dan getaran yang berulang sampai ditanggapi, dan layar merah
 * yang muncul walau HP terkunci. Setelah [LOUD_MILLIS] tanpa tanggapan, bunyinya berhenti tetapi pesannya tetap ada.
 */
object SosAlarm {
    const val CHANNEL = "akuso_sos_1"
    const val LOUD_MILLIS = 3 * 60_000L
    private const val TAG = "SosAlarm"
    private const val NOTIF_TAG = "sos"

    /** SOS yang terlambat sampai, misalnya HP baru menyala, cukup jadi pesan biasa. */
    const val FRESH_MILLIS = 15 * 60_000L

    val VIBRATION = longArrayOf(0, 900, 300, 900, 300, 900, 700)

    fun parse(data: Map<String, String>, now: Long = System.currentTimeMillis()): Sos? {
        if (data["type"] != "incident" || data["sos"] != "1") return null
        val id = data["id"]?.takeIf { it.isNotBlank() } ?: return null
        val at = data["at"]?.toLongOrNull() ?: now
        if (now - at > FRESH_MILLIS) return null
        return Sos(id, data["title"].orEmpty().removePrefix("DARURAT: "), data["place"].orEmpty(), data["reporter"].orEmpty(), at)
    }

    fun ensureChannel(context: Context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
        val channel = NotificationChannel(CHANNEL, "SOS darurat", NotificationManager.IMPORTANCE_HIGH).apply {
            description = "Alarm saat petugas menekan tombol SOS."
            setSound(
                RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM) ?: RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE),
                AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build()
            )
            enableVibration(true)
            vibrationPattern = VIBRATION
            enableLights(true)
            lightColor = 0xFFC4161C.toInt()
            lockscreenVisibility = Notification.VISIBILITY_PUBLIC
            setShowBadge(true)
        }
        manager(context).createNotificationChannel(channel)
    }

    fun ring(context: Context, sos: Sos) {
        runCatching {
            ensureChannel(context)
            if (BroadcastNotificationHelper.canPostNotifications(context)) {
                manager(context).notify(NOTIF_TAG, sos.id.hashCode(), build(context, sos))
                alarms(context).setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, System.currentTimeMillis() + LOUD_MILLIS, quietIntent(context, sos))
            }
            // Bila aplikasi sedang dibuka, layar merahnya langsung ditampilkan.
            if (isVisible()) context.startActivity(screen(context, sos))
        }.onFailure { Log.e(TAG, "Alarm SOS gagal", it) }
    }

    internal fun build(context: Context, sos: Sos): Notification {
        val open = PendingIntent.getActivity(context, sos.id.hashCode(), screen(context, sos), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        return NotificationCompat.Builder(context, CHANNEL)
            .setSmallIcon(R.drawable.ic_notification_bell)
            .setColor(0xFFC4161C.toInt()).setColorized(true)
            .setContentTitle("SOS: ${sos.reporter.ifBlank { sos.title }}")
            .setContentText("${sos.title}, ${sos.place}")
            .setStyle(NotificationCompat.BigTextStyle().bigText("${sos.title}\n${sos.place}"))
            .setPriority(NotificationCompat.PRIORITY_MAX)
            .setCategory(NotificationCompat.CATEGORY_ALARM)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setSound(RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM), android.media.AudioManager.STREAM_ALARM)
            .setVibrate(VIBRATION)
            .setOngoing(true).setAutoCancel(false).setWhen(sos.at).setShowWhen(true)
            .setContentIntent(open)
            .setFullScreenIntent(open, true)
            .addAction(0, "Lihat", open)
            .addAction(0, "Matikan alarm", quietIntent(context, sos))
            .build()
            // Bunyi dan getarnya diulang terus oleh sistem, tidak hanya sekali.
            .apply { flags = flags or Notification.FLAG_INSISTENT }
    }

    /** Bunyi berhenti; pesannya tetap tertinggal tanpa suara sampai dibuka. */
    fun silence(context: Context, sos: Sos, keep: Boolean = true) {
        stop(context, sos.id)
        if (keep && !sos.isTest) BroadcastNotificationHelper.showSystemNotification(context, message(sos.id, "SOS: ${sos.reporter.ifBlank { sos.title }}", "${sos.title}, ${sos.place}"), route = PushMessage.ROUTE_INCIDENTS, silent = true)
    }

    fun stop(context: Context, id: String, closeScreen: Boolean = true) {
        manager(context).cancel(NOTIF_TAG, id.hashCode())
        alarms(context).cancel(quietIntent(context, Sos(id, "", "", "", 0L)))
        if (closeScreen) SosActivity.close(id)
    }

    /** SOS sudah ditangani: alarm di HP lain berhenti, dan pelapornya diberi tahu. */
    fun handled(context: Context, data: Map<String, String>, myUid: String?) {
        val id = data["id"]?.takeIf { it.isNotBlank() } ?: return
        stop(context, id)
        BroadcastNotificationHelper.ensureChannels(context)
        BroadcastNotificationHelper.showSystemNotification(
            context, message(id, data["title"].orEmpty(), data["body"].orEmpty(), urgent = data["reporterUid"] == myUid),
            route = if (data["reporterUid"] == myUid) PushMessage.ROUTE_REPORT_INCIDENT else PushMessage.ROUTE_INCIDENTS, silent = data["reporterUid"] != myUid
        )
    }

    fun canFillScreen(context: Context): Boolean = Build.VERSION.SDK_INT < 34 || manager(context).canUseFullScreenIntent()

    private fun message(id: String, title: String, body: String, urgent: Boolean = true) = BroadcastNotification(
        id = id, title = title, body = body, targetDivision = "ALL", priority = if (urgent) "URGENT" else "NORMAL",
        senderName = "", senderRole = "", createdAtMillis = System.currentTimeMillis(), sentAtLabel = ""
    )

    private fun screen(context: Context, sos: Sos) = sos.into(Intent(context, SosActivity::class.java)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP)

    private fun quietIntent(context: Context, sos: Sos): PendingIntent =
        PendingIntent.getBroadcast(context, sos.id.hashCode(), sos.into(Intent(context, SosQuietReceiver::class.java)), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)

    private fun isVisible(): Boolean = ActivityManager.RunningAppProcessInfo().also { ActivityManager.getMyMemoryState(it) }
        .importance == ActivityManager.RunningAppProcessInfo.IMPORTANCE_FOREGROUND

    private fun manager(context: Context) = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    private fun alarms(context: Context) = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
}

class SosQuietReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        Sos.from(intent)?.let { SosAlarm.silence(context.applicationContext, it) }
    }
}
