package com.example

import android.app.Application
import android.app.Notification
import android.app.NotificationManager
import android.content.Context
import android.media.AudioAttributes
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performTouchInput
import androidx.test.core.app.ApplicationProvider
import com.example.data.IncidentPriority
import com.example.data.IncidentTicket
import com.example.push.Sos
import com.example.push.SosAlarm
import com.example.ui.screens.SosAlertScreen
import com.example.ui.screens.SosResult
import com.example.ui.screens.SosSheet
import com.example.ui.theme.SipantauTheme
import com.example.ui.theme.ThemeMode
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [36])
class SosTest {
    @get:Rule val rule = createComposeRule()
    private val app = ApplicationProvider.getApplicationContext<Application>()
    private val manager = app.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    private val data = mapOf("type" to "incident", "id" to "i1", "title" to "DARURAT: Tombol SOS ditekan", "place" to "Lobi", "reporter" to "Budi", "sos" to "1", "at" to "1000000")

    @Test fun `hanya SOS yang masih baru membunyikan alarm`() {
        assertEquals("Tombol SOS ditekan", SosAlarm.parse(data, 1_060_000)?.title)
        assertNull(SosAlarm.parse(data - "sos", 1_060_000))
        assertNull(SosAlarm.parse(data, 1_000_000 + SosAlarm.FRESH_MILLIS + 1))
    }

    @Test fun `alarm berulang, bergetar, dan tampil di layar terkunci`() {
        shadowOf(app).grantPermissions(android.Manifest.permission.POST_NOTIFICATIONS)
        val sos = SosAlarm.parse(data, 1_060_000)!!
        SosAlarm.ring(app, sos)
        val n = manager.activeNotifications.single { it.notification.channelId == SosAlarm.CHANNEL }.notification
        assertTrue(n.flags and Notification.FLAG_INSISTENT != 0)
        assertNotNull(n.fullScreenIntent)
        assertEquals(Notification.VISIBILITY_PUBLIC, n.visibility)
        val channel = manager.getNotificationChannel(SosAlarm.CHANNEL)
        assertTrue(channel.shouldVibrate() && channel.importance == NotificationManager.IMPORTANCE_HIGH)
        assertArrayEquals(SosAlarm.VIBRATION, channel.vibrationPattern)
        assertEquals(AudioAttributes.USAGE_ALARM, channel.audioAttributes.usage)
        // Dimatikan: alarmnya hilang, pesannya tertinggal.
        SosAlarm.silence(app, sos)
        assertTrue(manager.activeNotifications.none { it.notification.channelId == SosAlarm.CHANNEL })
        assertEquals(1, manager.activeNotifications.size)
        // Ditangani orang lain saat masih berbunyi.
        SosAlarm.ring(app, sos)
        SosAlarm.handled(app, mapOf("id" to "i1", "title" to "SOS sedang ditangani", "body" to "Dewi", "reporterUid" to "cs1"), "mgr")
        assertTrue(manager.activeNotifications.none { it.notification.channelId == SosAlarm.CHANNEL })
    }

    @Test fun `SOS harus ditahan, lalu menunjukkan siapa yang menangani`() {
        var sent = 0
        rule.setContent {
            SipantauTheme(ThemeMode.LIGHT) {
                SosSheet(if (sent == 0) emptyList() else listOf(IncidentTicket("i1", "SOS", "Lobi", IncidentPriority.SOS, "", "", handler = "Dewi")), { sent++; SosResult.Sent("i1") }) {}
            }
        }
        rule.onNodeWithTag("sos_hold").performTouchInput { down(center); advanceEventTime(200); up() }
        rule.waitForIdle()
        assertEquals(0, sent)
        rule.mainClock.autoAdvance = false
        rule.onNodeWithTag("sos_hold").performTouchInput { down(center) }
        rule.mainClock.advanceTimeBy(1_400)
        rule.mainClock.autoAdvance = true
        rule.waitForIdle()
        assertEquals(1, sent)
        rule.onNodeWithText("SOS terkirim").assertExists()
    }

    @Test fun `layar alarm punya dua pilihan`() {
        var handled = 0
        var silenced = 0
        rule.mainClock.autoAdvance = false
        rule.setContent { SipantauTheme(ThemeMode.LIGHT) { SosAlertScreen(Sos("i1", "Tombol SOS ditekan", "Lobi", "Budi", 1L), false, null, { handled++ }, { silenced++ }) } }
        rule.onNodeWithTag("sos_handle").performClick()
        rule.mainClock.advanceTimeBy(400)
        rule.onNodeWithTag("sos_silence").performClick()
        rule.mainClock.advanceTimeBy(400)
        assertEquals(1 to 1, handled to silenced)
    }
}
