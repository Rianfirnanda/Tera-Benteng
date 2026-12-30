import type { ShiftTypeDoc, WithId } from "../lib/types";

export type ShiftType = Pick<WithId<ShiftTypeDoc>, "id" | "name" | "timeRange" | "order">;

/** Dipakai sampai ada jenis shift yang disimpan sendiri. */
export const DEFAULT_SHIFTS: ShiftType[] = [
  { id: "pagi", name: "Shift Pagi", timeRange: "07.00 - 15.00 WIB", order: 0 },
  { id: "sore", name: "Shift Sore", timeRange: "15.00 - 23.00 WIB", order: 1 },
  { id: "malam", name: "Shift Malam", timeRange: "23.00 - 07.00 WIB", order: 2 },
  { id: "libur", name: "Libur", timeRange: "Libur", order: 3 },
];

export const OFF = "Libur";
export const isOff = (s?: { shiftName: string; timeRange: string } | null) => !!s && (s.shiftName === OFF || s.timeRange === OFF);
export const makeRange = (start: string, end: string) => `${start.replace(":", ".")} - ${end.replace(":", ".")} WIB`;
export const hoursOf = (range: string): [string, string] | null => {
  const m = /^(\d{1,2})[.:](\d{2})\s*[-–]\s*(\d{1,2})[.:](\d{2})/.exec(range.trim());
  return m ? [`${m[1]!.padStart(2, "0")}:${m[2]}`, `${m[3]!.padStart(2, "0")}:${m[4]}`] : null;
};
export const shortRange = (range: string) => range.replace(/\s*WIB$/, "").replace(" - ", " – ");

/** Jadwal lama menyebut shift 15.00 "Shift Siang"; di mana-mana tampil sebagai Sore. */
export const shiftLabel = (name: string, range = "") =>
  name === "Shift Siang" && /^15/.test(range) ? "Shift Sore" : name;
export const shiftShort = (name: string, range = "") => shiftLabel(name, range).replace(/^Shift\s+/i, "");

/** Warna mengikuti jam mulai, jadi shift buatan sendiri juga langsung punya warna yang masuk akal. */
export function shiftTone(range: string): string {
  if (range === OFF) return "bg-surface-2 text-muted";
  const hours = hoursOf(range);
  const hour = Number(hours?.[0].slice(0, 2) ?? 7);
  // Selesai keesokan harinya berarti shift malam, walau mulainya sore (16.00 - 08.00).
  if (hours && hours[1] <= hours[0] && hours[1] !== "00:00") return "bg-[#E2E8F0] text-[#1E293B]";
  if (hour >= 4 && hour < 11) return "bg-[#FEF4DA] text-[#7D5206]";
  if (hour >= 11 && hour < 18) return "bg-[#E2EEFC] text-[#19539E]";
  return "bg-[#E2E8F0] text-[#1E293B]";
}
