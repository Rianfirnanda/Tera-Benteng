package com.example

import com.example.push.PushMessage
import android.Manifest
import android.app.Application
import android.app.NotificationManager
import android.content.Context
import android.content.Intent
import androidx.compose.foundation.layout.size
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.core.content.ContextCompat
import androidx.test.core.app.ActivityScenario
import androidx.test.core.app.ApplicationProvider
import com.example.data.BroadcastNotification
import com.example.data.OfficeConfig
import com.example.data.ThemePreferences
import com.example.data.firebase.AuthHelper
import com.example.ui.components.BroadcastInboxSheet
import com.example.ui.theme.SipantauTheme
import com.example.ui.theme.ThemeMode
import com.example.utils.BroadcastNotificationHelper
import com.example.utils.CrashReportStore
import com.example.utils.LauncherBadgeHelper
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.runBlocking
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
class CrashReproductionRobolectricTest {

    @get:Rule
    val composeRule = createComposeRule()

    private val sampleBroadcasts = listOf(
        BroadcastNotification(
            id = "b1",
            title = "Apel Pagi",
            body = "Mohon berkumpul pukul 07.30 WIB.",
            targetDivision = "ALL",
            priority = "URGENT",
            senderName = "Kepala BPS",
            senderRole = "MANAGER",
            createdAtMillis = System.currentTimeMillis(),
            sentAtLabel = "Hari ini · 07.00 WIB"
        ),
        BroadcastNotification(
            id = "b2",
            title = "Pembersihan Gudang",
            body = "Area gudang lantai 2 dijadwalkan besok.",
            targetDivision = "CLEANING",
            priority = "NORMAL",
            senderName = "Supervisor",
            senderRole = "SUPERVISOR",
            createdAtMillis = System.currentTimeMillis() - 60_000L,
            sentAtLabel = "Hari ini · 06.59 WIB"
        )
    )

    @Test
    fun `main activity launches with broadcast inbox extra`() {
        val context = ApplicationProvider.getApplicationContext<Context>()
        val intent = Intent(context, MainActivity::class.java).apply {
            putExtra(BroadcastNotificationHelper.EXTRA_OPEN_BROADCAST_INBOX, true)
            putExtra(BroadcastNotificationHelper.EXTRA_BROADCAST_ID, "b1")
        }
        ActivityScenario.launch<MainActivity>(intent).use { scenario ->
            scenario.onActivity { activity ->
                assertTrue("Activity should remain alive", !activity.isFinishing)
            }
        }
    }

    @Test
    fun `launcher icon and notification bell resources load cleanly`() {
        val context = ApplicationProvider.getApplicationContext<Context>()
        assertNotNull(ContextCompat.getDrawable(context, R.drawable.ic_notification_bell))
        assertNotNull(ContextCompat.getDrawable(context, R.mipmap.ic_launcher))
        assertNotNull(ContextCompat.getDrawable(context, R.mipmap.ic_launcher_round))
    }

    @Test
    fun `broadcast notification helper handles edge cases without crashing`() {
        val app = ApplicationProvider.getApplicationContext<Application>()
        shadowOf(app).grantPermissions(
            Manifest.permission.POST_NOTIFICATIONS,
            Manifest.permission.VIBRATE
        )
        BroadcastNotificationHelper.ensureChannels(app)
        val nm = app.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        assertTrue("Channels should be registered", nm.notificationChannels.isNotEmpty())

        // Empty list
        assertTrue(BroadcastNotificationHelper.processIncoming(app, emptyList()).isEmpty())

        // Normal + Urgent + Blank ID + Duplicate ID + >5 items + Very long text
        val stressList = sampleBroadcasts + listOf(
            BroadcastNotification("", "Blank ID", "Should skip", "ALL", "NORMAL", "Admin", "SUPERVISOR", System.currentTimeMillis(), "Baru saja"),
            sampleBroadcasts.first(),
            BroadcastNotification("b3", "Judul ".repeat(30), "Isi ".repeat(80), "ALL", "URGENT", "Admin", "MANAGER", System.currentTimeMillis(), "Baru saja"),
            BroadcastNotification("b4", "Msg 4", "Body 4", "ALL", "NORMAL", "Admin", "SUPERVISOR", System.currentTimeMillis(), "Baru saja"),
            BroadcastNotification("b5", "Msg 5", "Body 5", "ALL", "NORMAL", "Admin", "SUPERVISOR", System.currentTimeMillis(), "Baru saja"),
            BroadcastNotification("b6", "Msg 6", "Body 6", "ALL", "NORMAL", "Admin", "SUPERVISOR", System.currentTimeMillis(), "Baru saja")
        )
        val posted = BroadcastNotificationHelper.processIncoming(app, stressList)
        assertTrue("Expected up to 5 notifications posted", posted.size in 1..5)

        // Repeated calls should not duplicate or crash
        BroadcastNotificationHelper.processIncoming(app, stressList)
        LauncherBadgeHelper.updateBadgeCount(app, 3)
        LauncherBadgeHelper.updateBadgeCount(app, 3)
        assertEquals(3, LauncherBadgeHelper.getLastCount(app))

        // Mark all read clears badge
        BroadcastNotificationHelper.markAllRead(app, stressList.map { it.id })
        assertEquals(0, LauncherBadgeHelper.getLastCount(app))
    }

