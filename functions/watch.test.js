const test = require("node:test");
const assert = require("node:assert");
const watch = require("./watch");
const { can } = require("./push");

const at = (t) => Date.parse(`2026-12-28T${t}:00+07:00`);
const users = [
  { id: "a", nama: "Budi", role: "OFFICER", status: "ACTIVE" },
  { id: "b", nama: "Siti", role: "OFFICER", status: "ACTIVE" },
  { id: "c", nama: "Lama", role: "OFFICER", status: "INACTIVE" },
];
const shift = (userId, timeRange, dateLabel = "2026-12-28") => ({ userId, timeRange, dateLabel, shiftName: "Shift Pagi" });

test("terlambat dihitung setelah sepuluh menit, sekali, dan tidak untuk yang libur atau sudah absen", () => {
  const shifts = [shift("a", "07.00 - 15.00 WIB"), shift("b", "07.00 - 15.00 WIB"), shift("c", "07.00 - 15.00 WIB"), shift("a", "Libur"), shift("a", "07.00", "2026-12-27")];
  const late = (now) => watch.lateOfficers({ now, users, shifts, attendance: [{ userId: "b", dateKey: "2026-12-28" }] }).map((x) => x.alertId);
  assert.deepEqual(late(at("07:09")), []);
  assert.deepEqual(late(at("07:10")), ["late_a_2026-12-28"]);
  assert.deepEqual(late(at("09:15")), []);
});

test("patroli terlewat hanya selama ada petugas bertugas", () => {
  const checkpoints = [{ id: "p", title: "Gerbang", frequency: "PATROL_2H", division: "SECURITY" }, { id: "q", title: "Lobi", frequency: "DAILY", division: "SECURITY" }];
  const duty = [{ userId: "a", status: "CHECKED_IN", division: "SECURITY", createdAt: at("07:00") }];
  const missed = (now, attendance = duty, latest = {}) => watch.missedPatrols({ now, checkpoints, attendance, latest });
  assert.equal(missed(at("09:29")).length, 0);
  assert.equal(missed(at("09:30")).length, 1);
  assert.equal(missed(at("09:30"))[0].alertId, missed(at("10:00"))[0].alertId);
  assert.notEqual(missed(at("09:30"))[0].alertId, missed(at("11:30"))[0].alertId);
  assert.equal(missed(at("09:30"), duty, { p: at("08:00") }).length, 0);
  assert.equal(missed(at("09:30"), [{ ...duty[0], status: "CHECKED_OUT" }]).length, 0);
});

test("penerima: pengawas dan petugas yang bersangkutan", () => {
  const push = watch.latePush({ user: users[0], start: at("07:00"), shift: "Shift Pagi", alertId: "x" });
  assert.equal(push.data.body, "Shift Pagi mulai pukul 07.00 WIB.");
  assert.deepEqual(["MANAGER", "SUPERVISOR", "OFFICER"].map((role) => push.to({ uid: "z", can: (p) => can({ role }, p) })), [true, true, false]);
  assert.ok(push.to({ uid: "a", can: () => false }));
});

test("tugas harian diingatkan sejam sebelum shift terakhir selesai, sekali per unit", () => {
  const checkpoints = [{ id: "l", title: "Lobi", frequency: "DAILY", division: "CLEANING" }, { id: "t", title: "Taman", frequency: "DAILY", division: "CLEANING" }, { id: "g", title: "Gerbang", frequency: "DAILY", division: "SECURITY" }];
  const day = "2026-12-28";
  const attendance = [{ userId: "a", dateKey: day, status: "CHECKED_IN", division: "CLEANING", createdAt: at("07:00") }];
  const missed = (now, recent = [], shifts = [shift("a", "07.00 - 15.00 WIB")]) => watch.missedDaily({ now, checkpoints, attendance, shifts, recent });
  assert.equal(missed(at("13:59")).length, 0);
  assert.deepEqual(missed(at("14:00")).map((m) => [m.alertId, m.points.length]), [[`daily_CLEANING_${day}`, 2]]);
  assert.equal(missed(at("14:00"), [{ checkpointId: "l", dateKey: day, verificationStatus: "PENDING" }, { checkpointId: "t", dateKey: day, verificationStatus: "REJECTED" }])[0].points[0].title, "Taman");
  assert.equal(missed(at("13:59"), [], []).length, 0);
  assert.equal(missed(at("14:00"), [], []).length, 1);
  assert.equal(watch.shiftEnd(day, "23.00 - 07.00 WIB"), Date.parse("2026-12-29T07:00:00+07:00"));
});

test("titik kebersihan per jam juga dipantau", () => {
  const [m] = watch.missedPatrols({ now: at("08:30"), latest: {}, checkpoints: [{ id: "x", title: "Toilet", frequency: "HOURLY", division: "CLEANING" }], attendance: [{ userId: "a", status: "CHECKED_IN", division: "CLEANING", createdAt: at("07:00") }] });
  assert.equal(watch.patrolPush(m).data.title, "Tugas terlewat: Toilet");
});
