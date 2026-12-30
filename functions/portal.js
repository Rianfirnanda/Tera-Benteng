/**
 * Ringkasan untuk klien. Klien tidak boleh membaca data mentah, jadi di sini hanya ada angka,
 * nama titik, dan jenis insiden: tanpa nama petugas, foto, kontak, atau koordinat.
 */
const { score, monthEnd, addDays, millis, WIB } = require("./kpi");

const HOUR = 3_600_000;
const dayKey = (now) => new Date(now + WIB).toISOString().slice(0, 10);
const time = (ms) => new Date(ms + WIB).toISOString().slice(11, 16).replace(":", ".");
const isField = (u, roles) => u.role === "OFFICER" || roles[u.role]?.field === true;
const UNITS = ["CLEANING", "SECURITY"];

function todaySummary({ now, siteName, users, roles, shifts, attendance, checkpoints, executions, incidents }) {
  const today = dayKey(now);
  const field = users.filter((u) => u.status === "ACTIVE" && isField(u, roles));
  const working = new Set(shifts.filter((s) => s.dateLabel === today && String(s.timeRange).toLowerCase() !== "libur").map((s) => s.userId));
  const present = new Set(attendance.filter((a) => a.dateKey === today).map((a) => a.userId));
  const fine = executions.filter((e) => e.dateKey === today && e.verificationStatus !== "REJECTED");
  const done = new Set(fine.map((e) => e.checkpointId));
  return {
    dateKey: today,
    siteName,
    units: UNITS.map((d) => {
      const staff = field.filter((u) => u.divisi === d);
      const points = checkpoints.filter((c) => c.division === d);
      return {
        division: d,
        // Yang masuk di luar jadwal ikut dihitung, supaya tidak tertulis "2 dari 1".
        scheduled: staff.filter((u) => working.has(u.id) || present.has(u.id)).length,
        present: staff.filter((u) => present.has(u.id)).length,
        points: points.length,
        done: points.filter((c) => done.has(c.id)).length,
      };
    }),
    recent: fine.sort((a, b) => b.createdAt - a.createdAt).slice(0, 10)
      .map((e) => ({ place: String(e.locationName ?? "").slice(0, 120), time: time(millis(e.capturedAt) ?? e.createdAt), division: e.division, accepted: e.verificationStatus === "APPROVED" })),
    openIncidents: incidents.filter((i) => !i.resolved).slice(0, 10)
      .map((i) => ({ title: String(i.title ?? "").slice(0, 120), priority: i.priority, day: dayKey(i.createdAt), time: time(i.createdAt), handled: Boolean(i.picName) })),
  };
}

function monthSummary({ now, month, siteName, users, roles, vendors, attendance, executions, incidents, shifts }) {
  const today = dayKey(now);
  const start = `${month}-01`;
  const last = monthEnd(month);
  const end = last > today ? today : last;
  // Petugas yang sudah nonaktif tetap dihitung bila bekerja di bulan itu.
  const worked = new Set([...attendance, ...executions].map((x) => x.userId));
  const officers = users.filter((u) => isField(u, roles) && (u.status === "ACTIVE" || worked.has(u.id)));
  const of = (list) => score({ officers: list, attendance, executions, incidents, shifts, start, end, now });
  const names = [...new Set(officers.map((o) => vendors[o.id] ?? ""))].filter(Boolean).sort();
  return {
    month,
    siteName,
    closed: today > last,
    ...of(officers),
    units: UNITS.map((d) => ({ division: d, officers: officers.filter((o) => o.divisi === d).length, ...of(officers.filter((o) => o.divisi === d)) })).filter((u) => u.officers > 0),
    // Insiden adalah nilai bersama, jadi tidak dipakai untuk membandingkan vendor.
    vendors: names.map((name) => {
      const list = officers.filter((o) => vendors[o.id] === name);
      return { name, officers: list.length, ...score({ officers: list, attendance, executions, incidents: [], shifts, start, end, now }) };
    }).sort((a, b) => (b.kpi.total ?? -1) - (a.kpi.total ?? -1)),
  };
}

