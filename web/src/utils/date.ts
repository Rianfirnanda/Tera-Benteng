/** Semua tanggal dihitung dalam WIB, sama dengan aplikasi Android dan aturan server. */
const TZ = "Asia/Jakarta";

/** `YYYY-MM-DD`, format `dateKey` di Firestore. */
export function toDateKey(d: Date = new Date()): string {
  return d.toLocaleDateString("en-CA", { timeZone: TZ });
}

export function daysAgoKey(n: number): string {
  return addDaysKey(toDateKey(), -n);
}

export function addDaysKey(key: string, n: number): string {
  const d = new Date(`${key}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** 0 = Minggu ... 6 = Sabtu */
export function weekdayOf(key: string): number {
  return new Date(`${key}T00:00:00Z`).getUTCDay();
}

export function formatDateKey(key: string, opts: Intl.DateTimeFormatOptions = {}): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return key;
  return new Date(`${key}T00:00:00Z`).toLocaleDateString("id-ID", {
    timeZone: "UTC", weekday: "short", day: "numeric", month: "short", ...opts,
  });
}

export function formatDateTime(d?: { toDate: () => Date } | null): string {
  if (!d) return "Baru saja";
  return d.toDate().toLocaleString("id-ID", {
    timeZone: TZ, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit",
  });
}

const MONTHS = ["jan", "feb", "mar", "apr", "mei", "jun", "jul", "ag", "sep", "okt", "nov", "des"];

/** Jadwal lama dari HP memakai "21 Des 2026"; jadwal dari web memakai "2026-12-21". */
export function normalizeDateLabel(label: string): string | null {
  const s = label.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const m = s.match(/^(\d{1,2})\s+([A-Za-z]{3,})\s+(\d{4})$/);
  const month = m ? MONTHS.findIndex((x) => m[2].toLowerCase().startsWith(x)) + 1 : 0;
  return m && month ? `${m[3]}-${String(month).padStart(2, "0")}-${m[1].padStart(2, "0")}` : null;
}

/** Milidetik untuk pengurutan; dokumen yang waktunya belum diisi server dianggap paling baru. */
export function millis(t?: { toMillis?: () => number } | null): number {
  return t?.toMillis?.() ?? Number.MAX_SAFE_INTEGER;
}

/** "07.10 WIB" menjadi "07.10"; semua jam di aplikasi ini WIB. */
export const clock = (label?: string | null) => label?.replace(/\s*WIB$/, "") ?? "–";
