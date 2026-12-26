import type { Division, Frequency, ProofMode } from "../lib/types";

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
export const QR_SOP_PRESETS: readonly QrSopPreset[] = [
  {
    id: "cs-general-pagi",
    label: "Bersih-bersih pagi",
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
    label: "Cek toilet",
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
    label: "Keluhan",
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
    label: "Patroli siang",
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
    label: "Patroli malam",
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
    label: "Penjagaan tamu",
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
    label: "Kunci gedung",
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