    @Test
    fun `broadcast inbox sheet handles duplicate and blank ids safely`() {
        val dupAndBlank = sampleBroadcasts + listOf(
            sampleBroadcasts.first(),
            BroadcastNotification("", "Tanpa ID", "Isi pesan", "ALL", "NORMAL", "Admin", "SUPERVISOR", 0L, "Baru saja"),
            BroadcastNotification("", "Tanpa ID 2", "Isi pesan 2", "ALL", "URGENT", "Admin", "MANAGER", 0L, "Baru saja")
        )
        composeRule.setContent {
            SipantauTheme(themeMode = ThemeMode.LIGHT) {
                BroadcastInboxSheet(
                    notifications = dupAndBlank,
                    notificationsEnabled = false,
                    onOpenNotificationSettings = {},
                    onDismiss = {}
                )
            }
        }
        composeRule.waitForIdle()
    }

    @Test
    fun `theme preferences defaults to light and survives writes`() {
        runBlocking {
            kotlinx.coroutines.withTimeout(5_000L) {
                val app = ApplicationProvider.getApplicationContext<Application>()
                val prefs = ThemePreferences(app)
                assertEquals(ThemeMode.LIGHT, prefs.themeModeFlow.first())
                prefs.setThemeMode(ThemeMode.DARK)
                assertEquals(ThemeMode.DARK, prefs.themeModeFlow.first())
                prefs.setThemeMode(ThemeMode.LIGHT)
                assertEquals(ThemeMode.LIGHT, prefs.themeModeFlow.first())
            }
        }
    }

    @Test
    fun `crash report store installs clears and returns null when empty`() {
        val app = ApplicationProvider.getApplicationContext<Application>()
        assertTrue(app is SipantauApplication)
        CrashReportStore.clear(app)
        assertNull(CrashReportStore.getLastReport(app))
    }

    @Test
    fun `auth helper handles non activity context safely without crashing`() {
        runBlocking {
            kotlinx.coroutines.withTimeout(5_000L) {
                val app = ApplicationProvider.getApplicationContext<Application>()
                // Non-Activity context returns early cleanly; no crash or hang
                AuthHelper.attemptAutoSignIn(app) {}
            }
        }
    }

    @Test
    fun `broadcast helper skips posting cleanly when notification permission revoked`() {
        val app = ApplicationProvider.getApplicationContext<Application>()
        shadowOf(app).denyPermissions(Manifest.permission.POST_NOTIFICATIONS)
        val posted = BroadcastNotificationHelper.processIncoming(app, sampleBroadcasts)
        assertTrue("Should not post notifications when permission is denied", posted.isEmpty())
    }

    @Test
    fun `office config formats coordinates with US decimal separator`() {
        assertEquals("-3.719684, 102.317756", OfficeConfig.formatCoordinates(-3.719684, 102.317756))
    }

    @Test
    fun `single unread broadcast skips summary and multiple posts summary`() {
        val app = ApplicationProvider.getApplicationContext<Application>()
        app.getSharedPreferences("tb_broadcast_prefs", Context.MODE_PRIVATE).edit().clear().commit()
        shadowOf(app).grantPermissions(
            Manifest.permission.POST_NOTIFICATIONS,
            Manifest.permission.VIBRATE
        )
        val nm = app.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        nm.cancelAll()

        val single = listOf(sampleBroadcasts.first())
        val firstPosted = BroadcastNotificationHelper.processIncoming(app, single)
        assertEquals(1, firstPosted.size)
        assertTrue(
            "Single broadcast must not post summary notification (700001)",
            nm.activeNotifications.none { it.id == 700_001 }
        )
        assertEquals(1, nm.activeNotifications.size)

        val secondPosted = BroadcastNotificationHelper.processIncoming(app, sampleBroadcasts)
        assertEquals(1, secondPosted.size)
        assertTrue(
            "Multiple unread broadcasts should post summary notification (700001)",
            nm.activeNotifications.any { it.id == 700_001 }
        )
    }

    @Test
    fun `crash report store saves and reads non fatal diagnostic reports`() {
        val app = ApplicationProvider.getApplicationContext<Application>()
        CrashReportStore.clear(app)
        CrashReportStore.saveNonFatal(
            app,
            "BroadcastNotificationHelper.showNotification",
            IllegalStateException("simulasi error notifikasi")
        )
        val report = CrashReportStore.getLastReport(app)
        assertNotNull(report)
        assertTrue(report!!.contains("non-fatal:BroadcastNotificationHelper.showNotification"))
        assertTrue(report.contains("simulasi error notifikasi"))
        CrashReportStore.clear(app)
        assertNull(CrashReportStore.getLastReport(app))
    }

    @Test
    fun `push shows once and is not repeated by the firestore listener`() {
        val app = ApplicationProvider.getApplicationContext<Application>()
        shadowOf(app).grantPermissions(Manifest.permission.POST_NOTIFICATIONS)
        val manager = app.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        val push = PushMessage.parse(mapOf("type" to "broadcast", "id" to "b1", "title" to "Apel", "body" to "07.30"))!!
        assertTrue(BroadcastNotificationHelper.showPush(app, push.notification, push.route))
        assertTrue(BroadcastNotificationHelper.processIncoming(app, listOf(sampleBroadcasts.first())).isEmpty())
        assertEquals(1, shadowOf(manager).size())

        val incident = PushMessage.parse(mapOf("type" to "incident", "id" to "i1", "title" to "DARURAT", "body" to "Gudang"))!!
        assertTrue(BroadcastNotificationHelper.showPush(app, incident.notification, incident.route))
        assertEquals(2, shadowOf(manager).size())
    }
}
