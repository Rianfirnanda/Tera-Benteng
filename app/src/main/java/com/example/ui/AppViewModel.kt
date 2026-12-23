package com.example.ui

import android.content.Context
import android.util.Log
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.example.data.AttendanceState
import com.example.data.BroadcastNotification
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
import com.example.data.firebase.BroadcastNotificationDoc
import com.example.data.firebase.CheckpointDoc
import com.example.data.firebase.ExecutionLogDoc
import com.example.data.firebase.FirestoreErrorHandler
import com.example.data.firebase.GuestLogDoc
import com.example.data.firebase.IncidentTicketDoc
import com.example.data.firebase.ShiftScheduleDoc
import com.example.data.firebase.SipantauFirestoreRepository
import com.example.data.firebase.StorageUploadHelper
import com.example.data.firebase.UserProfileDoc
import com.example.utils.BroadcastNotificationHelper
import com.example.utils.CrashReportStore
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

    private val _uploadProgress = MutableStateFlow<Float?>(null)
    val uploadProgress: StateFlow<Float?> = _uploadProgress.asStateFlow()

    private val _uploadStatusText = MutableStateFlow<String?>(null)
    val uploadStatusText: StateFlow<String?> = _uploadStatusText.asStateFlow()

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

    private val _readBroadcastVersion = MutableStateFlow(0)

    private val rawBroadcasts: StateFlow<List<BroadcastNotificationDoc>> =
        activeDivisionFlow.flatMapLatest { div ->
            if (div == null) flowOf(emptyList())
            else repository.observeBroadcastNotifications()
                .catchFirestore("broadcast_notifications") { emptyList() }
        }.stateIn(
            scope = viewModelScope,
            started = SharingStarted.Eagerly,
            initialValue = emptyList()
        )

    val broadcastNotifications: StateFlow<List<BroadcastNotification>> = combine(
        rawBroadcasts,
        activeDivisionFlow
    ) { docs, div ->
        if (div == null) emptyList()
        else docs
            .mapNotNull { doc -> runCatching { doc.toDomain() }.getOrNull() }
            .filter { item -> runCatching { item.matchesDivision(div) }.getOrDefault(false) }
    }.catch { err ->
        if (err is CancellationException) throw err
        Log.e(TAG, "Gagal memetakan daftar broadcast", err)
        CrashReportStore.saveNonFatal(appContext, "AppViewModel.broadcastNotifications", err)
        emit(emptyList())
    }.stateIn(
        scope = viewModelScope,
        started = SharingStarted.Eagerly,
        initialValue = emptyList()
    )

    val unreadBroadcastCount: StateFlow<Int> = combine(
        broadcastNotifications,
        _readBroadcastVersion
    ) { items, _ ->
        val readIds = BroadcastNotificationHelper.getReadIds(appContext)
        items.count { it.id.isNotBlank() && it.id !in readIds }
    }.catch { err ->
        if (err is CancellationException) throw err
        Log.e(TAG, "Gagal menghitung broadcast belum dibaca", err)
        CrashReportStore.saveNonFatal(appContext, "AppViewModel.unreadBroadcastCount", err)
        emit(0)
    }.stateIn(
        scope = viewModelScope,
        started = SharingStarted.Eagerly,
        initialValue = 0
    )

    private val activeOrDoneLegacyKeys = java.util.Collections.synchronizedSet(mutableSetOf<String>())

    private suspend fun syncLegacyPhotoSlot(
        key: String,
        folder: StorageUploadHelper.Folder,
        dateKey: String?,
        rawLocalPath: String?,
        persistRemotePath: suspend (String) -> Result<Unit>
    ) {
        if (rawLocalPath.isNullOrBlank() || !StorageUploadHelper.isLocalFilePath(rawLocalPath)) return
        if (!activeOrDoneLegacyKeys.add(key)) return
        var keepKeyLocked = false
        try {
            val file = File(rawLocalPath.removePrefix("file://"))
            if (!file.exists() || file.length() <= 0L) {
                // File fisik tidak ada di perangkat ini; jangan ulangi terus dalam sesi ini.
                keepKeyLocked = true
                return
            }
            val uploadResult = StorageUploadHelper.uploadEvidencePhoto(
                folder = folder,
                userId = currentUserId,
                dateKey = dateKey,
                localPath = rawLocalPath
            )
            val remotePath = uploadResult.getOrElse { err ->
                Log.w(TAG, "Sinkronisasi foto lama gagal ($key): ${err.message}", err)
                return
            }
            persistRemotePath(remotePath).onSuccess {
                keepKeyLocked = true
            }.onFailure { err ->
                Log.w(TAG, "Gagal menyimpan path foto cloud ($key): ${err.message}", err)
            }
        } catch (e: CancellationException) {
            throw e
        } catch (t: Throwable) {
            Log.w(TAG, "Kesalahan saat sinkronisasi foto lama ($key)", t)
        } finally {
            if (!keepKeyLocked) {
                activeOrDoneLegacyKeys.remove(key)
            }
        }
    }

    init {
        viewModelScope.launch {
            broadcastNotifications.collect { list ->
                try {
                    val posted = withContext(Dispatchers.IO) {
                        BroadcastNotificationHelper.processIncoming(appContext, list)
                    }
                    _readBroadcastVersion.update { it + 1 }
                    if (posted.isNotEmpty()) {
                        _feedbackMessage.value = "Pengumuman baru: ${posted.first().title.take(80)}"
                    }
                } catch (e: CancellationException) {
                    throw e
                } catch (t: Throwable) {
                    Log.e(TAG, "Gagal memproses broadcast masuk", t)
                    CrashReportStore.saveNonFatal(appContext, "AppViewModel.collectBroadcasts", t)
                }
            }
        }
        // Sinkronisasi otomatis foto bukti lama yang masih berupa path lokal HP ke Firebase Storage
        viewModelScope.launch(Dispatchers.IO) {
            rawExecutionLogs.collect { logs ->
                logs.forEach { doc ->
                    if (doc.id.isBlank() || doc.userId != currentUserId) return@forEach
                    val dateKey = doc.dateKey.ifBlank { repository.todayDateKey() }
                    syncLegacyPhotoSlot(
                        key = "exec:${doc.id}:before",
                        folder = StorageUploadHelper.Folder.EXECUTIONS,
                        dateKey = dateKey,
                        rawLocalPath = doc.beforePhotoRef
                    ) { remotePath ->
                        repository.updateExecutionPhotoRefs(
                            userId = currentUserId,
                            execDocId = doc.id,
                            beforePhotoRef = remotePath
                        )
                    }
                    syncLegacyPhotoSlot(
                        key = "exec:${doc.id}:after",
                        folder = StorageUploadHelper.Folder.EXECUTIONS,
                        dateKey = dateKey,
                        rawLocalPath = doc.afterPhotoRef
                    ) { remotePath ->
                        repository.updateExecutionPhotoRefs(
                            userId = currentUserId,
                            execDocId = doc.id,
                            afterPhotoRef = remotePath
                        )
                    }
                }
            }
        }
        viewModelScope.launch(Dispatchers.IO) {
            rawAttendanceLogs.collect { logs ->
                logs.forEach { doc ->
                    if (doc.id.isBlank() || doc.userId != currentUserId) return@forEach
                    syncLegacyPhotoSlot(
                        key = "att:${doc.id}",
                        folder = StorageUploadHelper.Folder.ATTENDANCE,
                        dateKey = doc.dateKey.ifBlank { repository.todayDateKey() },
                        rawLocalPath = doc.selfieRef
                    ) { remotePath ->
                        repository.updateAttendanceSelfieRef(currentUserId, doc.id, remotePath)
                    }
                }
            }
        }
        viewModelScope.launch(Dispatchers.IO) {
            rawGuestLogs.collect { logs ->
                logs.forEach { doc ->
                    if (doc.id.isBlank() || doc.createdByUid != currentUserId) return@forEach
                    syncLegacyPhotoSlot(
                        key = "guest:${doc.id}",
                        folder = StorageUploadHelper.Folder.GUESTS,
                        dateKey = null,
                        rawLocalPath = doc.idCardPhotoRef
                    ) { remotePath ->
                        repository.updateGuestPhotoRef(currentUserId, doc.id, remotePath)
                    }
                }
            }
        }
        viewModelScope.launch(Dispatchers.IO) {
            rawIncidentTickets.collect { tickets ->
                tickets.forEach { doc ->
                    if (doc.id.isBlank() || doc.pelaporUid != currentUserId) return@forEach
                    syncLegacyPhotoSlot(
                        key = "inc:${doc.id}",
                        folder = StorageUploadHelper.Folder.INCIDENTS,
                        dateKey = null,
                        rawLocalPath = doc.photoRef
                    ) { remotePath ->
                        repository.updateIncidentPhotoRef(currentUserId, doc.id, remotePath)
                    }
                }
            }
        }
    }

    fun retryUndeliveredBroadcasts() {
        val list = broadcastNotifications.value
        viewModelScope.launch {
            try {
                val posted = withContext(Dispatchers.IO) {
                    BroadcastNotificationHelper.processIncoming(appContext, list)
                }
                _readBroadcastVersion.update { it + 1 }
                if (posted.isNotEmpty()) {
                    _feedbackMessage.value = "Pengumuman baru: ${posted.first().title.take(80)}"
                }
            } catch (e: CancellationException) {
                throw e
            } catch (t: Throwable) {
                Log.e(TAG, "Gagal mengirim ulang broadcast", t)
                CrashReportStore.saveNonFatal(appContext, "AppViewModel.retryUndeliveredBroadcasts", t)
            }
        }
    }

    fun markAllBroadcastsRead() {
        val ids = broadcastNotifications.value.map { it.id }
        viewModelScope.launch(Dispatchers.IO) {
            BroadcastNotificationHelper.markAllRead(appContext, ids)
            _readBroadcastVersion.update { it + 1 }
        }
    }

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

    fun bindCurrentDevice() {
        viewModelScope.launch {
            val result = repository.bindDeviceId(currentUserId, deviceId)
            result.onFailure { e ->
                Log.w(TAG, "Gagal mengikat deviceId ke profil", e)
                _feedbackMessage.value = FirestoreErrorHandler.friendlyMessage(e)
            }
        }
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
        checklistItems: List<String>,
        latitude: Double? = null,
        longitude: Double? = null,
        radiusMeters: Int? = null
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
                checklistItems = checklistItems,
                latitude = latitude,
                longitude = longitude,
                radiusMeters = radiusMeters
            )
            _feedbackMessage.value = result.fold(
                onSuccess = { "Titik QR $qrCode disimpan ke Firestore." },
                onFailure = { FirestoreErrorHandler.friendlyMessage(it) }
            )
        }
    }

    suspend fun completeSmartCheckIn(selfiePhotoPath: String): Result<Unit> {
        val profile = currentProfileOrNull()
            ?: return Result.failure(IllegalStateException("Profil petugas belum dimuat."))
        val gps = _liveGpsReading.value
        if (!gps.isPermissionGranted || !gps.hasFix || gps.isMockDetected || !gps.isInsideGeofence) {
            val msg = "Check-in ditolak: lokasi GPS belum valid, palsu, atau di luar radius ${OfficeConfig.activeRadiusMeters.toInt()} m."
            _feedbackMessage.value = msg
            return Result.failure(IllegalStateException(msg))
        }
        return try {
            _uploadStatusText.value = "Mengunggah swafoto check-in..."
            _uploadProgress.value = 0f
            val uploadResult = StorageUploadHelper.uploadEvidencePhoto(
                folder = StorageUploadHelper.Folder.ATTENDANCE,
                userId = currentUserId,
                dateKey = repository.todayDateKey(),
                localPath = selfiePhotoPath,
                onProgress = { _uploadProgress.value = it }
            )
            val remoteSelfieRef = uploadResult.getOrElse { err ->
                val msg = StorageUploadHelper.friendlyUploadError(err)
                _feedbackMessage.value = msg
                return Result.failure(IllegalStateException(msg, err))
            }
            _uploadStatusText.value = "Menyimpan absensi ke server..."
            val result = repository.checkInAttendance(
                userId = currentUserId,
                userName = profile.name,
                nip = profile.nip,
                division = profile.division,
                distanceMeters = gps.distanceMeters,
                latitude = gps.latitude,
                longitude = gps.longitude,
                selfiePhotoPath = remoteSelfieRef
            )
            result.onSuccess {
                _feedbackMessage.value = "Check-in & swafoto tersimpan (${gps.distanceMeters} m)."
            }.onFailure { err ->
                _feedbackMessage.value = FirestoreErrorHandler.friendlyMessage(err)
            }
            result
        } finally {
            _uploadStatusText.value = null
            _uploadProgress.value = null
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

    suspend fun completeCleaningTask(taskId: String, note: String): Result<Unit> {
        val profile = currentProfileOrNull()
            ?: return Result.failure(IllegalStateException("Profil petugas belum dimuat."))
        val task = checkpointTasks.value.firstOrNull { it.id == taskId }
            ?: return Result.failure(IllegalStateException("Data titik QR tidak ditemukan."))
        val gps = _liveGpsReading.value
        val gpsText = if (gps.hasFix) {
            "${OfficeConfig.formatCoordinates(gps.latitude, gps.longitude)} (${gps.distanceMeters} m)"
        } else {
            "GPS belum terkunci"
        }
        return try {
            val dateKey = repository.todayDateKey()
            var remoteBeforeRef: String? = null
            if (task.proofMode == ProofMode.BEFORE_AFTER && !task.beforePhotoPath.isNullOrBlank()) {
                _uploadStatusText.value = "Mengunggah foto Sebelum..."
                _uploadProgress.value = 0f
                val res = StorageUploadHelper.uploadEvidencePhoto(
                    folder = StorageUploadHelper.Folder.EXECUTIONS,
                    userId = currentUserId,
                    dateKey = dateKey,
                    localPath = task.beforePhotoPath,
                    onProgress = { _uploadProgress.value = it * 0.5f }
                )
                remoteBeforeRef = res.getOrElse { err ->
                    val msg = StorageUploadHelper.friendlyUploadError(err)
                    _feedbackMessage.value = msg
                    return Result.failure(IllegalStateException(msg, err))
                }
            } else if (!task.beforePhotoPath.isNullOrBlank()) {
                remoteBeforeRef = task.beforePhotoPath.takeIf { StorageUploadHelper.isRemoteReference(it) }
            }

            var remoteAfterRef: String? = null
            if (!task.afterPhotoPath.isNullOrBlank()) {
                _uploadStatusText.value = "Mengunggah foto Sesudah..."
                val offset = if (task.proofMode == ProofMode.BEFORE_AFTER) 0.5f else 0f
                val span = if (task.proofMode == ProofMode.BEFORE_AFTER) 0.5f else 1f
                val res = StorageUploadHelper.uploadEvidencePhoto(
                    folder = StorageUploadHelper.Folder.EXECUTIONS,
                    userId = currentUserId,
                    dateKey = dateKey,
                    localPath = task.afterPhotoPath,
                    onProgress = { _uploadProgress.value = offset + it * span }
                )
                remoteAfterRef = res.getOrElse { err ->
                    val msg = StorageUploadHelper.friendlyUploadError(err)
                    _feedbackMessage.value = msg
                    return Result.failure(IllegalStateException(msg, err))
                }
            }

            _uploadStatusText.value = "Mengirim laporan ke Dashboard Web..."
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
                beforePhotoPath = remoteBeforeRef,
                afterPhotoPath = remoteAfterRef,
                gpsLabel = gpsText
            )
            result.onSuccess {
                _drafts.update { it - taskId }
                _feedbackMessage.value = "Laporan & foto ${task.title} tersinkron ke Dashboard Web."
            }.onFailure { e ->
                _feedbackMessage.value = FirestoreErrorHandler.friendlyMessage(e)
            }
            result
        } finally {
            _uploadStatusText.value = null
            _uploadProgress.value = null
        }
    }

    suspend fun completePatrolPoint(
        patrol: CheckpointTask,
        conditionNote: String,
        photoPath: String?
    ): Result<Unit> {
        val profile = currentProfileOrNull()
            ?: return Result.failure(IllegalStateException("Profil petugas belum dimuat."))
        val gps = _liveGpsReading.value
        val gpsText = if (gps.hasFix) {
            "${OfficeConfig.formatCoordinates(gps.latitude, gps.longitude)} (${gps.distanceMeters} m)"
        } else {
            "GPS belum terkunci"
        }
        return try {
            var remotePhotoRef: String? = null
            if (!photoPath.isNullOrBlank()) {
                _uploadStatusText.value = "Mengunggah foto bukti patroli..."
                _uploadProgress.value = 0f
                val res = StorageUploadHelper.uploadEvidencePhoto(
                    folder = StorageUploadHelper.Folder.EXECUTIONS,
                    userId = currentUserId,
                    dateKey = repository.todayDateKey(),
                    localPath = photoPath,
                    onProgress = { _uploadProgress.value = it }
                )
                remotePhotoRef = res.getOrElse { err ->
                    val msg = StorageUploadHelper.friendlyUploadError(err)
                    _feedbackMessage.value = msg
                    return Result.failure(IllegalStateException(msg, err))
                }
            }
            _uploadStatusText.value = "Menyimpan hasil patroli..."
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
                afterPhotoPath = remotePhotoRef,
                gpsLabel = gpsText
            )
            result.onSuccess {
                _feedbackMessage.value = "Patroli ${patrol.title} tersinkron ke Dashboard Web."
            }.onFailure { err ->
                _feedbackMessage.value = FirestoreErrorHandler.friendlyMessage(err)
            }
            result
        } finally {
            _uploadStatusText.value = null
            _uploadProgress.value = null
        }
    }

    suspend fun addGuestEntry(
        name: String,
        originAndPurpose: String,
        badgeNumber: String,
        idCardPhotoPath: String?
    ): Result<Unit> {
        val profile = currentProfileOrNull()
            ?: return Result.failure(IllegalStateException("Profil petugas belum dimuat."))
        return try {
            var remoteKtpRef: String? = null
            if (!idCardPhotoPath.isNullOrBlank()) {
                _uploadStatusText.value = "Mengunggah foto KTP tamu..."
                _uploadProgress.value = 0f
                val res = StorageUploadHelper.uploadEvidencePhoto(
                    folder = StorageUploadHelper.Folder.GUESTS,
                    userId = currentUserId,
                    dateKey = null,
                    localPath = idCardPhotoPath,
                    onProgress = { _uploadProgress.value = it }
                )
                remoteKtpRef = res.getOrElse { err ->
                    val msg = StorageUploadHelper.friendlyUploadError(err)
                    _feedbackMessage.value = msg
                    return Result.failure(IllegalStateException(msg, err))
                }
            }
            _uploadStatusText.value = "Menyimpan logbook tamu..."
            val result = repository.addGuestEntry(
                userId = currentUserId,
                officerName = profile.name,
                visitorName = name,
                originAndPurpose = originAndPurpose,
                badgeNumber = badgeNumber,
                idCardPhotoPath = remoteKtpRef
            )
            result.onSuccess {
                _feedbackMessage.value = "Tamu $name tersimpan & tersinkron ke Dashboard Web."
            }.onFailure { err ->
                _feedbackMessage.value = FirestoreErrorHandler.friendlyMessage(err)
            }
            result
        } finally {
            _uploadStatusText.value = null
            _uploadProgress.value = null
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

    suspend fun submitIncident(
        title: String,
        location: String,
        priority: IncidentPriority,
        description: String,
        photoPath: String?
    ): Result<Unit> {
        val profile = currentProfileOrNull()
            ?: return Result.failure(IllegalStateException("Profil petugas belum dimuat."))
        val gps = _liveGpsReading.value
        val gpsText = if (gps.hasFix) {
            "${OfficeConfig.formatCoordinates(gps.latitude, gps.longitude)} (${gps.distanceMeters} m)"
        } else null
        return try {
            var remotePhotoRef: String? = null
            if (!photoPath.isNullOrBlank()) {
                _uploadStatusText.value = "Mengunggah foto bukti insiden..."
                _uploadProgress.value = 0f
                val res = StorageUploadHelper.uploadEvidencePhoto(
                    folder = StorageUploadHelper.Folder.INCIDENTS,
                    userId = currentUserId,
                    dateKey = null,
                    localPath = photoPath,
                    onProgress = { _uploadProgress.value = it }
                )
                remotePhotoRef = res.getOrElse { err ->
                    val msg = StorageUploadHelper.friendlyUploadError(err)
                    _feedbackMessage.value = msg
                    return Result.failure(IllegalStateException(msg, err))
                }
            }
            _uploadStatusText.value = "Mengirim tiket insiden..."
            val result = repository.submitIncident(
                userId = currentUserId,
                officerName = profile.name,
                title = title,
                location = location,
                priority = priority,
                description = description,
                photoPath = remotePhotoRef,
                gpsLabel = gpsText
            )
            result.onSuccess {
                _feedbackMessage.value = if (priority == IncidentPriority.SOS) {
                    "Peringatan SOS darurat terkirim ke Dashboard Web."
                } else {
                    "Tiket insiden terkirim ke Dashboard Web."
                }
            }.onFailure { err ->
                _feedbackMessage.value = FirestoreErrorHandler.friendlyMessage(err)
            }
            result
        } finally {
            _uploadStatusText.value = null
            _uploadProgress.value = null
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
