/** Nilai kinerja, sama dengan web/src/utils/sla.ts. Komponen tanpa data bernilai null dan bobotnya dibagi ke yang lain. */

const DAY = 86_400_000;
const WIB = 7 * 3_600_000;
const WEIGHTS = { attendance: 0.25, tasks: 0.35, quality: 0.25, incidents: 0.15 };
const RESPONSE_LIMIT = 15 * 60_000;

const key = (ms) => new Date(ms).toISOString().slice(0, 10);
const addDays = (k, n) => key(Date.parse(k) + n * DAY);
const monthEnd = (month) => {
  const [y, m] = month.split("-").map(Number);
  return key(Date.UTC(y, m, 0));
};
const millis = (t) => (typeof t === "number" ? t : t?.toMillis?.() ?? null);

/** Hari kerja: ikut jadwal kalau ada, kalau tidak Senin sampai Jumat. */
function expectedDays(shifts, start, end) {
  const planned = new Map(shifts.filter((s) => s.dateLabel >= start && s.dateLabel <= end).map((s) => [s.dateLabel, String(s.timeRange).toLowerCase() !== "libur"]));
  let n = 0;
  for (let d = start; d <= end; d = addDays(d, 1)) {
    const weekday = new Date(`${d}T00:00:00Z`).getUTCDay();
    if (planned.get(d) ?? (weekday >= 1 && weekday <= 5)) n++;
  }
  return n;
}

/** Insiden yang mulai ditangani dalam 15 menit. Yang masih baru belum dihitung. */
function responded(incidents, now) {
  const judged = incidents.map((i) => ({ from: millis(i.createdAt), to: millis(i.assignedAt) ?? millis(i.resolvedAt) }))
    .filter((i) => i.from !== null && (i.to !== null || now - i.from >= RESPONSE_LIMIT));
  return { done: judged.filter((i) => i.to !== null && i.to - i.from <= RESPONSE_LIMIT).length, total: judged.length };
}

function score({ officers, attendance, executions, incidents, shifts, start, end, now }) {
  const ids = new Set(officers.map((o) => o.id));
  const mine = (list) => list.filter((x) => ids.has(x.userId));
  const present = new Set(mine(attendance).map((a) => `${a.userId}_${a.dateKey}`)).size;
  const expected = officers.reduce((n, o) => n + expectedDays(shifts.filter((s) => s.userId === o.id), start, end), 0);
  const reports = mine(executions);
  const count = (status) => reports.filter((e) => e.verificationStatus === status).length;
  const sum = (field) => reports.reduce((n, e) => n + (e[field] ?? 0), 0);
  const [accepted, rejected, pending] = ["APPROVED", "REJECTED", "PENDING"].map(count);
  const response = responded(incidents, now);
  const share = (n, d) => (d > 0 ? Math.round(Math.min(1, n / d) * 1000) / 10 : null);
  const active = present > 0 || reports.length > 0;
  const parts = {
    attendance: active ? share(present, expected) : null,
    tasks: share(sum("checklistDone"), sum("checklistTotal")),
    quality: share(accepted, accepted + rejected),
    incidents: share(response.done, response.total),
  };
  const known = Object.keys(WEIGHTS).filter((k) => parts[k] !== null);
  const weight = known.reduce((n, k) => n + WEIGHTS[k], 0);
  const total = active && weight > 0 ? Math.round((known.reduce((n, k) => n + parts[k] * WEIGHTS[k], 0) / weight) * 10) / 10 : null;
  return { kpi: { ...parts, total }, counts: { present, expected, sent: reports.length, accepted, rejected, pending, incidents: response.total, responded: response.done } };
}

module.exports = { score, expectedDays, responded, monthEnd, addDays, millis, DAY, WIB };
