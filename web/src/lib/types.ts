/**
 * Tipe dokumen Firestore — diturunkan dari /firebase-blueprint.json (sumber kebenaran).
 * JANGAN rename field / ubah tipe. Field baru harus dikoordinasikan dengan sisi Android.
 */
import type { Timestamp } from "firebase/firestore";
import type { Permission } from "./access";

export type Division = "CLEANING" | "SECURITY";

/** OFFICER, SUPERVISOR, MANAGER (Admin), atau ID peran buatan di /roles. */
export type UserRole = string;

/** PENDING = baru mendaftar, menunggu persetujuan Admin. */
export type UserStatus = "PENDING" | "ACTIVE" | "INACTIVE";
export type Frequency = "HOURLY" | "DAILY" | "WEEKLY" | "PATROL_2H";
export type ProofMode = "AFTER_ONLY" | "BEFORE_AFTER";
export type AttendanceStatus = "CHECKED_IN" | "CHECKED_OUT";
export type VerificationStatus = "PENDING" | "APPROVED" | "REJECTED";
export type GuestStatus = "INSIDE" | "OUT" | "REJECTED";
export type IncidentPriority = "LOW" | "HIGH" | "SOS";

/** /users/{userId} */
export interface UserProfileDoc {
  userId: string;
  nip: string;
  nama: string;
  email: string;
  divisi: Division;
  role: UserRole;
  jabatan: string;
  siteId: string;
  siteName: string;
  shiftCode: string;
  shiftTimeRange: string;
  zoneName: string;
  supervisorName: string;
  deviceId: string;
  status: UserStatus;
  /** Path Storage profiles/{uid}/..., kosong bila belum ada. */
  photoRef?: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

/** /checkpoints/{cpId} */
export interface CheckpointDoc {
  qrCode: string;
  title: string;
  area: string;
  division: Division;
  frequency: Frequency;
  scheduleWindow: string;
  slaMinutes: number;
  proofMode: ProofMode;
  routeOrder: number;
  checklistItems: string[];
  latitude?: number;
  longitude?: number;
  radiusMeters?: number;
  /** Kosong berarti semua petugas unit ini. */
  assignees?: string[];
  /** ONCE: cukup satu orang. EACH: setiap petugas mengerjakan sendiri. */
  claimMode?: "ONCE" | "EACH";
  createdByUid: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

/** /shift_schedules/{schedId} */
export interface ShiftScheduleDoc {
  userId: string;
  dayLabel: string;
  dateLabel: string;
  timeRange: string;
  shiftName: string;
  division: Division;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

/** /attendance_logs/{attId} */
export interface AttendanceLogDoc {
  userId: string;
  userName: string;
  nip: string;
  division: Division;
  dateKey: string; // YYYY-MM-DD
  dateLabel: string;
  checkInTimeLabel: string;
  checkOutTimeLabel?: string;
  gpsDistanceMeters: number;
  insideGeofence: boolean;
  mockDetected: boolean;
  latitude: number;
  longitude: number;
  /** Dibuat tanpa internet, lalu dikirim belakangan. */
  capturedAt?: Timestamp;
  /** Dicatat pengawas karena HP atau lokasi petugas bermasalah. */
  manualByName?: string;
  manualReason?: string;
  selfieRef?: string; // path Firebase Storage
  checkOutSelfieRef?: string;
  checkOutLatitude?: number;
  checkOutLongitude?: number;
  checkOutDistanceMeters?: number;
  status: AttendanceStatus;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

/** /execution_logs/{execId} */
export interface ExecutionLogDoc {
  userId: string;
  userName: string;
  nip: string;
  checkpointId: string;
  dateKey: string;
  dateLabel: string;
  timeLabel: string;
  qrCode: string;
  locationName: string;
  division: Division;
  summary: string;
  checklistDone: number;
  checklistTotal: number;
  verificationStatus: VerificationStatus;
  proofMode: ProofMode;
  beforePhotoRef?: string;
  afterPhotoRef?: string;
  gpsLabel?: string;
  verifiedBy?: string;
  /** Di blueprint bertipe string (bukan timestamp) — isi ISO-8601. */
  verifiedAt?: string;
  verifiedByName?: string;
  startTimeLabel?: string;
  rejectionReason?: string;
  capturedAt?: Timestamp;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

/** /user_private/{uid}: hanya pemilik dan Admin. */
export interface UserPrivateDoc {
  nik?: string;
  birth?: string;
  phone?: string;
  address?: string;
  vendor?: string;
  contractStart?: string;
  contractEnd?: string;
}

/** /guest_logs/{guestId} */
export interface GuestLogDoc {
  createdByUid: string;
  officerName: string;
  visitorName: string;
  originAndPurpose: string;
  badgeNumber: string;
  checkInTime: string;
  checkOutTime?: string;
  status: GuestStatus;
  idCardPhotoRef?: string;
  visitorPhone?: string;
  vehicle?: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

/** /incident_tickets/{ticketId} */
export interface IncidentTicketDoc {
  pelaporUid: string;
  pelaporNama: string;
  title: string;
  location: string;
  priority: IncidentPriority;
  description: string;
  /** Di blueprint bertipe string. */
  reportedAt: string;
  resolved: boolean;
  /** Penanggung jawab yang ditunjuk pengawas. */
  picName?: string;
  assignedAt?: Timestamp;
  resolvedAt?: Timestamp;
  photoRef?: string;
  photoRef2?: string;
  gpsLabel?: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

/** /app_config/office_geofence */
export interface OfficeGeofenceConfigDoc {
  siteId: string;
  siteName: string;
  latitude: number;
  longitude: number;
  geofenceRadiusMeters: number;
  updatedBy: string;
  updatedAt: Timestamp;
}

export type BroadcastTarget = "ALL" | Division;
export type BroadcastPriority = "NORMAL" | "URGENT";

/** /broadcast_notifications/{notifId} */
export interface BroadcastNotificationDoc {
  title: string;
  body: string;
  targetDivision: BroadcastTarget;
  priority: BroadcastPriority;
  senderUid: string;
  senderName: string;
  senderRole: UserRole;
  createdAt: Timestamp;
}

/** /security_events/{uid_jenis_tanggal} */
export interface SecurityEventDoc {
  userId: string;
  userName: string;
  kind: "MOCK_GPS" | "CLOCK" | "DEVICE";
  detail: string;
  dateKey: string;
  createdAt: Timestamp;
}

/** /handovers/{id} */
export interface HandoverDoc {
  fromUid: string;
  fromName: string;
  items: string[];
  note: string;
  toName?: string;
  receivedAt?: Timestamp;
  createdAt: Timestamp;
}

export interface KpiSet { attendance: number | null; tasks: number | null; quality: number | null; incidents: number | null; total: number | null }
export interface KpiCounts { present: number; expected: number; sent: number; accepted: number; rejected: number; pending: number; incidents: number; responded: number }

/** /client_portal/today, ditulis server tiap sepuluh menit. */
export interface PortalToday {
  dateKey: string;
  siteName: string;
  units: { division: Division; scheduled: number; present: number; points: number; done: number }[];
  recent: { place: string; time: string; division: Division; accepted: boolean }[];
  openIncidents: { title: string; priority: IncidentPriority; day: string; time: string; handled: boolean }[];
  updatedAt: Timestamp;
}

/** /client_portal/{yyyy-MM}, ditulis server; tertutup setelah bulannya selesai. */
export interface PortalMonth {
  month: string;
  siteName: string;
  closed: boolean;
  kpi: KpiSet;
  counts: KpiCounts;
  units: { division: Division; officers: number; kpi: KpiSet; counts: KpiCounts }[];
  vendors: { name: string; officers: number; kpi: KpiSet; counts: KpiCounts }[];
  updatedAt: Timestamp;
}

/** /sign_offs/{yyyy-MM_uid}: tidak bisa diubah setelah dikirim. */
export interface SignOffDoc {
  period: string;
  uid: string;
  name: string;
  title: string;
  decision: "ACCEPTED" | "NOTED";
  note: string;
  /** Garis tanda tangan sebagai jalur SVG pada bidang 600 x 200. */
  strokes: string;
  kpi: KpiSet;
  createdAt: Timestamp;
}

/** /app_config/branding */
export interface BrandingDoc { customerName: string; address: string; logo: string }

/** /roles/{roleId}: peran buatan Admin, atau perubahan hak SUPERVISOR. */
export interface RoleDoc {
  name: string;
  permissions: Permission[];
  /** Ikut absen dan mengerjakan tugas di aplikasi. */
  field: boolean;
  updatedAt: Timestamp;
}

/** /shift_types/{id} */
export interface ShiftTypeDoc {
  name: string;
  /** "07.00 - 15.00 WIB" atau "Libur". */
  timeRange: string;
  order: number;
  updatedAt: Timestamp;
}

/** Dokumen + id Firestore. */
export type WithId<T> = T & { id: string };

export const COLLECTIONS = {
  users: "users",
  checkpoints: "checkpoints",
  shiftSchedules: "shift_schedules",
  attendanceLogs: "attendance_logs",
  executionLogs: "execution_logs",
  guestLogs: "guest_logs",
  incidentTickets: "incident_tickets",
  appConfig: "app_config",
  broadcastNotifications: "broadcast_notifications",
  userPrivate: "user_private",
  roles: "roles",
  securityEvents: "security_events",
  handovers: "handovers",
  clientPortal: "client_portal",
  signOffs: "sign_offs",
  shiftTypes: "shift_types",
} as const;
