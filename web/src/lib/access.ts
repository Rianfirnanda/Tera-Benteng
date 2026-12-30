import type { Division, RoleDoc, UserProfileDoc } from "./types";

/** Hak akses yang bisa dibagikan. Daftarnya harus sama dengan firestore.rules dan aplikasi Android. */
export const PERMISSIONS = [
  { key: "monitor", label: "Melihat dashboard, kehadiran, dan jadwal", group: "Pemantauan" },
  { key: "recap", label: "Melihat laporan bulanan dan KPI", group: "Pemantauan" },
  { key: "reports", label: "Menerima atau meminta ulang laporan tugas", group: "Pekerjaan harian" },
  { key: "incidents", label: "Menangani insiden", group: "Pekerjaan harian" },
  { key: "guests", label: "Membuka dan mengisi buku tamu", group: "Pekerjaan harian" },
  { key: "broadcast", label: "Mengirim pengumuman", group: "Pekerjaan harian" },
  { key: "points", label: "Mengatur titik QR", group: "Pengelolaan" },
  { key: "schedules", label: "Mengatur jadwal dan jenis shift", group: "Pengelolaan" },
  { key: "people", label: "Menyetujui dan mengubah data petugas", group: "Pengelolaan" },
  { key: "private", label: "Melihat NIK, alamat, dan kontrak petugas", group: "Pengelolaan" },
  { key: "settings", label: "Mengatur lokasi kantor dan radius absen", group: "Pengelolaan" },
  { key: "client", label: "Hanya melihat portal klien, tanpa data petugas", group: "Klien" },
] as const;

export type Permission = (typeof PERMISSIONS)[number]["key"];
export type Roles = Record<string, RoleDoc>;

export const SUPERVISOR_DEFAULTS: Permission[] = ["monitor", "reports", "incidents", "guests", "broadcast", "points", "recap"];

export function permissionsOf(role: string, roles: Roles): Permission[] {
  if (role === "MANAGER") return PERMISSIONS.map((p) => p.key);
  if (role === "OFFICER") return [];
  return roles[role]?.permissions ?? (role === "SUPERVISOR" ? SUPERVISOR_DEFAULTS : []);
}

export function roleName(role: string, roles: Roles, divisi?: Division): string {
  if (role === "MANAGER") return "Admin";
  if (role === "OFFICER") return divisi ? `Petugas ${divisi === "SECURITY" ? "Security" : "Cleaning Service"}` : "Petugas";
  return roles[role]?.name ?? (role === "SUPERVISOR" ? "Supervisor" : "Peran sudah dihapus");
}

/** Bertugas di lapangan: ikut absen, dijadwalkan, dan dihitung dalam rekap. */
export const isField = (u: Pick<UserProfileDoc, "role">, roles: Roles) => u.role === "OFFICER" || roles[u.role]?.field === true;
