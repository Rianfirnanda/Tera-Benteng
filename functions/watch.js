/** Peringatan terlambat check-in dan patroli terlewat. Hitungannya murni, supaya bisa diuji. */

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const LATE_AFTER = 10 * MINUTE;
const LATE_WINDOW = 2 * HOUR;
const PATROL_GRACE = 30 * MINUTE;
const PERIOD = { HOURLY: HOUR, PATROL_2H: 2 * HOUR };
const STAFF = ["SUPERVISOR", "MANAGER"];

const dayKey = (ms) => new Date(ms + 7 * HOUR).toISOString().slice(0, 10);
const time = (ms) => new Date(ms + 7 * HOUR).toISOString().slice(11, 16).replace(":", ".");

/** Jam mulai shift dalam milidetik, dari "07.00 - 15.00 WIB" pada tanggal WIB. */
function shiftStart(key, range) {
  const m = /^\s*(\d{1,2})[.:](\d{2})/.exec(range ?? "");
  return m ? Date.parse(`${key}T${m[1].padStart(2, "0")}:${m[2]}:00+07:00`) : null;
}

/** Petugas yang shiftnya sudah mulai lebih dari sepuluh menit tetapi belum absen. */
function lateOfficers({ now, users, shifts, attendance }) {
  const today = dayKey(now);
  const present = new Set(attendance.filter((a) => a.dateKey === today).map((a) => a.userId));
  const active = new Map(users.filter((u) => u.role === "OFFICER" && u.status === "ACTIVE").map((u) => [u.id, u]));
  return shifts
    .filter((s) => s.dateLabel === today && active.has(s.userId) && !present.has(s.userId))
    .map((s) => ({ user: active.get(s.userId), start: shiftStart(today, s.timeRange), shift: s.shiftName }))
    .filter((x) => x.start !== null && now - x.start >= LATE_AFTER && now - x.start < LATE_AFTER + LATE_WINDOW)
    .map((x) => ({ ...x, alertId: `late_${x.user.id}_${today}` }));
}

/** Titik patroli yang lewat jadwalnya selama ada petugas unit itu yang sedang bertugas. */
function missedPatrols({ now, checkpoints, attendance, latest }) {
  return checkpoints.flatMap((c) => {
    const period = PERIOD[c.frequency];
    if (!period || c.division !== "SECURITY") return [];
    const onDuty = attendance.filter((a) => a.status === "CHECKED_IN" && a.division === c.division && now - a.createdAt < 16 * HOUR);
    if (onDuty.length === 0) return [];
    // Hitungan dimulai dari patroli terakhir, atau dari awal tugas bila belum ada patroli.
    const since = Math.max(latest[c.id] ?? 0, Math.min(...onDuty.map((a) => a.createdAt)));
    if (now - since < period + PATROL_GRACE) return [];
    const slot = Math.floor((now - since - PATROL_GRACE) / period);
    return [{ point: c, since, officers: onDuty.map((a) => a.userId), alertId: `patrol_${c.id}_${since}_${slot}` }];
  });
}

const latePush = ({ user, start, shift, alertId }) => ({
  to: (u) => STAFF.includes(u.role) || u.uid === user.id,
  data: { type: "late", id: alertId, title: `Terlambat check-in: ${user.nama}`, body: `${shift} mulai pukul ${time(start)} WIB.`, priority: "URGENT" },
});

const patrolPush = ({ point, since, officers, alertId }) => ({
  to: (u) => STAFF.includes(u.role) || officers.includes(u.uid),
  data: { type: "patrol", id: alertId, title: `Patroli terlewat: ${point.title}`, body: `Terakhir tercatat pukul ${time(since)} WIB.`, priority: "URGENT" },
});

/** Membaca data, lalu mengirim tiap peringatan satu kali saja. */
async function run(db, now, deliver) {
  const rows = (snap) => snap.docs.map((d) => ({ id: d.id, ...d.data(), createdAt: d.get("createdAt")?.toMillis?.() ?? 0 }));
  const [users, shifts, attendance, checkpoints, recent] = await Promise.all([
    db.collection("users").where("status", "==", "ACTIVE").get(),
    db.collection("shift_schedules").where("dateLabel", "==", dayKey(now)).get(),
    db.collection("attendance_logs").where("dateKey", ">=", dayKey(now - 24 * HOUR)).get(),
    db.collection("checkpoints").get(),
    db.collection("execution_logs").where("dateKey", ">=", dayKey(now - 24 * HOUR)).get(),
  ]).then((all) => all.map(rows));
  const latest = {};
  for (const r of recent) latest[r.checkpointId] = Math.max(latest[r.checkpointId] ?? 0, r.createdAt);

  const pushes = [
    ...lateOfficers({ now, users, shifts, attendance }).map((x) => [x.alertId, latePush(x)]),
    ...missedPatrols({ now, checkpoints, attendance, latest }).map((x) => [x.alertId, patrolPush(x)]),
  ];
  let sent = 0;
  for (const [id, push] of pushes) {
    try {
      await db.collection("system_alerts").doc(id).create({ at: new Date(now) });
    } catch (e) {
      if (e.code === 6) continue; // Sudah pernah dikirim.
      throw e;
    }
    await deliver(push);
    sent++;
  }
  return sent;
}

module.exports = { shiftStart, lateOfficers, missedPatrols, latePush, patrolPush, run };
