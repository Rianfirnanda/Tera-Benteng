package com.example

import android.Manifest
import android.app.Application
import android.app.NotificationManager
import android.content.Context
import android.content.Intent
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.Assignment
import androidx.compose.material.icons.outlined.History
import androidx.compose.material.icons.outlined.Home
import androidx.compose.material.icons.outlined.Person
import androidx.compose.material.icons.rounded.QrCodeScanner
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.test.getUnclippedBoundsInRoot
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.core.content.ContextCompat
import androidx.test.core.app.ActivityScenario
import androidx.test.core.app.ApplicationProvider
import com.example.data.AttendanceState
import com.example.data.BroadcastNotification
import com.example.data.ChecklistItem
import com.example.data.CheckpointTask
import com.example.data.Division
import com.example.data.ExecutionLogItem
import com.example.data.GuestLogEntry
import com.example.data.GuestStatus
import com.example.data.IncidentPriority
import com.example.data.IncidentTicket
import com.example.data.KpiMetrics
import com.example.data.LiveGpsReading
import com.example.data.ProofMode
import com.example.data.ShiftScheduleItem
import com.example.data.TaskFrequency
import com.example.data.TaskStatus
import com.example.data.OfficeConfig
import com.example.data.ThemePreferences
import com.example.data.UserProfile
import com.example.data.VerificationStatus
import com.example.data.firebase.AuthHelper
import com.example.ui.components.BroadcastInboxSheet
import com.example.ui.screens.cleaning.CleaningChecklistScreen
import com.example.ui.screens.cleaning.CleaningHomeScreen
import com.example.ui.screens.cleaning.CleaningQrScanScreen
import com.example.ui.screens.cleaning.CleaningTasksScreen
import com.example.ui.screens.cleaning.ExecutionHistoryScreen
import com.example.ui.screens.cleaning.SmartCheckInScreen
import com.example.ui.screens.login.LoginScreen
import com.example.ui.screens.login.ProfileOnboardingScreen
import com.example.ui.screens.profile.ProfileScreen
import com.example.ui.screens.security.SecurityGuestLogScreen
import com.example.ui.screens.security.SecurityHomeScreen
import com.example.ui.screens.security.SecurityPatrolScreen
import com.example.ui.screens.security.SecurityScheduleScreen
import com.example.ui.screens.security.SosIncidentScreen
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

    private val sampleUser = UserProfile(
        userId = "uid-1",
        nip = "123456",
        name = "Budi Santoso",
        division = Division.CLEANING,
        role = "OFFICER",
        roleLabel = "Petugas Cleaning",
        siteName = "BPS Bengkulu Tengah",
        shiftCode = "P1",
        shiftTimeRange = "07.00 - 15.00",
        zoneName = "Zona A",
        supervisorName = "Admin",
        statusLabel = "Aktif",
        deviceId = "DEV12345"
    )

    private val sampleTask = CheckpointTask(
        id = "task-1",
        qrCode = "QR-001",
        title = "Ruang Lobby",
        area = "Lantai 1",
        division = Division.CLEANING,
        frequency = TaskFrequency.DAILY,
        scheduleWindow = "08.00 - 09.00",
        slaMinutes = 30,
        status = TaskStatus.PENDING,
        checklist = listOf(ChecklistItem("c1", "Sapu lantai", false)),
        proofMode = ProofMode.AFTER_ONLY
    )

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

    private val sampleGps = LiveGpsReading(
        latitude = -3.719684,
        longitude = 102.317756,
        distanceMeters = 12,
        isInsideGeofence = true,
        isMockDetected = false,
        hasFix = true,
        sourceLabel = "GPS perangkat aktif",
        isPermissionGranted = true,
        accuracyMeters = 5f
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
    fun `bottom navigation bar with center scan qr button composes cleanly`() {
        composeRule.setContent {
            SipantauTheme(themeMode = ThemeMode.LIGHT) {
                Scaffold(
                    modifier = Modifier.fillMaxSize().testTag("root_scaffold"),
                    bottomBar = {
                        Column(modifier = Modifier.fillMaxWidth().testTag("bottom_bar_wrapper")) {
                            NavigationBar(
                                containerColor = MaterialTheme.colorScheme.surface,
                                tonalElevation = 0.dp,
                                windowInsets = WindowInsets.navigationBars
                            ) {
                                val items = listOf(
                                    "Beranda" to Icons.Outlined.Home,
                                    "Tugas" to Icons.AutoMirrored.Outlined.Assignment,
                                    "Scan QR" to Icons.Rounded.QrCodeScanner,
                                    "Riwayat" to Icons.Outlined.History,
                                    "Profil" to Icons.Outlined.Person
                                )
                                items.forEachIndexed { idx, (label, icon) ->
                                    if (idx == 2) {
                                        Surface(
                                            onClick = {},
                                            color = MaterialTheme.colorScheme.surface,
                                            modifier = Modifier
                                                .weight(1f)
                                                .align(Alignment.CenterVertically)
                                                .testTag("nav_scan_qr")
                                        ) {
                                            Column(
                                                modifier = Modifier
                                                    .fillMaxWidth()
                                                    .padding(vertical = 8.dp),
                                                horizontalAlignment = Alignment.CenterHorizontally,
                                                verticalArrangement = Arrangement.Center
                                            ) {
                                                Box(
                                                    contentAlignment = Alignment.Center,
                                                    modifier = Modifier
                                                        .size(44.dp)
                                                        .clip(CircleShape)
                                                        .background(MaterialTheme.colorScheme.primary)
                                                        .border(3.dp, MaterialTheme.colorScheme.primaryContainer, CircleShape)
                                                ) {
                                                    Icon(icon, contentDescription = label, tint = MaterialTheme.colorScheme.onPrimary)
                                                }
                                                Spacer(modifier = Modifier.height(2.dp))
                                                Text(
                                                    text = label,
                                                    style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.SemiBold),
                                                    maxLines = 1,
                                                    overflow = TextOverflow.Ellipsis
                                                )
                                            }
                                        }
                                    } else {
                                        NavigationBarItem(
                                            selected = idx == 0,
                                            onClick = {},
                                            icon = { Icon(icon, contentDescription = label) },
                                            label = { Text(label, maxLines = 1) }
                                        )
                                    }
                                }
                            }
                        }
                    }
                ) { innerPadding ->
                    Box(
                        modifier = Modifier
                            .fillMaxSize()
                            .padding(innerPadding)
                            .testTag("screen_body")
                    ) {
                        Text("Konten aktif")
                    }
                }
            }
        }
        composeRule.waitForIdle()
        val barBounds = composeRule.onNodeWithTag("bottom_bar_wrapper").getUnclippedBoundsInRoot()
        val bodyBounds = composeRule.onNodeWithTag("screen_body").getUnclippedBoundsInRoot()
        val barHeight = barBounds.bottom - barBounds.top
        val bodyHeight = bodyBounds.bottom - bodyBounds.top
        assertTrue("Bottom bar must stay compact (was $barHeight)", barHeight < 140.dp)
        assertTrue("Screen body must remain visible above bottom bar (was $bodyHeight)", bodyHeight > 200.dp)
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
    fun `all core screens compose without crashing`() {
        var screenIndex by mutableStateOf(0)
        val securityUser = sampleUser.copy(division = Division.SECURITY)
        val kpi = KpiMetrics(95, 92, 90, 12)
        val attendance = AttendanceState(isCheckedIn = true, checkInTime = "07.10")
        val logs = listOf(
            ExecutionLogItem(
                id = "log-1",
                dateLabel = "22 Des 2026",
                timeLabel = "08.30",
                qrCode = "QR-001",
                locationName = "Ruang Lobby",
                division = Division.CLEANING,
                summary = "Bersih",
                checklistDone = 1,
                checklistTotal = 1,
                verificationStatus = VerificationStatus.APPROVED
            )
        )
        val guests = listOf(
            GuestLogEntry("g1", "Andi", "Rapat", "T-01", "09.00", null, GuestStatus.INSIDE)
        )
        val tickets = listOf(
            IncidentTicket("t1", "Lampu Mati", "Koridor", IncidentPriority.HIGH, "Perlu ganti", "10.00")
        )
        val shifts = listOf(
            ShiftScheduleItem("s1", "Senin", "22 Des 2026", "07.00 - 15.00", "Pagi", true)
        )

        composeRule.setContent {
            SipantauTheme(themeMode = ThemeMode.LIGHT) {
                when (screenIndex) {
                    0 -> LoginScreen(false, null, {}, {}, {})
                    1 -> ProfileOnboardingScreen("a@b.com", "Budi", "DEV1", false, null, { _, _, _, _, _, _, _ -> }, {})
                    2 -> ProfileScreen(sampleUser, "DEV1", kpi, ThemeMode.LIGHT, {}, {}, {})
                    3 -> CleaningHomeScreen(sampleUser, attendance, listOf(sampleTask), {}, {}, {}, {}, {}, 2, {})
                    4 -> CleaningTasksScreen(listOf(sampleTask), {})
                    5 -> CleaningQrScanScreen(listOf(sampleTask), true, sampleGps, { sampleGps }, {}, { _, _, _, _, _, _, _, _, _, _, _ -> Result.success(Unit) })
                    6 -> CleaningChecklistScreen(sampleTask, null, null, { _, _ -> }, { _, _ -> }, { _, _, _ -> null }, { _, _ -> Result.success(Unit) }, {})
                    7 -> SmartCheckInScreen(attendance, sampleGps, null, null, {}, { null }, { _ -> Result.success(Unit) }, {}, {})
                    8 -> ExecutionHistoryScreen(Division.CLEANING, logs)
                    9 -> SecurityHomeScreen(securityUser, listOf(sampleTask), {}, {}, {}, {}, 1, {})
                    10 -> SecurityPatrolScreen(listOf(sampleTask), true, sampleGps, { sampleGps }, null, null, { _, _ -> null }, { _, _, _ -> Result.success(Unit) }, { _, _, _, _, _, _, _, _, _, _, _ -> Result.success(Unit) })
                    11 -> SecurityGuestLogScreen(guests, null, null, { _, _ -> null }, { _, _, _, _ -> Result.success(Unit) }, {})
                    12 -> SecurityScheduleScreen(securityUser, shifts, { _, _, _, _ -> Result.success(Unit) }, {}, {})
                    13 -> SosIncidentScreen(tickets, null, null, { _, _ -> null }, { _, _, _, _, _ -> Result.success(Unit) }, {})
                }
            }
        }

        for (i in 0..13) {
            composeRule.runOnIdle { screenIndex = i }
            composeRule.waitForIdle()
        }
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
}
