package com.example.push

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import com.example.data.AttendanceState
import com.example.data.BroadcastNotification
import com.example.data.DutyWatch
import com.example.data.ShiftKind
import com.example.data.ShiftScheduleItem
import com.example.data.WorkTime
import com.example.utils.BroadcastNotificationHelper

data class Reminder(val id: String, val at: Long, val title: String, val body: String, val urgent: Boolean = false)

/** Pengingat dipasang di HP sendiri, jadi tetap berbunyi tanpa internet. */
object ShiftReminders {
    private const val PREFS = "tb_reminders"
    private const val SLOTS = 12
    private const val MINUTE = 60_000L

    /** Menjelang shift, saat terlambat check-in, dan saat shift selesai tetapi belum check-out. */
    fun plan(shifts: List<ShiftScheduleItem>, attendance: AttendanceState, now: Long = System.currentTimeMillis()): List<Reminder> {
        val today = WorkTime.dateKey(now)
        return shifts.filter { it.kind != ShiftKind.OFF }.flatMap { s ->
            val (start, end) = WorkTime.shiftBounds(s.dateKey, s.timeRange) ?: return@flatMap emptyList()
            val present = s.dateKey == today && attendance.checkInTime != null
            val gone = s.dateKey == today && attendance.checkOutTime != null
            listOfNotNull(
                if (present) null else Reminder("shift_${s.dateKey}", start - 15 * MINUTE, "Pengingat Shift", "${s.shiftName} dimulai pukul ${WorkTime.timeLabel(start)}. Jangan lupa check-in."),
                if (present) null else Reminder("telat_${s.dateKey}", start + DutyWatch.LATE_AFTER, "Anda belum check-in", "${s.shiftName} sudah dimulai pukul ${WorkTime.timeLabel(start)}.", urgent = true),
                if (gone) null else Reminder("pulang_${s.dateKey}", end, "Shift selesai", "Jangan lupa check-out sebelum pulang.")
            )
        }.filter { it.at > now }.sortedBy { it.at }.take(SLOTS)
    }

    fun apply(context: Context, reminders: List<Reminder>) {
        val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        prefs.edit().clear().apply {
            reminders.forEachIndexed { i, r -> putString("$i", listOf(r.id, "${r.at}", r.title, r.body, "${r.urgent}").joinToString("\u001F")) }
        }.apply()
        install(context, reminders)
    }

    fun clear(context: Context) = apply(context, emptyList())

    fun restore(context: Context) {
        val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        val saved = (0 until SLOTS).mapNotNull { prefs.getString("$it", null)?.split("\u001F") }.filter { it.size == 5 }
        install(context, saved.map { Reminder(it[0], it[1].toLong(), it[2], it[3], it[4].toBoolean()) }.filter { it.at > System.currentTimeMillis() })
    }

    private fun install(context: Context, reminders: List<Reminder>) {
        val alarms = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        for (slot in 0 until SLOTS) {
            val r = reminders.getOrNull(slot)
            val intent = Intent(context, ShiftReminderReceiver::class.java).setAction("com.example.SHIFT_REMINDER")
            if (r != null) intent.putExtra("id", r.id).putExtra("title", r.title).putExtra("body", r.body).putExtra("urgent", r.urgent)
            val pending = PendingIntent.getBroadcast(context, 8_100 + slot, intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
            if (r == null) alarms.cancel(pending) else alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, r.at, pending)
        }
    }
}

class ShiftReminderReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action == Intent.ACTION_BOOT_COMPLETED) return ShiftReminders.restore(context)
        val id = intent.getStringExtra("id") ?: return
        BroadcastNotificationHelper.ensureChannels(context)
        BroadcastNotificationHelper.showPush(
            context,
            BroadcastNotification(
                id = id, title = intent.getStringExtra("title").orEmpty(), body = intent.getStringExtra("body").orEmpty(), targetDivision = "ALL",
                priority = if (intent.getBooleanExtra("urgent", false)) "URGENT" else "NORMAL", senderName = "", senderRole = "",
                createdAtMillis = System.currentTimeMillis(), sentAtLabel = ""
            ),
            route = if (id.startsWith("pulang")) "check_out" else "check_in"
        )
    }
}
