package com.example.ui

import android.content.Context
import android.util.Log
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.example.data.AttendanceState
import com.example.data.CheckpointTask
import com.example.data.Division
import com.example.data.ExecutionLogItem
import com.example.data.GuestLogEntry
import com.example.data.IncidentPriority
import com.example.data.IncidentTicket
import com.example.data.KpiMetrics
import com.example.data.LiveGpsReading
import com.example.data.OfficeConfig
import com.example.data.ProofMode
import com.example.data.ShiftScheduleItem
import com.example.data.TaskFrequency
import com.example.data.TaskStatus
import com.example.data.UserProfile
import com.example.data.VerificationStatus
import com.example.data.firebase.AttendanceLogDoc
import com.example.data.firebase.CheckpointDoc
import com.example.data.firebase.ExecutionLogDoc
import com.example.data.firebase.FirestoreErrorHandler
import com.example.data.firebase.GuestLogDoc
import com.example.data.firebase.IncidentTicketDoc
import com.example.data.firebase.ShiftScheduleDoc
import com.example.data.firebase.SipantauFirestoreRepository
import com.example.data.firebase.UserProfileDoc
import com.example.utils.LocationHelper
import com.example.utils.PhotoWatermarkHelper
import com.google.firebase.firestore.FirebaseFirestoreException
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.catch
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.flatMapLatest
import kotlinx.coroutines.flow.flowOf
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.File

sealed interface ProfileSessionState {
    data object Loading : ProfileSessionState
    data object NeedsOnboarding : ProfileSessionState
    data class Ready(val profile: UserProfile) : ProfileSessionState
    data class Error(val message: String) : ProfileSessionState
}

private data class TaskDraftState(
    val checkedItemIds: Set<String> = emptySet(),
    val proofMode: ProofMode? = null,
    val beforePhotoPath: String? = null,
    val afterPhotoPath: String? = null
)

