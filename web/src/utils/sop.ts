import type { Division, Frequency, ProofMode } from "../lib/types";

export interface SopStep {
  no: number;
  tahapan: string;
  waktu: string;
  prosedur: string;
}

export interface QrSopPreset {
  id: string;
  label: string;
  division: Division;
  frequency: Frequency;
  scheduleWindow: string;
  slaMinutes: number;
  proofMode: ProofMode;
  summary: string;
  checklistItems: string[];
}

/** SOP 5.1 — Pelaksanaan Tugas Cleaning Service (PDF Halaman 4) */
export const SOP_CLEANING_STEPS: readonly SopStep[] = [
  {
    no: 1,
    tahapan: "Apel & Persiapan Alat",
    waktu: "15 menit sebelum shift",
    prosedur:
      "Memakai seragam lengkap, tanda pengenal, dan APD (sarung tangan, masker). Memeriksa stok chemical, kain lap mikrofiber (kode warna), dan mesin pembersih. Melakukan Check-in aplikasi.",
  },
  {
    no: 2,
    tahapan: "General Cleaning Pagi",
    waktu: "06.30 – 08.30 WIB",
    prosedur:
      "Prioritas area publik (Lobi, Koridor Utama, Toilet, Ruang Pimpinan). Memindai QR ruangan, membersihkan debu (dusting), menyapu, mengepel, mengosongkan tempat sampah, dan mengunggah foto akhir.",
  },
  {
    no: 3,
    tahapan: "Mobile Stand-by & Toilet Check",
    waktu: "Setiap 1 jam sekali",
    prosedur:
      "Memeriksa kebersihan, aroma, ketersediaan tisu/sabun, dan kekeringan lantai toilet. Memindai QR Toilet setiap jam dan mengunggah foto wastafel/lantai.",
  },
  {
    no: 4,
    tahapan: "Respon Keluhan / Reject",
    waktu: "Maks. 15 menit respon (selesai ≤ 30 mnt)",
    prosedur:
      "Segera menuju lokasi saat menerima notifikasi tiket kotor atau Reject Supervisor. Menyelesaikan pembersihan dan mengunggah foto perbaikan maksimal dalam 30 menit.",
  },
  {
    no: 5,
    tahapan: "Pembersihan Alat & Check-Out",
    waktu: "15 menit sebelum pulang",
    prosedur:
      "Mencuci kain pel/lap, menata peralatan di ruang janitor, memastikan tidak ada sampah tertinggal, lalu melakukan Check-out di aplikasi.",
  },
];

/** SOP 5.2 — Pelaksanaan Tugas Security / Satuan Pengamanan (PDF Halaman 4) */
export const SOP_SECURITY_STEPS: readonly SopStep[] = [
  {
    no: 1,
    tahapan: "Serah Terima Shift",
    waktu: "15 menit sebelum shift",
    prosedur:
      "Melaksanakan apel pergantian jaga, memeriksa buku mutasi, mengecek jumlah kunci ruangan, HT, senter, dan inventaris pos. Melakukan Check-in GPS di pos jaga.",
  },
  {
    no: 2,
    tahapan: "Penjagaan Akses & Tamu",
    waktu: "Kontinu (Jam Kerja)",
    prosedur:
      "Menerapkan 3S (Senyum, Sapa, Salam), memeriksa barang bawaan mencurigakan, menginput data tamu/kurir ke Logbook Digital, dan menukar kartu identitas dengan Visitor Pass.",
  },
  {
    no: 3,
    tahapan: "Patroli Rutin (Guard Tour)",
    waktu: "Per 2 jam (Siang) / Per 1 jam (Malam)",
    prosedur:
      "Menyusuri seluruh titik patroli sesuai urutan rute, memindai tag QR, memeriksa segel pintu, lampu, panel listrik, keran air, serta memotret kondisi area.",
  },
  {
    no: 4,
    tahapan: "Penanganan Insiden & Darurat",
    waktu: "Seketika saat kejadian",
    prosedur:
      "Mengamankan lokasi kejadian, menekan tombol SOS / Lapor Insiden di aplikasi, mendokumentasikan foto/kronologi, dan berkoordinasi dengan Danru/Manajemen Gedung.",
  },
  {
    no: 5,
    tahapan: "Penguncian Gedung & Check-Out",
    waktu: "Akhir Jam Operasional",
    prosedur:
      "Memastikan seluruh pintu akses terkunci rapat, perangkat elektronik yang tidak terpakai telah dimatikan, mengisi laporan akhir shift, dan melakukan Check-out.",
  },
];

