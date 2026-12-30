package com.example.data.firebase

import com.example.data.CheckpointTask
import com.example.data.LiveGpsReading
import com.example.data.OutboxItem
import kotlinx.coroutines.withContext
import kotlinx.coroutines.NonCancellable
import com.google.firebase.firestore.Source
import android.content.Context
import com.example.R
import com.example.data.Division
import com.example.data.IncidentPriority
import com.example.data.ProofMode
import com.example.data.TaskFrequency
import com.example.data.UserProfile
import com.example.data.WorkTime
import com.google.firebase.Firebase
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.auth.auth
import com.google.firebase.firestore.DocumentSnapshot
import com.google.firebase.firestore.FieldValue
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.Query
import com.google.firebase.firestore.snapshots
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.filter
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.tasks.await
import kotlinx.coroutines.withTimeoutOrNull

class SipantauFirestoreRepository(
    private val db: FirebaseFirestore,
    private val auth: FirebaseAuth = Firebase.auth
) {
    constructor(context: Context) : this(
        FirebaseFirestore.getInstance(
            context.applicationContext.getString(R.string.firestore_database_id)
        )
    )

    private fun requireUid(expectedUid: String): String {
        val current = auth.currentUser?.uid
            ?: error("Pengguna harus masuk dengan Google sebelum menulis data.")
        check(current == expectedUid) { "Sesi pengguna berubah. Silakan coba lagi." }
        return current
    }

    /** Menyambung ulang ke server, lalu memastikan jawabannya benar-benar datang dari sana, bukan dari simpanan HP. */
    suspend fun refresh(userId: String) {
        try {
            db.disableNetwork().await()
        } finally {
            withContext(NonCancellable) { db.enableNetwork().await() }
        }
        db.collection("users").document(userId).get(Source.SERVER).await()
    }

    fun todayDateKey(): String = WorkTime.dateKey()
    fun todayDateLabel(): String = WorkTime.dateLabel()
    fun currentTimeWib(): String = WorkTime.timeLabel()

    // -------------------------------------------------------------------------
    // Real-time snapshot observers (using ServerTimestampBehavior.ESTIMATE)
    // -------------------------------------------------------------------------

    fun observeOfficeGeofenceConfig(): Flow<OfficeGeofenceConfigDoc?> =
        db.collection("app_config").document("office_geofence")
            .snapshots()
            .map { snapshot ->
                if (snapshot.exists()) {
                    runCatching {
                        snapshot.toObject(
                            OfficeGeofenceConfigDoc::class.java,
                            DocumentSnapshot.ServerTimestampBehavior.ESTIMATE
                        )
                    }.getOrNull()
                } else {
                    null
                }
            }

    fun observeUserProfile(userId: String): Flow<UserProfileDoc?> =
        db.collection("users").document(userId)
            .snapshots()
            // Saat offline tanpa cache, "tidak ada" berarti belum tahu, bukan belum terdaftar.
            .filter { it.exists() || !it.metadata.isFromCache }
            .map { snapshot ->
                if (snapshot.exists()) {
                    runCatching {
                        snapshot.toObject(
                            UserProfileDoc::class.java,
                            DocumentSnapshot.ServerTimestampBehavior.ESTIMATE
                        )
                    }.getOrNull()
                } else {
                    null
                }
            }

    fun observeCheckpoints(division: Division): Flow<List<CheckpointDoc>> =
        db.collection("checkpoints")
            .whereEqualTo("division", division.name)
            .snapshots()
            .map { snap ->
                snap.documents.mapNotNull { doc ->
                    runCatching {
                        doc.toObject(
                            CheckpointDoc::class.java,
                            DocumentSnapshot.ServerTimestampBehavior.ESTIMATE
                        )
                    }.getOrNull()
                }.sortedBy { it.routeOrder }
            }

    fun observeTaskStatus(division: Division): Flow<List<TaskStatusDoc>> =
        db.collection("task_status").whereEqualTo("division", division.name).docs()

    fun observeAttendanceLogs(userId: String): Flow<List<AttendanceLogDoc>> =
        db.collection("attendance_logs")
            .whereEqualTo("userId", userId)
            .snapshots()
            .map { snap ->
                snap.documents.mapNotNull { doc ->
                    runCatching {
                        doc.toObject(
                            AttendanceLogDoc::class.java,
                            DocumentSnapshot.ServerTimestampBehavior.ESTIMATE
                        )
                    }.getOrNull()
                }.sortedByDescending { it.createdAt?.seconds ?: 0L }
            }

    fun observeExecutionLogs(userId: String): Flow<List<ExecutionLogDoc>> =
        db.collection("execution_logs")
            .whereEqualTo("userId", userId)
            .snapshots()
            .map { snap ->
                snap.documents.mapNotNull { doc ->
                    runCatching {
                        doc.toObject(
                            ExecutionLogDoc::class.java,
                            DocumentSnapshot.ServerTimestampBehavior.ESTIMATE
                        )
                    }.getOrNull()
                }.sortedByDescending { it.createdAt?.seconds ?: 0L }
            }

    /** Buku tamu dipakai bersama semua petugas Security. */
    fun observeGuestLogs(): Flow<List<GuestLogDoc>> =
        db.collection("guest_logs")
            .orderBy("createdAt", Query.Direction.DESCENDING)
            .limit(100)
            .snapshots()
            .map { snap ->
                snap.documents.mapNotNull { doc ->
                    runCatching {
                        doc.toObject(
                            GuestLogDoc::class.java,
                            DocumentSnapshot.ServerTimestampBehavior.ESTIMATE
                        )
                    }.getOrNull()
                }.sortedByDescending { it.createdAt?.seconds ?: 0L }
            }

    fun observeIncidentTickets(userId: String): Flow<List<IncidentTicketDoc>> =
        db.collection("incident_tickets")
            .whereEqualTo("pelaporUid", userId)
            .snapshots()
            .map { snap ->
                snap.documents.mapNotNull { doc ->
                    runCatching {
                        doc.toObject(
                            IncidentTicketDoc::class.java,
                            DocumentSnapshot.ServerTimestampBehavior.ESTIMATE
                        )
                    }.getOrNull()
                }.sortedByDescending { it.createdAt?.seconds ?: 0L }
            }

    fun observeShiftSchedules(userId: String): Flow<List<ShiftScheduleDoc>> =
        db.collection("shift_schedules")
            .whereEqualTo("userId", userId)
            .snapshots()
            .map { snap ->
                snap.documents.mapNotNull { doc ->
                    runCatching {
                        doc.toObject(
                            ShiftScheduleDoc::class.java,
                            DocumentSnapshot.ServerTimestampBehavior.ESTIMATE
                        )
                    }.getOrNull()
                }.sortedBy { it.createdAt?.seconds ?: 0L }
            }

    fun observeBroadcastNotifications(): Flow<List<BroadcastNotificationDoc>> =
        db.collection("broadcast_notifications")
            .snapshots()
            .map { snap ->
                snap.documents.mapNotNull { doc ->
                    runCatching {
                        doc.toObject(
                            BroadcastNotificationDoc::class.java,
                            DocumentSnapshot.ServerTimestampBehavior.ESTIMATE
                        )
                    }.getOrNull()
                }.sortedByDescending {
                    runCatching { it.createdAt?.seconds }.getOrNull() ?: Long.MAX_VALUE
                }
            }

    // -------------------------------------------------------------------------
    // Write mutations returning Result<Unit>
    // -------------------------------------------------------------------------

    suspend fun createUserProfile(
        userId: String,
        email: String,
        nip: String,
        nama: String,
        division: Division,
        shiftCode: String,
        shiftTimeRange: String,
        zoneName: String,
        supervisorName: String,
        deviceId: String
    ): Result<Unit> = runFirestoreWrite(OperationType.CREATE, "users/$userId") {
        requireUid(userId)
        val jabatan = if (division == Division.SECURITY) {
            "Petugas Security"
        } else {
            "Petugas Cleaning Service"
        }
        val payload = mapOf<String, Any>(
            "userId" to userId,
            "nip" to nip.trim(),
            "nama" to nama.trim(),
            "email" to email.trim(),
            "divisi" to division.name,
            "role" to "OFFICER",
            "jabatan" to jabatan,
            "siteId" to "bps-bengkulu-tengah",
            "siteName" to com.example.data.OfficeConfig.activeOfficeName,
            "shiftCode" to shiftCode.trim().ifBlank { "Pagi" },
            "shiftTimeRange" to shiftTimeRange.trim().ifBlank { "07.00 - 15.00 WIB" },
            "zoneName" to zoneName.trim().ifBlank { "Area Kantor" },
            "supervisorName" to supervisorName.trim().ifBlank { "Supervisor" },
            "deviceId" to deviceId.trim().ifBlank { "ANDROID" },
            "status" to "PENDING",
            "createdAt" to FieldValue.serverTimestamp(),
            "updatedAt" to FieldValue.serverTimestamp()
        )
        db.collection("users").document(userId).set(payload).await()
    }

    suspend fun bindDeviceId(
        userId: String,
        deviceId: String
    ): Result<Unit> = runFirestoreWrite(OperationType.UPDATE, "users/$userId") {
        requireUid(userId)
        val clean = deviceId.trim().ifBlank { "ANDROID" }
        db.collection("users").document(userId).update(
            mapOf(
                "deviceId" to clean,
                "updatedAt" to FieldValue.serverTimestamp()
            )
        ).await()
    }

    suspend fun createCheckpoint(
        userId: String,
        qrCode: String,
        title: String,
        area: String,
        division: Division,
        frequency: TaskFrequency,
        scheduleWindow: String,
        slaMinutes: Int,
        proofMode: ProofMode,
        routeOrder: Int,
        checklistItems: List<String>,
        latitude: Double? = null,
        longitude: Double? = null,
        radiusMeters: Int? = null
    ): Result<Unit> = runFirestoreWrite(OperationType.CREATE, "checkpoints") {
        requireUid(userId)
        val docRef = db.collection("checkpoints").document()
        val payload = mutableMapOf<String, Any>(
            "qrCode" to qrCode.trim().uppercase(),
            "title" to title.trim(),
            "area" to area.trim(),
            "division" to division.name,
            "frequency" to frequency.name,
            "scheduleWindow" to scheduleWindow.trim().ifBlank { "07.00 - 15.00 WIB" },
            "slaMinutes" to slaMinutes.coerceIn(5, 480).toLong(),
            "proofMode" to proofMode.name,
            "routeOrder" to routeOrder.coerceIn(0, 999).toLong(),
            "checklistItems" to checklistItems.map { it.trim() }.filter { it.isNotBlank() },
            "createdByUid" to userId,
            "createdAt" to FieldValue.serverTimestamp(),
            "updatedAt" to FieldValue.serverTimestamp()
        )
        if (latitude != null && longitude != null) {
            payload["latitude"] = latitude
            payload["longitude"] = longitude
            if (radiusMeters != null) {
                payload["radiusMeters"] = radiusMeters.coerceIn(5, 500).toLong()
            }
        }
        docRef.set(payload).await()
    }

    /** Satu absensi per orang per hari; aturan server mewajibkan pola ID ini. */
    fun checkInItem(user: UserProfile, deviceId: String, gps: LiveGpsReading, selfie: String): OutboxItem {
        val dateKey = todayDateKey()
        return OutboxItem(
            uid = user.userId, collection = "attendance_logs", docId = "${user.userId}_$dateKey", label = "Check-in",
            fields = mapOf(
                "userId" to user.userId, "userName" to user.name, "nip" to user.nip, "division" to user.division.name,
                "dateKey" to dateKey, "dateLabel" to todayDateLabel(), "checkInTimeLabel" to currentTimeWib(),
                "gpsDistanceMeters" to gps.distanceMeters.coerceIn(0, 50_000), "insideGeofence" to true, "mockDetected" to false,
                "latitude" to gps.latitude, "longitude" to gps.longitude, "deviceId" to deviceId, "status" to "CHECKED_IN"
            ),
            photos = mapOf("selfieRef" to selfie), folder = StorageUploadHelper.Folder.ATTENDANCE.name, dateKey = dateKey, capturedField = "capturedAt"
        )
    }


    fun checkOutItem(userId: String, attendanceId: String, gps: LiveGpsReading, selfie: String) = OutboxItem(
        uid = userId, collection = "attendance_logs", docId = attendanceId, label = "Check-out",
        fields = mapOf(
            "checkOutTimeLabel" to currentTimeWib(), "checkOutDistanceMeters" to gps.distanceMeters.coerceIn(0, 50_000),
            "checkOutLatitude" to gps.latitude, "checkOutLongitude" to gps.longitude, "status" to "CHECKED_OUT"
        ),
        photos = mapOf("checkOutSelfieRef" to selfie), folder = StorageUploadHelper.Folder.ATTENDANCE.name, dateKey = todayDateKey(),
        capturedField = "checkOutCapturedAt", completes = true
    )


    private fun newId(collection: String) = db.collection(collection).document().id

    fun taskItem(user: UserProfile, task: CheckpointTask, summary: String, gpsLabel: String?, startTimeLabel: String?): OutboxItem {
        val photos = listOfNotNull(
            task.beforePhotoPath?.takeIf { task.proofMode == ProofMode.BEFORE_AFTER }?.let { "beforePhotoRef" to it },
            task.afterPhotoPath?.let { "afterPhotoRef" to it }
        ).toMap()
        return OutboxItem(
            uid = user.userId, collection = "execution_logs", docId = newId("execution_logs"), label = "Laporan ${task.title}",
            fields = listOfNotNull(
                "userId" to user.userId, "userName" to user.name, "nip" to user.nip, "checkpointId" to task.id,
                "dateKey" to todayDateKey(), "dateLabel" to todayDateLabel(), "timeLabel" to currentTimeWib(),
                startTimeLabel?.let { "startTimeLabel" to it }, "qrCode" to task.qrCode, "locationName" to task.title, "division" to task.division.name,
                "summary" to summary.trim().take(500), "checklistDone" to task.checklist.count { it.isChecked }.coerceAtMost(50),
                "checklistTotal" to task.checklist.size.coerceAtMost(50), "verificationStatus" to "PENDING", "proofMode" to task.proofMode.name,
                gpsLabel?.let { "gpsLabel" to it.take(120) }
            ).toMap(),
            photos = photos, folder = StorageUploadHelper.Folder.EXECUTIONS.name, dateKey = todayDateKey(), capturedField = "capturedAt"
        )
    }


    fun guestItem(user: UserProfile, name: String, purpose: String, badge: String, phone: String, vehicle: String, idPhoto: String?) = OutboxItem(
        uid = user.userId, collection = "guest_logs", docId = newId("guest_logs"), label = "Tamu $name",
        fields = listOfNotNull(
            "createdByUid" to user.userId, "officerName" to user.name, "visitorName" to name.trim(), "originAndPurpose" to purpose.trim(),
            "badgeNumber" to badge.trim().uppercase(), "checkInTime" to currentTimeWib(), "status" to "INSIDE",
            phone.trim().take(30).ifBlank { null }?.let { "visitorPhone" to it }, vehicle.trim().take(40).ifBlank { null }?.let { "vehicle" to it }
        ).toMap(),
        photos = listOfNotNull(idPhoto?.let { "idCardPhotoRef" to it }).toMap(), folder = StorageUploadHelper.Folder.GUESTS.name
    )


    suspend fun checkOutGuest(
        userId: String,
        guestDocId: String,
        rejected: Boolean = false
    ): Result<Unit> = runFirestoreWrite(OperationType.UPDATE, "guest_logs/$guestDocId") {
        requireUid(userId)
        require(guestDocId.isNotBlank()) { "ID tamu tidak valid." }
        db.collection("guest_logs").document(guestDocId)
            .update(
                mapOf(
                    "checkOutTime" to currentTimeWib(),
                    "status" to if (rejected) "REJECTED" else "OUT",
                    "updatedAt" to FieldValue.serverTimestamp()
                )
            ).await()
    }

    fun incidentItem(user: UserProfile, title: String, location: String, priority: IncidentPriority, description: String, photos: List<String>, gpsLabel: String?) = OutboxItem(
        uid = user.userId, collection = "incident_tickets", docId = newId("incident_tickets"), label = "Laporan kejadian",
        fields = listOfNotNull(
            "pelaporUid" to user.userId, "pelaporNama" to user.name, "title" to title.trim(), "location" to location.trim(), "priority" to priority.name,
            "description" to description.trim().ifBlank { "Laporan insiden dari lapangan." }.take(1000),
            "reportedAt" to "${todayDateLabel()} • ${currentTimeWib()}", "resolved" to false, gpsLabel?.let { "gpsLabel" to it.take(120) }
        ).toMap(),
        photos = photos.take(2).mapIndexed { i, p -> (if (i == 0) "photoRef" else "photoRef2") to p }.toMap(), folder = StorageUploadHelper.Folder.INCIDENTS.name
    )

    /** Dicatat sekali sehari per jenis; kiriman berikutnya ditolak server dan tidak perlu diberitahukan. */
    fun reportSecurityEvent(user: UserProfile, kind: String, detail: String) {
        val dateKey = todayDateKey()
        db.collection("security_events").document("${user.userId}_${kind}_$dateKey").set(
            mapOf("userId" to user.userId, "userName" to user.name.take(100), "kind" to kind, "detail" to detail.take(200), "dateKey" to dateKey, "createdAt" to FieldValue.serverTimestamp())
        )
    }

    fun observeHandovers(): Flow<List<HandoverDoc>> =
        db.collection("handovers").orderBy("createdAt", Query.Direction.DESCENDING).limit(30).docs()

    suspend fun sendHandover(user: UserProfile, items: List<String>, note: String): Result<Unit> = runFirestoreWrite(OperationType.CREATE, "handovers") {
        db.collection("handovers").document().set(
            mapOf("fromUid" to user.userId, "fromName" to user.name.take(100), "items" to items.take(20), "note" to note.trim().take(500), "createdAt" to FieldValue.serverTimestamp())
        ).await()
    }

    suspend fun receiveHandover(user: UserProfile, id: String): Result<Unit> = runFirestoreWrite(OperationType.UPDATE, "handovers/$id") {
        db.collection("handovers").document(id).update(mapOf("toUid" to user.userId, "toName" to user.name.take(100), "receivedAt" to FieldValue.serverTimestamp())).await()
    }


    suspend fun updateExecutionPhotoRefs(
        userId: String,
        execDocId: String,
        beforePhotoRef: String? = null,
        afterPhotoRef: String? = null
    ): Result<Unit> = runFirestoreWrite(OperationType.UPDATE, "execution_logs/$execDocId") {
        requireUid(userId)
        require(execDocId.isNotBlank()) { "ID laporan tidak valid." }
        val updates = mutableMapOf<String, Any>(
            "updatedAt" to FieldValue.serverTimestamp()
        )
        if (!beforePhotoRef.isNullOrBlank()) updates["beforePhotoRef"] = beforePhotoRef.take(500)
        if (!afterPhotoRef.isNullOrBlank()) updates["afterPhotoRef"] = afterPhotoRef.take(500)
        if (updates.size > 1) {
            db.collection("execution_logs").document(execDocId).update(updates).await()
        }
    }

    suspend fun updateAttendanceSelfieRef(
        userId: String,
        attDocId: String,
        selfieRef: String
    ): Result<Unit> = runFirestoreWrite(OperationType.UPDATE, "attendance_logs/$attDocId") {
        requireUid(userId)
        require(attDocId.isNotBlank()) { "ID absensi tidak valid." }
        db.collection("attendance_logs").document(attDocId).update(
            mapOf(
                "selfieRef" to selfieRef.take(500),
                "updatedAt" to FieldValue.serverTimestamp()
            )
        ).await()
    }

    suspend fun updateGuestPhotoRef(
        userId: String,
        guestDocId: String,
        idCardPhotoRef: String
    ): Result<Unit> = runFirestoreWrite(OperationType.UPDATE, "guest_logs/$guestDocId") {
        requireUid(userId)
        require(guestDocId.isNotBlank()) { "ID tamu tidak valid." }
        db.collection("guest_logs").document(guestDocId).update(
            mapOf(
                "idCardPhotoRef" to idCardPhotoRef.take(500),
                "updatedAt" to FieldValue.serverTimestamp()
            )
        ).await()
    }

    suspend fun updateIncidentPhotoRef(
        userId: String,
        ticketDocId: String,
        photoRef: String
    ): Result<Unit> = runFirestoreWrite(OperationType.UPDATE, "incident_tickets/$ticketDocId") {
        requireUid(userId)
        require(ticketDocId.isNotBlank()) { "ID tiket insiden tidak valid." }
        db.collection("incident_tickets").document(ticketDocId).update(
            mapOf(
                "photoRef" to photoRef.take(500),
                "updatedAt" to FieldValue.serverTimestamp()
            )
        ).await()
    }

    // -------------------------------------------------------------------------
    // Pemantauan & tindakan pengawas
    // -------------------------------------------------------------------------

    private inline fun <reified T : Any> Query.docs(): Flow<List<T>> = snapshots().map { snap ->
        snap.documents.mapNotNull { doc ->
            runCatching { doc.toObject(T::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE) }.getOrNull()
        }
    }

    fun observeShiftsOn(dateKey: String): Flow<List<ShiftScheduleDoc>> =
        db.collection("shift_schedules").whereEqualTo("dateLabel", dateKey).docs()

    fun observePrivate(userId: String): Flow<UserPrivateDoc?> =
        db.collection("user_private").document(userId).snapshots().map { it.toObject(UserPrivateDoc::class.java) }

    suspend fun savePrivate(userId: String, nik: String, birth: String, phone: String, address: String): Result<Unit> =
        runFirestoreWrite(OperationType.UPDATE, "user_private/$userId") {
            requireUid(userId)
            db.collection("user_private").document(userId).set(
                mapOf(
                    "nik" to nik.trim(), "birth" to birth.trim().take(80), "phone" to phone.trim().take(30),
                    "address" to address.trim().take(300), "updatedAt" to FieldValue.serverTimestamp()
                ),
                com.google.firebase.firestore.SetOptions.merge()
            ).await()
        }

    fun observeRoles(): Flow<Map<String, RoleDoc>> = db.collection("roles").docs<RoleDoc>().map { list -> list.associateBy { it.id } }

    suspend fun saveProfilePhoto(userId: String, path: String): Result<Unit> =
        runFirestoreWrite(OperationType.UPDATE, "users/$userId") {
            requireUid(userId)
            db.collection("users").document(userId).update(mapOf("photoRef" to path, "updatedAt" to FieldValue.serverTimestamp())).await()
        }

    fun observeUsers(): Flow<List<UserProfileDoc>> = db.collection("users").docs()

    fun observeAllCheckpoints(): Flow<List<CheckpointDoc>> = db.collection("checkpoints").docs()

    fun observeAttendanceSince(dateKey: String): Flow<List<AttendanceLogDoc>> =
        db.collection("attendance_logs").whereGreaterThanOrEqualTo("dateKey", dateKey).docs()

    fun observeReportsSince(dateKey: String): Flow<List<ExecutionLogDoc>> =
        db.collection("execution_logs").whereGreaterThanOrEqualTo("dateKey", dateKey).docs()

    fun observePendingReports(): Flow<List<ExecutionLogDoc>> =
        db.collection("execution_logs").whereEqualTo("verificationStatus", "PENDING").docs()

    fun observeAllIncidents(): Flow<List<IncidentTicketDoc>> =
        db.collection("incident_tickets").orderBy("createdAt", Query.Direction.DESCENDING).limit(100).docs()

    suspend fun verifyReport(staffId: String, staffName: String, reportId: String, rejectionReason: String?): Result<Unit> =
        runFirestoreWrite(OperationType.UPDATE, "execution_logs/$reportId") {
            requireUid(staffId)
            db.collection("execution_logs").document(reportId).update(
                mapOf(
                    "verificationStatus" to if (rejectionReason == null) "APPROVED" else "REJECTED",
                    "verifiedBy" to staffId,
                    "verifiedByName" to staffName.trim().take(100),
                    "verifiedAt" to WorkTime.isoUtc(),
                    "rejectionReason" to (rejectionReason?.trim()?.take(300) ?: FieldValue.delete()),
                    "updatedAt" to FieldValue.serverTimestamp()
                )
            ).await()
        }

    /** Mengirim SOS. [Pair.second] false berarti belum sampai ke server; Firestore mengirimnya sendiri saat ada sinyal. */
    suspend fun sendSos(userId: String, name: String, location: String, gpsLabel: String?): Pair<String, Boolean> {
        requireUid(userId)
        val ref = db.collection("incident_tickets").document()
        val task = ref.set(
            mapOf<String, Any?>(
                "pelaporUid" to userId, "pelaporNama" to name, "title" to "Tombol SOS ditekan", "location" to location.take(120),
                "priority" to IncidentPriority.SOS.name, "description" to "Petugas membutuhkan bantuan segera.",
                "reportedAt" to "${todayDateLabel()} • ${currentTimeWib()}", "resolved" to false, "gpsLabel" to gpsLabel?.take(120),
                "createdAt" to FieldValue.serverTimestamp(), "updatedAt" to FieldValue.serverTimestamp()
            ).filterValues { it != null }
        )
        return ref.id to (withTimeoutOrNull(8_000L) { task.await(); true } ?: false)
    }

    suspend fun handleIncident(ticketId: String, name: String): Result<Unit> = try {
        val task = db.collection("incident_tickets").document(ticketId)
            .update(mapOf("picName" to name.take(140), "assignedAt" to FieldValue.serverTimestamp(), "updatedAt" to FieldValue.serverTimestamp()))
        if (withTimeoutOrNull(10_000L) { task.await(); true } == true) Result.success(Unit) else Result.failure(IllegalStateException("Belum tersambung. Periksa internet."))
    } catch (e: CancellationException) {
        throw e
    } catch (e: Exception) {
        Result.failure(e)
    }

    suspend fun resolveIncident(ticketId: String): Result<Unit> =
        runFirestoreWrite(OperationType.UPDATE, "incident_tickets/$ticketId") {
            db.collection("incident_tickets").document(ticketId)
                .update(mapOf("resolved" to true, "resolvedAt" to FieldValue.serverTimestamp(), "updatedAt" to FieldValue.serverTimestamp())).await()
        }

    suspend fun sendAnnouncement(
        sender: UserProfile,
        title: String,
        body: String,
        division: Division?,
        urgent: Boolean
    ): Result<Unit> = runFirestoreWrite(OperationType.CREATE, "broadcast_notifications") {
        requireUid(sender.userId)
        db.collection("broadcast_notifications").document().set(
            mapOf(
                "title" to title.trim().take(100),
                "body" to body.trim().take(500),
                "targetDivision" to (division?.name ?: "ALL"),
                "priority" to if (urgent) "URGENT" else "NORMAL",
                "senderUid" to sender.userId,
                "senderName" to sender.name.take(100),
                "senderRole" to sender.role,
                "createdAt" to FieldValue.serverTimestamp()
            )
        ).await()
    }

    /** Untuk pengelola petugas: setujui, nonaktifkan, atau lepas ikatan HP. */
    suspend fun updateAccount(userId: String, status: String? = null, resetDevice: Boolean = false): Result<Unit> =
        runFirestoreWrite(OperationType.UPDATE, "users/$userId") {
            val updates = mutableMapOf<String, Any>("updatedAt" to FieldValue.serverTimestamp())
            if (status != null) updates["status"] = status
            if (resetDevice) updates["deviceId"] = ""
            db.collection("users").document(userId).update(updates).await()
        }

    suspend fun saveDeviceToken(userId: String, installId: String, token: String): Result<Unit> =
        runFirestoreWrite(OperationType.WRITE, "device_tokens") {
            requireUid(userId)
            db.collection("device_tokens").document(installId).set(
                mapOf("uid" to userId, "token" to token, "updatedAt" to FieldValue.serverTimestamp())
            ).await()
        }

    suspend fun removeDeviceToken(installId: String): Result<Unit> =
        runFirestoreWrite(OperationType.DELETE, "device_tokens") {
            db.collection("device_tokens").document(installId).delete().await()
        }

    private suspend fun runFirestoreWrite(
        operationType: OperationType,
        path: String,
        block: suspend () -> Unit
    ): Result<Unit> = try {
        // Tanpa sinyal, Firestore menyimpan data di HP dan mengirimnya sendiri nanti,
        // jadi jangan biarkan pengguna menunggu balasan server tanpa akhir.
        withTimeoutOrNull(WRITE_WAIT_MILLIS) { block() }
        Result.success(Unit)
    } catch (e: CancellationException) {
        throw e
    } catch (e: Exception) {
        FirestoreErrorHandler.handleFirestoreError(e, operationType, path)
        Result.failure(e)
    }

    private companion object {
        const val WRITE_WAIT_MILLIS = 15_000L
    }
}
