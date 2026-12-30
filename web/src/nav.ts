import type { Permission } from "./lib/access";
import type { IconName } from "./components/Icon";

export interface NavItem {
  path: string;
  label: string;
  /** Untuk menu sempit. */
  short: string;
  icon: IconName;
  /** Hak yang dibutuhkan untuk membukanya. */
  need: Permission;
  group: "Harian" | "Kelola";
  /** Sub-menu di bawah "Pengaturan" (Buku Tamu, Pengumuman) supaya tetap bisa diakses. */
  sub?: boolean;
}

/** 9 menu resmi (Brand Guideline AKUSO) + 2 sub-menu di bawah Pengaturan. Path/routing lama tidak diubah. */
export const NAV_ITEMS: NavItem[] = [
  { path: "/beranda", label: "Dashboard", short: "Dashboard", icon: "home", need: "monitor", group: "Harian" },
  { path: "/monitoring-tugas", label: "Monitoring Tugas", short: "Monitoring", icon: "clipboard", need: "monitor", group: "Harian" },
  { path: "/petugas", label: "Data Petugas", short: "Petugas", icon: "people", need: "people", group: "Kelola" },
  { path: "/jadwal", label: "Jadwal & Penugasan", short: "Jadwal", icon: "calendar", need: "monitor", group: "Kelola" },
  { path: "/titik-qr", label: "Titik QR", short: "Titik QR", icon: "qr", need: "points", group: "Kelola" },
  { path: "/laporan-tugas", label: "Audit & Validasi", short: "Audit", icon: "photo", need: "reports", group: "Harian" },
  { path: "/kejadian", label: "Insiden / SOS", short: "Insiden", icon: "siren", need: "incidents", group: "Harian" },
  { path: "/rekap", label: "Laporan & KPI", short: "Laporan", icon: "chart", need: "recap", group: "Kelola" },
  { path: "/lokasi", label: "Pengaturan", short: "Pengaturan", icon: "settings", need: "settings", group: "Kelola" },
  { path: "/klien", label: "Portal Klien", short: "Klien", icon: "eye", need: "client", group: "Harian", sub: true },
  { path: "/buku-tamu", label: "Buku Tamu", short: "Tamu", icon: "book", need: "guests", group: "Harian", sub: true },
  { path: "/pengumuman", label: "Pengumuman", short: "Pengumuman", icon: "bell", need: "broadcast", group: "Harian", sub: true },
];
