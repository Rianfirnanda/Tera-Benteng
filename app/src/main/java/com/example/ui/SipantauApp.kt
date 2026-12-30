package com.example.ui

import androidx.compose.material.icons.rounded.SwapHoriz
import com.example.ui.screens.HandoverScreen
import androidx.compose.material3.FloatingActionButton
import com.example.ui.screens.SosSheet
import com.example.push.SosAlarm
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.animation.scaleOut
import com.example.data.Access
import androidx.compose.ui.unit.sp
import com.example.utils.ScanShot
import com.example.data.OfficeConfig
import com.example.data.buildStaffNotices
import com.example.data.firebase.PasswordLogin
import com.example.push.ShiftReminders
import com.example.utils.PersonCode
import com.example.utils.QrMatcher
import kotlin.math.roundToInt
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.automirrored.rounded.Logout
import androidx.compose.material.icons.rounded.BarChart
import androidx.compose.material.icons.rounded.CalendarMonth
import androidx.compose.material.icons.rounded.CameraAlt
import androidx.compose.material.icons.rounded.Campaign
import androidx.compose.material.icons.rounded.LocationOn
import androidx.compose.material.icons.rounded.Notifications
import androidx.compose.material.icons.rounded.QrCode2
import androidx.compose.material3.DrawerValue
import androidx.compose.material3.ModalDrawerSheet
import androidx.compose.material3.ModalNavigationDrawer
import androidx.compose.material3.NavigationDrawerItem
import androidx.compose.material3.rememberDrawerState
import androidx.compose.runtime.CompositionLocalProvider
import com.example.data.CheckpointTask
import com.example.data.ExecutionLogItem
import com.example.data.Performance
import com.example.data.WorkTime
import com.example.data.buildNotices
import com.example.ui.components.BrandName
import com.example.ui.components.Chrome
import com.example.ui.components.LocalChrome
import com.example.ui.components.AppLogo
import com.example.ui.components.headerBrush
import com.example.ui.components.sheen
import com.example.ui.screens.NotificationScreen
import com.example.ui.screens.PhotoProofScreen
import com.example.ui.screens.DaySummary
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.EnterTransition
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.wrapContentHeight
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.ui.draw.clip
import androidx.compose.ui.semantics.clearAndSetSemantics
import com.example.ui.components.BrandLoading
import com.example.ui.components.OpeningScreen
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.ui.semantics.Role
import com.example.ui.theme.SipantauThemeTokens
import com.example.ui.theme.StatusBarOnBrand
import android.Manifest
import android.app.Application
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import android.util.Log
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.core.CubicBezierEasing
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInHorizontally
import androidx.compose.animation.slideOutHorizontally
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.ui.graphics.Color
import androidx.navigation.NavBackStackEntry
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.Assignment
import androidx.compose.material.icons.rounded.Groups
import androidx.compose.material.icons.rounded.History
import androidx.compose.material.icons.rounded.Home
import androidx.compose.material.icons.rounded.People
import androidx.compose.material.icons.rounded.Person
import androidx.compose.material.icons.rounded.QrCodeScanner
import androidx.compose.material.icons.rounded.Warning
import androidx.compose.material3.Badge
import androidx.compose.material3.BadgedBox
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.LifecycleResumeEffect
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.lifecycle.viewmodel.initializer
import androidx.lifecycle.viewmodel.viewModelFactory
import androidx.navigation.NavGraph.Companion.findStartDestination
import androidx.navigation.NavGraphBuilder
import androidx.navigation.NavHostController
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import com.example.data.DeviceBindingGuard
import com.example.data.DeviceBindingStatus
import com.example.data.Division
import com.example.data.TaskStatus
import com.example.data.ThemePreferences
import com.example.data.UserProfile
import com.example.data.VerificationStatus
import com.example.data.firebase.AuthHelper
import com.example.data.firebase.AuthHelper.authStateFlow
import com.example.data.firebase.SipantauFirestoreRepository
import com.example.push.PushMessage
import com.example.push.PushTokens
import com.example.ui.components.EmptyText
import com.example.ui.components.ScreenTitle
import com.example.ui.screens.AddCheckpointScreen
import com.example.ui.screens.AddGuestScreen
import com.example.ui.screens.AnnounceScreen
import com.example.ui.screens.BlockedScreen
import com.example.ui.screens.CenteredPage
import com.example.ui.screens.CheckInScreen
import com.example.ui.screens.CheckpointListScreen
import com.example.ui.screens.GuestListScreen
import com.example.ui.screens.HistoryScreen
import com.example.ui.screens.LoginScreen
import com.example.ui.screens.OfficerHomeScreen
import com.example.ui.screens.Page
import com.example.ui.screens.ProfileLink
import com.example.ui.screens.ProfileScreen
import com.example.ui.screens.RegisterScreen
import com.example.ui.screens.ReportIncidentScreen
import com.example.ui.screens.ScanScreen
import com.example.ui.screens.ScheduleScreen
import com.example.ui.screens.StaffHomeScreen
import com.example.ui.screens.StaffIncidentsScreen
import com.example.ui.screens.StaffPeopleScreen
import com.example.ui.screens.StaffReportsScreen
import com.example.ui.screens.TaskDetailScreen
import com.example.ui.screens.TaskListScreen
import com.example.ui.theme.SipantauTheme
import com.example.ui.theme.ThemeMode
import com.example.utils.BroadcastNotificationHelper
import com.google.firebase.Firebase
import com.google.firebase.auth.FirebaseUser
import com.google.firebase.auth.GoogleAuthProvider
import com.google.firebase.auth.auth
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.flowOf
import kotlinx.coroutines.launch

/** Layar yang diminta saat notifikasi diketuk. [serial] membedakan ketukan yang berurutan. */
data class OpenRequest(val serial: Int = 0, val route: String? = null)

