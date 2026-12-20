package com.example.ui

import android.annotation.SuppressLint
import android.app.Application
import android.provider.Settings
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.example.data.AttendanceState
import com.example.data.CheckpointTask
import com.example.data.Division
import com.example.data.ExecutionLogItem
import com.example.data.GpsTestMode
import com.example.data.GuestLogEntry
import com.example.data.IncidentPriority
import com.example.data.IncidentTicket
import com.example.data.KpiMetrics
import com.example.data.LiveGpsReading
import com.example.data.OfficeConfig
import com.example.data.ProofMode
import com.example.data.ShiftScheduleItem
import com.example.data.SimulationRepository
import com.example.data.ThemePreferences
import com.example.data.UserProfile
import com.example.data.local.CleaningLocalRepository
import com.example.data.local.SecurityLocalRepository
import com.example.data.local.SipantauDatabase
import com.example.ui.theme.ThemeMode
import com.example.utils.LocationHelper
import com.example.utils.PhotoWatermarkHelper
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.File

class AppViewModel(application: Application) : AndroidViewModel(application) {

    private val appContext = application.applicationContext
    private val themePreferences = ThemePreferences(appContext)
    private val database = SipantauDatabase.getInstance(appContext)
    private val cleaningLocalRepository = CleaningLocalRepository(database.sipantauDao())
    private val securityLocalRepository = SecurityLocalRepository(database.sipantauDao())
    private val simulationRepository = SimulationRepository()

    /** Theme mode persisted in Preferences DataStore. Defaults strictly to LIGHT. */
    val themeMode: StateFlow<ThemeMode> = themePreferences.themeModeFlow
        .stateIn(
            scope = viewModelScope,
            started = SharingStarted.WhileSubscribed(5_000),
            initialValue = ThemeMode.LIGHT
        )

    private val _currentUser = MutableStateFlow<UserProfile?>(null)
    val currentUser: StateFlow<UserProfile?> = _currentUser.asStateFlow()

    val cleaningAttendance: StateFlow<AttendanceState> = cleaningLocalRepository.cleaningAttendanceFlow
        .stateIn(
            scope = viewModelScope,
            started = SharingStarted.WhileSubscribed(5_000),
            initialValue = AttendanceState(
                isCheckedIn = true,
                checkInTime = "07.03 WIB",
                gpsDistanceMeters = 12,
                isInsideGeofence = true,
                isMockLocationClean = true,
                dateLabel = "Hari ini"
            )
        )

    val cleaningTasks: StateFlow<List<CheckpointTask>> = cleaningLocalRepository.cleaningTasksFlow
        .stateIn(
            scope = viewModelScope,
            started = SharingStarted.WhileSubscribed(5_000),
            initialValue = emptyList()
        )

    val executionLogs: StateFlow<List<ExecutionLogItem>> = cleaningLocalRepository.executionLogsFlow
        .stateIn(
            scope = viewModelScope,
            started = SharingStarted.WhileSubscribed(5_000),
            initialValue = emptyList()
        )

    val securityAttendance: StateFlow<AttendanceState> = securityLocalRepository.securityAttendanceFlow
        .stateIn(
            scope = viewModelScope,
            started = SharingStarted.WhileSubscribed(5_000),
            initialValue = AttendanceState(
                isCheckedIn = true,
                checkInTime = "06.51 WIB",
                gpsDistanceMeters = 8,
                isInsideGeofence = true,
                isMockLocationClean = true,
                dateLabel = "Hari ini"
            )
        )

    val securityPatrols: StateFlow<List<CheckpointTask>> = securityLocalRepository.securityPatrolsFlow
        .stateIn(
            scope = viewModelScope,
            started = SharingStarted.WhileSubscribed(5_000),
            initialValue = emptyList()
        )

    val guestLogs: StateFlow<List<GuestLogEntry>> = securityLocalRepository.guestLogsFlow
        .stateIn(
            scope = viewModelScope,
            started = SharingStarted.WhileSubscribed(5_000),
            initialValue = emptyList()
        )

    val incidentTickets: StateFlow<List<IncidentTicket>> = securityLocalRepository.incidentTicketsFlow
        .stateIn(
            scope = viewModelScope,
            started = SharingStarted.WhileSubscribed(5_000),
            initialValue = emptyList()
        )

    val securityShifts: List<ShiftScheduleItem> = securityLocalRepository.shiftSchedules

    private val _gpsTestMode = MutableStateFlow(GpsTestMode.SIM_INSIDE)
    val gpsTestMode: StateFlow<GpsTestMode> = _gpsTestMode.asStateFlow()

