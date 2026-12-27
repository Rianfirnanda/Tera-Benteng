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
}

const BOTH: DashboardRole[] = ["SUPERVISOR", "MANAGER"];

export const NAV_ITEMS: NavItem[] = [
  { path: "/beranda", label: "Beranda", short: "Beranda", icon: "home", roles: BOTH, group: "Harian" },
  { path: "/laporan-tugas", label: "Laporan Tugas", short: "Laporan", icon: "photo", roles: BOTH, group: "Harian" },
  { path: "/kejadian", label: "Kejadian", short: "Kejadian", icon: "siren", roles: BOTH, group: "Harian" },
  { path: "/buku-tamu", label: "Buku Tamu", short: "Tamu", icon: "book", roles: BOTH, group: "Harian" },
  { path: "/pengumuman", label: "Pengumuman", short: "Pengumuman", icon: "bell", roles: BOTH, group: "Harian" },
  { path: "/petugas", label: "Petugas", short: "Petugas", icon: "people", roles: ["MANAGER"], group: "Kelola" },
  { path: "/jadwal", label: "Jadwal", short: "Jadwal", icon: "calendar", roles: BOTH, group: "Kelola" },
  { path: "/titik-qr", label: "Titik QR", short: "Titik QR", icon: "qr", roles: BOTH, group: "Kelola" },
  { path: "/rekap", label: "Rekap Bulanan", short: "Rekap", icon: "chart", roles: BOTH, group: "Kelola" },
  { path: "/lokasi", label: "Lokasi Kantor", short: "Lokasi", icon: "pin", roles: ["MANAGER"], group: "Kelola" },
];