/** Preset Template Checklist & Frekuensi Otomatis saat Tambah/Edit Titik QR */
export const QR_SOP_PRESETS: readonly QrSopPreset[] = [
  {
    id: "cs-general-pagi",
    label: "General Cleaning Pagi (06.30–08.30)",
    division: "CLEANING",
    frequency: "DAILY",
    scheduleWindow: "06.30 - 08.30 WIB",
    slaMinutes: 30,
    proofMode: "AFTER_ONLY",
    summary: "Prioritas area publik (Lobi, Koridor, Toilet, Ruang Pimpinan), foto akhir wajib.",
    checklistItems: [
      "Membersihkan debu (dusting) meja & permukaan",
      "Menyapu dan mengepel lantai ruangan",
      "Mengosongkan tempat sampah",
      "Memastikan area publik rapi dan bersih",
    ],
  },
  {
    id: "cs-toilet-hourly",
    label: "Mobile Stand-by & Toilet Check (Tiap 1 Jam)",
    division: "CLEANING",
    frequency: "HOURLY",
    scheduleWindow: "Setiap 1 jam (07.00 - 15.00 WIB)",
    slaMinutes: 15,
    proofMode: "AFTER_ONLY",
    summary: "Cek kebersihan, aroma, tisu/sabun, kekeringan lantai, foto wastafel/lantai.",
    checklistItems: [
      "Memeriksa kebersihan dan aroma ruangan",
      "Memeriksa ketersediaan tisu dan sabun",
      "Memeriksa kekeringan lantai toilet",
      "Mengunggah foto bukti wastafel dan lantai",
    ],
  },
  {
    id: "cs-reject-sla",
    label: "Respon Keluhan / Reject (SLA ≤ 30 mnt)",
    division: "CLEANING",
    frequency: "DAILY",
    scheduleWindow: "Respon ≤ 15 mnt · Selesai ≤ 30 mnt",
    slaMinutes: 30,
    proofMode: "BEFORE_AFTER",
    summary: "Respon maks. 15 menit, perbaikan & foto Sebelum–Sesudah selesai ≤ 30 menit.",
    checklistItems: [
      "Tiba di lokasi maksimal 15 menit sejak tiket masuk",
      "Dokumentasikan kondisi awal (foto Sebelum)",
      "Lakukan pembersihan perbaikan sesuai standar",
      "Unggah foto hasil perbaikan (foto Sesudah) ≤ 30 menit",
    ],
  },
  {
    id: "sec-patrol-siang",
    label: "Patroli Rutin Siang (Per 2 Jam)",
    division: "SECURITY",
    frequency: "PATROL_2H",
    scheduleWindow: "Per 2 jam · Siang (07.00 - 19.00 WIB)",
    slaMinutes: 20,
    proofMode: "AFTER_ONLY",
    summary: "Guard tour siang per 2 jam: cek segel pintu, lampu, panel listrik, keran air.",
    checklistItems: [
      "Memeriksa segel dan kunci pintu akses",
      "Memeriksa kondisi lampu penerangan",
      "Memeriksa panel listrik dan keran air",
      "Memotret kondisi aktual area patroli",
    ],
  },
  {
    id: "sec-patrol-malam",
    label: "Patroli Rutin Malam (Per 1 Jam)",
    division: "SECURITY",
    frequency: "HOURLY",
    scheduleWindow: "Per 1 jam · Malam (19.00 - 07.00 WIB)",
    slaMinutes: 15,
    proofMode: "AFTER_ONLY",
    summary: "Guard tour malam per 1 jam: cek keamanan menyeluruh & foto kondisi area.",
    checklistItems: [
      "Memeriksa segel dan kunci seluruh pintu luar/dalam",
      "Memeriksa lampu, panel listrik, dan keran air",
      "Memastikan titik rawan (server/genset/parkir) aman",
      "Memotret kondisi aktual area patroli malam",
    ],
  },
  {
    id: "sec-akses-tamu",
    label: "Penjagaan Akses & Tamu (Kontinu)",
    division: "SECURITY",
    frequency: "DAILY",
    scheduleWindow: "Kontinu (Jam Kerja)",
    slaMinutes: 15,
    proofMode: "AFTER_ONLY",
    summary: "3S, cek barang bawaan, input Logbook Digital, tukar identitas ke Visitor Pass.",
    checklistItems: [
      "Menerapkan 3S (Senyum, Sapa, Salam)",
      "Memeriksa barang bawaan mencurigakan",
      "Menginput data tamu/kurir ke Logbook Digital",
      "Menukar kartu identitas dengan Visitor Pass",
    ],
  },
  {
    id: "sec-penguncian",
    label: "Penguncian Gedung (Akhir Operasional)",
    division: "SECURITY",
    frequency: "DAILY",
    scheduleWindow: "Akhir Jam Operasional",
    slaMinutes: 20,
    proofMode: "AFTER_ONLY",
    summary: "Kunci rapat seluruh akses pintu, matikan elektronik tak terpakai, laporan akhir shift.",
    checklistItems: [
      "Memastikan seluruh pintu akses terkunci rapat",
      "Mematikan perangkat elektronik yang tidak terpakai",
      "Memeriksa panel listrik dan keran air",
      "Mengisi laporan akhir shift dan Check-out",
    ],
  },
];