private object Routes {
    const val HOME = "home"
    const val TASKS = PushMessage.ROUTE_TASKS
    const val TASK = "task/{id}"
    const val SCAN = "scan"
    const val GUESTS = "guests"
    const val ADD_GUEST = "add_guest"
    const val HISTORY = "history"
    const val PROFILE = "profile"
    const val CHECK_IN = "check_in"
    const val CHECK_OUT = "check_out"
    const val PHOTOS = "photos"
    const val NOTIFICATIONS = "notifications"
    const val ADD_GUEST_PHOTO = "add_guest_photo"
    const val REPORT_INCIDENT = PushMessage.ROUTE_REPORT_INCIDENT
    const val SCHEDULE = "schedule"
    const val HANDOVER = "handover"
    const val REPORTS = "reports"
    const val PEOPLE = PushMessage.ROUTE_PEOPLE
    const val INCIDENTS = PushMessage.ROUTE_INCIDENTS
    const val ANNOUNCE = "announce"
    const val CHECKPOINTS = "checkpoints"
    const val ADD_CHECKPOINT = "add_checkpoint"
}

private data class Tab(
    val route: String,
    val label: String,
    val icon: ImageVector,
    val badge: Int = 0,
    val badgeNote: String = ""
)

@Composable
fun SipantauApp(openRequest: OpenRequest = OpenRequest()) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val themePrefs = remember { ThemePreferences(context.applicationContext) }
    val themeMode by themePrefs.themeModeFlow.collectAsStateWithLifecycle(initialValue = ThemeMode.LIGHT)
    val auth = remember {
        runCatching { Firebase.auth }.onFailure { Log.e("SipantauApp", "Firebase belum siap", it) }.getOrNull()
    }
    val authState = remember(auth) { auth?.authStateFlow() ?: flowOf(null) }
    val user by authState.collectAsStateWithLifecycle(initialValue = auth?.currentUser)
    var signingIn by remember { mutableStateOf(false) }
    var authError by remember { mutableStateOf<String?>(null) }

    // Hanya saat aplikasi baru dibuka; tidak diulang ketika layar diputar.
    var opening by rememberSaveable { mutableStateOf(true) }

    SipantauTheme(themeMode = themeMode) {
        Surface(Modifier.fillMaxSize(), color = MaterialTheme.colorScheme.background) {
            val current = user
            if (current == null || auth == null) {
                LoginScreen(
                    isLoading = signingIn,
                    errorMessage = authError,
                    onGoogleIdToken = { token ->
                        if (auth == null) {
                            authError = "Aplikasi ini belum lengkap. Pasang versi terbaru."
                        } else {
                            signingIn = true
                            authError = null
                            auth.signInWithCredential(GoogleAuthProvider.getCredential(token, null))
                                .addOnCompleteListener {
                                    signingIn = false
                                    if (!it.isSuccessful) {
                                        Log.e("SipantauApp", "Login gagal", it.exception)
                                        authError = "Gagal masuk. Periksa internet, lalu coba lagi."
                                    }
                                }
                        }
                    },
                    onAuthError = { authError = it },
                    onClearError = { authError = null },
                    onPasswordLogin = { id, password ->
                        val email = PasswordLogin.emailFor(context, id)
                        when {
                            auth == null -> "Aplikasi ini belum lengkap. Pasang versi terbaru."
                            email == null -> PasswordLogin.UNKNOWN_ID
                            else -> PasswordLogin.signIn(auth, email, password).exceptionOrNull()?.message
                        }
                    },
                    onForgotPassword = { id ->
                        val email = PasswordLogin.emailFor(context, id)
                        if (auth == null || email == null) "Tulis ID atau email Anda di atas, lalu tekan lagi."
                        else PasswordLogin.sendReset(auth, email).fold(
                            { "Kalau akunnya punya kata sandi, tautan pengaturan ulang sudah dikirim ke emailnya." }, { it.message.orEmpty() }
                        )
                    }
                )
            } else {
                key(current.uid) {
                    Session(
                        firebaseUser = current,
                        themeMode = themeMode,
                        openRequest = openRequest,
                        onToggleTheme = { scope.launch { themePrefs.setThemeMode(it) } },
                        onSignOut = {
                            scope.launch {
                                ShiftReminders.clear(context.applicationContext)
                                PushTokens.unregister(context.applicationContext)
                                AuthHelper.signOutFully(context, auth)
                            }
                        }
                    )
                }
            }
            AnimatedVisibility(opening, enter = EnterTransition.None, exit = fadeOut(tween(260)) + scaleOut(tween(260), targetScale = 1.05f)) {
                StatusBarOnBrand(true)
                OpeningScreen(onDone = { opening = false })
            }
        }
    }
}

