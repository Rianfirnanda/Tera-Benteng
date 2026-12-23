package com.example.ui

import android.Manifest
import android.annotation.SuppressLint
import android.app.Application
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.provider.Settings
import android.util.Log
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.content.ContextCompat
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.scaleIn
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.Assignment
import androidx.compose.material.icons.automirrored.rounded.Assignment
import androidx.compose.material.icons.outlined.Groups
import androidx.compose.material.icons.outlined.History
import androidx.compose.material.icons.outlined.Home
import androidx.compose.material.icons.outlined.Person
import androidx.compose.material.icons.outlined.QrCodeScanner
import androidx.compose.material.icons.outlined.Shield
import androidx.compose.material.icons.rounded.ContentCopy
import androidx.compose.material.icons.rounded.Groups
import androidx.compose.material.icons.rounded.History
import androidx.compose.material.icons.rounded.Home
import androidx.compose.material.icons.rounded.Person
import androidx.compose.material.icons.rounded.PhonelinkLock
import androidx.compose.material.icons.rounded.QrCodeScanner
import androidx.compose.material.icons.rounded.Shield
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
import androidx.compose.material3.NavigationRail
import androidx.compose.material3.NavigationRailItem
import androidx.compose.material3.NavigationRailItemDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Snackbar
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.VerticalDivider
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.ViewModelProvider.AndroidViewModelFactory.Companion.APPLICATION_KEY
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.lifecycle.viewmodel.initializer
import androidx.lifecycle.viewmodel.viewModelFactory
import androidx.navigation.NavGraph.Companion.findStartDestination
import androidx.navigation.NavType
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import androidx.navigation.navArgument
import com.example.R
import com.example.data.DeviceBindingGuard
import com.example.data.DeviceBindingStatus
import com.example.data.Division
import com.example.data.ThemePreferences
import com.example.data.UserProfile
import com.example.data.firebase.AuthHelper
import com.example.data.firebase.AuthHelper.authStateFlow
import com.example.data.firebase.SipantauFirestoreRepository
import com.example.ui.components.BroadcastInboxSheet
import com.example.ui.components.FlatCard
import com.example.utils.BroadcastNotificationHelper
import com.example.ui.components.LogoLoadingIndicator
import com.example.ui.components.PrimaryFlatButton
import com.example.ui.components.SecondaryFlatButton
import com.example.ui.components.SplashLaunchScreen
import com.example.ui.theme.SipantauThemeTokens
import com.example.ui.theme.tabular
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
import com.google.firebase.Firebase
import com.google.firebase.FirebaseApp
import com.google.firebase.auth.FirebaseUser
import com.google.firebase.auth.GoogleAuthProvider
import com.google.firebase.auth.auth
import com.google.firebase.firestore.FirebaseFirestore
import kotlinx.coroutines.flow.flowOf
import kotlinx.coroutines.launch

private object Routes {
    const val HOME = "home"
    const val SCAN_QR = "scan_qr"
    const val TASKS = "tasks"
    const val PATROL = "patrol"
    const val GUESTS = "guests"
    const val HISTORY = "history"
    const val PROFILE = "profile"
    const val SMART_CHECK_IN = "smart_check_in"
    const val CHECKLIST = "checklist/{taskId}"
    const val SOS_REPORT = "sos_report"
    const val SCHEDULE = "schedule"

    fun checklistRoute(taskId: String): String = "checklist/$taskId"
}

private data class NavTabItem(
    val route: String,
    val label: String,
    val selectedIcon: ImageVector,
    val unselectedIcon: ImageVector,
    val testTag: String,
    val isPrimaryCenterAction: Boolean = false
)

private val cleaningTabs = listOf(
    NavTabItem(Routes.HOME, "Beranda", Icons.Rounded.Home, Icons.Outlined.Home, "nav_cs_home"),
    NavTabItem(Routes.TASKS, "Tugas", Icons.AutoMirrored.Rounded.Assignment, Icons.AutoMirrored.Outlined.Assignment, "nav_cs_tasks"),
    NavTabItem(Routes.SCAN_QR, "Scan QR", Icons.Rounded.QrCodeScanner, Icons.Outlined.QrCodeScanner, "nav_cs_scan_qr", isPrimaryCenterAction = true),
    NavTabItem(Routes.HISTORY, "Riwayat", Icons.Rounded.History, Icons.Outlined.History, "nav_cs_history"),
    NavTabItem(Routes.PROFILE, "Profil", Icons.Rounded.Person, Icons.Outlined.Person, "nav_cs_profile")
)