    private val _liveGpsReading = MutableStateFlow(
        LocationHelper.readGpsStatus(appContext, GpsTestMode.SIM_INSIDE)
    )
    val liveGpsReading: StateFlow<LiveGpsReading> = _liveGpsReading.asStateFlow()

    val deviceId: String = resolveAndroidId(application)

    private val _feedbackMessage = MutableStateFlow<String?>(null)
    val feedbackMessage: StateFlow<String?> = _feedbackMessage.asStateFlow()

    init {
        viewModelScope.launch(Dispatchers.IO) {
            cleaningLocalRepository.ensureSeedData()
            securityLocalRepository.ensureSeedData()
        }
    }

    @SuppressLint("HardwareIds")
    private fun resolveAndroidId(app: Application): String {
        val raw = Settings.Secure.getString(app.contentResolver, Settings.Secure.ANDROID_ID)
        return if (!raw.isNullOrBlank()) raw.uppercase() else "SIM-DEV-BPS-001"
    }

    fun refreshGpsReading(mode: GpsTestMode = _gpsTestMode.value) {
        _gpsTestMode.value = mode
        _liveGpsReading.value = LocationHelper.readGpsStatus(appContext, mode)
    }

    fun setThemeMode(mode: ThemeMode) {
        viewModelScope.launch {
            themePreferences.setThemeMode(mode)
        }
    }

    fun loginAsCleaning() {
        _currentUser.value = simulationRepository.cleaningUser
    }

    fun loginAsSecurity() {
        _currentUser.value = simulationRepository.securityUser
    }

    fun loginWithNip(nip: String): Boolean {
        val resolved = simulationRepository.resolveUserByNip(nip) ?: return false
        _currentUser.value = resolved
        return true
    }

    fun logout() {
        _currentUser.value = null
    }

    fun currentKpi(): KpiMetrics {
        return when (_currentUser.value?.division) {
            Division.SECURITY -> simulationRepository.securityKpi
            else -> simulationRepository.cleaningKpi
        }
    }

    fun completeSmartCheckIn(selfiePhotoPath: String) {
        val gps = _liveGpsReading.value
        if (gps.isMockDetected || !gps.isInsideGeofence) {
            _feedbackMessage.value = "Check-in ditolak: lokasi tidak valid atau di luar radius 50 m."
            return
        }
        viewModelScope.launch(Dispatchers.IO) {
            cleaningLocalRepository.saveCheckIn(
                distanceMeters = gps.distanceMeters,
                latitude = gps.latitude,
                longitude = gps.longitude,
                selfiePhotoPath = selfiePhotoPath
            )
            _feedbackMessage.value = "Check-in berhasil dalam radius ${gps.distanceMeters} m."
        }
    }

    fun checkOutCleaning() {
        viewModelScope.launch(Dispatchers.IO) {
            cleaningLocalRepository.saveCheckOut()
            _feedbackMessage.value = "Check-out shift berhasil dicatat."
        }
    }

    fun toggleSecurityAttendance() {
        val currentChecked = securityAttendance.value.isCheckedIn
        viewModelScope.launch(Dispatchers.IO) {
            securityLocalRepository.toggleSecurityCheckIn(currentChecked)
            _feedbackMessage.value = if (!currentChecked) {
                "Check-in pos jaga dicatat dalam radius 8 m."
            } else {
                "Check-out shift Security dicatat."
            }
        }
    }

    fun toggleChecklistItem(taskId: String, itemId: String) {
        viewModelScope.launch(Dispatchers.IO) {
            cleaningLocalRepository.toggleChecklistItem(taskId, itemId)
        }
    }

    fun setTaskProofMode(taskId: String, mode: ProofMode) {
        viewModelScope.launch(Dispatchers.IO) {
            cleaningLocalRepository.setProofMode(taskId, mode)
        }
    }

    fun saveWatermarkedTaskPhoto(
        task: CheckpointTask,
        isBefore: Boolean,
        sourceFile: File?,
        simulateOnly: Boolean
    ) {
        val gps = _liveGpsReading.value
        val badgeLabel = if (isBefore) "SEBELUM" else "SESUDAH"
        viewModelScope.launch {
            val savedPath = withContext(Dispatchers.IO) {
                if (simulateOnly || sourceFile == null) {
                    PhotoWatermarkHelper.createSimulatedWatermarkedPhoto(
                        context = appContext,
                        badgeLabel = badgeLabel,
                        locationTitle = task.title,
                        qrOrTag = task.qrCode,
                        latitude = gps.latitude,
                        longitude = gps.longitude,
                        distanceMeters = gps.distanceMeters
                    )
                } else {
                    PhotoWatermarkHelper.applyPermanentWatermarkAndSave(
                        context = appContext,
                        sourceFile = sourceFile,
                        badgeLabel = badgeLabel,
                        locationTitle = task.title,
                        qrOrTag = task.qrCode,
                        latitude = gps.latitude,
                        longitude = gps.longitude,
                        distanceMeters = gps.distanceMeters
                    )
                }
            }
            withContext(Dispatchers.IO) {
                cleaningLocalRepository.saveTaskPhoto(task.id, isBefore, savedPath)
            }
            _feedbackMessage.value = "Foto $badgeLabel ber-watermark berhasil disimpan."
        }
    }