@Composable
private fun Session(
    firebaseUser: FirebaseUser,
    themeMode: ThemeMode,
    openRequest: OpenRequest,
    onToggleTheme: (ThemeMode) -> Unit,
    onSignOut: () -> Unit
) {
    val context = LocalContext.current
    val app = context.applicationContext
    val repository = remember { SipantauFirestoreRepository(app as Application) }
    val deviceId = remember { PushTokens.installId(app) }
    val viewModel: SipantauSessionViewModel = viewModel(
        key = firebaseUser.uid,
        factory = viewModelFactory {
            initializer {
                SipantauSessionViewModel(repository, app, firebaseUser.uid, firebaseUser.email.orEmpty(), deviceId)
            }
        }
    )
    val profileState by viewModel.profileState.collectAsStateWithLifecycle()
    val saving by viewModel.isSavingProfile.collectAsStateWithLifecycle()
    val formError by viewModel.profileFormError.collectAsStateWithLifecycle()

    when (val state = profileState) {
        ProfileSessionState.Loading -> Unit
        is ProfileSessionState.Error -> BlockedScreen("Data akun gagal dimuat", state.message, onSignOut)
        ProfileSessionState.NeedsOnboarding -> RegisterScreen(
            email = firebaseUser.email.orEmpty(),
            initialName = firebaseUser.displayName.orEmpty(),
            isSaving = saving,
            errorMessage = formError,
            onSubmit = viewModel::saveInitialProfile,
            onSignOut = onSignOut
        )
        is ProfileSessionState.Ready -> {
            val profile = state.profile
            val binding = DeviceBindingGuard.evaluate(profile, deviceId)
            when {
                profile.isPending ->
                    BlockedScreen("Menunggu persetujuan", "Pendaftaran ${profile.name} sebagai ${profile.roleName} sudah terkirim. Halaman ini terbuka sendiri setelah disetujui Admin.", onSignOut)
                !profile.isActive -> BlockedScreen("Akun nonaktif", "Hubungi Admin untuk mengaktifkan akun ini.", onSignOut)
                profile.isClient -> BlockedScreen("Akun klien", "Buka tera-benteng.web.app di browser untuk melihat laporan.", onSignOut)
                binding == DeviceBindingStatus.MISMATCH_BLOCKED -> {
                    LaunchedEffect(profile.userId) { viewModel.reportOtherDevice() }
                    BlockedScreen("Akun ini terdaftar di HP lain", "Pengawas sudah diberi tahu. Kalau Anda ganti HP, minta Admin menekan \"Izinkan ganti HP\".", onSignOut)
                }
                else -> {
                    if (binding == DeviceBindingStatus.UNBOUND_NEEDS_PAIRING) {
                        LaunchedEffect(profile.userId) { viewModel.bindCurrentDevice() }
                    }
                    LaunchedEffect(profile.nip) { PasswordLogin.rememberAccount(app, profile.nip, firebaseUser.email.orEmpty()) }
                    Shell(profile, viewModel, repository, themeMode, openRequest, onToggleTheme, onSignOut)
                }
            }
        }
    }
    // Memudar di atas halaman yang sudah siap, jadi tidak ada lompatan dari logo ke Beranda.
    AnimatedVisibility(profileState == ProfileSessionState.Loading, enter = EnterTransition.None, exit = fadeOut(tween(260)) + scaleOut(tween(260), targetScale = 1.05f)) {
        StatusBarOnBrand(true)
        BrandLoading()
    }
}

