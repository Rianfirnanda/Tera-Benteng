const test = require("node:test");
const assert = require("node:assert/strict");
const push = require("./push");

const people = {
  cs: { role: "OFFICER", divisi: "CLEANING", status: "ACTIVE" },
  sec: { role: "OFFICER", divisi: "SECURITY", status: "ACTIVE" },
  spv: { role: "SUPERVISOR", divisi: "CLEANING", status: "ACTIVE" },
  mgr: { role: "MANAGER", divisi: "CLEANING", status: "ACTIVE" },
};
const roles = {};

function fakeDb(deleted = []) {
  const snap = (rows) => ({
    docs: Object.entries(rows).map(([id, data]) => ({
      id, data: () => data, get: (k) => data[k], ref: { delete: async () => deleted.push(id) },
    })),
  });
  const tokens = Object.fromEntries(Object.keys(people).map((u) => [`hp_${u}`, { uid: u, token: `t_${u}` }]));
  return {
    collection: (name) =>
      name === "users"
        ? { where: () => ({ get: async () => snap(people) }) }
        : { get: async () => snap(name === "roles" ? roles : tokens) },
  };
}

function fakeMessaging(dead = []) {
  const calls = [];
  return {
    calls,
    sendEachForMulticast: async (m) => {
      calls.push(m);
      const responses = m.tokens.map((t) =>
        dead.includes(t)
          ? { error: { code: "messaging/registration-token-not-registered" } }
          : { success: true });
      return { responses, successCount: responses.filter((r) => r.success).length };
    },
  };
}

async function recipients(message) {
  const m = fakeMessaging();
  await push.send(fakeDb(), m, message);
  return m.calls.flatMap((c) => c.tokens).sort();
}

test("broadcast ke satu unit dan ke HP pengirimnya sendiri", async () => {
  const d = { title: "Apel", body: "07.30", targetDivision: "CLEANING", senderUid: "mgr", senderName: "Kepala" };
  assert.deepEqual(await recipients(push.broadcastPush("b", d)), ["t_cs", "t_mgr", "t_spv"]);
  assert.deepEqual(await recipients(push.broadcastPush("b", { ...d, targetDivision: "ALL" })), ["t_cs", "t_mgr", "t_sec", "t_spv"]);
});

test("kejadian ke semua pengawas", async () => {
  const p = push.incidentPush("i", { title: "Kebakaran", priority: "SOS", pelaporUid: "sec", location: "Gudang" });
  assert.deepEqual(await recipients(p), ["t_mgr", "t_spv"]);
  assert.match(p.data.title, /^DARURAT/);
});

test("penolakan hanya ke petugasnya dan hanya saat status berubah", async () => {
  const after = { userId: "cs", verificationStatus: "REJECTED", locationName: "Lobby", rejectionReason: "Basah" };
  assert.deepEqual(await recipients(push.rejectionPush("e", { verificationStatus: "PENDING" }, after)), ["t_cs"]);
  assert.equal(push.rejectionPush("e", after, after), null);
  assert.equal(push.rejectionPush("e", { verificationStatus: "PENDING" }, { ...after, verificationStatus: "APPROVED" }), null);
});

test("pendaftar baru ke Admin", async () => {
  assert.deepEqual(await recipients(push.newUserPush("u", { status: "PENDING", nama: "Budi" })), ["t_mgr"]);
  assert.equal(push.newUserPush("u", { status: "ACTIVE" }), null);
});

test("semua nilai data berupa string dan token mati dihapus", async () => {
  const deleted = [];
  const p = push.broadcastPush("b", { targetDivision: "ALL" });
  assert.ok(Object.values(p.data).every((v) => typeof v === "string"));
  const sent = await push.send(fakeDb(deleted), fakeMessaging(["t_sec"]), p);
  assert.equal(sent, 3);
  assert.deepEqual(deleted, ["hp_sec"]);
});

test("peran buatan menerima sesuai hak aksesnya", async () => {
  people.danru = { role: "danru", divisi: "SECURITY", status: "ACTIVE" };
  roles.danru = { name: "Komandan Regu", permissions: ["monitor", "people"], field: true };
  try {
    const incident = push.incidentPush("i", { title: "Pagar", pelaporUid: "sec", priority: "LOW" });
    assert.deepEqual(await recipients(incident), ["t_mgr", "t_spv"]);
    assert.deepEqual(await recipients(push.newUserPush("u", { status: "PENDING", nama: "Budi" })), ["t_danru", "t_mgr"]);
    roles.SUPERVISOR = { name: "Supervisor", permissions: ["monitor"] };
    assert.deepEqual(await recipients(incident), ["t_mgr"]);
  } finally {
    delete people.danru; delete roles.danru; delete roles.SUPERVISOR;
  }
});

test("SOS membawa data alarm, dan alarmnya dihentikan sekali saat mulai ditangani", async () => {
  const d = { title: "Tombol SOS ditekan", priority: "SOS", pelaporUid: "cs", pelaporNama: "Budi", location: "Lobi", createdAt: { toMillis: () => 123 } };
  const p = push.incidentPush("i", d);
  assert.deepEqual(await recipients(p), ["t_mgr", "t_spv"]);
  assert.deepEqual([p.data.sos, p.data.at, p.data.reporter, p.data.place], ["1", "123", "Budi", "Lobi"]);
  assert.equal(push.incidentPush("i", { ...d, priority: "HIGH" }).data.sos, undefined);
  const stop = push.sosHandledPush("i", d, { ...d, picName: "Dewi" });
  assert.deepEqual(await recipients(stop), ["t_cs", "t_mgr", "t_spv"]);
  assert.match(stop.data.body, /Ditangani Dewi/);
  assert.equal(push.sosHandledPush("i", { ...d, picName: "Dewi" }, { ...d, picName: "Dewi", updatedAt: 1 }), null);
  assert.ok(push.sosHandledPush("i", { ...d, picName: "Dewi" }, { ...d, picName: "Dewi", resolved: true }));
  assert.equal(push.sosHandledPush("i", { priority: "HIGH" }, { priority: "HIGH", picName: "Dewi" }), null);
});