const rows = (snap) => snap.docs.map((d) => ({ id: d.id, ...d.data(), createdAt: millis(d.get("createdAt")) ?? 0 }));

async function basics(db) {
  const [users, roles, office] = await Promise.all([db.collection("users").get(), db.collection("roles").get(), db.collection("app_config").doc("office_geofence").get()]);
  return { users: rows(users), roles: Object.fromEntries(roles.docs.map((r) => [r.id, r.data()])), siteName: office.data()?.siteName ?? "" };
}

async function writeToday(db, now) {
  const today = dayKey(now);
  const [base, shifts, attendance, checkpoints, executions, incidents] = await Promise.all([
    basics(db),
    ...[
      db.collection("shift_schedules").where("dateLabel", "==", today),
      db.collection("attendance_logs").where("dateKey", "==", today),
      db.collection("checkpoints"),
      db.collection("execution_logs").where("dateKey", "==", today),
      db.collection("incident_tickets").where("resolved", "==", false),
    ].map((q) => q.get().then(rows)),
  ]);
  await db.collection("client_portal").doc("today").set({ ...todaySummary({ now, ...base, shifts, attendance, checkpoints, executions, incidents }), updatedAt: new Date(now) });
}

async function writeMonth(db, now, month) {
  const start = `${month}-01`;
  const last = monthEnd(month);
  const within = (name, field) => db.collection(name).where(field, ">=", start).where(field, "<=", last).get().then(rows);
  const [base, priv, attendance, executions, shifts, incidents] = await Promise.all([
    basics(db),
    db.collection("user_private").get(),
    within("attendance_logs", "dateKey"),
    within("execution_logs", "dateKey"),
    within("shift_schedules", "dateLabel"),
    db.collection("incident_tickets").where("createdAt", ">=", new Date(`${start}T00:00:00+07:00`)).where("createdAt", "<", new Date(`${addDays(last, 1)}T00:00:00+07:00`)).get().then(rows),
  ]);
  const vendors = Object.fromEntries(priv.docs.map((d) => [d.id, String(d.get("vendor") ?? "").trim()]));
  const summary = monthSummary({ now, month, ...base, vendors, attendance, executions, incidents, shifts });
  await db.collection("client_portal").doc(month).set({ ...summary, updatedAt: new Date(now) });
  return summary;
}

/** Bulan berjalan diperbarui berkala; bulan lalu ditutup sekali di awal bulan, lalu pengawas diberi tahu. */
async function run(db, now, deliver) {
  const month = dayKey(now).slice(0, 7);
  await writeMonth(db, now, month);
  const previous = addDays(`${month}-01`, -1).slice(0, 7);
  // Ditunggu sampai tanggal 4 pagi, karena laporan offline masih boleh menyusul tiga hari.
  if (now < Date.parse(`${month}-04T00:00:00+07:00`)) return;
  try {
    await db.collection("system_alerts").doc(`report_${previous}`).create({ at: new Date(now) });
  } catch (e) {
    if (e.code === 6) return;
    throw e;
  }
  try {
    await writeMonth(db, now, previous);
  } catch (e) {
    await db.collection("system_alerts").doc(`report_${previous}`).delete();
    throw e;
  }
  const label = new Date(`${previous}-01T00:00:00Z`).toLocaleDateString("id-ID", { month: "long", year: "numeric", timeZone: "UTC" });
  await deliver({
    to: (u) => u.can("recap"),
    data: { type: "report", id: `report_${previous}`, title: `Laporan ${label} siap`, body: "Buka Laporan & KPI di web untuk memeriksa dan menandatangani.", priority: "NORMAL" },
  });
}

module.exports = { todaySummary, monthSummary, writeToday, writeMonth, run, HOUR };
