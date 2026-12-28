import { COLLECTIONS } from "./types";

/**
 * Isian yang dianggap selalu ada oleh halaman. Dokumen lama atau yang diubah langsung di Firebase
 * kadang tidak lengkap; tanpa ini satu dokumen saja bisa membuat satu halaman gagal tampil.
 */
const REQUIRED: Record<string, Record<string, unknown>> = {
  [COLLECTIONS.users]: {
    nama: "Tanpa nama", nip: "", email: "", divisi: "CLEANING", role: "OFFICER", jabatan: "", siteId: "", siteName: "",
    shiftCode: "", shiftTimeRange: "", zoneName: "", supervisorName: "", deviceId: "", status: "PENDING",
  },
  [COLLECTIONS.checkpoints]: { qrCode: "", title: "Tanpa nama", area: "", division: "CLEANING", frequency: "DAILY", scheduleWindow: "", routeOrder: 0, checklistItems: [] },
  [COLLECTIONS.shiftSchedules]: { userId: "", dateLabel: "", timeRange: "", shiftName: "", division: "CLEANING" },
  [COLLECTIONS.attendanceLogs]: { userId: "", userName: "", dateKey: "", checkInTimeLabel: "" },
  [COLLECTIONS.executionLogs]: { userId: "", userName: "", checkpointId: "", dateKey: "", timeLabel: "", locationName: "", division: "CLEANING", summary: "", verificationStatus: "PENDING" },
};

export function complete<T>(collection: string, data: object): T {
  const required = REQUIRED[collection];
  if (!required) return data as T;
  const out: Record<string, unknown> = { ...data };
  for (const [key, value] of Object.entries(required)) out[key] ??= value;
  return out as T;
}
