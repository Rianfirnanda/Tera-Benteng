import type { DashboardRole } from "./lib/types";
import type { IconName } from "./components/Icon";

export interface NavItem {
  path: string;
  label: string;
  /** Untuk menu sempit. */
  short: string;
  icon: IconName;
  roles: DashboardRole[];
  group: "Harian" | "Kelola";
  /** Sub-menu di bawah "Pengaturan" (Buku Tamu, Pengumuman) supaya tetap bisa diakses. */
  sub?: boolean;
}

const BOTH: DashboardRole[] = ["SUPERVISOR", "MANAGER"];

/** 9 menu resmi (Brand Guideline TERA Benteng) + 2 sub-menu di bawah Pengaturan. Path/routing lama tidak diubah. */
export const NAV_ITEMS: NavItem[] = [
  { path: "/beranda", label: "Dashboard", short: "Dashboard", icon: "home", roles: BOTH, group: "Harian" },
  { path: "/monitoring-tugas", label: "Monitoring Tugas", short: "Monitoring", icon: "clipboard", roles: BOTH, group: "Harian" },
  { path: "/petugas", label: "Data Petugas", short: "Petugas", icon: "people", roles: ["MANAGER"], group: "Kelola" },
  { path: "/jadwal", label: "Jadwal & Penugasan", short: "Jadwal", icon: "calendar", roles: BOTH, group: "Kelola" },
  { path: "/titik-qr", label: "Titik QR", short: "Titik QR", icon: "qr", roles: BOTH, group: "Kelola" },
  { path: "/laporan-tugas", label: "Audit & Validasi", short: "Audit", icon: "photo", roles: BOTH, group: "Harian" },
  { path: "/kejadian", label: "Insiden / SOS", short: "Insiden", icon: "siren", roles: BOTH, group: "Harian" },
  { path: "/rekap", label: "Laporan & KPI", short: "Laporan", icon: "chart", roles: BOTH, group: "Kelola" },
  { path: "/lokasi", label: "Pengaturan", short: "Pengaturan", icon: "settings", roles: ["MANAGER"], group: "Kelola" },
  { path: "/buku-tamu", label: "Buku Tamu", short: "Tamu", icon: "book", roles: BOTH, group: "Harian", sub: true },
  { path: "/pengumuman", label: "Pengumuman", short: "Pengumuman", icon: "bell", roles: BOTH, group: "Harian", sub: true },
];