private val securityTabs = listOf(
    NavTabItem(Routes.HOME, "Beranda", Icons.Rounded.Home, Icons.Outlined.Home, "nav_sec_home"),
    NavTabItem(Routes.PATROL, "Patroli", Icons.Rounded.Shield, Icons.Outlined.Shield, "nav_sec_patrol"),
    NavTabItem(Routes.GUESTS, "Tamu", Icons.Rounded.Groups, Icons.Outlined.Groups, "nav_sec_guests"),
    NavTabItem(Routes.HISTORY, "Riwayat", Icons.Rounded.History, Icons.Outlined.History, "nav_sec_history"),
    NavTabItem(Routes.PROFILE, "Profil", Icons.Rounded.Person, Icons.Outlined.Person, "nav_sec_profile")
)

@SuppressLint("HardwareIds")
private fun resolveAndroidId(context: Context): String {
    val raw = runCatching {
        Settings.Secure.getString(context.contentResolver, Settings.Secure.ANDROID_ID)
    }.getOrNull()
    return if (!raw.isNullOrBlank()) raw.uppercase() else "ANDROID-DEVICE"
}

@Composable
fun SipantauApp(openBroadcastInboxSignal: Int = 0) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val themePrefs = remember { ThemePreferences(context.applicationContext) }
    val themeMode by themePrefs.themeModeFlow.collectAsStateWithLifecycle(initialValue = ThemeMode.LIGHT)

    val auth = remember(context) {
        if (FirebaseApp.getApps(context.applicationContext).isEmpty()) {
            runCatching { FirebaseApp.initializeApp(context.applicationContext) }
        }
        runCatching { Firebase.auth }
            .onFailure { e -> Log.e("SipantauAuth", "FirebaseAuth unavailable at launch", e) }
            .getOrNull()
    }
    val authState = remember(auth) { auth?.authStateFlow() ?: flowOf(null) }
    val currentUser by authState.collectAsStateWithLifecycle(initialValue = auth?.currentUser)

    var isSigningIn by remember { mutableStateOf(false) }
    var authError by remember { mutableStateOf<String?>(null) }
    var showSplash by rememberSaveable { mutableStateOf(true) }

    SipantauTheme(themeMode = themeMode) {
        AnimatedContent(
            targetState = showSplash,
            transitionSpec = {
                (fadeIn(animationSpec = tween(320)) + scaleIn(initialScale = 0.98f, animationSpec = tween(320))) togetherWith
                    fadeOut(animationSpec = tween(260))
            },
            label = "launch_transition"
        ) { splashVisible ->
            if (splashVisible) {
                SplashLaunchScreen(onFinished = { showSplash = false })
            } else {
                val user = currentUser
                if (user == null || auth == null) {
                    LoginScreen(
                        isLoading = isSigningIn,
                        errorMessage = authError,
                        onGoogleIdToken = { idToken ->
                            val firebaseAuth = auth
                            if (firebaseAuth == null) {
                                authError = "Konfigurasi Firebase belum tersedia pada build ini."
                                return@LoginScreen
                            }
                            isSigningIn = true
                            authError = null
                            val cred = GoogleAuthProvider.getCredential(idToken, null)
                            firebaseAuth.signInWithCredential(cred)
                                .addOnSuccessListener {
                                    isSigningIn = false
                                }
                                .addOnFailureListener { e ->
                                    Log.e("SipantauAuth", "Firebase signInWithCredential failed", e)
                                    isSigningIn = false
                                    authError = e.localizedMessage ?: "Gagal memverifikasi sesi Firebase."
                                }
                        },
                        onAuthError = { message -> authError = message },
                        onClearError = { authError = null }
                    )
                } else {
                    key(user.uid) {
                        AuthenticatedSessionRoot(
                            firebaseUser = user,
                            themeMode = themeMode,
                            openBroadcastInboxSignal = openBroadcastInboxSignal,
                            onToggleTheme = { mode ->
                                scope.launch { themePrefs.setThemeMode(mode) }
                            },
                            onSignOut = {
                                scope.launch {
                                    AuthHelper.signOutFully(context, auth)
                                }
                            }
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun AuthenticatedSessionRoot(
    firebaseUser: FirebaseUser,
    themeMode: ThemeMode,
    openBroadcastInboxSignal: Int,
    onToggleTheme: (ThemeMode) -> Unit,
    onSignOut: () -> Unit
) {
    val context = LocalContext.current
    val deviceId = remember { resolveAndroidId(context.applicationContext) }

    val databaseId = stringResource(R.string.firestore_database_id)
    val dbInitResult = remember(firebaseUser.uid, databaseId) {
        runCatching {
            FirebaseFirestore.getInstance(databaseId)
        }.onFailure { err ->
            Log.e("SipantauApp", "Gagal menginisialisasi Firestore", err)
        }
    }
    val firestoreDb = dbInitResult.getOrNull()
    if (firestoreDb == null) {
        Box(
            modifier = Modifier
                .fillMaxSize()
                .background(MaterialTheme.colorScheme.background)
                .padding(24.dp),
            contentAlignment = Alignment.Center
        ) {
            Column(
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(12.dp),
                modifier = Modifier.widthIn(max = 420.dp)
            ) {
                Text(
                    text = "Database belum siap",
                    style = MaterialTheme.typography.titleLarge,
                    color = MaterialTheme.colorScheme.onSurface
                )
                Text(
                    text = dbInitResult.exceptionOrNull()?.localizedMessage
                        ?: "Koneksi Firebase Firestore gagal dibuka. Coba tutup dan buka ulang aplikasi.",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.error,
                    textAlign = TextAlign.Center
                )
                PrimaryFlatButton(
                    text = "Keluar & masuk ulang",
                    onClick = onSignOut
                )
            }
        }
        return
    }

    val viewModel: SipantauSessionViewModel = viewModel(
        key = firebaseUser.uid,
        factory = viewModelFactory {
            initializer {
                val app = this[APPLICATION_KEY] ?: (context.applicationContext as? Application)
                SipantauSessionViewModel(
                    repository = SipantauFirestoreRepository(firestoreDb),
                    appContext = (app ?: context).applicationContext,
                    currentUserId = firebaseUser.uid,
                    userEmail = firebaseUser.email.orEmpty(),
                    deviceId = deviceId
                )
            }
        }
    )

    val profileState by viewModel.profileState.collectAsStateWithLifecycle()
    val isSavingProfile by viewModel.isSavingProfile.collectAsStateWithLifecycle()
    val profileFormError by viewModel.profileFormError.collectAsStateWithLifecycle()
    val feedbackMessage by viewModel.feedbackMessage.collectAsStateWithLifecycle()

    when (val state = profileState) {
        ProfileSessionState.Loading -> {
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .background(MaterialTheme.colorScheme.background),
                contentAlignment = Alignment.Center
            ) {
                LogoLoadingIndicator(label = "Memuat profil petugas...")
            }
        }
        ProfileSessionState.NeedsOnboarding -> {
            ProfileOnboardingScreen(
                email = firebaseUser.email ?: "Akun Google",
                initialName = firebaseUser.displayName.orEmpty(),
                deviceId = deviceId,
                isSaving = isSavingProfile,
                errorMessage = profileFormError,
                onSubmit = viewModel::saveInitialProfile,
                onSignOut = onSignOut
            )
        }
        is ProfileSessionState.Error -> {
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .background(MaterialTheme.colorScheme.background)
                    .padding(24.dp),
                contentAlignment = Alignment.Center
            ) {
                Column(
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(12.dp),
                    modifier = Modifier.widthIn(max = 420.dp)
                ) {
                    Text(
                        text = "Gagal memuat profil",
                        style = MaterialTheme.typography.titleLarge,
                        color = MaterialTheme.colorScheme.onSurface
                    )
                    Text(
                        text = state.message,
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.error
                    )
                    PrimaryFlatButton(
                        text = "Keluar & masuk ulang",
                        onClick = onSignOut
                    )
                }
            }
        }
        is ProfileSessionState.Ready -> {
            val bindingStatus = DeviceBindingGuard.evaluate(state.profile, deviceId)
            if (bindingStatus == DeviceBindingStatus.UNBOUND_NEEDS_PAIRING) {
                LaunchedEffect(state.profile.userId, deviceId) {
                    viewModel.bindCurrentDevice()
                }
            }
            if (bindingStatus == DeviceBindingStatus.MISMATCH_BLOCKED) {
                DeviceMismatchBlockedScreen(
                    user = state.profile,
                    currentDeviceId = deviceId,
                    onSignOut = onSignOut
                )
            } else {
                AuthenticatedShell(
                    user = state.profile,
                    viewModel = viewModel,
                    themeMode = themeMode,
                    feedbackMessage = feedbackMessage,
                    openBroadcastInboxSignal = openBroadcastInboxSignal,
                    onToggleTheme = onToggleTheme,
                    onLogout = onSignOut
                )
            }
        }
    }
}

@Composable
private fun DeviceMismatchBlockedScreen(
    user: UserProfile,
    currentDeviceId: String,
    onSignOut: () -> Unit
) {
    val clipboard = LocalClipboardManager.current
    val statusColors = SipantauThemeTokens.status
    var copied by remember { mutableStateOf(false) }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(MaterialTheme.colorScheme.background)
            .padding(24.dp),
        contentAlignment = Alignment.Center
    ) {
        Column(
            modifier = Modifier.widthIn(max = 420.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Box(
                modifier = Modifier
                    .size(64.dp)
                    .clip(RoundedCornerShape(16.dp))
                    .background(MaterialTheme.colorScheme.errorContainer),
                contentAlignment = Alignment.Center
            ) {
                Icon(
                    imageVector = Icons.Rounded.PhonelinkLock,
                    contentDescription = "Perangkat tidak terdaftar",
                    tint = statusColors.dangerText,
                    modifier = Modifier.size(34.dp)
                )
            }
            Text(
                text = "Perangkat tidak sesuai",
                style = MaterialTheme.typography.headlineSmall,
                color = MaterialTheme.colorScheme.onSurface,
                textAlign = TextAlign.Center
            )
            Text(
                text = "Akun ${user.name} (${user.roleLabel}) sudah terikat ke perangkat lain. Minta Manager menekan tombol Reset Device di Dashboard Web agar Anda dapat masuk dari perangkat ini.",
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                textAlign = TextAlign.Center
            )
            FlatCard {
                Text(
                    text = "Android ID perangkat ini",
                    style = MaterialTheme.typography.labelSmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
                Spacer(modifier = Modifier.height(2.dp))
                Text(
                    text = currentDeviceId,
                    style = MaterialTheme.typography.titleMedium.tabular().copy(fontWeight = FontWeight.SemiBold),
                    color = MaterialTheme.colorScheme.onSurface
                )
                if (user.deviceId.isNotBlank()) {
                    Spacer(modifier = Modifier.height(8.dp))
                    Text(
                        text = "Android ID terdaftar di akun",
                        style = MaterialTheme.typography.labelSmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    Spacer(modifier = Modifier.height(2.dp))
                    Text(
                        text = user.deviceId,
                        style = MaterialTheme.typography.bodySmall.tabular(),
                        color = statusColors.dangerText
                    )
                }
            }
            SecondaryFlatButton(
                text = if (copied) "Android ID disalin" else "Salin Android ID perangkat",
                leadingIcon = Icons.Rounded.ContentCopy,
                onClick = {
                    clipboard.setText(AnnotatedString(currentDeviceId))
                    copied = true
                },
                modifier = Modifier
                    .fillMaxWidth()
                    .testTag("device_blocked_copy_id")
            )
            PrimaryFlatButton(
                text = "Keluar & ganti akun",
                onClick = onSignOut,
                modifier = Modifier
                    .fillMaxWidth()
                    .testTag("device_blocked_sign_out")
            )
        }
    }
}

@Composable
private fun AuthenticatedShell(
    user: UserProfile,
    viewModel: SipantauSessionViewModel,
    themeMode: ThemeMode,
    feedbackMessage: String?,
    openBroadcastInboxSignal: Int,
    onToggleTheme: (ThemeMode) -> Unit,
    onLogout: () -> Unit
) {
    val navController = rememberNavController()
    val backStackEntry by navController.currentBackStackEntryAsState()
    val currentRoute = backStackEntry?.destination?.route ?: Routes.HOME
    val snackbarHostState = remember { SnackbarHostState() }
    val coroutineScope = rememberCoroutineScope()

    val attendance by viewModel.attendanceState.collectAsStateWithLifecycle()
    val tasks by viewModel.checkpointTasks.collectAsStateWithLifecycle()
    val executionLogs by viewModel.executionLogs.collectAsStateWithLifecycle()
    val guestLogs by viewModel.guestLogs.collectAsStateWithLifecycle()
    val incidentTickets by viewModel.incidentTickets.collectAsStateWithLifecycle()
    val shiftSchedules by viewModel.shiftSchedules.collectAsStateWithLifecycle()
    val gpsReading by viewModel.liveGpsReading.collectAsStateWithLifecycle()
    val kpi by viewModel.kpiMetrics.collectAsStateWithLifecycle()
    val uploadProgress by viewModel.uploadProgress.collectAsStateWithLifecycle()
    val uploadStatusText by viewModel.uploadStatusText.collectAsStateWithLifecycle()
    val broadcasts by viewModel.broadcastNotifications.collectAsStateWithLifecycle()
    val unreadBroadcastCount by viewModel.unreadBroadcastCount.collectAsStateWithLifecycle()
    val context = LocalContext.current

    var showBroadcastSheet by remember { mutableStateOf(false) }
    var notificationsEnabled by remember {
        mutableStateOf(BroadcastNotificationHelper.canPostNotifications(context))
    }

    val notificationPermissionLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestPermission()
    ) { granted ->
        notificationsEnabled = granted && BroadcastNotificationHelper.canPostNotifications(context)
        if (notificationsEnabled) {
            viewModel.retryUndeliveredBroadcasts()
        }
    }

    LaunchedEffect(Unit) {
        BroadcastNotificationHelper.ensureChannels(context)
        val allowed = BroadcastNotificationHelper.canPostNotifications(context)
        notificationsEnabled = allowed
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            val runtimeGranted = ContextCompat.checkSelfPermission(
                context,
                Manifest.permission.POST_NOTIFICATIONS
            ) == PackageManager.PERMISSION_GRANTED
            if (!runtimeGranted) {
                runCatching {
                    notificationPermissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
                }.onFailure {
                    Log.w("SipantauApp", "Gagal meminta izin notifikasi", it)
                }
            } else if (allowed) {
                viewModel.retryUndeliveredBroadcasts()
            }
        } else if (allowed) {
            viewModel.retryUndeliveredBroadcasts()
        }
    }

    LaunchedEffect(openBroadcastInboxSignal) {
        if (openBroadcastInboxSignal > 0) {
            viewModel.markAllBroadcastsRead()
            notificationsEnabled = BroadcastNotificationHelper.canPostNotifications(context)
            showBroadcastSheet = true
        }
    }

    val openBroadcastInbox: () -> Unit = {
        viewModel.markAllBroadcastsRead()
        notificationsEnabled = BroadcastNotificationHelper.canPostNotifications(context)
        showBroadcastSheet = true
    }

    val openNotificationSettings: () -> Unit = {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
            ContextCompat.checkSelfPermission(
                context,
                Manifest.permission.POST_NOTIFICATIONS
            ) != PackageManager.PERMISSION_GRANTED
        ) {
            runCatching {
                notificationPermissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
            }.onFailure {
                Log.w("SipantauApp", "Gagal meminta izin notifikasi dari pengaturan", it)
            }
        } else {
            runCatching {
                val intent = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).apply {
                        putExtra(Settings.EXTRA_APP_PACKAGE, context.packageName)
                        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                    }
                } else {
                    Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS).apply {
                        data = Uri.fromParts("package", context.packageName, null)
                        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                    }
                }
                context.startActivity(intent)
            }
        }
    }

    val tabs = if (user.division == Division.CLEANING) cleaningTabs else securityTabs
    val showBottomChrome = tabs.any { it.route == currentRoute }

    LaunchedEffect(feedbackMessage) {
        val message = feedbackMessage
        if (!message.isNullOrBlank()) {
            try {
                snackbarHostState.showSnackbar(message.take(160))
            } catch (e: kotlinx.coroutines.CancellationException) {
                throw e
            } catch (t: Throwable) {
                Log.w("SipantauApp", "Gagal menampilkan snackbar", t)
            } finally {
                viewModel.clearFeedback()
            }
        }
    }

    fun navigateToTab(route: String) {
        navController.navigate(route) {
            popUpTo(navController.graph.findStartDestination().id) {
                saveState = true
            }
            launchSingleTop = true
            restoreState = true
        }
    }

    BoxWithConstraints(
        modifier = Modifier
            .fillMaxSize()
            .background(MaterialTheme.colorScheme.background)
    ) {
        val useRail = maxWidth >= 840.dp && showBottomChrome

        Scaffold(
            modifier = Modifier.fillMaxSize(),
            containerColor = MaterialTheme.colorScheme.background,
            contentWindowInsets = WindowInsets.safeDrawing,
            snackbarHost = {
                SnackbarHost(hostState = snackbarHostState) { data ->
                    Snackbar(
                        snackbarData = data,
                        containerColor = MaterialTheme.colorScheme.onSurface,
                        contentColor = MaterialTheme.colorScheme.surface,
                        shape = MaterialTheme.shapes.small
                    )
                }
            },
            bottomBar = {
                if (!useRail && showBottomChrome) {
                    Column(modifier = Modifier.fillMaxWidth()) {
                        HorizontalDivider(thickness = 1.dp, color = MaterialTheme.colorScheme.outline)
                        NavigationBar(
                            containerColor = MaterialTheme.colorScheme.surface,
                            tonalElevation = 0.dp,
                            windowInsets = WindowInsets.navigationBars
                        ) {
                            tabs.forEach { tab ->
                                val selected = currentRoute == tab.route
                                if (tab.isPrimaryCenterAction) {
                                    Surface(
                                        onClick = { navigateToTab(tab.route) },
                                        color = MaterialTheme.colorScheme.surface,
                                        modifier = Modifier
                                            .weight(1f)
                                            .align(Alignment.CenterVertically)
                                            .testTag(tab.testTag)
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
                                                    .then(
                                                        if (selected) {
                                                            Modifier.border(3.dp, MaterialTheme.colorScheme.primaryContainer, CircleShape)
                                                        } else {
                                                            Modifier
                                                        }
                                                    )
                                            ) {
                                                Icon(
                                                    imageVector = tab.selectedIcon,
                                                    contentDescription = tab.label,
                                                    tint = MaterialTheme.colorScheme.onPrimary,
                                                    modifier = Modifier.size(22.dp)
                                                )
                                            }
                                            Spacer(modifier = Modifier.height(2.dp))
                                            Text(
                                                text = tab.label,
                                                style = MaterialTheme.typography.labelSmall.copy(
                                                    fontWeight = FontWeight.SemiBold
                                                ),
                                                color = MaterialTheme.colorScheme.primary,
                                                maxLines = 1,
                                                overflow = TextOverflow.Ellipsis
                                            )
                                        }
                                    }
                                } else {
                                    NavigationBarItem(
                                        selected = selected,
                                        onClick = { navigateToTab(tab.route) },
                                        icon = {
                                            Icon(
                                                imageVector = if (selected) tab.selectedIcon else tab.unselectedIcon,
                                                contentDescription = tab.label,
                                                modifier = Modifier.size(22.dp)
                                            )
                                        },
                                        label = {
                                            Text(
                                                text = tab.label,
                                                style = MaterialTheme.typography.labelSmall.copy(
                                                    fontWeight = if (selected) FontWeight.SemiBold else FontWeight.Medium
                                                ),
                                                maxLines = 1,
                                                overflow = TextOverflow.Ellipsis
                                            )
                                        },
                                        colors = NavigationBarItemDefaults.colors(
                                            selectedIconColor = MaterialTheme.colorScheme.primary,
                                            selectedTextColor = MaterialTheme.colorScheme.primary,
                                            indicatorColor = MaterialTheme.colorScheme.primaryContainer,
                                            unselectedIconColor = MaterialTheme.colorScheme.onSurfaceVariant,
                                            unselectedTextColor = MaterialTheme.colorScheme.onSurfaceVariant
                                        ),
                                        modifier = Modifier.testTag(tab.testTag)
                                    )
                                }
                            }
                        }
                    }
                }
            }
        ) { innerPadding ->
            Row(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(innerPadding)
            ) {
                if (useRail) {
                    NavigationRail(
                        containerColor = MaterialTheme.colorScheme.surface,
                        modifier = Modifier
                            .fillMaxHeight()
                            .width(84.dp)
                    ) {
                        tabs.forEach { tab ->
                            val selected = currentRoute == tab.route
                            NavigationRailItem(
                                selected = selected,
                                onClick = { navigateToTab(tab.route) },
                                icon = {
                                    Icon(
                                        imageVector = if (selected) tab.selectedIcon else tab.unselectedIcon,
                                        contentDescription = tab.label
                                    )
                                },
                                label = {
                                    Text(
                                        text = tab.label,
                                        style = MaterialTheme.typography.labelSmall,
                                        maxLines = 1
                                    )
                                },
                                colors = NavigationRailItemDefaults.colors(
                                    selectedIconColor = MaterialTheme.colorScheme.primary,
                                    selectedTextColor = MaterialTheme.colorScheme.primary,
                                    indicatorColor = MaterialTheme.colorScheme.primaryContainer,
                                    unselectedIconColor = MaterialTheme.colorScheme.onSurfaceVariant,
                                    unselectedTextColor = MaterialTheme.colorScheme.onSurfaceVariant
                                ),
                                modifier = Modifier.testTag(tab.testTag)
                            )
                        }
                    }
                    VerticalDivider(thickness = 1.dp, color = MaterialTheme.colorScheme.outline)
                }

                Box(
                    modifier = Modifier.fillMaxSize(),
                    contentAlignment = Alignment.TopCenter
                ) {
                    NavHost(
                        navController = navController,
                        startDestination = Routes.HOME,
                        modifier = Modifier
                            .fillMaxSize()
                            .widthIn(max = 720.dp)
                    ) {
                        composable(Routes.HOME) {
                            if (user.division == Division.CLEANING) {
                                CleaningHomeScreen(
                                    user = user,
                                    attendance = attendance,
                                    tasks = tasks,
                                    onOpenSmartCheckIn = { navController.navigate(Routes.SMART_CHECK_IN) },
                                    onNavigateToScanQr = { navigateToTab(Routes.SCAN_QR) },
                                    onNavigateToTasks = { navigateToTab(Routes.TASKS) },
                                    onNavigateToHistory = { navigateToTab(Routes.HISTORY) },
                                    onOpenTaskChecklist = { task ->
                                        navController.navigate(Routes.checklistRoute(task.id))
                                    },
                                    unreadBroadcastCount = unreadBroadcastCount,
                                    onOpenNotifications = openBroadcastInbox
                                )
                            } else {
                                SecurityHomeScreen(
                                    user = user,
                                    patrols = tasks,
                                    onNavigateToPatrol = { navigateToTab(Routes.PATROL) },
                                    onNavigateToGuests = { navigateToTab(Routes.GUESTS) },
                                    onNavigateToSchedule = { navController.navigate(Routes.SCHEDULE) },
                                    onOpenSosReport = { navController.navigate(Routes.SOS_REPORT) },
                                    unreadBroadcastCount = unreadBroadcastCount,
                                    onOpenNotifications = openBroadcastInbox
                                )
                            }
                        }

                        composable(Routes.SMART_CHECK_IN) {
                            SmartCheckInScreen(
                                attendance = attendance,
                                gpsReading = gpsReading,
                                uploadProgress = uploadProgress,
                                uploadStatusText = uploadStatusText,
                                onRefreshGps = viewModel::refreshLiveGps,
                                onCaptureSelfie = viewModel::watermarkSelfie,
                                onConfirmCheckIn = viewModel::completeSmartCheckIn,
                                onCheckOut = viewModel::checkOutToday,
                                onBack = { navController.popBackStack() }
                            )
                        }

                        composable(Routes.SCAN_QR) {
                            CleaningQrScanScreen(
                                tasks = tasks,
                                canManageCheckpoints = user.canManageCheckpoints,
                                gpsReading = gpsReading,
                                onRefreshGps = {
                                    viewModel.refreshLiveGps()
                                    viewModel.liveGpsReading.value
                                },
                                onSelectRoomQr = { task ->
                                    navController.navigate(Routes.checklistRoute(task.id))
                                },
                                onCreateCheckpoint = { qr, title, area, freq, window, proof, order, items, lat, lng, radius ->
                                    viewModel.createCheckpoint(
                                        qrCode = qr,
                                        title = title,
                                        area = area,
                                        division = Division.CLEANING,
                                        frequency = freq,
                                        scheduleWindow = window,
                                        proofMode = proof,
                                        routeOrder = order,
                                        checklistItems = items,
                                        latitude = lat,
                                        longitude = lng,
                                        radiusMeters = radius
                                    )
                                }
                            )
                        }

                        composable(Routes.TASKS) {
                            CleaningTasksScreen(
                                tasks = tasks,
                                onOpenChecklist = { task ->
                                    navController.navigate(Routes.checklistRoute(task.id))
                                }
                            )
                        }

                        composable(
                            route = Routes.CHECKLIST,
                            arguments = listOf(navArgument("taskId") { type = NavType.StringType })
                        ) { entry ->
                            val taskId = entry.arguments?.getString("taskId")
                            val task = tasks.firstOrNull { it.id == taskId }
                            if (task != null) {
                                CleaningChecklistScreen(
                                    task = task,
                                    uploadProgress = uploadProgress,
                                    uploadStatusText = uploadStatusText,
                                    onToggleItem = viewModel::toggleChecklistItem,
                                    onChangeProofMode = viewModel::setTaskProofMode,
                                    onSavePhoto = viewModel::saveWatermarkedTaskPhoto,
                                    onSubmitComplete = viewModel::completeCleaningTask,
                                    onBack = { navController.popBackStack() }
                                )
                            }
                        }

                        composable(Routes.PATROL) {
                            SecurityPatrolScreen(
                                patrols = tasks,
                                canManageCheckpoints = user.canManageCheckpoints,
                                gpsReading = gpsReading,
                                onRefreshGps = {
                                    viewModel.refreshLiveGps()
                                    viewModel.liveGpsReading.value
                                },
                                uploadProgress = uploadProgress,
                                uploadStatusText = uploadStatusText,
                                onCapturePatrolPhoto = { patrol, file ->
                                    viewModel.watermarkRealPhoto(
                                        badgeLabel = "PATROLI QR",
                                        locationTitle = patrol.title,
                                        tag = patrol.qrCode,
                                        sourceFile = file
                                    )
                                },
                                onCompletePatrol = viewModel::completePatrolPoint,
                                onCreateCheckpoint = { qr, title, area, freq, window, proof, order, items, lat, lng, radius ->
                                    viewModel.createCheckpoint(
                                        qrCode = qr,
                                        title = title,
                                        area = area,
                                        division = Division.SECURITY,
                                        frequency = freq,
                                        scheduleWindow = window,
                                        proofMode = proof,
                                        routeOrder = order,
                                        checklistItems = items,
                                        latitude = lat,
                                        longitude = lng,
                                        radiusMeters = radius
                                    )
                                }
                            )
                        }

                        composable(Routes.GUESTS) {
                            SecurityGuestLogScreen(
                                guests = guestLogs,
                                uploadProgress = uploadProgress,
                                uploadStatusText = uploadStatusText,
                                onCaptureIdPhoto = { visitorName, file ->
                                    viewModel.watermarkRealPhoto(
                                        badgeLabel = "FOTO KTP TAMU",
                                        locationTitle = visitorName,
                                        tag = "LOG-TAMU",
                                        sourceFile = file
                                    )
                                },
                                onAddGuest = viewModel::addGuestEntry,
                                onCheckOutGuest = viewModel::checkOutGuest
                            )
                        }

                        composable(Routes.SOS_REPORT) {
                            SosIncidentScreen(
                                tickets = incidentTickets,
                                uploadProgress = uploadProgress,
                                uploadStatusText = uploadStatusText,
                                onCaptureIncidentPhoto = { title, file ->
                                    viewModel.watermarkRealPhoto(
                                        badgeLabel = "BUKTI INSIDEN",
                                        locationTitle = title,
                                        tag = "SOS-SEC",
                                        sourceFile = file
                                    )
                                },
                                onSubmitIncident = viewModel::submitIncident,
                                onBack = { navController.popBackStack() }
                            )
                        }

                        composable(Routes.SCHEDULE) {
                            SecurityScheduleScreen(
                                user = user,
                                shifts = shiftSchedules,
                                onAddShift = viewModel::addShiftSchedule,
                                onDeleteShift = viewModel::deleteShiftSchedule,
                                onBack = { navController.popBackStack() }
                            )
                        }

                        composable(Routes.HISTORY) {
                            ExecutionHistoryScreen(
                                division = user.division,
                                logs = executionLogs
                            )
                        }

                        composable(Routes.PROFILE) {
                            ProfileScreen(
                                user = user,
                                deviceId = viewModel.deviceId,
                                kpi = kpi,
                                themeMode = themeMode,
                                onToggleTheme = { mode ->
                                    onToggleTheme(mode)
                                    coroutineScope.launch {
                                        snackbarHostState.showSnackbar(
                                            if (mode == ThemeMode.DARK) {
                                                "Tema gelap diaktifkan dan disimpan."
                                            } else {
                                                "Tema terang diaktifkan dan disimpan."
                                            }
                                        )
                                    }
                                },
                                onDeviceIdCopied = {
                                    coroutineScope.launch {
                                        snackbarHostState.showSnackbar("Android ID disalin ke papan klip.")
                                    }
                                },
                                onLogout = onLogout
                            )
                        }
                    }
                }
            }
        }

        if (showBroadcastSheet) {
            BroadcastInboxSheet(
                notifications = broadcasts,
                notificationsEnabled = notificationsEnabled,
                onOpenNotificationSettings = openNotificationSettings,
                onDismiss = { showBroadcastSheet = false }
            )
        }
    }
}