@Composable
internal fun Shell(
    user: UserProfile,
    viewModel: SipantauSessionViewModel,
    repository: SipantauFirestoreRepository,
    themeMode: ThemeMode,
    openRequest: OpenRequest,
    onToggleTheme: (ThemeMode) -> Unit,
    onLogout: () -> Unit
) {
    val context = LocalContext.current
    val nav = rememberNavController()
    val route = nav.currentBackStackEntryAsState().value?.destination?.route ?: Routes.HOME
    val snackbar = remember { SnackbarHostState() }
    val feedback by viewModel.feedbackMessage.collectAsStateWithLifecycle()
    val broadcasts by viewModel.broadcastNotifications.collectAsStateWithLifecycle()
    var pendingReportId by rememberSaveable { mutableStateOf<String?>(null) }
    var canNotify by remember { mutableStateOf(BroadcastNotificationHelper.canPostNotifications(context)) }

    val askNotification = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        canNotify = granted
        if (granted) viewModel.retryUndeliveredBroadcasts()
    }
    LaunchedEffect(Unit) {
        BroadcastNotificationHelper.ensureChannels(context)
        SosAlarm.ensureChannel(context)
        if (!canNotify && Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            runCatching { askNotification.launch(Manifest.permission.POST_NOTIFICATIONS) }
        }
    }
    LifecycleResumeEffect(Unit) {
        canNotify = BroadcastNotificationHelper.canPostNotifications(context)
        onPauseOrDispose {}
    }
    LaunchedEffect(feedback) {
        feedback?.let {
            // Dihapus dulu supaya pesan sama yang datang lagi tetap tampil.
            viewModel.clearFeedback()
            launch { snackbar.currentSnackbarData?.dismiss() }
            snackbar.showSnackbar(it)
        }
    }

    fun openTab(target: String) = nav.navigate(target) {
        popUpTo(nav.graph.findStartDestination().id) { saveState = true }
        launchSingleTop = true
        restoreState = true
    }
    val openInbox = {
        viewModel.markAllBroadcastsRead()
        nav.navigate(Routes.NOTIFICATIONS) { launchSingleTop = true }
    }

    val staff: MonitorViewModel? = if (!user.isStaff) null else viewModel(
        key = "monitor_${user.userId}_${user.role}_${user.permissions.hashCode()}",
        factory = viewModelFactory { initializer { MonitorViewModel(repository, user) } }
    )
    // Peran yang ikut bertugas memakai tampilan petugas; menu pengawasannya ada di menu samping.
    val officer = user.isField
    val tabs = if (staff != null && !officer) {
        val reports by staff.reports.collectAsStateWithLifecycle()
        val incidents by staff.incidents.collectAsStateWithLifecycle()
        listOfNotNull(
            Tab(Routes.HOME, "Beranda", Icons.Rounded.Home),
            if (!user.can(Access.REPORTS)) null else Tab(Routes.REPORTS, "Laporan", Icons.AutoMirrored.Rounded.Assignment, reports.orEmpty().count { it.verificationStatus == VerificationStatus.PENDING }, "perlu dicek"),
            Tab(Routes.PEOPLE, "Petugas", Icons.Rounded.People),
            if (!user.can(Access.INCIDENTS)) null else Tab(Routes.INCIDENTS, "Kejadian", Icons.Rounded.Warning, incidents.orEmpty().count { !it.isResolved }, "belum selesai"),
            Tab(Routes.PROFILE, "Profil", Icons.Rounded.Person)
        )
    } else {
        val tasks by viewModel.checkpointTasks.collectAsStateWithLifecycle()
        val patrol = user.division == Division.SECURITY
        listOf(
            Tab(Routes.HOME, "Beranda", Icons.Rounded.Home),
            Tab(Routes.SCAN, if (patrol) "Patroli QR" else "Scan QR", Icons.Rounded.QrCodeScanner),
            if (patrol) Tab(Routes.GUESTS, "Pengunjung", Icons.Rounded.Groups)
            else Tab(Routes.TASKS, "Tugas", Icons.AutoMirrored.Rounded.Assignment, tasks.count { it.status == TaskStatus.REJECTED }, "perlu diulang"),
            Tab(Routes.HISTORY, "Riwayat", Icons.Rounded.History),
            Tab(Routes.PROFILE, "Profil", Icons.Rounded.Person)
        )
    }

    LaunchedEffect(openRequest.serial) {
        if (openRequest.serial == 0) return@LaunchedEffect
        // Saat aplikasi baru dibuka dari notifikasi, navigasi belum siap pada saat ini.
        nav.currentBackStackEntryFlow.first()
        if (openRequest.route == null) openInbox()
        else if (tabs.any { it.route == openRequest.route }) openTab(openRequest.route)
        else if (openRequest.route in listOf(Routes.TASKS, Routes.CHECK_IN, Routes.CHECK_OUT, Routes.REPORT_INCIDENT) && officer) nav.navigate(openRequest.route!!)
        else if (staff != null && ((openRequest.route == Routes.INCIDENTS && user.can(Access.INCIDENTS)) || openRequest.route == Routes.PEOPLE)) nav.navigate(openRequest.route!!)
        else openInbox()
    }

    // Setiap halaman berkepala navy, jadi bidang jam dan baterai ikut navy.
    StatusBarOnBrand(true)
    // Halaman turunan yang di rancangan tetap memakai menu bawah: menu keempat berganti, atau menu induknya menyala.
    var reviewing by remember { mutableStateOf(false) }
    val taskTab = if (user.division == Division.SECURITY) Routes.SCAN else Routes.TASKS
    val (barTabs, active) = when {
        officer && route == Routes.SCHEDULE -> tabs.map { if (it.route == Routes.HISTORY) Tab(Routes.SCHEDULE, "Jadwal", Icons.Rounded.CalendarMonth) else it } to Routes.SCHEDULE
        officer && route == Routes.REPORT_INCIDENT -> tabs.map { if (it.route == Routes.HISTORY) Tab(Routes.REPORT_INCIDENT, "Insiden", Icons.Rounded.Warning) else it } to Routes.HOME
        officer && (route == Routes.TASKS || (route == Routes.TASK && reviewing)) -> tabs to taskTab
        else -> tabs to route
    }
    var sosOpen by rememberSaveable { mutableStateOf(false) }
    if (sosOpen) {
        val mine by viewModel.incidentTickets.collectAsStateWithLifecycle()
        SosSheet(mine, viewModel::sendSos) { sosOpen = false }
    }
    val drawer = rememberDrawerState(DrawerValue.Closed)
    val scope = rememberCoroutineScope()
    val unread by viewModel.unreadBroadcastCount.collectAsStateWithLifecycle()
    val avatar by viewModel.avatar.collectAsStateWithLifecycle()
    BackHandler(drawer.isOpen) { scope.launch { drawer.close() } }
    fun go(target: String) {
        scope.launch { drawer.close() }
        when {
            target == Routes.NOTIFICATIONS -> openInbox()
            tabs.any { it.route == target } -> openTab(target)
            else -> nav.navigate(target) { launchSingleTop = true }
        }
    }
    val chrome = Chrome(unread, onMenu = { scope.launch { drawer.open() } }, onNotifications = openInbox, avatar = user.photoRef ?: avatar, onRefresh = viewModel::refresh)
    CompositionLocalProvider(LocalChrome provides chrome) {
    ModalNavigationDrawer(
        drawerState = drawer, gesturesEnabled = drawer.isOpen,
        drawerContent = { DrawerMenu(user, viewModel, route, ::go) }
    ) {
    Scaffold(
        contentWindowInsets = WindowInsets.safeDrawing,
        // Bidang di balik jam dan baterai memakai warna yang sama dengan kepala halaman, supaya tidak terlihat garis sambungan.
        modifier = Modifier.background(headerBrush()),
        containerColor = Color.Transparent,
        // Tanpa ini Scaffold memilih teks putih karena latarnya biru, padahal isinya di atas putih.
        contentColor = MaterialTheme.colorScheme.onBackground,
        snackbarHost = { SnackbarHost(snackbar) },
        floatingActionButton = {
            if (officer && route == Routes.HOME) FloatingActionButton(
                onClick = { sosOpen = true }, modifier = Modifier.size(68.dp).testTag("sos"), shape = CircleShape,
                containerColor = SipantauThemeTokens.status.sosRed, contentColor = Color.White
            ) { Text("SOS", style = MaterialTheme.typography.titleLarge) }
        },
        bottomBar = { if (barTabs.any { it.route == active }) BottomTabs(barTabs, active) { if (it != route) openTab(it) } }
    ) { inner ->
        Box(
            Modifier.fillMaxSize().padding(inner).background(MaterialTheme.colorScheme.background).consumeWindowInsets(inner).imePadding(),
            contentAlignment = Alignment.TopCenter
        ) {
            // Pindah tab memudar; membuka layar turunan bergeser dari kanan dan kembali ke kanan.
            fun isTab(entry: NavBackStackEntry) = tabs.any { it.route == entry.destination.route }
            val easeOut = CubicBezierEasing(0.22f, 1f, 0.36f, 1f)
            NavHost(
                nav, startDestination = Routes.HOME, modifier = Modifier.widthIn(max = 640.dp).fillMaxSize(),
                enterTransition = { if (isTab(targetState)) fadeIn(tween(180, easing = easeOut)) else slideInHorizontally(tween(260, easing = easeOut)) { it } },
                exitTransition = { fadeOut(tween(160, easing = easeOut)) },
                popEnterTransition = { fadeIn(tween(180, easing = easeOut)) },
                popExitTransition = { if (isTab(initialState)) fadeOut(tween(160, easing = easeOut)) else slideOutHorizontally(tween(180, easing = easeOut)) { it } }
            ) {
                if (officer) officerRoutes(user, viewModel, nav, ::openTab) { reviewing = it }
                if (staff != null) staffRoutes(
                    user, viewModel, staff, nav, { target -> if (officer) nav.navigate(target) { launchSingleTop = true } else openTab(target) },
                    pendingReportId = pendingReportId,
                    onRequestOpenReport = {
                        pendingReportId = it
                        if (officer) nav.navigate(Routes.REPORTS) else openTab(Routes.REPORTS)
                    },
                    onConsumePendingReport = { pendingReportId = null }
                )
                composable(Routes.PROFILE) {
                    val links = if (!officer) listOfNotNull(
                        if (user.can(Access.GUESTS)) ProfileLink("Buku tamu") { nav.navigate(Routes.GUESTS) } else null,
                        if (user.can(Access.POINTS)) ProfileLink("Titik QR") { nav.navigate(Routes.CHECKPOINTS) } else null
                    ) else listOfNotNull(
                        ProfileLink("Jadwal Shift") { nav.navigate(Routes.SCHEDULE) },
                        ProfileLink("Foto Bukti Kegiatan") { nav.navigate(Routes.PHOTOS) }
                    )
                    val shifts by viewModel.shiftSchedules.collectAsStateWithLifecycle()
                    val records by viewModel.workRecords.collectAsStateWithLifecycle()
                    ProfileScreen(
                        user, links, themeMode, onToggleTheme, onLogout, shifts.firstOrNull { it.isToday },
                        performance = if (!officer) null else Performance.of(records, WorkTime.dateKey().take(7)),
                        onOpenPerformance = { openTab(Routes.HISTORY) },
                        privateInfo = if (!officer) null else viewModel.privateInfo.collectAsStateWithLifecycle().value,
                        onSavePrivate = viewModel::savePrivate,
                        onSavePhoto = viewModel::saveProfilePhoto,
                        onRemovePhoto = viewModel::removeProfilePhoto,
                        tasksToday = viewModel.checkpointTasks.collectAsStateWithLifecycle().value.let { t -> t.count { it.status == TaskStatus.DONE } to t.size }
                    )
                }
                composable(Routes.NOTIFICATIONS) {
                    val logs by viewModel.executionLogs.collectAsStateWithLifecycle()
                    val shifts by viewModel.shiftSchedules.collectAsStateWithLifecycle()
                    val tasks by viewModel.checkpointTasks.collectAsStateWithLifecycle()
                    val late = staff?.late?.collectAsStateWithLifecycle()?.value.orEmpty()
                    val missed = staff?.missedPatrols?.collectAsStateWithLifecycle()?.value.orEmpty()
                    NotificationScreen(
                        remember(broadcasts, logs, shifts, tasks, late, missed) {
                            if (!officer) buildStaffNotices(broadcasts, late, missed) else buildNotices(broadcasts, logs, shifts.firstOrNull { it.isToday }, tasks = tasks)
                        },
                        enabled = canNotify,
                        onEnable = {
                val intent = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, context.packageName)
                } else {
                    Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", context.packageName, null))
                }
                runCatching { context.startActivity(intent) }
                        },
                        onBack = { nav.popBackStack() },
                        canTestSos = user.can(Access.INCIDENTS),
                        onOpen = if (!officer) null else { n -> nav.navigate(n.target?.let { "task/$it" } ?: Routes.SCHEDULE) }
                    )
                }
            }
        }
    }
    }
    }
}