@OptIn(ExperimentalCoroutinesApi::class)
class SipantauSessionViewModel(
    private val repository: SipantauFirestoreRepository,
    private val appContext: Context,
    private val currentUserId: String,
    private val userEmail: String,
    val deviceId: String
) : ViewModel() {

    private companion object {
        const val TAG = "SipantauSessionVM"
        const val STOP_TIMEOUT_MILLIS = 5_000L
    }

    private val _feedbackMessage = MutableStateFlow<String?>(null)
    val feedbackMessage: StateFlow<String?> = _feedbackMessage.asStateFlow()

    private val _isSavingProfile = MutableStateFlow(false)
    val isSavingProfile: StateFlow<Boolean> = _isSavingProfile.asStateFlow()

    private val _profileFormError = MutableStateFlow<String?>(null)
    val profileFormError: StateFlow<String?> = _profileFormError.asStateFlow()

    private val _liveGpsReading = MutableStateFlow(LocationHelper.readCachedGpsStatus(appContext))
    val liveGpsReading: StateFlow<LiveGpsReading> = _liveGpsReading.asStateFlow()

    init {
        viewModelScope.launch {
            repository.observeOfficeGeofenceConfig()
                .catch { error ->
                    if (error is CancellationException) throw error
                    Log.w(TAG, "Error observing office geofence config", error)
                }
                .collect { cfg ->
                    if (cfg != null) {
                        OfficeConfig.updateFromRemote(
                            latitude = cfg.latitude,
                            longitude = cfg.longitude,
                            radiusMeters = cfg.geofenceRadiusMeters,
                            siteName = cfg.siteName
                        )
                        _liveGpsReading.value = LocationHelper.readCachedGpsStatus(appContext)
                    }
                }
        }
    }

    private val _drafts = MutableStateFlow<Map<String, TaskDraftState>>(emptyMap())

    private fun <T> Flow<T>.catchFirestore(
        label: String,
        onError: (String) -> T
    ): Flow<T> = this.catch { error ->
        val firestoreError = generateSequence(error) { it.cause }
            .filterIsInstance<FirebaseFirestoreException>()
            .firstOrNull()
        if (firestoreError == null && error is CancellationException) throw error
        val rootError = firestoreError ?: error
        Log.w(TAG, "Error observing $label", rootError)
        val message = FirestoreErrorHandler.friendlyMessage(rootError)
        _feedbackMessage.value = message
        emit(onError(message))
    }

    val profileState: StateFlow<ProfileSessionState> = repository.observeUserProfile(currentUserId)
        .map<UserProfileDoc?, ProfileSessionState> { doc ->
            if (doc == null) ProfileSessionState.NeedsOnboarding
            else ProfileSessionState.Ready(doc.toDomain())
        }
        .catch { error ->
            val firestoreError = generateSequence(error) { it.cause }
                .filterIsInstance<FirebaseFirestoreException>()
                .firstOrNull()
            if (firestoreError == null && error is CancellationException) throw error
            val rootError = firestoreError ?: error
            Log.w(TAG, "Error observing user profile", rootError)
            emit(ProfileSessionState.Error(FirestoreErrorHandler.friendlyMessage(rootError)))
        }
        .stateIn(
            scope = viewModelScope,
            started = SharingStarted.WhileSubscribed(STOP_TIMEOUT_MILLIS),
            initialValue = ProfileSessionState.Loading
        )

    private val activeDivisionFlow: Flow<Division?> = profileState.map { state ->
        (state as? ProfileSessionState.Ready)?.profile?.division
    }

    private val rawAttendanceLogs: StateFlow<List<AttendanceLogDoc>> =
        activeDivisionFlow.flatMapLatest { div ->
            if (div == null) flowOf(emptyList())
            else repository.observeAttendanceLogs(currentUserId)
                .catchFirestore("attendance_logs") { emptyList() }
        }.stateIn(
            scope = viewModelScope,
            started = SharingStarted.WhileSubscribed(STOP_TIMEOUT_MILLIS),
            initialValue = emptyList()
        )

    private val rawExecutionLogs: StateFlow<List<ExecutionLogDoc>> =
        activeDivisionFlow.flatMapLatest { div ->
            if (div == null) flowOf(emptyList())
            else repository.observeExecutionLogs(currentUserId)
                .catchFirestore("execution_logs") { emptyList() }
        }.stateIn(
            scope = viewModelScope,
            started = SharingStarted.WhileSubscribed(STOP_TIMEOUT_MILLIS),
            initialValue = emptyList()
        )

    private val rawCheckpoints: StateFlow<List<CheckpointDoc>> =
        activeDivisionFlow.flatMapLatest { div ->
            if (div == null) flowOf(emptyList())
            else repository.observeCheckpoints(div)
                .catchFirestore("checkpoints") { emptyList() }
        }.stateIn(
            scope = viewModelScope,
            started = SharingStarted.WhileSubscribed(STOP_TIMEOUT_MILLIS),
            initialValue = emptyList()
        )

    private val rawGuestLogs: StateFlow<List<GuestLogDoc>> =
        activeDivisionFlow.flatMapLatest { div ->
            if (div == Division.SECURITY) {
                repository.observeGuestLogs(currentUserId)
                    .catchFirestore("guest_logs") { emptyList() }
            } else {
                flowOf(emptyList())
            }
        }.stateIn(
            scope = viewModelScope,
            started = SharingStarted.WhileSubscribed(STOP_TIMEOUT_MILLIS),
            initialValue = emptyList()
        )

    private val rawIncidentTickets: StateFlow<List<IncidentTicketDoc>> =
        activeDivisionFlow.flatMapLatest { div ->
            if (div == Division.SECURITY) {
                repository.observeIncidentTickets(currentUserId)
                    .catchFirestore("incident_tickets") { emptyList() }
            } else {
                flowOf(emptyList())
            }
        }.stateIn(
            scope = viewModelScope,
            started = SharingStarted.WhileSubscribed(STOP_TIMEOUT_MILLIS),
            initialValue = emptyList()
        )

    private val rawShiftSchedules: StateFlow<List<ShiftScheduleDoc>> =
        activeDivisionFlow.flatMapLatest { div ->
            if (div == null) flowOf(emptyList())
            else repository.observeShiftSchedules(currentUserId)
                .catchFirestore("shift_schedules") { emptyList() }
        }.stateIn(
            scope = viewModelScope,
            started = SharingStarted.WhileSubscribed(STOP_TIMEOUT_MILLIS),
            initialValue = emptyList()
        )

    val attendanceState: StateFlow<AttendanceState> = rawAttendanceLogs.map { logs ->
        val todayKey = repository.todayDateKey()
        val latestToday = logs.firstOrNull { it.dateKey == todayKey }
        latestToday?.toDomain(repository.todayDateLabel())
            ?: AttendanceState(dateLabel = repository.todayDateLabel())
    }.stateIn(
        scope = viewModelScope,
        started = SharingStarted.WhileSubscribed(STOP_TIMEOUT_MILLIS),
        initialValue = AttendanceState(dateLabel = repository.todayDateLabel())
    )

    val checkpointTasks: StateFlow<List<CheckpointTask>> = combine(
        rawCheckpoints,
        rawExecutionLogs,
        _drafts
    ) { checkpoints, logs, drafts ->
        val todayKey = repository.todayDateKey()
        val latestTodayByCheckpoint = logs
            .filter { it.dateKey == todayKey }
            .groupBy { it.checkpointId }
            .mapValues { it.value.firstOrNull() }

        checkpoints.map { cp ->
            val draft = drafts[cp.id]
            cp.toDomain(
                completedTodayLog = latestTodayByCheckpoint[cp.id],
                draftCheckedIds = draft?.checkedItemIds.orEmpty(),
                draftProofMode = draft?.proofMode,
                draftBeforePath = draft?.beforePhotoPath,
                draftAfterPath = draft?.afterPhotoPath
            )
        }
    }.stateIn(
        scope = viewModelScope,
        started = SharingStarted.WhileSubscribed(STOP_TIMEOUT_MILLIS),
        initialValue = emptyList()
    )

    val executionLogs: StateFlow<List<ExecutionLogItem>> = rawExecutionLogs.map { logs ->
        logs.map { it.toDomain() }
    }.stateIn(
        scope = viewModelScope,
        started = SharingStarted.WhileSubscribed(STOP_TIMEOUT_MILLIS),
        initialValue = emptyList()
    )

    val guestLogs: StateFlow<List<GuestLogEntry>> = rawGuestLogs.map { logs ->
        logs.map { it.toDomain() }
    }.stateIn(
        scope = viewModelScope,
        started = SharingStarted.WhileSubscribed(STOP_TIMEOUT_MILLIS),
        initialValue = emptyList()
    )

    val incidentTickets: StateFlow<List<IncidentTicket>> = rawIncidentTickets.map { items ->
        items.map { it.toDomain() }
    }.stateIn(
        scope = viewModelScope,
        started = SharingStarted.WhileSubscribed(STOP_TIMEOUT_MILLIS),
        initialValue = emptyList()
    )

    val shiftSchedules: StateFlow<List<ShiftScheduleItem>> = rawShiftSchedules.map { items ->
        val todayLabel = repository.todayDateLabel()
        items.map { it.toDomain(todayLabel) }
    }.stateIn(
        scope = viewModelScope,
        started = SharingStarted.WhileSubscribed(STOP_TIMEOUT_MILLIS),
        initialValue = emptyList()
    )

    val kpiMetrics: StateFlow<KpiMetrics> = combine(
        attendanceState,
        checkpointTasks,
        executionLogs
    ) { attendance, tasks, logs ->
        val attendanceScore = if (attendance.isCheckedIn || attendance.checkOutTime != null) 100 else 0
        val complianceScore = if (tasks.isEmpty()) 0 else {
            ((tasks.count { it.status == TaskStatus.DONE }.toFloat() / tasks.size) * 100).toInt()
        }
        val approvedCount = logs.count { it.verificationStatus == VerificationStatus.APPROVED }
        val rejectedCount = logs.count { it.verificationStatus == VerificationStatus.REJECTED }
        val qualityScore = when {
            logs.isEmpty() -> 0
            approvedCount + rejectedCount == 0 -> 100
            else -> ((approvedCount.toFloat() / (approvedCount + rejectedCount)) * 100).toInt()
        }
        KpiMetrics(
            attendanceScore = attendanceScore,
            complianceScore = complianceScore,
            qualityScore = qualityScore,
            responseMinutes = if (logs.isEmpty()) 0 else 12
        )
    }.stateIn(
        scope = viewModelScope,
        started = SharingStarted.WhileSubscribed(STOP_TIMEOUT_MILLIS),
        initialValue = KpiMetrics(0, 0, 0, 0)
    )

    fun saveInitialProfile(
        nip: String,
        nama: String,
        division: Division,
        shiftCode: String,
        shiftTimeRange: String,
        zoneName: String,
        supervisorName: String
    ) {
        _profileFormError.value = null
        _isSavingProfile.value = true
        viewModelScope.launch {
            val result = repository.createUserProfile(
                userId = currentUserId,
                email = userEmail,
                nip = nip,
                nama = nama,
                division = division,
                shiftCode = shiftCode,
                shiftTimeRange = shiftTimeRange,
                zoneName = zoneName,
                supervisorName = supervisorName,
                deviceId = deviceId
            )
            _isSavingProfile.value = false
            result.onFailure { e ->
                _profileFormError.value = FirestoreErrorHandler.friendlyMessage(e)
            }
        }
    }

    suspend fun refreshLiveGps() {
        _liveGpsReading.value = LocationHelper.fetchLiveGpsStatus(appContext)
    }

    private fun currentProfileOrNull(): UserProfile? =
        (profileState.value as? ProfileSessionState.Ready)?.profile

    fun createCheckpoint(
        qrCode: String,
        title: String,
        area: String,
        division: Division,
        frequency: TaskFrequency,
        scheduleWindow: String,
        proofMode: ProofMode,
        routeOrder: Int,
        checklistItems: List<String>
    ) {
        viewModelScope.launch {
            val result = repository.createCheckpoint(
                userId = currentUserId,
                qrCode = qrCode,
                title = title,
                area = area,
                division = division,
                frequency = frequency,
                scheduleWindow = scheduleWindow,
                slaMinutes = 30,
                proofMode = proofMode,
                routeOrder = routeOrder,
                checklistItems = checklistItems
            )
            _feedbackMessage.value = result.fold(
                onSuccess = { "Titik QR $qrCode disimpan ke Firestore." },
                onFailure = { FirestoreErrorHandler.friendlyMessage(it) }
            )
        }
    }

    fun completeSmartCheckIn(selfiePhotoPath: String) {
        val profile = currentProfileOrNull() ?: return
        val gps = _liveGpsReading.value
        if (!gps.isPermissionGranted || !gps.hasFix || gps.isMockDetected || !gps.isInsideGeofence) {
            _feedbackMessage.value = "Check-in ditolak: lokasi GPS belum valid, palsu, atau di luar radius ${OfficeConfig.activeRadiusMeters.toInt()} m."
            return
        }
        viewModelScope.launch {
            val result = repository.checkInAttendance(
                userId = currentUserId,
                userName = profile.name,
                nip = profile.nip,
                division = profile.division,
                distanceMeters = gps.distanceMeters,
                latitude = gps.latitude,
                longitude = gps.longitude,
                selfiePhotoPath = selfiePhotoPath
            )
            _feedbackMessage.value = result.fold(
                onSuccess = { "Check-in tersimpan ke Firestore (${gps.distanceMeters} m)." },
                onFailure = { FirestoreErrorHandler.friendlyMessage(it) }
            )
        }
    }

    fun checkOutToday() {
        val docId = attendanceState.value.docId ?: return
        viewModelScope.launch {
            val result = repository.checkOutAttendance(currentUserId, docId)
            _feedbackMessage.value = result.fold(
                onSuccess = { "Check-out shift tercatat di Firestore." },
                onFailure = { FirestoreErrorHandler.friendlyMessage(it) }
            )
        }
    }

    fun toggleChecklistItem(taskId: String, itemId: String) {
        _drafts.update { map ->
            val cur = map[taskId] ?: TaskDraftState()
            val updated = if (itemId in cur.checkedItemIds) {
                cur.checkedItemIds - itemId
            } else {
                cur.checkedItemIds + itemId
            }
            map + (taskId to cur.copy(checkedItemIds = updated))
        }
    }

    fun setTaskProofMode(taskId: String, mode: ProofMode) {
        _drafts.update { map ->
            val cur = map[taskId] ?: TaskDraftState()
            map + (taskId to cur.copy(proofMode = mode))
        }
    }

    suspend fun watermarkRealPhoto(
        badgeLabel: String,
        locationTitle: String,
        tag: String,
        sourceFile: File
    ): String? {
        val gps = _liveGpsReading.value
        return withContext(Dispatchers.IO) {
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

    suspend fun watermarkSelfie(sourceFile: File): String? {
        val profile = currentProfileOrNull()
        return watermarkRealPhoto(
            badgeLabel = "SWAFOTO CHECK-IN",
            locationTitle = profile?.name ?: "Petugas",
            tag = profile?.nip ?: "BPS",
            sourceFile = sourceFile
        )
    }

    fun saveWatermarkedTaskPhoto(
        task: CheckpointTask,
        isBefore: Boolean,
        sourceFile: File
    ) {
        val badgeLabel = if (isBefore) "SEBELUM" else "SESUDAH"
        viewModelScope.launch {
            val savedPath = watermarkRealPhoto(
                badgeLabel = badgeLabel,
                locationTitle = task.title,
                tag = task.qrCode,
                sourceFile = sourceFile
            )
            if (savedPath == null) {
                _feedbackMessage.value = "Foto kamera gagal diproses. Silakan ambil ulang."
                return@launch
            }
            _drafts.update { map ->
                val cur = map[task.id] ?: TaskDraftState()
                val updated = if (isBefore) cur.copy(beforePhotoPath = savedPath) else cur.copy(afterPhotoPath = savedPath)
                map + (task.id to updated)
            }
            _feedbackMessage.value = "Foto $badgeLabel ber-watermark siap dikirim."
        }
    }

    fun completeCleaningTask(taskId: String, note: String) {
        val profile = currentProfileOrNull() ?: return
        val task = checkpointTasks.value.firstOrNull { it.id == taskId } ?: return
        val gps = _liveGpsReading.value
        val gpsText = if (gps.hasFix) {
            "${OfficeConfig.formatCoordinates(gps.latitude, gps.longitude)} (${gps.distanceMeters} m)"
        } else {
            "GPS belum terkunci"
        }
        viewModelScope.launch {
            val result = repository.submitExecutionLog(
                userId = currentUserId,
                userName = profile.name,
                nip = profile.nip,
                checkpointId = task.id,
                qrCode = task.qrCode,
                locationName = task.title,
                division = Division.CLEANING,
                summary = note.ifBlank { "Pembersihan selesai dan bukti foto tersimpan." },
                checklistDone = task.checklist.count { it.isChecked },
                checklistTotal = task.checklist.size,
                proofMode = task.proofMode,
                beforePhotoPath = task.beforePhotoPath,
                afterPhotoPath = task.afterPhotoPath,
                gpsLabel = gpsText
            )
            result.onSuccess {
                _drafts.update { it - taskId }
                _feedbackMessage.value = "Laporan ${task.title} berhasil dikirim ke Firestore."
            }.onFailure { e ->
                _feedbackMessage.value = FirestoreErrorHandler.friendlyMessage(e)
            }
        }
    }

    fun completePatrolPoint(
        patrol: CheckpointTask,
        conditionNote: String,
        photoPath: String?
    ) {
        val profile = currentProfileOrNull() ?: return
        val gps = _liveGpsReading.value
        val gpsText = if (gps.hasFix) {
            "${OfficeConfig.formatCoordinates(gps.latitude, gps.longitude)} (${gps.distanceMeters} m)"
        } else {
            "GPS belum terkunci"
        }
        viewModelScope.launch {
            val result = repository.submitExecutionLog(
                userId = currentUserId,
                userName = profile.name,
                nip = profile.nip,
                checkpointId = patrol.id,
                qrCode = patrol.qrCode,
                locationName = patrol.title,
                division = Division.SECURITY,
                summary = conditionNote,
                checklistDone = patrol.checklist.size,
                checklistTotal = patrol.checklist.size,
                proofMode = ProofMode.AFTER_ONLY,
                beforePhotoPath = null,
                afterPhotoPath = photoPath,
                gpsLabel = gpsText
            )
            _feedbackMessage.value = result.fold(
                onSuccess = { "Patroli ${patrol.title} tersimpan ke Firestore." },
                onFailure = { FirestoreErrorHandler.friendlyMessage(it) }
            )
        }
    }

    fun addGuestEntry(
        name: String,
        originAndPurpose: String,
        badgeNumber: String,
        idCardPhotoPath: String?
    ) {
        val profile = currentProfileOrNull() ?: return
        viewModelScope.launch {
            val result = repository.addGuestEntry(
                userId = currentUserId,
                officerName = profile.name,
                visitorName = name,
                originAndPurpose = originAndPurpose,
                badgeNumber = badgeNumber,
                idCardPhotoPath = idCardPhotoPath
            )
            _feedbackMessage.value = result.fold(
                onSuccess = { "Tamu $name tersimpan di Firestore." },
                onFailure = { FirestoreErrorHandler.friendlyMessage(it) }
            )
        }
    }

    fun checkOutGuest(guestId: String) {
        viewModelScope.launch {
            val result = repository.checkOutGuest(currentUserId, guestId)
            _feedbackMessage.value = result.fold(
                onSuccess = { "Waktu keluar tamu diperbarui di Firestore." },
                onFailure = { FirestoreErrorHandler.friendlyMessage(it) }
            )
        }
    }

    fun submitIncident(
        title: String,
        location: String,
        priority: IncidentPriority,
        description: String,
        photoPath: String?
    ) {
        val profile = currentProfileOrNull() ?: return
        val gps = _liveGpsReading.value
        val gpsText = if (gps.hasFix) {
            "${OfficeConfig.formatCoordinates(gps.latitude, gps.longitude)} (${gps.distanceMeters} m)"
        } else null
        viewModelScope.launch {
            val result = repository.submitIncident(
                userId = currentUserId,
                officerName = profile.name,
                title = title,
                location = location,
                priority = priority,
                description = description,
                photoPath = photoPath,
                gpsLabel = gpsText
            )
            _feedbackMessage.value = result.fold(
                onSuccess = {
                    if (priority == IncidentPriority.SOS) {
                        "Peringatan SOS darurat terkirim ke Firestore tera-benteng."
                    } else {
                        "Tiket insiden terkirim ke Firestore tera-benteng."
                    }
                },
                onFailure = { FirestoreErrorHandler.friendlyMessage(it) }
            )
        }
    }

    fun addShiftSchedule(dayLabel: String, dateLabel: String, timeRange: String, shiftName: String) {
        val profile = currentProfileOrNull() ?: return
        viewModelScope.launch {
            val result = repository.addShiftSchedule(
                userId = currentUserId,
                dayLabel = dayLabel,
                dateLabel = dateLabel,
                timeRange = timeRange,
                shiftName = shiftName,
                division = profile.division
            )
            _feedbackMessage.value = result.fold(
                onSuccess = { "Jadwal shift ditambahkan ke Firestore." },
                onFailure = { FirestoreErrorHandler.friendlyMessage(it) }
            )
        }
    }

    fun deleteShiftSchedule(scheduleId: String) {
        viewModelScope.launch {
            val result = repository.deleteShiftSchedule(currentUserId, scheduleId)
            result.onFailure {
                _feedbackMessage.value = FirestoreErrorHandler.friendlyMessage(it)
            }
        }
    }

    fun clearFeedback() {
        _feedbackMessage.value = null
    }
}
