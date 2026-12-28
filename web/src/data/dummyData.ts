/**
 * Dataset simulasi (client-side only) untuk Mode Demo / Presentasi TERA Benteng.
 * TIDAK PERNAH ditulis ke Firestore. Seluruh tipe cocok dengan schema `src/lib/types.ts`.
 */
import type { Timestamp } from "firebase/firestore";
import type {
  AttendanceLogDoc,
  BroadcastNotificationDoc,
  CheckpointDoc,
  Division,
  ExecutionLogDoc,
  GuestLogDoc,
  IncidentTicketDoc,
  ShiftScheduleDoc,
  UserProfileDoc,
  WithId,
} from "../lib/types";
import { addDaysKey, toDateKey, weekdayOf } from "../utils/date";
import { OFFICE_CONFIG } from "../utils/office";

function fakeTs(date: Date): Timestamp {
  const ms = date.getTime();
  return {
    seconds: Math.floor(ms / 1000),
    nanoseconds: 0,
    toDate: () => date,
    toMillis: () => ms,
    isEqual: () => false,
    toJSON: () => ({ seconds: Math.floor(ms / 1000), nanoseconds: 0 }),
    valueOf: () => String(ms),
  } as unknown as Timestamp;
}

function makePhotoSvg(title: string, subtitle: string, tone: "before" | "after" | "incident" | "ktp"): string {
  const palette = {
    before: { bg1: "#CBD5E1", bg2: "#94A3B8", accent: "#193F70", tag: "SEBELUM" },
    after: { bg1: "#D1FAE5", bg2: "#6EE7B7", accent: "#1E7552", tag: "SESUDAH" },
    incident: { bg1: "#FEE2E2", bg2: "#FCA5A5", accent: "#B91C1C", tag: "INSIDEN" },
    ktp: { bg1: "#DBEAFE", bg2: "#93C5FD", accent: "#193F70", tag: "KTP SIMULASI" },
  }[tone];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="320" viewBox="0 0 480 320">
    <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${palette.bg1}"/><stop offset="100%" stop-color="${palette.bg2}"/></linearGradient></defs>
    <rect width="480" height="320" fill="url(#g)"/>
    <rect x="28" y="28" width="424" height="264" rx="14" fill="#ffffff" fill-opacity="0.72"/>
    <rect x="44" y="44" width="128" height="28" rx="6" fill="${palette.accent}"/>
    <text x="108" y="63" text-anchor="middle" font-family="sans-serif" font-size="13" font-weight="700" fill="#ffffff">${palette.tag}</text>
    <rect x="44" y="96" width="392" height="110" rx="10" fill="${palette.accent}" fill-opacity="0.1"/>
    <text x="240" y="148" text-anchor="middle" font-family="sans-serif" font-size="20" font-weight="700" fill="#0F172A">${title}</text>
    <text x="240" y="176" text-anchor="middle" font-family="sans-serif" font-size="14" fill="#334155">${subtitle}</text>
    <text x="240" y="264" text-anchor="middle" font-family="sans-serif" font-size="12" font-weight="600" fill="#475569">DATA SIMULASI — TERA BENTENG BPS BENGKULU TENGAH</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

const DAY_NAMES = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];

