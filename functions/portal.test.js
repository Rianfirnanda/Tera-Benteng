const test = require("node:test");
const assert = require("node:assert/strict");
const { todaySummary, monthSummary } = require("./portal");

const at = (t) => Date.parse(`${t}:00+07:00`);
const users = [
  { id: "a", nama: "Budi Rahasia", role: "OFFICER", status: "ACTIVE", divisi: "CLEANING", nip: "N1", email: "budi@contoh.id" },
  { id: "b", nama: "Siti Rahasia", role: "OFFICER", status: "ACTIVE", divisi: "SECURITY" },
  { id: "m", nama: "Admin", role: "MANAGER", status: "ACTIVE", divisi: "CLEANING" },
];
const base = { users, roles: {}, siteName: "Kantor Utama" };
const report = (userId, dateKey, extra = {}) => ({ userId, userName: "Budi Rahasia", dateKey, checkpointId: "p1", locationName: "Lobi", division: "CLEANING", checklistDone: 3, checklistTotal: 4, verificationStatus: "APPROVED", createdAt: at(`${dateKey}T08:00`), afterPhotoRef: "executions/a/x.jpg", gpsLabel: "-3.7, 102.3", ...extra });

test("ringkasan klien tidak memuat nama petugas, foto, kontak, atau koordinat", () => {
  const out = JSON.stringify([
    todaySummary({
      ...base, now: at("2026-12-28T10:00"), shifts: [{ userId: "a", dateLabel: "2026-12-28", timeRange: "07.00 - 15.00 WIB" }],
      attendance: [{ userId: "a", userName: "Budi Rahasia", dateKey: "2026-12-28", latitude: -3.7 }], checkpoints: [{ id: "p1", division: "CLEANING" }],
      executions: [report("a", "2026-12-28")], incidents: [{ title: "Lampu mati", pelaporNama: "Siti Rahasia", description: "x", location: "Pos", priority: "LOW", createdAt: at("2026-12-28T09:00") }],
    }),
    monthSummary({ ...base, now: at("2026-12-28T10:00"), month: "2026-12", vendors: { a: "PT Bersih" }, attendance: [], executions: [report("a", "2026-12-28")], incidents: [], shifts: [] }),
  ]);
  for (const secret of ["Rahasia", "executions/", "@", "-3.7", "N1", "gpsLabel"]) assert.ok(!out.includes(secret), secret);
  assert.match(out, /Lobi/);
});

test("angka hari ini per unit", () => {
  const t = todaySummary({ ...base, now: at("2026-12-28T10:00"), shifts: [{ userId: "a", dateLabel: "2026-12-28", timeRange: "07.00 - 15.00 WIB" }, { userId: "b", dateLabel: "2026-12-28", timeRange: "Libur" }], attendance: [{ userId: "a", dateKey: "2026-12-28" }], checkpoints: [{ id: "p1", division: "CLEANING" }, { id: "p2", division: "CLEANING" }], executions: [report("a", "2026-12-28"), report("a", "2026-12-28", { checkpointId: "p2", verificationStatus: "REJECTED" })], incidents: [] });
  assert.deepEqual(t.units[0], { division: "CLEANING", scheduled: 1, present: 1, points: 2, done: 1 });
  assert.equal(t.units[1].scheduled, 0);
});

test("nilai bulanan, respons 15 menit, dan perbandingan vendor", () => {
  const shifts = ["2026-12-01", "2026-12-02"].flatMap((d) => ["a", "b"].map((userId) => ({ userId, dateLabel: d, timeRange: "07.00 - 15.00 WIB" })));
  const attendance = [{ userId: "a", dateKey: "2026-12-01" }, { userId: "a", dateKey: "2026-12-02" }, { userId: "b", dateKey: "2026-12-01" }];
  const incidents = [
    { createdAt: at("2026-12-01T08:00"), assignedAt: at("2026-12-01T08:10") },
    { createdAt: at("2026-12-01T08:00"), resolvedAt: at("2026-12-01T09:00") },
    { createdAt: at("2026-12-02T09:55") },
  ];
  const m = monthSummary({ ...base, now: at("2026-12-02T10:00"), month: "2026-12", vendors: { a: "PT Bersih", b: "PT Aman" }, attendance, executions: [report("a", "2026-12-01"), report("a", "2026-12-02", { verificationStatus: "REJECTED" })], incidents, shifts });
  assert.deepEqual(m.kpi, { attendance: 75, tasks: 75, quality: 50, incidents: 50, total: 65 });
  assert.deepEqual([m.counts.responded, m.counts.incidents, m.closed], [1, 2, false]);
  assert.deepEqual(m.vendors.map((v) => [v.name, v.kpi.attendance]), [["PT Bersih", 100], ["PT Aman", 50]]);
  const empty = monthSummary({ ...base, now: at("2027-01-05T10:00"), month: "2026-11", vendors: {}, attendance: [], executions: [], incidents: [], shifts: [] });
  assert.deepEqual([empty.kpi.total, empty.kpi.attendance, empty.closed], [null, null, true]);
});
