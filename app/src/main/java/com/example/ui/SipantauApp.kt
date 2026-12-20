package com.example.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.Assignment
import androidx.compose.material.icons.automirrored.rounded.Assignment
import androidx.compose.material.icons.outlined.Groups
import androidx.compose.material.icons.outlined.History
import androidx.compose.material.icons.outlined.Home
import androidx.compose.material.icons.outlined.Person
import androidx.compose.material.icons.outlined.QrCodeScanner
import androidx.compose.material.icons.outlined.Shield
import androidx.compose.material.icons.rounded.Groups
import androidx.compose.material.icons.rounded.History
import androidx.compose.material.icons.rounded.Home
import androidx.compose.material.icons.rounded.Person
import androidx.compose.material.icons.rounded.QrCodeScanner
import androidx.compose.material.icons.rounded.Shield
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
import androidx.compose.material3.Text
import androidx.compose.material3.VerticalDivider
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.navigation.NavGraph.Companion.findStartDestination
import androidx.navigation.NavType
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import androidx.navigation.navArgument
import com.example.data.Division
import com.example.data.UserProfile
import com.example.ui.screens.cleaning.CleaningChecklistScreen
import com.example.ui.screens.cleaning.CleaningHomeScreen
import com.example.ui.screens.cleaning.CleaningQrScanScreen
import com.example.ui.screens.cleaning.CleaningTasksScreen
import com.example.ui.screens.cleaning.ExecutionHistoryScreen
import com.example.ui.screens.cleaning.SmartCheckInScreen
import com.example.ui.screens.login.LoginScreen
import com.example.ui.screens.profile.ProfileScreen
import com.example.ui.screens.security.SecurityGuestLogScreen
import com.example.ui.screens.security.SecurityHomeScreen
import com.example.ui.screens.security.SecurityPatrolScreen
import com.example.ui.screens.security.SecurityScheduleScreen
import com.example.ui.screens.security.SosIncidentScreen
import com.example.ui.theme.SipantauTheme
import com.example.ui.theme.ThemeMode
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
    val testTag: String
)