    suspend fun createWatermarkedPhoto(
        badgeLabel: String,
        locationTitle: String,
        tag: String,
        sourceFile: File?,
        simulateOnly: Boolean
    ): String {
        val gps = _liveGpsReading.value
        return withContext(Dispatchers.IO) {
            if (simulateOnly || sourceFile == null) {
                PhotoWatermarkHelper.createSimulatedWatermarkedPhoto(
                    context = appContext,
                    badgeLabel = badgeLabel,
                    locationTitle = locationTitle,
                    qrOrTag = tag,
                    latitude = gps.latitude,
                    longitude = gps.longitude,
                    distanceMeters = gps.distanceMeters
                )
            } else {
                PhotoWatermarkHelper.applyPermanentWatermarkAndSave(
                    context = appContext,
                    sourceFile = sourceFile,
                    badgeLabel = badgeLabel,
                    locationTitle = locationTitle,
                    qrOrTag = tag,
                    latitude = gps.latitude,
                    longitude = gps.longitude,
                    distanceMeters = gps.distanceMeters
                )
            }
        }
    }

    suspend fun createWatermarkedSelfie(sourceFile: File?, simulateOnly: Boolean): String {
        return createWatermarkedPhoto(
            badgeLabel = "SWAFOTO CHECK-IN",
            locationTitle = simulationRepository.cleaningUser.name,
            tag = simulationRepository.cleaningUser.nip,
            sourceFile = sourceFile,
            simulateOnly = simulateOnly
        )
    }

    fun completeCleaningTask(taskId: String, note: String) {
        val gps = _liveGpsReading.value
        val gpsText = "${OfficeConfig.formatCoordinates(gps.latitude, gps.longitude)} (${gps.distanceMeters} m)"
        viewModelScope.launch(Dispatchers.IO) {
            cleaningLocalRepository.completeCleaningTask(taskId, note, gpsText)
            _feedbackMessage.value = "Laporan & bukti foto berhasil disimpan ke Room untuk audit supervisor."
        }
    }

    fun completePatrolPoint(
        patrol: CheckpointTask,
        conditionNote: String,
        photoPath: String?
    ) {
        val gps = _liveGpsReading.value
        val gpsText = "${OfficeConfig.formatCoordinates(gps.latitude, gps.longitude)} (${gps.distanceMeters} m)"
        viewModelScope.launch(Dispatchers.IO) {
            securityLocalRepository.completePatrolPoint(
                patrolId = patrol.id,
                conditionNote = conditionNote,
                photoPath = photoPath,
                gpsLabel = gpsText
            )
            _feedbackMessage.value = "Patroli ${patrol.title} (${patrol.qrCode}) tersimpan ke Room."
        }
    }

    fun addGuestEntry(
        name: String,
        originAndPurpose: String,
        badgeNumber: String,
        idCardPhotoPath: String?
    ) {
        viewModelScope.launch(Dispatchers.IO) {
            securityLocalRepository.addGuestEntry(name, originAndPurpose, badgeNumber, idCardPhotoPath)
            _feedbackMessage.value = "Tamu $name tercatat di logbook."
        }
    }

    fun checkOutGuest(guestId: String) {
        viewModelScope.launch(Dispatchers.IO) {
            securityLocalRepository.checkOutGuest(guestId)
            _feedbackMessage.value = "Waktu keluar tamu telah dicatat."
        }
    }

    fun submitIncident(
        title: String,
        location: String,
        priority: IncidentPriority,
        description: String,
        photoPath: String?
    ) {
        viewModelScope.launch(Dispatchers.IO) {
            securityLocalRepository.submitIncident(title, location, priority, description, photoPath)
            _feedbackMessage.value = if (priority == IncidentPriority.SOS) {
                "Peringatan SOS darurat tersimpan ke tiket insiden (simulasi)."
            } else {
                "Tiket insiden berhasil dikirim ke supervisor."
            }
        }
    }

    fun clearFeedback() {
        _feedbackMessage.value = null
    }
}
