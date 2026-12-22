import type { DashboardRole } from "./lib/types";
import type { IconName } from "./components/Icon";

export interface NavItem {
  path: string;
  label: string;
  icon: IconName;
  /** Modul pada Arahan §4 */
  module: string;
  /** Role yang boleh melihat menu ini. */
  roles: DashboardRole[];
  /** true = sudah diimplementasikan; false = placeholder. */
  ready: boolean;
}

const BOTH: DashboardRole[] = ["SUPERVISOR", "MANAGER"];

export const NAV_ITEMS: NavItem[] = [
  { path: "/beranda", label: "Beranda", icon: "home", module: "4.2", roles: BOTH, ready: true },
  { path: "/audit-foto", label: "Audit Foto", icon: "photo", module: "4.3", roles: BOTH, ready: true },
  { path: "/qr-checkpoint", label: "QR Checkpoint", icon: "qr", module: "4.4", roles: BOTH, ready: true },
  { path: "/jadwal-shift", label: "Jadwal Shift", icon: "calendar", module: "4.5", roles: BOTH, ready: true },
  { path: "/users", label: "Petugas", icon: "people", module: "4.6", roles: ["MANAGER"], ready: true },
  { path: "/buku-tamu", label: "Buku Tamu", icon: "book", module: "4.7", roles: BOTH, ready: true },
  { path: "/insiden", label: "Insiden & SOS", icon: "siren", module: "4.8", roles: BOTH, ready: true },
  { path: "/laporan", label: "Laporan KPI/SLA", icon: "chart", module: "4.9", roles: BOTH, ready: true },
  { path: "/broadcast", label: "Broadcast Notif", icon: "bell", module: "4.11", roles: BOTH, ready: true },
  { path: "/pengaturan", label: "Pengaturan GPS", icon: "settings", module: "4.10", roles: ["MANAGER"], ready: true },
];
