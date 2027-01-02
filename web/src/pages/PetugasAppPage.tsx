import { useEffect, useMemo, useState } from "react";
import {
  collection,
  doc,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from "firebase/firestore";
import { ref, uploadBytes } from "firebase/storage";
import { db, storage } from "../lib/firebase";
import { useAuth } from "../lib/AuthContext";
import { useCollection } from "../lib/hooks/useCollection";
import { useOfficeConfig } from "../lib/hooks/useOfficeConfig";
import { errorText } from "../lib/errors";
import { notify } from "../lib/toast";
import {
  COLLECTIONS,
  type AttendanceLogDoc,
  type BroadcastNotificationDoc,
  type CheckpointDoc,
  type ExecutionLogDoc,
  type GuestLogDoc,
  type IncidentPriority,
  type IncidentTicketDoc,
  type ShiftScheduleDoc,
  type WithId,
} from "../lib/types";
import { addDaysKey, clock, formatDateKey, millis, toDateKey, weekdayOf } from "../utils/date";
import { formatCoordinates, haversineDistanceMeters } from "../utils/office";
import { isOff, shiftLabel, shiftTone, shortRange } from "../utils/shift";
import Icon, { type IconName } from "../components/Icon";
import { Avatar, Empty, Notice, StatusChip, divisionLabel } from "../components/ui";

type TabKey = "home" | "tasks" | "schedule" | "incident" | "guests";

const DAY_NAMES = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];

function nowWibClock(): string {
  const parts = new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(new Date());
  const h = parts.find((p) => p.type === "hour")?.value ?? "00";
  const m = parts.find((p) => p.type === "minute")?.value ?? "00";
  return `${h}.${m} WIB`;
}

function nowWibDateTime(): string {
  return `${formatDateKey(toDateKey(), { weekday: undefined, year: "numeric" })} ${nowWibClock()}`;
}

async function compressPhoto(file: File, maxSide = 1280): Promise<Blob> {
  if (typeof createImageBitmap === "function") {
    try {
      const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
      const scale = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
      const w = Math.max(1, Math.round(bmp.width * scale));
      const h = Math.max(1, Math.round(bmp.height * scale));
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      canvas.getContext("2d")!.drawImage(bmp, 0, 0, w, h);
      bmp.close();
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), "image/jpeg", 0.82),
      );
      if (blob) return blob;
    } catch {
      // Fallback ke file asli bila browser tidak mendukung format/bitmap ini.
    }
  }
  return file;
}

async function uploadPhoto(path: string, file: File): Promise<string> {
  const blob = await compressPhoto(file);
  if (blob.size > 5 * 1024 * 1024) {
    throw new Error("Ukuran foto terlalu besar (maksimal 5 MB).");
  }
  const contentType = blob.type && /^image\/(jpeg|jpg|png|webp)$/.test(blob.type) ? blob.type : "image/jpeg";
  await uploadBytes(ref(storage, path), blob, { contentType });
  return path;
}

function getCurrentGps(): Promise<{ lat: number; lng: number; accuracy: number }> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error("Browser ini tidak mendukung GPS. Gunakan Safari atau Chrome versi terbaru."));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) =>
        resolve({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: Math.round(pos.coords.accuracy),
        }),
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          reject(
            new Error(
              "Izin lokasi ditolak. Di iPhone, buka Pengaturan > Privasi & Keamanan > Layanan Lokasi > Safari, lalu izinkan saat digunakan.",
            ),
          );
        } else if (err.code === err.POSITION_UNAVAILABLE) {
          reject(new Error("Sinyal GPS tidak tersedia. Pastikan Lokasi aktif dan coba di tempat terbuka."));
        } else {
          reject(new Error("Waktu baca GPS habis. Coba tekan lagi beberapa detik kemudian."));
        }
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
  });
}