@Composable
private fun BottomTabs(tabs: List<Tab>, current: String, onOpen: (String) -> Unit) {
    val haptic = LocalHapticFeedback.current
    Column(Modifier.background(headerBrush()).navigationBarsPadding()) {
        Row(Modifier.fillMaxWidth().selectableGroup()) {
            tabs.forEach { tab ->
                val on = current == tab.route
                val lit by animateFloatAsState(if (on) 1f else 0f, spring(dampingRatio = 0.7f, stiffness = 420f), label = "menu")
                val color = Color.White.copy(alpha = 0.8f + 0.2f * lit.coerceIn(0f, 1f))
                Column(
                    Modifier.weight(1f)
                        .selectable(on, role = Role.Tab) { haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove); onOpen(tab.route) }
                        .semantics {
                            if (tab.badge > 0 && tab.badgeNote.isNotEmpty()) {
                                contentDescription = "${tab.label}, ${tab.badge} ${tab.badgeNote}"
                            }
                        }
                        .testTag("tab_${tab.route}")
                        .padding(horizontal = 3.dp, vertical = 4.dp)
                        .then(if (on) Modifier.clip(RoundedCornerShape(12.dp)).background(sheen(Color(0xFF1E7FA6))) else Modifier)
                        .heightIn(min = 64.dp)
                        .padding(vertical = 7.dp),
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.SpaceBetween
                ) {
                    Box(Modifier.height(30.dp), contentAlignment = Alignment.Center) {
                        BadgedBox(badge = {
                            if (tab.badge > 0) Badge(containerColor = SipantauThemeTokens.status.sosRed, contentColor = Color.White) {
                                Text(if (tab.badge > 99) "99+" else "${tab.badge}")
                            }
                        }) { Icon(tab.icon, contentDescription = null, tint = color, modifier = Modifier.size(28.dp).graphicsLayer { val s = 1f + 0.1f * lit; scaleX = s; scaleY = s }) }
                    }
                    Text(tab.label, style = MaterialTheme.typography.labelSmall.copy(fontSize = 12.sp), color = color, maxLines = 1, overflow = TextOverflow.Ellipsis)
                }
            }
        }
    }
}