private val cleaningTabs = listOf(
    NavTabItem(Routes.HOME, "Beranda", Icons.Rounded.Home, Icons.Outlined.Home, "nav_cs_home"),
    NavTabItem(Routes.SCAN_QR, "Scan QR", Icons.Rounded.QrCodeScanner, Icons.Outlined.QrCodeScanner, "nav_cs_scan_qr"),
    NavTabItem(Routes.TASKS, "Tugas", Icons.AutoMirrored.Rounded.Assignment, Icons.AutoMirrored.Outlined.Assignment, "nav_cs_tasks"),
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

@Composable
fun SipantauApp(
    viewModel: AppViewModel = viewModel()
) {
    val themeMode by viewModel.themeMode.collectAsStateWithLifecycle()
    val currentUser by viewModel.currentUser.collectAsStateWithLifecycle()
    val feedbackMessage by viewModel.feedbackMessage.collectAsStateWithLifecycle()

    SipantauTheme(themeMode = themeMode) {
        val user = currentUser
        if (user == null) {
            LoginScreen(
                onLoginCleaning = viewModel::loginAsCleaning,
                onLoginSecurity = viewModel::loginAsSecurity,
                onLoginWithNip = viewModel::loginWithNip
            )
        } else {
            AuthenticatedShell(
                user = user,
                viewModel = viewModel,
                themeMode = themeMode,
                feedbackMessage = feedbackMessage
            )
        }
    }
}

@Composable
private fun AuthenticatedShell(
    user: UserProfile,
    viewModel: AppViewModel,
    themeMode: ThemeMode,
    feedbackMessage: String?
) {
    val navController = rememberNavController()
    val backStackEntry by navController.currentBackStackEntryAsState()
    val currentRoute = backStackEntry?.destination?.route ?: Routes.HOME
    val snackbarHostState = remember { SnackbarHostState() }
    val coroutineScope = rememberCoroutineScope()

    val cleaningAttendance by viewModel.cleaningAttendance.collectAsStateWithLifecycle()
    val cleaningTasks by viewModel.cleaningTasks.collectAsStateWithLifecycle()
    val securityPatrols by viewModel.securityPatrols.collectAsStateWithLifecycle()
    val executionLogs by viewModel.executionLogs.collectAsStateWithLifecycle()
    val guestLogs by viewModel.guestLogs.collectAsStateWithLifecycle()
    val incidentTickets by viewModel.incidentTickets.collectAsStateWithLifecycle()
    val gpsReading by viewModel.liveGpsReading.collectAsStateWithLifecycle()
    val gpsTestMode by viewModel.gpsTestMode.collectAsStateWithLifecycle()

    val tabs = if (user.division == Division.CLEANING) cleaningTabs else securityTabs
    val showBottomChrome = tabs.any { it.route == currentRoute }

    LaunchedEffect(feedbackMessage) {
        if (!feedbackMessage.isNullOrBlank()) {
            snackbarHostState.showSnackbar(feedbackMessage)
            viewModel.clearFeedback()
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
                    Box {
                        HorizontalDivider(
                            thickness = 1.dp,
                            color = MaterialTheme.colorScheme.outline
                        )
                        NavigationBar(
                            containerColor = MaterialTheme.colorScheme.surface,
                            tonalElevation = 0.dp,
                            windowInsets = WindowInsets.navigationBars
                        ) {
                            tabs.forEach { tab ->
                                val selected = currentRoute == tab.route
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
                                    attendance = cleaningAttendance,
                                    tasks = cleaningTasks,
                                    onOpenSmartCheckIn = { navController.navigate(Routes.SMART_CHECK_IN) },
                                    onNavigateToScanQr = { navigateToTab(Routes.SCAN_QR) },
                                    onNavigateToTasks = { navigateToTab(Routes.TASKS) },
                                    onNavigateToHistory = { navigateToTab(Routes.HISTORY) },
                                    onOpenTaskChecklist = { task ->
                                        navController.navigate(Routes.checklistRoute(task.id))
                                    }
                                )
                            } else {
                                SecurityHomeScreen(
                                    user = user,
                                    patrols = securityPatrols,
                                    onNavigateToPatrol = { navigateToTab(Routes.PATROL) },
                                    onNavigateToGuests = { navigateToTab(Routes.GUESTS) },
                                    onNavigateToSchedule = { navController.navigate(Routes.SCHEDULE) },
                                    onOpenSosReport = { navController.navigate(Routes.SOS_REPORT) }
                                )
                            }
                        }

                        composable(Routes.SMART_CHECK_IN) {
                            SmartCheckInScreen(
                                attendance = cleaningAttendance,
                                gpsReading = gpsReading,
                                gpsTestMode = gpsTestMode,
                                onChangeGpsMode = viewModel::refreshGpsReading,
                                onCaptureSelfie = viewModel::createWatermarkedSelfie,
                                onConfirmCheckIn = viewModel::completeSmartCheckIn,
                                onCheckOut = viewModel::checkOutCleaning,
                                onBack = { navController.popBackStack() }
                            )
                        }

                        composable(Routes.SCAN_QR) {
                            CleaningQrScanScreen(
                                tasks = cleaningTasks,
                                onSelectRoomQr = { task ->
                                    navController.navigate(Routes.checklistRoute(task.id))
                                }
                            )
                        }

                        composable(Routes.TASKS) {
                            CleaningTasksScreen(
                                tasks = cleaningTasks,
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
                            val task = cleaningTasks.firstOrNull { it.id == taskId }
                            if (task != null) {
                                CleaningChecklistScreen(
                                    task = task,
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
                                patrols = securityPatrols,
                                onCapturePatrolPhoto = { patrol, file, simulateOnly ->
                                    viewModel.createWatermarkedPhoto(
                                        badgeLabel = "PATROLI QR",
                                        locationTitle = patrol.title,
                                        tag = patrol.qrCode,
                                        sourceFile = file,
                                        simulateOnly = simulateOnly
                                    )
                                },
                                onCompletePatrol = viewModel::completePatrolPoint
                            )
                        }

                        composable(Routes.GUESTS) {
                            SecurityGuestLogScreen(
                                guests = guestLogs,
                                onCaptureIdPhoto = { visitorName, file, simulateOnly ->
                                    viewModel.createWatermarkedPhoto(
                                        badgeLabel = "FOTO KTP TAMU",
                                        locationTitle = visitorName,
                                        tag = "LOG-TAMU",
                                        sourceFile = file,
                                        simulateOnly = simulateOnly
                                    )
                                },
                                onAddGuest = viewModel::addGuestEntry,
                                onCheckOutGuest = viewModel::checkOutGuest
                            )
                        }

                        composable(Routes.SOS_REPORT) {
                            SosIncidentScreen(
                                tickets = incidentTickets,
                                onCaptureIncidentPhoto = { title, file, simulateOnly ->
                                    viewModel.createWatermarkedPhoto(
                                        badgeLabel = "BUKTI INSIDEN",
                                        locationTitle = title,
                                        tag = "SOS-SEC",
                                        sourceFile = file,
                                        simulateOnly = simulateOnly
                                    )
                                },
                                onSubmitIncident = viewModel::submitIncident,
                                onBack = { navController.popBackStack() }
                            )
                        }

                        composable(Routes.SCHEDULE) {
                            SecurityScheduleScreen(
                                user = user,
                                shifts = viewModel.securityShifts,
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
                                kpi = viewModel.currentKpi(),
                                themeMode = themeMode,
                                onToggleTheme = { mode ->
                                    viewModel.setThemeMode(mode)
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
                                onLogout = viewModel::logout
                            )
                        }
                    }
                }
            }
        }
    }
}