function makeDocId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export default function PetugasAppPage() {
  const { firebaseUser, profile, logout } = useAuth();
  const office = useOfficeConfig();
  const uid = firebaseUser?.uid ?? "";
  const today = toDateKey();
  const isSecurity = profile?.divisi === "SECURITY";

  const [tab, setTab] = useState<TabKey>("home");

  // GPS & Absensi state
  const [gps, setGps] = useState<{ lat: number; lng: number; accuracy: number } | null>(null);
  const [gpsBusy, setGpsBusy] = useState(false);
  const [gpsErr, setGpsErr] = useState<string | null>(null);
  const [selfieFile, setSelfieFile] = useState<File | null>(null);
  const [attBusy, setAttBusy] = useState(false);

  // Tugas state
  const [taskSearch, setTaskSearch] = useState("");
  const [activeCp, setActiveCp] = useState<WithId<CheckpointDoc> | null>(null);
  const [checkedItems, setCheckedItems] = useState<Record<number, boolean>>({});
  const [beforeFile, setBeforeFile] = useState<File | null>(null);
  const [afterFile, setAfterFile] = useState<File | null>(null);
  const [taskNote, setTaskNote] = useState("");
  const [taskBusy, setTaskBusy] = useState(false);

  // Insiden / SOS state
  const [sosConfirm, setSosConfirm] = useState(false);
  const [sosBusy, setSosBusy] = useState(false);
  const [incTitle, setIncTitle] = useState("");
  const [incLoc, setIncLoc] = useState("");
  const [incPriority, setIncPriority] = useState<IncidentPriority>("HIGH");
  const [incDesc, setIncDesc] = useState("");
  const [incFile, setIncFile] = useState<File | null>(null);
  const [incBusy, setIncBusy] = useState(false);

  // Buku Tamu state (Security)
  const [guestName, setGuestName] = useState("");
  const [guestOrigin, setGuestOrigin] = useState("");
  const [guestBadge, setGuestBadge] = useState("");
  const [guestPhone, setGuestPhone] = useState("");
  const [guestVehicle, setGuestVehicle] = useState("");
  const [guestFile, setGuestFile] = useState<File | null>(null);
  const [guestBusy, setGuestBusy] = useState(false);

  useEffect(() => {
    document.title = "Portal Petugas — AKUSO";
  }, []);

  const weekStart = addDaysKey(today, -((weekdayOf(today) + 6) % 7));
  const weekEnd = addDaysKey(weekStart, 13);

  // Firestore real-time queries (strictly scoped to what OFFICER is allowed to read)
  const attendance = useCollection<AttendanceLogDoc>(
    () =>
      uid
        ? query(
            collection(db, COLLECTIONS.attendanceLogs),
            where("userId", "==", uid),
            where("dateKey", "==", today),
          )
        : null,
    [uid, today],
  );

  const checkpoints = useCollection<CheckpointDoc>(
    () =>
      profile
        ? query(collection(db, COLLECTIONS.checkpoints), where("division", "==", profile.divisi))
        : null,
    [profile?.divisi],
  );

  const executions = useCollection<ExecutionLogDoc>(
    () =>
      uid
        ? query(
            collection(db, COLLECTIONS.executionLogs),
            where("userId", "==", uid),
            where("dateKey", "==", today),
          )
        : null,
    [uid, today],
  );

  const schedules = useCollection<ShiftScheduleDoc>(
    () =>
      uid
        ? query(collection(db, COLLECTIONS.shiftSchedules), where("userId", "==", uid))
        : null,
    [uid],
  );

  const broadcasts = useCollection<BroadcastNotificationDoc>(
    () => (uid ? collection(db, COLLECTIONS.broadcastNotifications) : null),
    [uid],
  );

  const incidents = useCollection<IncidentTicketDoc>(
    () =>
      uid
        ? query(collection(db, COLLECTIONS.incidentTickets), where("pelaporUid", "==", uid))
        : null,
    [uid],
  );

  const guests = useCollection<GuestLogDoc>(
    () => (uid && isSecurity ? collection(db, COLLECTIONS.guestLogs) : null),
    [uid, isSecurity],
  );

  const todayAtt = attendance.data[0] ?? null;

  const myCheckpoints = useMemo(() => {
    return [...checkpoints.data]
      .filter((cp) => !cp.assignees?.length || cp.assignees.includes(uid))
      .sort((a, b) => (a.routeOrder ?? 999) - (b.routeOrder ?? 999) || a.title.localeCompare(b.title));
  }, [checkpoints.data, uid]);

  const filteredCheckpoints = useMemo(() => {
    const q = taskSearch.trim().toLowerCase();
    if (!q) return myCheckpoints;
    return myCheckpoints.filter(
      (cp) =>
        cp.title.toLowerCase().includes(q) ||
        cp.area.toLowerCase().includes(q) ||
        cp.qrCode.toLowerCase().includes(q),
    );
  }, [myCheckpoints, taskSearch]);

  const latestExecByCp = useMemo(() => {
    const m = new Map<string, WithId<ExecutionLogDoc>>();
    const sorted = [...executions.data].sort((a, b) => millis(b.createdAt) - millis(a.createdAt));
    for (const ex of sorted) {
      if (!m.has(ex.checkpointId)) m.set(ex.checkpointId, ex);
    }
    return m;
  }, [executions.data]);

  const upcomingSchedules = useMemo(() => {
    return [...schedules.data]
      .filter((s) => s.dateLabel >= weekStart && s.dateLabel <= weekEnd)
      .sort((a, b) => a.dateLabel.localeCompare(b.dateLabel));
  }, [schedules.data, weekStart, weekEnd]);

  const todaySchedule = useMemo(
    () => schedules.data.find((s) => s.dateLabel === today) ?? null,
    [schedules.data, today],
  );

  const myBroadcasts = useMemo(() => {
    if (!profile) return [];
    return [...broadcasts.data]
      .filter((b) => b.targetDivision === "ALL" || b.targetDivision === profile.divisi)
      .sort((a, b) => millis(b.createdAt) - millis(a.createdAt))
      .slice(0, 6);
  }, [broadcasts.data, profile]);

  const myIncidents = useMemo(
    () => [...incidents.data].sort((a, b) => millis(b.createdAt) - millis(a.createdAt)).slice(0, 15),
    [incidents.data],
  );

  const sortedGuests = useMemo(
    () => [...guests.data].sort((a, b) => millis(b.createdAt) - millis(a.createdAt)).slice(0, 30),
    [guests.data],
  );

  const distanceMeters = useMemo(() => {
    if (!gps) return null;
    return Math.round(haversineDistanceMeters(gps.lat, gps.lng, office.latitude, office.longitude));
  }, [gps, office.latitude, office.longitude]);

  const insideGeofence = distanceMeters !== null && distanceMeters <= office.geofenceRadiusMeters;

  async function refreshGps() {
    setGpsBusy(true);
    setGpsErr(null);
    try {
      const pos = await getCurrentGps();
      setGps(pos);
      return pos;
    } catch (e) {
      const msg = (e as Error).message || "Gagal membaca lokasi GPS.";
      setGpsErr(msg);
      return null;
    } finally {
      setGpsBusy(false);
    }
  }

  async function handleCheckIn() {
    if (!profile || !uid) return;
    setAttBusy(true);
    setGpsErr(null);
    try {
      const pos = (await refreshGps()) ?? gps;
      if (!pos) return;
      const dist = Math.round(haversineDistanceMeters(pos.lat, pos.lng, office.latitude, office.longitude));
      if (dist > office.geofenceRadiusMeters) {
        setGpsErr(
          `Jarak Anda ${dist} m dari ${office.siteName} (batas ${office.geofenceRadiusMeters} m). Mendekat ke area kantor lalu coba lagi.`,
        );
        return;
      }
      let selfieRef: string | undefined;
      if (selfieFile) {
        selfieRef = await uploadPhoto(`attendance/${uid}/${today}/checkin_${Date.now()}.jpg`, selfieFile);
      }
      const docId = `${uid}_${today}`;
      const payload: Record<string, unknown> = {
        userId: uid,
        userName: profile.nama,
        nip: profile.nip && profile.nip.length >= 2 ? profile.nip : "Belum diisi",
        division: profile.divisi,
        dateKey: today,
        dateLabel: formatDateKey(today, { weekday: undefined, year: "numeric" }),
        checkInTimeLabel: nowWibClock(),
        gpsDistanceMeters: dist,
        insideGeofence: true,
        mockDetected: false,
        latitude: pos.lat,
        longitude: pos.lng,
        status: "CHECKED_IN",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (selfieRef) payload.selfieRef = selfieRef;
      await setDoc(doc(db, COLLECTIONS.attendanceLogs, docId), payload);
      setSelfieFile(null);
      notify("Absen masuk berhasil dicatat.");
    } catch (e) {
      setGpsErr(errorText(e, "Gagal mencatat absen masuk."));
    } finally {
      setAttBusy(false);
    }
  }

  async function handleCheckOut() {
    if (!profile || !uid || !todayAtt) return;
    setAttBusy(true);
    setGpsErr(null);
    try {
      const pos = (await refreshGps()) ?? gps;
      if (!pos) return;
      const dist = Math.round(haversineDistanceMeters(pos.lat, pos.lng, office.latitude, office.longitude));
      if (dist > office.geofenceRadiusMeters) {
        setGpsErr(
          `Jarak Anda ${dist} m dari ${office.siteName} (batas ${office.geofenceRadiusMeters} m). Absen pulang harus dari area kantor.`,
        );
        return;
      }
      let checkOutSelfieRef: string | undefined;
      if (selfieFile) {
        checkOutSelfieRef = await uploadPhoto(`attendance/${uid}/${today}/checkout_${Date.now()}.jpg`, selfieFile);
      }
      const updatePayload: Record<string, unknown> = {
        checkOutTimeLabel: nowWibClock(),
        checkOutLatitude: pos.lat,
        checkOutLongitude: pos.lng,
        checkOutDistanceMeters: dist,
        status: "CHECKED_OUT",
        updatedAt: serverTimestamp(),
      };
      if (checkOutSelfieRef) updatePayload.checkOutSelfieRef = checkOutSelfieRef;
      await updateDoc(doc(db, COLLECTIONS.attendanceLogs, todayAtt.id), updatePayload);
      setSelfieFile(null);
      notify("Absen pulang berhasil dicatat.");
    } catch (e) {
      setGpsErr(errorText(e, "Gagal mencatat absen pulang."));
    } finally {
      setAttBusy(false);
    }
  }

  function openTask(cp: WithId<CheckpointDoc>) {
    setActiveCp(cp);
    const initial: Record<number, boolean> = {};
    cp.checklistItems.forEach((_, idx) => {
      initial[idx] = true;
    });
    setCheckedItems(initial);
    setBeforeFile(null);
    setAfterFile(null);
    setTaskNote("");
  }

  async function handleSubmitTask(e: React.FormEvent) {
    e.preventDefault();
    if (!activeCp || !profile || !uid) return;
    if (activeCp.proofMode === "BEFORE_AFTER" && (!beforeFile || !afterFile)) {
      notify("Lampirkan foto Sebelum dan Sesudah terlebih dahulu.", "danger");
      return;
    }
    if (activeCp.proofMode === "AFTER_ONLY" && !afterFile) {
      notify("Lampirkan foto bukti pekerjaan terlebih dahulu.", "danger");
      return;
    }
    setTaskBusy(true);
    try {
      let beforePhotoRef: string | undefined;
      let afterPhotoRef: string | undefined;
      if (beforeFile) {
        beforePhotoRef = await uploadPhoto(
          `executions/${uid}/${today}/${activeCp.id}_before_${Date.now()}.jpg`,
          beforeFile,
        );
      }
      if (afterFile) {
        afterPhotoRef = await uploadPhoto(
          `executions/${uid}/${today}/${activeCp.id}_after_${Date.now()}.jpg`,
          afterFile,
        );
      }
      const checklistTotal = activeCp.checklistItems.length;
      const checklistDone = Object.values(checkedItems).filter(Boolean).length;
      const execId = makeDocId("exec");
      const payload: Record<string, unknown> = {
        userId: uid,
        userName: profile.nama,
        nip: profile.nip && profile.nip.length >= 2 ? profile.nip : "Belum diisi",
        checkpointId: activeCp.id,
        dateKey: today,
        dateLabel: formatDateKey(today, { weekday: undefined, year: "numeric" }),
        timeLabel: nowWibClock(),
        qrCode: activeCp.qrCode,
        locationName: activeCp.title,
        division: activeCp.division,
        summary: taskNote.trim().slice(0, 500) || `Pekerjaan ${activeCp.title} selesai dilaksanakan.`,
        checklistDone: Math.min(checklistDone, checklistTotal),
        checklistTotal,
        verificationStatus: "PENDING",
        proofMode: activeCp.proofMode,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (beforePhotoRef) payload.beforePhotoRef = beforePhotoRef;
      if (afterPhotoRef) payload.afterPhotoRef = afterPhotoRef;
      if (gps) payload.gpsLabel = formatCoordinates(gps.lat, gps.lng);
      await setDoc(doc(db, COLLECTIONS.executionLogs, execId), payload);
      notify(`Laporan "${activeCp.title}" terkirim untuk audit.`);
      setActiveCp(null);
    } catch (err) {
      notify(errorText(err, "Gagal mengirim laporan tugas."), "danger");
    } finally {
      setTaskBusy(false);
    }
  }

  async function handleSendSos() {
    if (!profile || !uid) return;
    setSosBusy(true);
    try {
      let coords: string | undefined;
      try {
        const pos = await getCurrentGps();
        setGps(pos);
        coords = formatCoordinates(pos.lat, pos.lng);
      } catch {
        // Tetap kirim SOS meski GPS gagal dibaca.
      }
      const ticketId = makeDocId("sos");
      const payload: Record<string, unknown> = {
        pelaporUid: uid,
        pelaporNama: profile.nama,
        title: "Sinyal SOS Darurat",
        location: profile.zoneName || office.siteName,
        priority: "SOS",
        description: `Petugas ${profile.nama} (${divisionLabel(profile.divisi)}) menekan tombol SOS darurat dari Portal Web.${coords ? ` Koordinat: ${coords}.` : ""}`,
        reportedAt: nowWibDateTime(),
        resolved: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (coords) payload.gpsLabel = coords;
      await setDoc(doc(db, COLLECTIONS.incidentTickets, ticketId), payload);
      setSosConfirm(false);
      notify("Sinyal SOS darurat terkirim ke Supervisor & Admin!");
    } catch (err) {
      notify(errorText(err, "Gagal mengirim sinyal SOS."), "danger");
    } finally {
      setSosBusy(false);
    }
  }

  async function handleSubmitIncident(e: React.FormEvent) {
    e.preventDefault();
    if (!profile || !uid) return;
    if (incTitle.trim().length < 2 || incLoc.trim().length < 2 || incDesc.trim().length < 2) {
      notify("Lengkapi judul, lokasi, dan uraian kejadian.", "danger");
      return;
    }
    setIncBusy(true);
    try {
      let photoRef: string | undefined;
      if (incFile) {
        photoRef = await uploadPhoto(`incidents/${uid}/inc_${Date.now()}.jpg`, incFile);
      }
      const ticketId = makeDocId("inc");
      const payload: Record<string, unknown> = {
        pelaporUid: uid,
        pelaporNama: profile.nama,
        title: incTitle.trim().slice(0, 120),
        location: incLoc.trim().slice(0, 120),
        priority: incPriority,
        description: incDesc.trim().slice(0, 1000),
        reportedAt: nowWibDateTime(),
        resolved: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (photoRef) payload.photoRef = photoRef;
      if (gps) payload.gpsLabel = formatCoordinates(gps.lat, gps.lng);
      await setDoc(doc(db, COLLECTIONS.incidentTickets, ticketId), payload);
      setIncTitle("");
      setIncLoc("");
      setIncDesc("");
      setIncFile(null);
      notify("Laporan kejadian berhasil dikirim.");
    } catch (err) {
      notify(errorText(err, "Gagal mengirim laporan kejadian."), "danger");
    } finally {
      setIncBusy(false);
    }
  }

  async function handleAddGuest(e: React.FormEvent) {
    e.preventDefault();
    if (!profile || !uid || !isSecurity) return;
    if (guestName.trim().length < 2 || guestOrigin.trim().length < 2 || !guestBadge.trim()) {
      notify("Nama tamu, instansi/keperluan, dan nomor kartu wajib diisi.", "danger");
      return;
    }
    setGuestBusy(true);
    try {
      let idCardPhotoRef: string | undefined;
      if (guestFile) {
        idCardPhotoRef = await uploadPhoto(`guests/${uid}/ktp_${Date.now()}.jpg`, guestFile);
      }
      const guestId = makeDocId("guest");
      const payload: Record<string, unknown> = {
        createdByUid: uid,
        officerName: profile.nama,
        visitorName: guestName.trim().slice(0, 100),
        originAndPurpose: guestOrigin.trim().slice(0, 240),
        badgeNumber: guestBadge.trim().slice(0, 30),
        checkInTime: nowWibClock(),
        status: "INSIDE",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (guestPhone.trim()) payload.visitorPhone = guestPhone.trim().slice(0, 30);
      if (guestVehicle.trim()) payload.vehicle = guestVehicle.trim().slice(0, 40);
      if (idCardPhotoRef) payload.idCardPhotoRef = idCardPhotoRef;
      await setDoc(doc(db, COLLECTIONS.guestLogs, guestId), payload);
      setGuestName("");
      setGuestOrigin("");
      setGuestBadge("");
      setGuestPhone("");
      setGuestVehicle("");
      setGuestFile(null);
      notify("Tamu masuk berhasil dicatat.");
    } catch (err) {
      notify(errorText(err, "Gagal mencatat buku tamu."), "danger");
    } finally {
      setGuestBusy(false);
    }
  }

  async function handleGuestOut(g: WithId<GuestLogDoc>) {
    try {
      await updateDoc(doc(db, COLLECTIONS.guestLogs, g.id), {
        checkOutTime: nowWibClock(),
        status: "OUT",
        updatedAt: serverTimestamp(),
      });
      notify(`${g.visitorName} ditandai sudah keluar.`);
    } catch (err) {
      notify(errorText(err, "Gagal memperbarui status tamu."), "danger");
    }
  }

  if (!profile) {
    return <div className="grid h-dvh place-items-center text-sm text-muted">Memuat profil petugas...</div>;
  }

  const approvedCount = executions.data.filter((x) => x.verificationStatus === "APPROVED").length;
  const pendingCount = executions.data.filter((x) => x.verificationStatus === "PENDING").length;
  const rejectedCount = executions.data.filter((x) => x.verificationStatus === "REJECTED").length;

  const navItems: { key: TabKey; label: string; icon: IconName }[] = [
    { key: "home", label: "Beranda", icon: "dashboard" },
    { key: "tasks", label: "Tugas", icon: "qr" },
    { key: "schedule", label: "Jadwal", icon: "calendar" },
    { key: "incident", label: "Darurat", icon: "siren" },
    ...(isSecurity ? [{ key: "guests" as const, label: "Tamu", icon: "guest" as const }] : []),
  ];

  return (
    <div className="min-h-[100dvh] bg-[#F1F5F9] pb-24 text-ink">
      {/* Header Atas Mobile */}
      <header className="sticky top-0 z-30 bg-gradient-to-r from-[#0B2545] via-[#134068] to-[#0E7490] px-4 py-3 text-white shadow-md">
        <div className="mx-auto flex max-w-lg items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <Avatar name={profile.nama} photo={profile.photoRef} size={38} />
            <div className="min-w-0">
              <div className="truncate font-head text-[15px] font-bold leading-tight">{profile.nama}</div>
              <div className="flex items-center gap-1.5 text-[11.5px] text-white/80">
                <span>{divisionLabel(profile.divisi)}</span>
                <span>•</span>
                <span className="truncate">{profile.nip}</span>
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void logout()}
            className="inline-flex min-h-[36px] shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-white/25 bg-white/10 px-3 text-[12.5px] font-semibold text-white hover:bg-white/20"
          >
            <Icon name="logout" size={15} />
            Keluar
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-lg space-y-4 px-4 pt-4">
        {/* TAB 1: BERANDA & ABSENSI */}
        {tab === "home" && (
          <>
            <section className="rounded-2xl border border-outline-variant bg-white p-4 shadow-sm">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-[12px] font-semibold uppercase tracking-wide text-primary">
                    Absensi Hari Ini
                  </p>
                  <h2 className="mt-0.5 text-[17px] font-bold text-shell">
                    {formatDateKey(today, { weekday: "long", year: "numeric" })}
                  </h2>
                </div>
                {todayAtt?.status === "CHECKED_OUT" ? (
                  <StatusChip label="Sudah Pulang" icon="check" tone="primary" />
                ) : todayAtt?.status === "CHECKED_IN" ? (
                  <StatusChip label="Sudah Masuk" icon="check" tone="success" />
                ) : (
                  <StatusChip label="Belum Absen" icon="schedule" tone="warning" />
                )}
              </div>

              {todaySchedule && (
                <div className="mt-3 flex items-center justify-between rounded-xl bg-surface-2 px-3 py-2 text-[13px]">
                  <span className="text-muted">Shift Hari Ini</span>
                  <span className={`rounded-md px-2 py-0.5 font-semibold ${shiftTone(todaySchedule.timeRange)}`}>
                    {shiftLabel(todaySchedule.shiftName, todaySchedule.timeRange)}
                    {!isOff(todaySchedule) ? ` (${shortRange(todaySchedule.timeRange)})` : ""}
                  </span>
                </div>
              )}

              {todayAtt && (
                <div className="mt-3 grid grid-cols-2 gap-2 text-center text-[13px]">
                  <div className="rounded-xl border border-[#C3E8D8] bg-[#F2FBF7] p-2.5">
                    <div className="text-[11.5px] text-muted">Jam Masuk</div>
                    <div className="mt-0.5 font-head text-[16px] font-bold tabular-nums text-success-text">
                      {clock(todayAtt.checkInTimeLabel)} WIB
                    </div>
                  </div>
                  <div className="rounded-xl border border-[#C9DCF2] bg-[#F3F8FE] p-2.5">
                    <div className="text-[11.5px] text-muted">Jam Pulang</div>
                    <div className="mt-0.5 font-head text-[16px] font-bold tabular-nums text-shell">
                      {todayAtt.checkOutTimeLabel ? `${clock(todayAtt.checkOutTimeLabel)} WIB` : "–"}
                    </div>
                  </div>
                </div>
              )}

              {todayAtt?.status !== "CHECKED_OUT" && (
                <div className="mt-3 space-y-3 border-t border-outline-variant pt-3">
                  <div className="flex items-center justify-between gap-2 rounded-xl bg-surface-2 px-3 py-2 text-[12.5px]">
                    <div className="min-w-0">
                      <div className="font-semibold text-shell">{office.siteName}</div>
                      {gps ? (
                        <div className={insideGeofence ? "text-success-text" : "text-danger-text"}>
                          Jarak {distanceMeters} m (batas {office.geofenceRadiusMeters} m) · akurasi ±{gps.accuracy} m
                        </div>
                      ) : (
                        <div className="text-muted">Radius absensi {office.geofenceRadiusMeters} m</div>
                      )}
                    </div>
                    <button
                      type="button"
                      disabled={gpsBusy}
                      onClick={() => void refreshGps()}
                      className="btn-secondary btn-sm !min-h-[34px] shrink-0"
                    >
                      <Icon name="gps" size={14} />
                      {gpsBusy ? "Mengecek..." : "Cek GPS"}
                    </button>
                  </div>

                  <div>
                    <label className="label text-[12.5px]" htmlFor="selfie-input">
                      Swafoto {todayAtt ? "Pulang" : "Masuk"} (Kamera Depan)
                    </label>
                    <input
                      id="selfie-input"
                      type="file"
                      accept="image/*"
                      capture="user"
                      className="input py-2 text-[13px]"
                      onChange={(e) => setSelfieFile(e.target.files?.[0] ?? null)}
                    />
                  </div>

                  {gpsErr && <Notice tone="danger">{gpsErr}</Notice>}

                  {!todayAtt ? (
                    <button
                      type="button"
                      disabled={attBusy}
                      onClick={() => void handleCheckIn()}
                      className="flex min-h-[46px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#1E9E63] to-[#2CB877] px-4 text-[14.5px] font-bold text-white shadow-sm disabled:opacity-60"
                    >
                      <Icon name="check" size={18} />
                      {attBusy ? "Mengirim Absen Masuk..." : "Absen Masuk Sekarang"}
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={attBusy}
                      onClick={() => void handleCheckOut()}
                      className="flex min-h-[46px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#0B2545] to-[#0E7490] px-4 text-[14.5px] font-bold text-white shadow-sm disabled:opacity-60"
                    >
                      <Icon name="logout" size={18} />
                      {attBusy ? "Mengirim Absen Pulang..." : "Absen Pulang Sekarang"}
                    </button>
                  )}
                </div>
              )}
            </section>

            {/* Ringkasan Tugas Hari Ini */}
            <section className="grid grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={() => setTab("tasks")}
                className="cursor-pointer rounded-2xl border border-[#C9DCF2] bg-white p-3 text-left shadow-sm"
              >
                <div className="text-[11.5px] font-medium text-muted">Titik Tugas</div>
                <div className="mt-1 font-head text-[20px] font-bold tabular-nums text-shell">
                  {executions.data.length}/{myCheckpoints.length}
                </div>
              </button>
              <button
                type="button"
                onClick={() => setTab("tasks")}
                className="cursor-pointer rounded-2xl border border-[#C3E8D8] bg-white p-3 text-left shadow-sm"
              >
                <div className="text-[11.5px] font-medium text-muted">Disetujui</div>
                <div className="mt-1 font-head text-[20px] font-bold tabular-nums text-success-text">
                  {approvedCount}
                </div>
              </button>
              <button
                type="button"
                onClick={() => setTab("tasks")}
                className="cursor-pointer rounded-2xl border border-[#F5DDA7] bg-white p-3 text-left shadow-sm"
              >
                <div className="text-[11.5px] font-medium text-muted">Menunggu</div>
                <div className="mt-1 font-head text-[20px] font-bold tabular-nums text-warning-text">
                  {pendingCount}
                  {rejectedCount > 0 && <span className="ml-1 text-[12px] text-danger-text">({rejectedCount} ulang)</span>}
                </div>
              </button>
            </section>

            {/* Pengumuman */}
            <section className="rounded-2xl border border-outline-variant bg-white p-4 shadow-sm">
              <h2 className="mb-3 flex items-center gap-2 text-[15px] font-bold text-shell">
                <Icon name="broadcast" size={18} className="text-primary" />
                Pengumuman Terbaru
              </h2>
              {myBroadcasts.length === 0 ? (
                <Empty>Belum ada pengumuman untuk unit Anda.</Empty>
              ) : (
                <ul className="space-y-2.5">
                  {myBroadcasts.map((b) => (
                    <li
                      key={b.id}
                      className={`rounded-xl border p-3 text-[13px] ${
                        b.priority === "URGENT"
                          ? "border-[#F4C7C7] bg-[#FFF5F5]"
                          : "border-outline-variant bg-surface-2"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-shell">{b.title}</span>
                        {b.priority === "URGENT" && (
                          <span className="rounded bg-danger px-1.5 py-0.5 text-[10.5px] font-bold text-white">
                            PENTING
                          </span>
                        )}
                      </div>
                      <p className="mt-1 whitespace-pre-line text-ink/90">{b.body}</p>
                      <p className="mt-1.5 text-[11.5px] text-muted">Dari {b.senderName}</p>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}

        {/* TAB 2: TUGAS & CHECKLIST */}
        {tab === "tasks" && (
          <>
            {activeCp ? (
              <form
                onSubmit={(e) => void handleSubmitTask(e)}
                className="space-y-4 rounded-2xl border border-outline-variant bg-white p-4 shadow-sm"
              >
                <div className="flex items-start justify-between gap-2 border-b border-outline-variant pb-3">
                  <div>
                    <span className="rounded bg-surface-2 px-2 py-0.5 font-mono text-[11.5px] font-semibold text-primary">
                      {activeCp.qrCode}
                    </span>
                    <h2 className="mt-1 text-[16px] font-bold text-shell">{activeCp.title}</h2>
                    <p className="text-[12.5px] text-muted">
                      {activeCp.area} · {activeCp.scheduleWindow}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveCp(null)}
                    className="btn-secondary btn-sm !min-h-[34px]"
                  >
                    Batal
                  </button>
                </div>

                {activeCp.checklistItems.length > 0 && (
                  <div>
                    <div className="label mb-2">Checklist Pekerjaan</div>
                    <ul className="space-y-2">
                      {activeCp.checklistItems.map((item, idx) => (
                        <li key={idx}>
                          <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-outline-variant bg-surface-2 px-3 py-2.5 text-[13.5px]">
                            <input
                              type="checkbox"
                              checked={!!checkedItems[idx]}
                              onChange={(e) =>
                                setCheckedItems({ ...checkedItems, [idx]: e.target.checked })
                              }
                              className="h-4 w-4 accent-primary"
                            />
                            <span>{item}</span>
                          </label>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {activeCp.proofMode === "BEFORE_AFTER" && (
                  <div>
                    <label className="label" htmlFor="photo-before">
                      Foto Sebelum (Wajib)
                    </label>
                    <input
                      id="photo-before"
                      type="file"
                      accept="image/*"
                      capture="environment"
                      required
                      className="input py-2 text-[13px]"
                      onChange={(e) => setBeforeFile(e.target.files?.[0] ?? null)}
                    />
                  </div>
                )}

                <div>
                  <label className="label" htmlFor="photo-after">
                    {activeCp.proofMode === "BEFORE_AFTER" ? "Foto Sesudah (Wajib)" : "Foto Bukti Kerja (Wajib)"}
                  </label>
                  <input
                    id="photo-after"
                    type="file"
                    accept="image/*"
                    capture="environment"
                    required
                    className="input py-2 text-[13px]"
                    onChange={(e) => setAfterFile(e.target.files?.[0] ?? null)}
                  />
                </div>

                <div>
                  <label className="label" htmlFor="task-note">
                    Catatan Petugas (Opsional)
                  </label>
                  <textarea
                    id="task-note"
                    rows={2}
                    maxLength={500}
                    placeholder="Contoh: Lantai sudah dipel dan kaca bersih."
                    value={taskNote}
                    onChange={(e) => setTaskNote(e.target.value)}
                    className="input text-[13.5px]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={taskBusy}
                  className="btn-primary w-full justify-center"
                >
                  {taskBusy ? "Mengunggah & Mengirim..." : "Kirim Laporan Tugas"}
                </button>
              </form>
            ) : (
              <section className="space-y-3">
                <div className="rounded-2xl border border-outline-variant bg-white p-3 shadow-sm">
                  <div className="relative">
                    <Icon
                      name="search"
                      size={16}
                      className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
                    />
                    <input
                      type="search"
                      value={taskSearch}
                      onChange={(e) => setTaskSearch(e.target.value)}
                      placeholder="Cari nama lokasi atau ketik kode QR..."
                      className="input pl-9 text-[13.5px]"
                    />
                  </div>
                </div>

                {filteredCheckpoints.length === 0 ? (
                  <div className="rounded-2xl border border-outline-variant bg-white p-6">
                    <Empty>Tidak ada titik tugas yang cocok.</Empty>
                  </div>
                ) : (
                  <ul className="space-y-2.5">
                    {filteredCheckpoints.map((cp) => {
                      const ex = latestExecByCp.get(cp.id);
                      return (
                        <li
                          key={cp.id}
                          className="rounded-2xl border border-outline-variant bg-white p-3.5 shadow-sm"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <span className="rounded bg-surface-2 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-primary">
                                {cp.qrCode}
                              </span>
                              <h3 className="mt-1 text-[14.5px] font-bold text-shell">{cp.title}</h3>
                              <p className="text-[12px] text-muted">
                                {cp.area} · {cp.scheduleWindow}
                              </p>
                            </div>
                            {ex ? (
                              ex.verificationStatus === "APPROVED" ? (
                                <StatusChip label="Disetujui" icon="check" tone="success" />
                              ) : ex.verificationStatus === "REJECTED" ? (
                                <StatusChip label="Minta Ulang" icon="error" tone="danger" />
                              ) : (
                                <StatusChip label="Menunggu" icon="schedule" tone="warning" />
                              )
                            ) : (
                              <StatusChip label="Belum" icon="schedule" tone="neutral" />
                            )}
                          </div>
                          {ex?.verificationStatus === "REJECTED" && ex.rejectionReason && (
                            <p className="mt-2 rounded-lg bg-[#FFF5F5] px-2.5 py-1.5 text-[12px] text-danger-text">
                              Catatan pengawas: {ex.rejectionReason}
                            </p>
                          )}
                          <div className="mt-3 flex items-center justify-between gap-2">
                            <span className="text-[12px] text-muted">
                              {cp.checklistItems.length} item ·{" "}
                              {cp.proofMode === "BEFORE_AFTER" ? "Foto Sebelum & Sesudah" : "Foto Bukti"}
                            </span>
                            <button
                              type="button"
                              onClick={() => openTask(cp)}
                              className="btn-primary btn-sm !min-h-[36px]"
                            >
                              {ex?.verificationStatus === "REJECTED"
                                ? "Kirim Ulang"
                                : ex
                                  ? "Laporkan Lagi"
                                  : "Kerjakan"}
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
            )}
          </>
        )}

        {/* TAB 3: JADWAL SHIFT PRIBADI */}
        {tab === "schedule" && (
          <section className="rounded-2xl border border-outline-variant bg-white p-4 shadow-sm">
            <h2 className="mb-3 flex items-center gap-2 text-[15.5px] font-bold text-shell">
              <Icon name="calendar" size={18} className="text-primary" />
              Jadwal Shift Saya (2 Minggu)
            </h2>
            {upcomingSchedules.length === 0 ? (
              <Empty>Belum ada jadwal shift untuk periode ini.</Empty>
            ) : (
              <ul className="divide-y divide-outline-variant">
                {upcomingSchedules.map((s) => {
                  const isToday = s.dateLabel === today;
                  return (
                    <li
                      key={s.id}
                      className={`flex items-center justify-between gap-3 py-2.5 ${
                        isToday ? "-mx-2 rounded-xl bg-[#F0F7FF] px-2" : ""
                      }`}
                    >
                      <div>
                        <div className="flex items-center gap-1.5 text-[13.5px] font-semibold text-shell">
                          <span>{DAY_NAMES[weekdayOf(s.dateLabel)] ?? s.dayLabel}</span>
                          {isToday && (
                            <span className="rounded bg-primary px-1.5 py-0.5 text-[10px] font-bold text-white">
                              HARI INI
                            </span>
                          )}
                        </div>
                        <div className="text-[12px] tabular-nums text-muted">
                          {formatDateKey(s.dateLabel, { weekday: undefined, year: "numeric" })}
                        </div>
                      </div>
                      <div className="text-right">
                        <span className={`inline-block rounded-md px-2.5 py-0.5 text-[12.5px] font-semibold ${shiftTone(s.timeRange)}`}>
                          {shiftLabel(s.shiftName, s.timeRange)}
                        </span>
                        {!isOff(s) && (
                          <div className="mt-0.5 text-[11.5px] tabular-nums text-muted">
                            {shortRange(s.timeRange)} WIB
                          </div>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        )}

        {/* TAB 4: DARURAT / SOS & LAPOR KEJADIAN */}
        {tab === "incident" && (
          <>
            <section className="rounded-2xl border border-[#F4C7C7] bg-gradient-to-br from-[#FFF5F5] to-[#FFE8E8] p-4 shadow-sm">
              <div className="flex items-center gap-2.5">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-danger text-white">
                  <Icon name="siren" size={22} />
                </span>
                <div>
                  <h2 className="text-[15.5px] font-bold text-danger-text">Tombol SOS Darurat</h2>
                  <p className="text-[12px] text-ink/80">
                    Kirim peringatan darurat beserta lokasi GPS langsung ke Supervisor &amp; Admin.
                  </p>
                </div>
              </div>
              {!sosConfirm ? (
                <button
                  type="button"
                  onClick={() => setSosConfirm(true)}
                  className="mt-3 min-h-[46px] w-full cursor-pointer rounded-xl bg-danger px-4 text-[14.5px] font-bold text-white shadow-sm hover:bg-[#B82828]"
                >
                  KIRIM SINYAL SOS DARURAT
                </button>
              ) : (
                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    disabled={sosBusy}
                    onClick={() => void handleSendSos()}
                    className="min-h-[44px] flex-1 cursor-pointer rounded-xl bg-danger px-3 text-[13.5px] font-bold text-white"
                  >
                    {sosBusy ? "Mengirim SOS..." : "Ya, Kirim SOS Sekarang"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSosConfirm(false)}
                    className="btn-secondary !min-h-[44px]"
                  >
                    Batal
                  </button>
                </div>
              )}
            </section>

            <form
              onSubmit={(e) => void handleSubmitIncident(e)}
              className="space-y-3 rounded-2xl border border-outline-variant bg-white p-4 shadow-sm"
            >
              <h2 className="text-[15.5px] font-bold text-shell">Lapor Kejadian / Kendala</h2>
              <div>
                <label className="label" htmlFor="inc-title">Judul Kejadian</label>
                <input
                  id="inc-title"
                  required
                  value={incTitle}
                  onChange={(e) => setIncTitle(e.target.value)}
                  placeholder="Mis. Lampu koridor mati / Keran bocor"
                  className="input text-[13.5px]"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="label" htmlFor="inc-loc">Lokasi</label>
                  <input
                    id="inc-loc"
                    required
                    value={incLoc}
                    onChange={(e) => setIncLoc(e.target.value)}
                    placeholder="Mis. Lantai 2"
                    className="input text-[13.5px]"
                  />
                </div>
                <div>
                  <label className="label" htmlFor="inc-prio">Prioritas</label>
                  <select
                    id="inc-prio"
                    value={incPriority}
                    onChange={(e) => setIncPriority(e.target.value as IncidentPriority)}
                    className="input text-[13.5px]"
                  >
                    <option value="LOW">Normal</option>
                    <option value="HIGH">Tinggi</option>
                    <option value="SOS">Darurat (SOS)</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="label" htmlFor="inc-desc">Uraian Singkat</label>
                <textarea
                  id="inc-desc"
                  required
                  rows={3}
                  value={incDesc}
                  onChange={(e) => setIncDesc(e.target.value)}
                  placeholder="Jelaskan kondisi di lapangan..."
                  className="input text-[13.5px]"
                />
              </div>
              <div>
                <label className="label" htmlFor="inc-photo">Foto Bukti (Opsional)</label>
                <input
                  id="inc-photo"
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="input py-2 text-[13px]"
                  onChange={(e) => setIncFile(e.target.files?.[0] ?? null)}
                />
              </div>
              <button type="submit" disabled={incBusy} className="btn-primary w-full justify-center">
                {incBusy ? "Mengirim..." : "Kirim Laporan Kejadian"}
              </button>
            </form>

            <section className="rounded-2xl border border-outline-variant bg-white p-4 shadow-sm">
              <h3 className="mb-2.5 text-[14.5px] font-bold text-shell">Riwayat Laporan Saya</h3>
              {myIncidents.length === 0 ? (
                <Empty>Belum ada laporan kejadian.</Empty>
              ) : (
                <ul className="divide-y divide-outline-variant">
                  {myIncidents.map((inc) => (
                    <li key={inc.id} className="py-2.5 text-[13px]">
                      <div className="flex items-start justify-between gap-2">
                        <div className="font-semibold text-shell">{inc.title}</div>
                        {inc.resolved ? (
                          <StatusChip label="Selesai" icon="check" tone="success" />
                        ) : inc.picName ? (
                          <StatusChip label="Ditangani" icon="schedule" tone="warning" />
                        ) : (
                          <StatusChip label={inc.priority === "SOS" ? "SOS Aktif" : "Aktif"} icon="error" tone="danger" />
                        )}
                      </div>
                      <div className="mt-0.5 text-[12px] text-muted">
                        {inc.location} · {inc.reportedAt}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}

        {/* TAB 5: BUKU TAMU (KHUSUS SECURITY) */}
        {tab === "guests" && isSecurity && (
          <>
            <form
              onSubmit={(e) => void handleAddGuest(e)}
              className="space-y-3 rounded-2xl border border-outline-variant bg-white p-4 shadow-sm"
            >
              <h2 className="text-[15.5px] font-bold text-shell">Catat Tamu Masuk</h2>
              <div>
                <label className="label" htmlFor="g-name">Nama Tamu</label>
                <input
                  id="g-name"
                  required
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  placeholder="Nama lengkap tamu"
                  className="input text-[13.5px]"
                />
              </div>
              <div>
                <label className="label" htmlFor="g-origin">Instansi &amp; Keperluan</label>
                <input
                  id="g-origin"
                  required
                  value={guestOrigin}
                  onChange={(e) => setGuestOrigin(e.target.value)}
                  placeholder="Mis. Dinas Kominfo — Koordinasi data"
                  className="input text-[13.5px]"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="label" htmlFor="g-badge">No. Kartu Tamu</label>
                  <input
                    id="g-badge"
                    required
                    value={guestBadge}
                    onChange={(e) => setGuestBadge(e.target.value)}
                    placeholder="Mis. T-04"
                    className="input text-[13.5px]"
                  />
                </div>
                <div>
                  <label className="label" htmlFor="g-phone">No. HP (Opsional)</label>
                  <input
                    id="g-phone"
                    value={guestPhone}
                    onChange={(e) => setGuestPhone(e.target.value)}
                    placeholder="08xx..."
                    className="input text-[13.5px]"
                  />
                </div>
              </div>
              <div>
                <label className="label" htmlFor="g-veh">No. Kendaraan (Opsional)</label>
                <input
                  id="g-veh"
                  value={guestVehicle}
                  onChange={(e) => setGuestVehicle(e.target.value)}
                  placeholder="Mis. BD 1234 XX"
                  className="input text-[13.5px]"
                />
              </div>
              <div>
                <label className="label" htmlFor="g-ktp">Foto KTP / Identitas (Opsional)</label>
                <input
                  id="g-ktp"
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="input py-2 text-[13px]"
                  onChange={(e) => setGuestFile(e.target.files?.[0] ?? null)}
                />
              </div>
              <button type="submit" disabled={guestBusy} className="btn-primary w-full justify-center">
                {guestBusy ? "Menyimpan..." : "Simpan Tamu Masuk"}
              </button>
            </form>

            <section className="rounded-2xl border border-outline-variant bg-white p-4 shadow-sm">
              <h3 className="mb-2.5 text-[14.5px] font-bold text-shell">Daftar Tamu Terbaru</h3>
              {sortedGuests.length === 0 ? (
                <Empty>Belum ada catatan tamu.</Empty>
              ) : (
                <ul className="divide-y divide-outline-variant">
                  {sortedGuests.map((g) => (
                    <li key={g.id} className="flex items-center justify-between gap-2 py-2.5 text-[13px]">
                      <div className="min-w-0">
                        <div className="truncate font-semibold text-shell">
                          {g.visitorName}{" "}
                          <span className="font-mono text-[11.5px] font-normal text-muted">#{g.badgeNumber}</span>
                        </div>
                        <div className="truncate text-[12px] text-muted">{g.originAndPurpose}</div>
                        <div className="text-[11.5px] text-muted">
                          Masuk {g.checkInTime}
                          {g.checkOutTime ? ` · Keluar ${g.checkOutTime}` : ""}
                        </div>
                      </div>
                      {g.status === "INSIDE" ? (
                        <button
                          type="button"
                          onClick={() => void handleGuestOut(g)}
                          className="btn-secondary btn-sm !min-h-[34px] shrink-0"
                        >
                          Keluar
                        </button>
                      ) : (
                        <StatusChip label="Keluar" icon="check" tone="success" />
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}
      </main>

      {/* Navigasi Bawah Mobile (iPhone Friendly) */}
      <nav
        aria-label="Navigasi Portal Petugas"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-outline-variant bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur"
      >
        <div className="mx-auto grid max-w-lg" style={{ gridTemplateColumns: `repeat(${navItems.length}, minmax(0, 1fr))` }}>
          {navItems.map((item) => {
            const active = tab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => {
                  setTab(item.key);
                  setActiveCp(null);
                }}
                className={`flex min-h-[56px] cursor-pointer flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors ${
                  active ? "text-primary" : "text-muted hover:text-shell"
                }`}
              >
                <Icon name={item.icon} size={20} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
