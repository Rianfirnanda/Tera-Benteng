import type {
  AttendanceLogDoc,
  ExecutionLogDoc,
  IncidentTicketDoc,
  ShiftScheduleDoc,
  UserProfileDoc,
  WithId,
} from "../lib/types";
import { addDaysKey, millis, normalizeDateLabel, weekdayOf } from "./date";

export const KPI_WEIGHTS = { attendance: 0.25, tasks: 0.35, quality: 0.25, incidents: 0.15 } as const;

/** Target respons insiden dari rancangan. */
export const RESPONSE_LIMIT = 15 * 60_000;

/** Insiden yang mulai ditangani dalam 15 menit. Yang masih baru belum dinilai. */
export function respondedInTime(incidents: IncidentTicketDoc[], now = Date.now()) {
  const judged = incidents.filter((i) => i.createdAt)
    .map((i) => ({ from: millis(i.createdAt), to: (i.assignedAt ?? i.resolvedAt)?.toMillis?.() ?? null }))
    .filter((i) => i.to !== null || now - i.from >= RESPONSE_LIMIT);
  return { done: judged.filter((i) => i.to !== null && i.to - i.from <= RESPONSE_LIMIT).length, total: judged.length };
}

export interface OfficerRow {
  user: WithId<UserProfileDoc>;
  present: number;
  expected: number;
  sent: number;
  accepted: number;
  rejected: number;
  score: number;
}

const ratio = (num: number, den: number, empty: number) => (den > 0 ? Math.min(1, num / den) : empty);

/** Hari yang seharusnya masuk: ikut jadwal kalau ada, kalau tidak Senin–Jumat. */
export function expectedDays(shifts: ShiftScheduleDoc[], start: string, end: string): number {
  const scheduled = new Map<string, boolean>();
  for (const s of shifts) {
    const key = normalizeDateLabel(s.dateLabel);
    if (key && key >= start && key <= end) scheduled.set(key, s.timeRange.toLowerCase() !== "libur");
  }
  let n = 0;
  for (let d = start; d <= end; d = addDaysKey(d, 1)) {
    const weekday = weekdayOf(d);
    if (scheduled.get(d) ?? (weekday >= 1 && weekday <= 5)) n++;
  }
  return n;
}

export function officerRows(p: {
  officers: WithId<UserProfileDoc>[];
  attendance: AttendanceLogDoc[];
  executions: ExecutionLogDoc[];
  incidents: IncidentTicketDoc[];
  shifts: ShiftScheduleDoc[];
  start: string;
  end: string;
}): OfficerRow[] {
  // Penanganan kejadian adalah nilai tim, sama untuk semua petugas.
  const response = respondedInTime(p.incidents);
  const incidentScore = ratio(response.done, response.total, 1);
  return p.officers
    .map((user) => {
      const present = new Set(p.attendance.filter((a) => a.userId === user.id).map((a) => a.dateKey)).size;
      const expected = expectedDays(p.shifts.filter((s) => s.userId === user.id), p.start, p.end);
      const mine = p.executions.filter((e) => e.userId === user.id);
      const accepted = mine.filter((e) => e.verificationStatus === "APPROVED").length;
      const rejected = mine.filter((e) => e.verificationStatus === "REJECTED").length;
      const done = mine.reduce((s, e) => s + e.checklistDone, 0);
      const total = mine.reduce((s, e) => s + e.checklistTotal, 0);
      const score = Math.round(
        100 *
          (ratio(present, expected, 1) * KPI_WEIGHTS.attendance +
            ratio(done, total, 0) * KPI_WEIGHTS.tasks +
            ratio(accepted, accepted + rejected, mine.length > 0 ? 1 : 0) * KPI_WEIGHTS.quality +
            incidentScore * KPI_WEIGHTS.incidents),
      );
      return { user, present, expected, sent: mine.length, accepted, rejected, score };
    })
    .sort((a, b) => b.score - a.score || a.user.nama.localeCompare(b.user.nama));
}

export interface MonthScores {
  attendance: number | null;
  tasks: number | null;
  quality: number | null;
  incidents: number | null;
  /** Gabungan berbobot dari komponen yang ada datanya. */
  total: number | null;
}

/** Nilai satu bulan. Komponen tanpa data bernilai null, bukan angka perkiraan. */
export function monthScores(p: { rows: OfficerRow[]; executions: ExecutionLogDoc[]; incidents: IncidentTicketDoc[] }): MonthScores {
  const share = (n: number, d: number) => (d > 0 ? Math.min(100, (n / d) * 100) : null);
  const sum = <T,>(list: T[], f: (x: T) => number) => list.reduce((n, x) => n + f(x), 0);
  const active = p.executions.length > 0 || sum(p.rows, (r) => r.present) > 0;
  const accepted = p.executions.filter((e) => e.verificationStatus === "APPROVED").length;
  const rejected = p.executions.filter((e) => e.verificationStatus === "REJECTED").length;
  const response = respondedInTime(p.incidents);
  const s = {
    attendance: active ? share(sum(p.rows, (r) => r.present), sum(p.rows, (r) => r.expected)) : null,
    tasks: share(sum(p.executions, (e) => e.checklistDone), sum(p.executions, (e) => e.checklistTotal)),
    quality: share(accepted, accepted + rejected),
    incidents: share(response.done, response.total),
  };
  const known = (Object.keys(KPI_WEIGHTS) as (keyof typeof KPI_WEIGHTS)[]).filter((k) => s[k] !== null);
  const weight = sum(known, (k) => KPI_WEIGHTS[k]);
  return { ...s, total: active && weight > 0 ? sum(known, (k) => s[k]! * KPI_WEIGHTS[k]) / weight : null };
}