/** Kurangi 15 menit dari string jam awal seperti "07.00 - 15.00 WIB" → "06.45 WIB". */
export function computeMinus15MinLabel(timeRange: string): string | null {
  const m = timeRange.match(/(\d{1,2})[.:](\d{2})/);
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (!Number.isFinite(h) || !Number.isFinite(min)) return null;
  let total = h * 60 + min - 15;
  if (total < 0) total += 24 * 60;
  const rh = String(Math.floor(total / 60) % 24).padStart(2, "0");
  const rm = String(total % 60).padStart(2, "0");
  return `${rh}.${rm} WIB`;
}

export function getShiftSopSummary(
  division: Division,
  shiftName: string,
  timeRange: string,
): { apelLabel: string; targetLabel: string; phases: string[] } {
  const tMinus15 = computeMinus15MinLabel(timeRange);
  const isNight =
    shiftName.toLowerCase().includes("malam") || timeRange.trim().startsWith("23");

  if (division === "SECURITY") {
    const patrol = isNight ? "Patroli per 1 jam (Malam)" : "Patroli per 2 jam (Siang)";
    return {
      apelLabel: tMinus15 ? `Serah terima ${tMinus15} (T-15 mnt)` : "Serah terima T-15 mnt",
      targetLabel: patrol,
      phases: [
        "Serah Terima Shift (T-15 mnt)",
        "Penjagaan Akses & Tamu (Kontinu)",
        patrol,
        "Penguncian Gedung & Check-Out",
      ],
    };
  }

  return {
    apelLabel: tMinus15 ? `Apel & alat ${tMinus15} (T-15 mnt)` : "Apel & alat T-15 mnt",
    targetLabel: "Gen. Cleaning 06.30–08.30 · Toilet Check/1 jam",
    phases: [
      "Apel & Persiapan Alat (T-15 mnt)",
      "General Cleaning Pagi (06.30–08.30)",
      "Toilet Check (Tiap 1 jam)",
      "Pembersihan Alat & Check-Out (T-15 mnt)",
    ],
  };
}