/** Menu samping: semua halaman, dikelompokkan sesuai pengguna. */
@Composable
private fun DrawerMenu(user: UserProfile, vm: SipantauSessionViewModel, current: String, onOpen: (String) -> Unit) {
    val attendance by vm.attendanceState.collectAsStateWithLifecycle()
    val watch = if (!user.isStaff) emptyList() else listOfNotNull(
        if (user.can(Access.REPORTS)) Triple(Routes.REPORTS, "Cek Laporan", Icons.AutoMirrored.Rounded.Assignment) else null,
        Triple(Routes.PEOPLE, "Data Petugas", Icons.Rounded.People),
        if (user.can(Access.INCIDENTS)) Triple(Routes.INCIDENTS, "Tangani Insiden", Icons.Rounded.Warning) else null,
        if (user.can(Access.GUESTS) && !(user.isField && user.division == Division.SECURITY)) Triple(Routes.GUESTS, "Logbook Pengunjung", Icons.Rounded.Groups) else null,
        if (user.can(Access.POINTS)) Triple(Routes.CHECKPOINTS, "Titik QR", Icons.Rounded.QrCode2) else null,
        if (user.can(Access.BROADCAST)) Triple(Routes.ANNOUNCE, "Kirim Pengumuman", Icons.Rounded.Campaign) else null
    )
    val links = if (!user.isField) listOf(Triple(Routes.HOME, "Beranda", Icons.Rounded.Home)) + watch + listOf(
        Triple(Routes.NOTIFICATIONS, "Notifikasi", Icons.Rounded.Notifications), Triple(Routes.PROFILE, "Profil", Icons.Rounded.Person)
    ) else listOfNotNull(
        Triple(Routes.HOME, "Beranda", Icons.Rounded.Home),
        if (attendance.checkInTime == null) Triple(Routes.CHECK_IN, "Check-in", Icons.Rounded.LocationOn)
        else if (attendance.isCheckedIn) Triple(Routes.CHECK_OUT, "Check-out", Icons.AutoMirrored.Rounded.Logout) else null,
        Triple(Routes.TASKS, if (user.division == Division.SECURITY) "Titik Patroli" else "Daftar Tugas", Icons.AutoMirrored.Rounded.Assignment),
        if (user.division == Division.SECURITY) Triple(Routes.GUESTS, "Logbook Pengunjung", Icons.Rounded.Groups) else null,
        if (user.division == Division.SECURITY) Triple(Routes.HANDOVER, "Serah Terima Barang", Icons.Rounded.SwapHoriz) else null,
        Triple(Routes.REPORT_INCIDENT, "Lapor Insiden / SOS", Icons.Rounded.Warning),
        Triple(Routes.SCHEDULE, "Jadwal Shift", Icons.Rounded.CalendarMonth), Triple(Routes.HISTORY, "Riwayat & KPI", Icons.Rounded.BarChart),
        Triple(Routes.PHOTOS, "Foto Bukti", Icons.Rounded.CameraAlt), Triple(Routes.NOTIFICATIONS, "Notifikasi", Icons.Rounded.Notifications),
        Triple(Routes.PROFILE, "Profil", Icons.Rounded.Person)
    )
    ModalDrawerSheet(drawerContainerColor = MaterialTheme.colorScheme.surface, modifier = Modifier.widthIn(max = 310.dp)) {
        Column(Modifier.verticalScroll(rememberScrollState())) {
            Row(Modifier.fillMaxWidth().background(headerBrush()).padding(18.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                AppLogo(48.dp)
                Column {
                    BrandName(26.dp)
                    Text(user.name, style = MaterialTheme.typography.bodySmall, color = Color.White)
                }
            }
            Column(Modifier.padding(12.dp)) {
                val rows: @Composable (Triple<String, String, ImageVector>) -> Unit = { (route, label, icon) ->
                    NavigationDrawerItem(
                        label = { Text(label, style = MaterialTheme.typography.titleSmall) }, icon = { Icon(icon, contentDescription = null) },
                        selected = route == current, onClick = { onOpen(route) }, shape = MaterialTheme.shapes.medium
                    )
                }
                links.forEach { rows(it) }
                if (user.isField && watch.isNotEmpty()) {
                    Text("Pengawasan", Modifier.padding(start = 16.dp, top = 16.dp, bottom = 6.dp), style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    watch.forEach { rows(it) }
                }
            }
        }
    }
}

private fun NavGraphBuilder.officerRoutes(
    user: UserProfile,
    vm: SipantauSessionViewModel,
    nav: NavHostController,
    openTab: (String) -> Unit,
    onReviewing: (Boolean) -> Unit
) {
    val back: () -> Unit = { nav.popBackStack() }
    // Nama dan instansi dari kode QR tamu, dibawa ke formulir berikutnya.
    var scanned: Pair<String, String>? = null
    composable(Routes.HOME) {
        val attendance by vm.attendanceState.collectAsStateWithLifecycle()
        val tasks by vm.checkpointTasks.collectAsStateWithLifecycle()
        val logs by vm.executionLogs.collectAsStateWithLifecycle()
        val loading by vm.isLoading.collectAsStateWithLifecycle()
        val shifts by vm.shiftSchedules.collectAsStateWithLifecycle()
        OfficerHomeScreen(
            user, attendance, tasks, loading = loading, shift = shifts.firstOrNull { it.isToday },
            photos = remember(tasks, logs) { placePhotos(tasks, logs) },
            onScan = { openTab(Routes.SCAN) },
            onOpenGuests = { openTab(Routes.GUESTS) },
            onOpenSchedule = { nav.navigate(Routes.SCHEDULE) },
            onOpenPhotos = { nav.navigate(Routes.PHOTOS) },
            onOpenPerformance = { openTab(Routes.HISTORY) },
            onOpenCheckIn = { nav.navigate(Routes.CHECK_IN) },
            onOpenCheckOut = { nav.navigate(Routes.CHECK_OUT) },
            onOpenTask = { nav.navigate("task/${it.id}") },
            onOpenTasks = { if (user.division == Division.SECURITY) nav.navigate(Routes.TASKS) else openTab(Routes.TASKS) },
            onReportIncident = { nav.navigate(Routes.REPORT_INCIDENT) },
            waiting = vm.waitingCount.collectAsStateWithLifecycle().value,
            handoverFrom = vm.handovers.collectAsStateWithLifecycle().value.firstOrNull { it.toName == null && it.fromUid != user.userId }?.fromName,
            onOpenHandover = { nav.navigate(Routes.HANDOVER) }
        )
    }
    composable(Routes.TASKS) {
        val tasks by vm.checkpointTasks.collectAsStateWithLifecycle()
        val loading by vm.isLoading.collectAsStateWithLifecycle()
        val logs by vm.executionLogs.collectAsStateWithLifecycle()
        val shifts by vm.shiftSchedules.collectAsStateWithLifecycle()
        TaskListScreen(
            tasks, loading, user, shifts.firstOrNull { it.isToday }, remember(tasks, logs) { placePhotos(tasks, logs) },
            onBack = if (user.division == Division.SECURITY) back else null
        ) { nav.navigate("task/${it.id}") }
    }
    composable(Routes.TASK) { entry ->
        val id = entry.arguments?.getString("id").orEmpty()
        val tasks by vm.checkpointTasks.collectAsStateWithLifecycle()
        val drafts by vm.drafts.collectAsStateWithLifecycle()
        val progress by vm.uploadProgress.collectAsStateWithLifecycle()
        val logs by vm.executionLogs.collectAsStateWithLifecycle()
        val context = LocalContext.current
        val task = tasks.firstOrNull { it.id == id }
        if (task == null) {
            Page {
                item { ScreenTitle("Tugas", onBack = back) }
                item { EmptyText("Tugas tidak ditemukan") }
            }
        } else {
            TaskDetailScreen(
                task = task,
                unlocked = drafts[id]?.isUnlocked() == true,
                uploadProgress = progress,
                onScan = { openTab(Routes.SCAN) },
                onToggleItem = { vm.toggleChecklistItem(id, it) },
                onPhoto = { before, file -> vm.saveTaskPhoto(task, before, file) },
                onSubmit = { vm.submitTask(id, it) },
                onBack = back,
                officer = "${user.name} (${user.nip})",
                scannedAt = drafts[id]?.scannedAtMillis,
                log = logs.firstOrNull { it.checkpointId == id },
                onReviewing = onReviewing,
                scanPhoto = remember(id, drafts[id]?.scannedAtMillis) { ScanShot.of(context, id) },
                distanceMeters = vm.liveGpsReading.collectAsStateWithLifecycle().value.takeIf { it.hasFix && task.hasCoordinates }?.let { g ->
                    OfficeConfig.haversineDistanceMeters(g.latitude, g.longitude, task.latitude ?: 0.0, task.longitude ?: 0.0).roundToInt()
                }
            )
        }
    }
    composable(Routes.SCAN) {
        val tasks by vm.checkpointTasks.collectAsStateWithLifecycle()
        ScanScreen(tasks, if (user.division == Division.SECURITY) "Patroli QR" else "Scan QR", onRefreshGps = vm::refreshLiveGps) { task ->
            vm.unlockTask(task.id)
            // Kembali dari tugas menuju Beranda, bukan ke kamera.
            nav.navigate("task/${task.id}") { popUpTo(Routes.HOME) }
        }
    }
    composable(Routes.CHECK_IN) {
        val gps by vm.liveGpsReading.collectAsStateWithLifecycle()
        val progress by vm.uploadProgress.collectAsStateWithLifecycle()
        val attendance by vm.attendanceState.collectAsStateWithLifecycle()
        CheckInScreen(
            gps, progress,
            onRefreshGps = { vm.refreshLiveGps() },
            onSelfie = { vm.watermark("ABSEN MASUK", user.name, user.nip, it) },
            onSubmit = vm::checkIn,
            onError = vm::showMessage,
            onBack = back,
            attendance = attendance,
            onOpenCheckOut = if (attendance.isCheckedIn) ({ nav.navigate(Routes.CHECK_OUT) }) else null
        )
    }
    composable(Routes.CHECK_OUT) {
        val gps by vm.liveGpsReading.collectAsStateWithLifecycle()
        val progress by vm.uploadProgress.collectAsStateWithLifecycle()
        val shifts by vm.shiftSchedules.collectAsStateWithLifecycle()
        val tasks by vm.checkpointTasks.collectAsStateWithLifecycle()
        CheckInScreen(
            gps, progress,
            onRefreshGps = { vm.refreshLiveGps() },
            onSelfie = { vm.watermark("ABSEN PULANG", user.name, user.nip, it) },
            onSubmit = vm::checkOut,
            onError = vm::showMessage,
            onBack = { nav.popBackStack(Routes.HOME, false) },
            leaving = DaySummary("${user.name} (${user.nip})", shifts.firstOrNull { it.isToday }?.let { "${it.shiftName} (${it.timeRange.removeSuffix(" WIB")})" }.orEmpty(), tasks)
        )
    }
    composable(Routes.PHOTOS) {
        val logs by vm.executionLogs.collectAsStateWithLifecycle()
        PhotoProofScreen(logs, back)
    }
    composable(Routes.GUESTS) {
        val guests by vm.guestLogs.collectAsStateWithLifecycle()
        GuestListScreen(guests, onAdd = { scanned = null; nav.navigate(Routes.ADD_GUEST) }, onCheckOut = { vm.checkOutGuest(it) }, onReject = { vm.checkOutGuest(it, rejected = true) }, onScanId = { code ->
            scanned = code?.let(PersonCode::parse)
            if (code != null && scanned == null) vm.showMessage("QR ini tidak berisi nama. Isi data tamu di bawah.")
            nav.navigate(if (code == null) Routes.ADD_GUEST_PHOTO else Routes.ADD_GUEST)
        })
    }
    listOf(Routes.ADD_GUEST, Routes.ADD_GUEST_PHOTO).forEach { target ->
        composable(target) {
            val progress by vm.uploadProgress.collectAsStateWithLifecycle()
            AddGuestScreen(
                progress, { name, file -> vm.watermark("TAMU", name.ifBlank { "Tamu" }, "KTP", file) }, vm::addGuest, back,
                photoFirst = target == Routes.ADD_GUEST_PHOTO,
                startName = scanned?.first.orEmpty(), startPurpose = scanned?.second.orEmpty()
            )
        }
    }
    composable(Routes.HISTORY) {
        val records by vm.workRecords.collectAsStateWithLifecycle()
        HistoryScreen(records, unit = user.division.label)
    }
    composable(Routes.REPORT_INCIDENT) {
        val tickets by vm.incidentTickets.collectAsStateWithLifecycle()
        val progress by vm.uploadProgress.collectAsStateWithLifecycle()
        val tasks by vm.checkpointTasks.collectAsStateWithLifecycle()
        val gps by vm.liveGpsReading.collectAsStateWithLifecycle()
        LaunchedEffect(Unit) { vm.refreshLiveGps() }
        ReportIncidentScreen(
            tickets, progress, { title, file -> vm.watermark("KEJADIAN", title, "LAPORAN", file) }, vm::reportIncident, back,
            places = tasks.sortedBy { it.routeOrder }.map { it.title }.distinct(), gps = gps,
            onScanPlace = { code -> QrMatcher.findMatchingCheckpoint(code, tasks)?.title }
        )
    }
    composable(Routes.HANDOVER) {
        val list by vm.handovers.collectAsStateWithLifecycle()
        HandoverScreen(user.userId, list, vm::sendHandover, vm::receiveHandover, back)
    }
    composable(Routes.SCHEDULE) {
        val shifts by vm.shiftSchedules.collectAsStateWithLifecycle()
        val tasks by vm.checkpointTasks.collectAsStateWithLifecycle()
        ScheduleScreen(user, shifts, back, tasks) { nav.navigate("task/${it.id}") }
    }
}

private fun NavGraphBuilder.staffRoutes(
    user: UserProfile,
    vm: SipantauSessionViewModel,
    staff: MonitorViewModel,
    nav: NavHostController,
    openTab: (String) -> Unit,
    pendingReportId: String?,
    onRequestOpenReport: (String) -> Unit,
    onConsumePendingReport: () -> Unit
) {
    val back: () -> Unit = { nav.popBackStack() }
    if (!user.isField) composable(Routes.HOME) {
        val people by staff.people.collectAsStateWithLifecycle()
        val progress by staff.progress.collectAsStateWithLifecycle()
        val reports by staff.reports.collectAsStateWithLifecycle()
        val incidents by staff.incidents.collectAsStateWithLifecycle()
        val others by staff.otherAccounts.collectAsStateWithLifecycle()
        StaffHomeScreen(
            user, people, progress, reports, incidents,
            waitingAccounts = others.count { it.isPending },
            late = staff.late.collectAsStateWithLifecycle().value,
            missed = staff.missedPatrols.collectAsStateWithLifecycle().value,
            onOpenReports = { openTab(Routes.REPORTS) },
            onOpenPeople = { openTab(Routes.PEOPLE) },
            onOpenIncidents = { openTab(Routes.INCIDENTS) },
            onAnnounce = { nav.navigate(Routes.ANNOUNCE) },
            onOpenReport = { onRequestOpenReport(it.id) }
        )
    }
    composable(Routes.REPORTS) {
        val reports by staff.reports.collectAsStateWithLifecycle()
        StaffReportsScreen(
            if (user.can(Access.REPORTS)) reports else emptyList(),
            staff::accept,
            staff::askAgain,
            vm::showMessage,
            initialReportId = pendingReportId,
            onConsumeInitialReportId = onConsumePendingReport
        )
    }
    composable(Routes.PEOPLE) {
        val people by staff.people.collectAsStateWithLifecycle()
        val others by staff.otherAccounts.collectAsStateWithLifecycle()
        val reports by staff.reports.collectAsStateWithLifecycle()
        StaffPeopleScreen(user.can(Access.PEOPLE), people, others, reports.orEmpty(), staff::setStatus, staff::resetDevice, vm::showMessage)
    }
    composable(Routes.INCIDENTS) {
        val incidents by staff.incidents.collectAsStateWithLifecycle()
        StaffIncidentsScreen(incidents, staff::resolve, vm::showMessage, staff::handle)
    }
    composable(Routes.ANNOUNCE) {
        AnnounceScreen(staff::announce, onSent = { vm.showMessage("Pengumuman terkirim"); back() }, onBack = back)
    }
    if (!(user.isField && user.division == Division.SECURITY)) composable(Routes.GUESTS) {
        val guests by staff.guests.collectAsStateWithLifecycle()
        GuestListScreen(guests.orEmpty(), onAdd = null, onCheckOut = null, onBack = back)
    }
    composable(Routes.CHECKPOINTS) {
        val list by staff.checkpoints.collectAsStateWithLifecycle()
        CheckpointListScreen(list, onAdd = { nav.navigate(Routes.ADD_CHECKPOINT) }, onBack = back)
    }
    composable(Routes.ADD_CHECKPOINT) {
        AddCheckpointScreen(vm::refreshLiveGps, staff::addCheckpoint, onSaved = { vm.showMessage("Titik QR disimpan"); back() }, onBack = back)
    }
}

/** Foto tiap titik: hasil kerja terakhir di sana. */
private fun placePhotos(tasks: List<CheckpointTask>, logs: List<ExecutionLogItem>): Map<String, String> {
    val latest = logs.filter { !it.afterPhotoPath.isNullOrBlank() }.groupBy { it.checkpointId }.mapValues { (_, l) -> l.first().afterPhotoPath!! }
    return tasks.mapNotNull { t -> (t.afterPhotoPath ?: latest[t.id])?.let { t.id to it } }.toMap()
}