export function getDemoData(selectedDate: string = toDateKey()) {
  const now = new Date();
  const baseTs = fakeTs(now);
  const lat0 = OFFICE_CONFIG.lat;
  const lng0 = OFFICE_CONFIG.lng;

  // 1. 20 Petugas Aktif (12 Cleaning Service + 8 Security) + 1 Supervisor + 1 Admin
  const officerSeeds: { id: string; nama: string; nip: string; divisi: Division; zone: string; shift: string; range: string }[] = [
    { id: "demo-u1", nama: "Siti Rahmawati", nip: "CS-017", divisi: "CLEANING", zone: "R. Kerja Subbag Umum", shift: "Shift Pagi", range: "07.00 - 15.00 WIB" },
    { id: "demo-u2", nama: "Rina Wulandari", nip: "CS-018", divisi: "CLEANING", zone: "Toilet Lantai 1", shift: "Shift Pagi", range: "07.00 - 15.00 WIB" },
    { id: "demo-u3", nama: "Budi Santoso", nip: "CS-014", divisi: "CLEANING", zone: "Koridor Lantai 1", shift: "Shift Pagi", range: "07.00 - 15.00 WIB" },
    { id: "demo-u4", nama: "Lestari Ningsih", nip: "CS-019", divisi: "CLEANING", zone: "Ruang Rapat", shift: "Shift Pagi", range: "07.00 - 15.00 WIB" },
    { id: "demo-u5", nama: "Dewi Anggraini", nip: "CS-020", divisi: "CLEANING", zone: "Ruang Arsip", shift: "Shift Pagi", range: "07.00 - 15.00 WIB" },
    { id: "demo-u6", nama: "Wulan Sari", nip: "CS-021", divisi: "CLEANING", zone: "Lobby & PST", shift: "Shift Siang", range: "15.00 - 23.00 WIB" },
    { id: "demo-u7", nama: "Maya Puspita", nip: "CS-015", divisi: "CLEANING", zone: "Toilet Lantai 2", shift: "Shift Siang", range: "15.00 - 23.00 WIB" },
    { id: "demo-u8", nama: "Mira Yuliana", nip: "CS-022", divisi: "CLEANING", zone: "Koridor Lantai 2", shift: "Shift Siang", range: "15.00 - 23.00 WIB" },
    { id: "demo-u9", nama: "Rizky Pratama", nip: "CS-023", divisi: "CLEANING", zone: "Musholla & Pantry", shift: "Shift Pagi", range: "07.00 - 15.00 WIB" },
    { id: "demo-u10", nama: "Nadia Putri", nip: "CS-024", divisi: "CLEANING", zone: "R. Kepala BPS", shift: "Shift Pagi", range: "07.00 - 15.00 WIB" },
    { id: "demo-u11", nama: "Taufik Hidayat", nip: "CS-025", divisi: "CLEANING", zone: "Halaman Depan", shift: "Shift Pagi", range: "07.00 - 15.00 WIB" },
    { id: "demo-u12", nama: "Fitri Handayani", nip: "CS-026", divisi: "CLEANING", zone: "R. Statistik Sosial", shift: "Shift Siang", range: "15.00 - 23.00 WIB" },
    { id: "demo-u13", nama: "Andi Saputra", nip: "SCT-001", divisi: "SECURITY", zone: "Patroli Area Kantor", shift: "Shift Pagi", range: "07.00 - 15.00 WIB" },
    { id: "demo-u14", nama: "Deni Kurniawan", nip: "SCT-002", divisi: "SECURITY", zone: "Patroli Lantai 2", shift: "Shift Pagi", range: "07.00 - 15.00 WIB" },
    { id: "demo-u15", nama: "Fahri Hidayat", nip: "SCT-003", divisi: "SECURITY", zone: "Gerbang Utama & Pos", shift: "Shift Pagi", range: "07.00 - 15.00 WIB" },
    { id: "demo-u16", nama: "Agus Permana", nip: "SCT-004", divisi: "SECURITY", zone: "Area Parkir", shift: "Shift Siang", range: "15.00 - 23.00 WIB" },
    { id: "demo-u17", nama: "Fajar Maulana", nip: "SCT-005", divisi: "SECURITY", zone: "Halaman Belakang", shift: "Shift Siang", range: "15.00 - 23.00 WIB" },
    { id: "demo-u18", nama: "Asep Hidayat", nip: "SCT-006", divisi: "SECURITY", zone: "Pos Jaga Malam", shift: "Shift Malam", range: "23.00 - 07.00 WIB" },
    { id: "demo-u19", nama: "Hendra Wijaya", nip: "SCT-007", divisi: "SECURITY", zone: "Gudang & Genset", shift: "Shift Pagi", range: "07.00 - 15.00 WIB" },
    { id: "demo-u20", nama: "Rama Putra", nip: "SCT-008", divisi: "SECURITY", zone: "Keliling Gedung", shift: "Shift Malam", range: "23.00 - 07.00 WIB" },
  ];

  const users: WithId<UserProfileDoc>[] = [
    ...officerSeeds.map((o) => ({
      id: o.id,
      userId: o.id,
      nip: o.nip,
      nama: o.nama,
      email: `${o.nip.toLowerCase()}@simulasi.bps.go.id`,
      divisi: o.divisi,
      role: "OFFICER" as const,
      jabatan: o.divisi === "SECURITY" ? "Petugas Security" : "Petugas Cleaning Service",
      siteId: OFFICE_CONFIG.siteId,
      siteName: OFFICE_CONFIG.siteName,
      shiftCode: o.shift,
      shiftTimeRange: o.range,
      zoneName: o.zone,
      supervisorName: "Andi Pratama, S.E.",
      deviceId: `demo-dev-${o.id}`,
      status: "ACTIVE" as const,
      createdAt: baseTs,
      updatedAt: baseTs,
    })),
    {
      id: "demo-spv",
      userId: "demo-spv",
      nip: "SPV-001",
      nama: "Andi Pratama, S.E.",
      email: "andi.pratama@simulasi.bps.go.id",
      divisi: "CLEANING",
      role: "SUPERVISOR",
      jabatan: "Supervisor Operasional",
      siteId: OFFICE_CONFIG.siteId,
      siteName: OFFICE_CONFIG.siteName,
      shiftCode: "Shift Pagi",
      shiftTimeRange: "07.30 - 16.00 WIB",
      zoneName: "Kantor BPS Bengkulu Tengah",
      supervisorName: "Kepala Subbag Umum",
      deviceId: "",
      status: "ACTIVE",
      createdAt: baseTs,
      updatedAt: baseTs,
    },
  ];

  // 2. 12 Titik QR / Checkpoint dengan koordinat sekitar kantor BPS
  const cpSeeds: { id: string; code: string; title: string; area: string; divisi: Division; freq: CheckpointDoc["frequency"]; win: string; dLat: number; dLng: number; items: string[] }[] = [
    { id: "demo-cp1", code: "RKU-001", title: "R. Kerja Subbag Umum", area: "Lantai 1", divisi: "CLEANING", freq: "DAILY", win: "07.00 - 08.30", dLat: 0.00005, dLng: 0.00004, items: ["Membersihkan meja dan peralatan kerja", "Menyapu dan mengepel lantai", "Membersihkan tempat sampah", "Menata kembali peralatan & ruangan"] },
    { id: "demo-cp2", code: "TL1-008", title: "Toilet Lantai 1", area: "Lantai 1", divisi: "CLEANING", freq: "HOURLY", win: "07.00 - 16.00", dLat: -0.00004, dLng: 0.00006, items: ["Membersihkan wastafel & cermin", "Menyikat kloset & lantai", "Cek ketersediaan sabun & tisu", "Menghilangkan bau tidak sedap"] },
    { id: "demo-cp3", code: "KOR-004", title: "Koridor Lantai 1", area: "Lantai 1", divisi: "CLEANING", freq: "DAILY", win: "07.30 - 09.00", dLat: 0.00003, dLng: -0.00005, items: ["Menyapu & mengepel koridor", "Membersihkan kaca pintu utama", "Cek tempat sampah koridor"] },
    { id: "demo-cp4", code: "RRT-017", title: "Ruang Rapat", area: "Lantai 2", divisi: "CLEANING", freq: "DAILY", win: "08.00 - 09.30", dLat: 0.00007, dLng: -0.00003, items: ["Lap meja rapat & kursi", "Vakum / pel lantai", "Cek kebersihan papan tulis & layar"] },
    { id: "demo-cp5", code: "ARS-016", title: "Ruang Arsip", area: "Lantai 2", divisi: "CLEANING", freq: "WEEKLY", win: "09.00 - 11.00", dLat: -0.00006, dLng: -0.00004, items: ["Bersihkan debu rak arsip", "Sapu & pel lantai", "Pastikan ruangan kering tidak lembab"] },
    { id: "demo-cp6", code: "PST-002", title: "Lobby & PST", area: "Lantai 1", divisi: "CLEANING", freq: "HOURLY", win: "07.00 - 16.00", dLat: 0.00009, dLng: 0.00002, items: ["Lap meja layanan PST", "Pel lantai lobby utama", "Rapikan brosur & kursi tamu"] },
    { id: "demo-cp7", code: "TL2-009", title: "Toilet Lantai 2", area: "Lantai 2", divisi: "CLEANING", freq: "HOURLY", win: "08.00 - 16.00", dLat: -0.00003, dLng: -0.00007, items: ["Bersihkan wastafel & cermin", "Pel lantai toilet", "Isi ulang sabun cuci tangan"] },
    { id: "demo-cp8", code: "PRK-002", title: "Area Parkir", area: "Halaman Depan", divisi: "SECURITY", freq: "PATROL_2H", win: "07.00 - 23.00", dLat: 0.00014, dLng: 0.00011, items: ["Cek kerapian parkir kendaraan", "Pastikan area bebas orang mencurigakan", "Cek penerangan area parkir"] },
    { id: "demo-cp9", code: "GRT-001", title: "Gerbang Utama", area: "Pos Depan", divisi: "SECURITY", freq: "PATROL_2H", win: "00.00 - 24.00", dLat: 0.00018, dLng: 0.00005, items: ["Cek buku tamu & kartu identitas", "Pastikan gerbang berfungsi baik", "Pantau akses keluar-masuk kendaraan"] },
    { id: "demo-cp10", code: "HLM-003", title: "Halaman Belakang", area: "Area Belakang", divisi: "SECURITY", freq: "PATROL_2H", win: "07.00 - 23.00", dLat: -0.00015, dLng: -0.00009, items: ["Cek pagar belakang & pintu samping", "Periksa ruang genset & panel listrik", "Pastikan tidak ada kebocoran air"] },
    { id: "demo-cp11", code: "KOR-201", title: "Patroli Koridor Lt. 2", area: "Lantai 2", divisi: "SECURITY", freq: "PATROL_2H", win: "08.00 - 22.00", dLat: 0.00002, dLng: 0.00012, items: ["Cek kunci pintu ruangan selesai jam kerja", "Pastikan AC & lampu tidak menyala sia-sia", "Cek APAR pada posisinya"] },
    { id: "demo-cp12", code: "GNS-005", title: "Ruang Genset & Panel", area: "Samping Gedung", divisi: "SECURITY", freq: "PATROL_2H", win: "07.00 - 23.00", dLat: -0.00012, dLng: 0.00014, items: ["Cek kondisi panel listrik utama", "Pastikan pintu ruang genset terkunci", "Cek bau asap / panas berlebih"] },
  ];

  const checkpoints: WithId<CheckpointDoc>[] = cpSeeds.map((c, idx) => ({
    id: c.id,
    qrCode: c.code,
    title: c.title,
    area: c.area,
    division: c.divisi,
    frequency: c.freq,
    scheduleWindow: c.win,
    slaMinutes: 30,
    proofMode: "BEFORE_AFTER",
    routeOrder: idx + 1,
    checklistItems: c.items,
    latitude: Number((lat0 + c.dLat).toFixed(6)),
    longitude: Number((lng0 + c.dLng).toFixed(6)),
    radiusMeters: 50,
    createdByUid: "demo-spv",
    createdAt: baseTs,
    updatedAt: baseTs,
  }));

  // 3. 18 dari 20 Petugas Hadir Hari Ini (17 dalam area + 1 di luar area)
  const attendance: WithId<AttendanceLogDoc>[] = officerSeeds.slice(0, 18).map((o, idx) => {
    const outside = idx === 17;
    const min = String(58 - (idx % 12)).padStart(2, "0");
    const hr = idx < 12 ? "07" : idx < 16 ? "06" : "12";
    const angle = (idx / 18) * Math.PI * 2;
    const distDeg = outside ? 0.00075 : 0.00012 + (idx % 4) * 0.00006;
    return {
      id: `demo-att-${idx + 1}`,
      userId: o.id,
      userName: o.nama,
      nip: o.nip,
      division: o.divisi,
      dateKey: selectedDate,
      dateLabel: selectedDate,
      checkInTimeLabel: `${hr}:${min} WIB`,
      checkOutTimeLabel: idx < 4 ? "15:04 WIB" : undefined,
      gpsDistanceMeters: outside ? 82 : 11 + (idx % 24),
      insideGeofence: !outside,
      mockDetected: false,
      latitude: Number((lat0 + Math.cos(angle) * distDeg).toFixed(6)),
      longitude: Number((lng0 + Math.sin(angle) * distDeg).toFixed(6)),
      status: idx < 4 ? "CHECKED_OUT" : "CHECKED_IN",
      createdAt: fakeTs(new Date(now.getTime() - (idx + 1) * 600_000)),
      updatedAt: baseTs,
    };
  });

  // 4. Laporan Tugas Hari Ini (10 disetujui + 3 menunggu audit + 1 ditolak = 14 laporan realistis)
  const execSeeds: { cpIdx: number; uIdx: number; time: string; summary: string; status: ExecutionLogDoc["verificationStatus"]; rej?: string }[] = [
    { cpIdx: 0, uIdx: 0, time: "07:25 WIB", summary: "Pembersihan meja kerja & lantai R. Kerja Subbag Umum sesuai SOP.", status: "APPROVED" },
    { cpIdx: 1, uIdx: 1, time: "07:50 WIB", summary: "Pembersihan wastafel, cermin, kloset, dan pengisian sabun Toilet Lt.1.", status: "APPROVED" },
    { cpIdx: 2, uIdx: 2, time: "08:15 WIB", summary: "Pengepelan koridor utama lantai 1 dan pembersihan kaca pintu.", status: "APPROVED" },
    { cpIdx: 3, uIdx: 3, time: "08:40 WIB", summary: "Penataan kursi & pembersihan meja Ruang Rapat sebelum rapat pagi.", status: "PENDING" },
    { cpIdx: 7, uIdx: 12, time: "09:10 WIB", summary: "Patroli area parkir depan & pengecekan kendaraan dinas.", status: "APPROVED" },
    { cpIdx: 10, uIdx: 13, time: "09:35 WIB", summary: "Patroli koridor lantai 2 & pengecekan panel penerangan.", status: "APPROVED" },
    { cpIdx: 8, uIdx: 14, time: "10:05 WIB", summary: "Pemeriksaan pos gerbang utama dan validasi buku tamu.", status: "PENDING" },
    { cpIdx: 4, uIdx: 4, time: "10:25 WIB", summary: "Pembersihan debu rak & pengepelan lantai Ruang Arsip.", status: "APPROVED" },
    { cpIdx: 5, uIdx: 5, time: "10:50 WIB", summary: "Pembersihan area tunggu Lobby & meja Pelayanan Statistik Terpadu.", status: "APPROVED" },
    { cpIdx: 6, uIdx: 6, time: "11:15 WIB", summary: "Pembersihan berkala Toilet Lantai 2 & cek tisu.", status: "PENDING" },
    { cpIdx: 9, uIdx: 15, time: "11:40 WIB", summary: "Patroli halaman belakang, pagar keliling, dan pengecekan genset.", status: "APPROVED" },
    { cpIdx: 11, uIdx: 16, time: "12:10 WIB", summary: "Pemeriksaan ruang genset & panel listrik dalam kondisi aman.", status: "REJECTED", rej: "Foto panel listrik kurang jelas / buram, mohon ambil ulang." },
  ];

  const executions: WithId<ExecutionLogDoc>[] = execSeeds.map((e, idx) => {
    const cp = checkpoints[e.cpIdx]!;
    const u = officerSeeds[e.uIdx]!;
    return {
      id: `demo-exec-${idx + 1}`,
      userId: u.id,
      userName: u.nama,
      nip: u.nip,
      checkpointId: cp.id,
      dateKey: selectedDate,
      dateLabel: selectedDate,
      timeLabel: e.time,
      qrCode: cp.qrCode,
      locationName: cp.title,
      division: cp.division,
      summary: e.summary,
      checklistDone: cp.checklistItems.length,
      checklistTotal: cp.checklistItems.length,
      verificationStatus: e.status,
      proofMode: "BEFORE_AFTER",
      beforePhotoRef: makePhotoSvg(cp.title, `${u.nama} · ${e.time}`, "before"),
      afterPhotoRef: makePhotoSvg(cp.title, `Selesai · ${u.nama}`, "after"),
      gpsLabel: `Dalam Area (± ${12 + (idx % 15)} m)`,
      verifiedBy: e.status !== "PENDING" ? "demo-spv" : undefined,
      verifiedAt: e.status !== "PENDING" ? new Date(now.getTime() - (idx + 1) * 300_000).toISOString() : undefined,
      rejectionReason: e.rej,
      createdAt: fakeTs(new Date(now.getTime() - idx * 900_000)),
      updatedAt: baseTs,
    };
  });

  // 5. Insiden / SOS (2 aktif + 3 selesai)
  const incidents: WithId<IncidentTicketDoc>[] = [
    {
      id: "demo-inc-1",
      pelaporUid: "demo-u13",
      pelaporNama: "Andi Saputra (Security – SCT-001)",
      title: "Lampu Koridor Mati",
      location: "Koridor Lantai 2 (QR-014)",
      priority: "HIGH",
      description: "Lampu di koridor lantai 2 bagian timur mati (± 2 unit), mengganggu penerangan.",
      reportedAt: new Date(now.getTime() - 3_600_000).toISOString(),
      resolved: false,
      photoRef: makePhotoSvg("Lampu Koridor Mati", "Koridor Lantai 2 · Andi Saputra", "incident"),
      gpsLabel: `${lat0.toFixed(6)}, ${lng0.toFixed(6)}`,
      createdAt: fakeTs(new Date(now.getTime() - 3_600_000)),
      updatedAt: baseTs,
    },
    {
      id: "demo-inc-2",
      pelaporUid: "demo-u2",
      pelaporNama: "Rina Wulandari (Cleaning – CS-018)",
      title: "Genangan Air (AC Bocor)",
      location: "Ruang Arsip (QR-016)",
      priority: "SOS",
      description: "Terdapat kebocoran air dari unit AC di ruang arsip, lantai basah dan berpotensi licin.",
      reportedAt: new Date(now.getTime() - 5_400_000).toISOString(),
      resolved: false,
      photoRef: makePhotoSvg("AC Bocor — Ruang Arsip", "Perlu penanganan cepat · Rina Wulandari", "incident"),
      gpsLabel: `${lat0.toFixed(6)}, ${lng0.toFixed(6)}`,
      createdAt: fakeTs(new Date(now.getTime() - 5_400_000)),
      updatedAt: baseTs,
    },
    {
      id: "demo-inc-3",
      pelaporUid: "demo-u1",
      pelaporNama: "Siti Rahmawati",
      title: "Kran Wastafel Menetes",
      location: "Toilet Lantai 1 (TL1-008)",
      priority: "LOW",
      description: "Kran wastafel sisi kanan menetes terus, sudah ditangani teknisi.",
      reportedAt: new Date(now.getTime() - 86_400_000).toISOString(),
      resolved: true,
      createdAt: fakeTs(new Date(now.getTime() - 86_400_000)),
      updatedAt: baseTs,
    },
    {
      id: "demo-inc-4",
      pelaporUid: "demo-u15",
      pelaporNama: "Fahri Hidayat",
      title: "Sensor Palang Parkir Lambat",
      location: "Area Parkir (PRK-002)",
      priority: "HIGH",
      description: "Palang pintu parkir merespons lambat, sudah dilakukan reset modul.",
      reportedAt: new Date(now.getTime() - 172_800_000).toISOString(),
      resolved: true,
      createdAt: fakeTs(new Date(now.getTime() - 172_800_000)),
      updatedAt: baseTs,
    },
  ];

  // 6. Jadwal Shift Mingguan untuk minggu aktif
  const monday = addDaysKey(selectedDate, -((weekdayOf(selectedDate) + 6) % 7));
  const shifts: WithId<ShiftScheduleDoc>[] = [];
  for (let d = 0; d < 7; d++) {
    const dateKey = addDaysKey(monday, d);
    const dayLabel = DAY_NAMES[weekdayOf(dateKey)]!;
    for (const o of officerSeeds) {
      const isSun = weekdayOf(dateKey) === 0;
      const shiftName = isSun && o.divisi === "CLEANING" ? "Libur" : o.shift;
      shifts.push({
        id: `demo-sh-${o.id}-${dateKey}`,
        userId: o.id,
        dayLabel,
        dateLabel: dateKey,
        timeRange: shiftName === "Libur" ? "Libur" : o.range,
        shiftName,
        division: o.divisi,
        createdAt: baseTs,
        updatedAt: baseTs,
      });
    }
  }

  // 7. Buku Tamu (6 contoh kunjungan)
  const guests: WithId<GuestLogDoc>[] = [
    { id: "demo-g1", createdByUid: "demo-u15", officerName: "Fahri Hidayat", visitorName: "Drs. Hendra Gunawan", originAndPurpose: "Bappeda Bengkulu Tengah — Koordinasi Data Makro", badgeNumber: "V-001", checkInTime: "08:15 WIB", status: "INSIDE", idCardPhotoRef: makePhotoSvg("KTP Pengunjung", "Drs. Hendra Gunawan · Bappeda", "ktp"), createdAt: fakeTs(new Date(now.getTime() - 7_200_000)), updatedAt: baseTs },
    { id: "demo-g2", createdByUid: "demo-u15", officerName: "Fahri Hidayat", visitorName: "Sari Oktaviani, S.Kom", originAndPurpose: "Diskominfo — Sinkronisasi Portal Satu Data", badgeNumber: "V-002", checkInTime: "09:05 WIB", status: "INSIDE", idCardPhotoRef: makePhotoSvg("KTP Pengunjung", "Sari Oktaviani · Diskominfo", "ktp"), createdAt: fakeTs(new Date(now.getTime() - 5_400_000)), updatedAt: baseTs },
    { id: "demo-g3", createdByUid: "demo-u13", officerName: "Andi Saputra", visitorName: "M. Ridwan", originAndPurpose: "PT Telkom Indonesia — Pengecekan Jaringan Fiber", badgeNumber: "V-003", checkInTime: "09:40 WIB", checkOutTime: "11:10 WIB", status: "OUT", createdAt: fakeTs(new Date(now.getTime() - 4_200_000)), updatedAt: baseTs },
    { id: "demo-g4", createdByUid: "demo-u13", officerName: "Andi Saputra", visitorName: "Laila Rahmadani", originAndPurpose: "Universitas Bengkulu — Permintaan Data Penelitian", badgeNumber: "V-004", checkInTime: "10:00 WIB", checkOutTime: "11:30 WIB", status: "OUT", idCardPhotoRef: makePhotoSvg("KTP Pengunjung", "Laila Rahmadani · UNIB", "ktp"), createdAt: fakeTs(new Date(now.getTime() - 3_000_000)), updatedAt: baseTs },
    { id: "demo-g5", createdByUid: "demo-u15", officerName: "Fahri Hidayat", visitorName: "Bambang Sudjatmiko", originAndPurpose: "KPPN Bengkulu — Pengantaran Dokumen Anggaran", badgeNumber: "V-005", checkInTime: "10:45 WIB", status: "INSIDE", createdAt: fakeTs(new Date(now.getTime() - 1_800_000)), updatedAt: baseTs },
  ];

  // 8. Pengumuman (4 contoh riwayat)
  const broadcasts: WithId<BroadcastNotificationDoc>[] = [
    { id: "demo-b1", title: "Persiapan Ruang Rapat untuk Kunjungan BPS Provinsi", body: "Mohon tim Cleaning Service memastikan Ruang Rapat Lantai 2, Lobby PST, dan Toilet Lantai 1 sudah bersih dan rapi sebelum pukul 08.30 WIB.", targetDivision: "CLEANING", priority: "URGENT", senderUid: "demo-spv", senderName: "Andi Pratama, S.E.", senderRole: "SUPERVISOR", createdAt: fakeTs(new Date(now.getTime() - 3_600_000)) },
    { id: "demo-b2", title: "Peningkatan Patroli Area Parkir & Gerbang Utama", body: "Dimohon petugas Security melakukan pencatatan buku tamu lengkap beserta foto KTP untuk seluruh tamu luar instansi dan patroli rutin tiap 2 jam.", targetDivision: "SECURITY", priority: "URGENT", senderUid: "demo-spv", senderName: "Andi Pratama, S.E.", senderRole: "SUPERVISOR", createdAt: fakeTs(new Date(now.getTime() - 7_200_000)) },
    { id: "demo-b3", title: "Pengingat Foto Bukti Sebelum & Sesudah", body: "Pastikan setiap laporan tugas disertai foto Sebelum dan Sesudah yang terang dan jelas agar mempercepat proses validasi Supervisor.", targetDivision: "ALL", priority: "NORMAL", senderUid: "demo-spv", senderName: "Andi Pratama, S.E.", senderRole: "SUPERVISOR", createdAt: fakeTs(new Date(now.getTime() - 86_400_000)) },
    { id: "demo-b4", title: "Evaluasi Kinerja & KPI Bulanan", body: "Terima kasih atas kedisiplinan seluruh tenaga alih daya bulan ini. Capaian KPI gabungan saat ini berada di atas target 85%.", targetDivision: "ALL", priority: "NORMAL", senderUid: "demo-spv", senderName: "Andi Pratama, S.E.", senderRole: "MANAGER", createdAt: fakeTs(new Date(now.getTime() - 172_800_000)) },
  ];

  return { users, checkpoints, attendance, executions, incidents, shifts, guests, broadcasts };
}
