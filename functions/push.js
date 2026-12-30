/** Logika penentuan penerima & isi push. Dipisah dari trigger supaya bisa diuji. */

/** Hak bawaan Supervisor selama Admin belum mengubahnya; sama dengan firestore.rules. */
const SUPERVISOR = ["monitor", "reports", "incidents", "guests", "broadcast", "points", "recap"];

/** Apakah pengguna punya hak akses itu, menurut perannya. */
function can(user, permission, roles = {}) {
  if (user.role === "MANAGER") return true;
  if (user.role === "OFFICER") return false;
  return (roles[user.role]?.permissions ?? (user.role === "SUPERVISOR" ? SUPERVISOR : [])).includes(permission);
}

const clip = (value, max) => String(value ?? "").slice(0, max);

function broadcastPush(id, d) {
  return {
    // Pengirim ikut menerima di HP-nya sendiri, walau ditujukan ke unit lain.
    to: (u) =>
      u.uid === d.senderUid || d.targetDivision === "ALL" || u.divisi === d.targetDivision,
    data: {
      type: "broadcast",
      id,
      title: clip(d.title, 100),
      body: clip(d.body, 500),
      priority: d.priority === "URGENT" ? "URGENT" : "NORMAL",
      sender: clip(d.senderName, 60),
    },
  };
}

function incidentPush(id, d) {
  const sos = d.priority === "SOS";
  return {
    to: (u) => u.can("incidents") && u.uid !== d.pelaporUid,
    data: {
      type: "incident",
      id,
      title: `${sos ? "DARURAT: " : ""}${clip(d.title, 80)}`,
      body: `${clip(d.location, 120)} · ${clip(d.pelaporNama, 60)}\n${clip(d.description, 300)}`,
      priority: d.priority === "LOW" ? "NORMAL" : "URGENT",
      // Aplikasi 18 ke atas membunyikan alarm; versi lama menampilkannya sebagai pesan penting.
      ...(sos ? { sos: "1", place: clip(d.location, 120), reporter: clip(d.pelaporNama, 60), at: String(d.createdAt?.toMillis?.() ?? Date.now()) } : {}),
    },
  };
}

/** SOS mulai ditangani atau selesai: alarm di HP pengawas lain berhenti, dan pelapornya diberi tahu. */
function sosHandledPush(id, before, after) {
  if (after?.priority !== "SOS") return null;
  const taken = !before?.picName && after.picName;
  const closed = !before?.resolved && after.resolved;
  if (!taken && !closed) return null;
  const who = clip(after.picName, 80);
  return {
    to: (u) => u.can("incidents") || u.uid === after.pelaporUid,
    data: {
      type: "sos_stop",
      id,
      title: closed ? "SOS selesai ditangani" : "SOS sedang ditangani",
      body: `${clip(after.pelaporNama, 60)}, ${clip(after.location, 120)}${who ? `\nDitangani ${who}` : ""}`,
      reporterUid: String(after.pelaporUid),
      priority: "NORMAL",
    },
  };
}

function rejectionPush(id, before, after) {
  if (before?.verificationStatus === after?.verificationStatus) return null;
  if (after?.verificationStatus !== "REJECTED") return null;
  return {
    to: (u) => u.uid === after.userId,
    data: {
      type: "rejected",
      id,
      title: `Perlu diperbaiki: ${clip(after.locationName, 80)}`,
      body: clip(after.rejectionReason, 300) || "Buka tugas untuk mengirim ulang.",
      priority: "URGENT",
    },
  };
}

function newUserPush(id, d) {
  if (d.status !== "PENDING") return null;
  return {
    to: (u) => u.can("people"),
    data: {
      type: "new_user",
      id,
      title: "Petugas baru menunggu persetujuan",
      body: clip(d.nama, 100),
      priority: "NORMAL",
    },
  };
}

const EVENTS = {
  MOCK_GPS: "Lokasi palsu terdeteksi",
  CLOCK: "Jam HP tidak sesuai",
  DEVICE: "Masuk dari HP lain",
};

/** Tipe "late" dipakai supaya aplikasi versi lama ikut menampilkannya. */
function securityPush(id, d) {
  if (!EVENTS[d.kind]) return null;
  return {
    to: (u) => u.can("monitor") && u.uid !== d.userId,
    data: { type: "late", id, title: `${EVENTS[d.kind]}: ${clip(d.userName, 60)}`, body: clip(d.detail, 200) || "Periksa di Data Petugas.", priority: "URGENT" },
  };
}

/** Kirim ke semua HP milik pengguna aktif yang cocok, lalu buang token yang sudah mati. */
async function send(db, messaging, push) {
  if (!push) return 0;
  const [users, tokenDocs, roleDocs] = await Promise.all([
    db.collection("users").where("status", "==", "ACTIVE").get(),
    db.collection("device_tokens").get(),
    db.collection("roles").get(),
  ]);
  const roles = Object.fromEntries(roleDocs.docs.map((r) => [r.id, r.data()]));
  const targets = new Set(
    users.docs
      .map((u) => ({ ...u.data(), uid: u.id }))
      .filter((u) => push.to({ ...u, can: (p) => can(u, p, roles) }))
      .map((u) => u.uid),
  );
  const devices = tokenDocs.docs.filter((t) => targets.has(t.get("uid")));

  let sent = 0;
  for (let i = 0; i < devices.length; i += 500) {
    const chunk = devices.slice(i, i + 500);
    // Data-only + prioritas tinggi: aplikasi yang menampilkan notifikasinya, juga saat tertutup.
    const res = await messaging.sendEachForMulticast({
      tokens: chunk.map((t) => t.get("token")),
      data: push.data,
      android: { priority: "high", ttl: 24 * 60 * 60 * 1000 },
    });
    sent += res.successCount;
    await Promise.all(
      res.responses.map((r, n) =>
        [
          "messaging/registration-token-not-registered",
          "messaging/invalid-registration-token",
        ].includes(r.error?.code)
          ? chunk[n].ref.delete()
          : null,
      ),
    );
  }
  return sent;
}

module.exports = { broadcastPush, incidentPush, sosHandledPush, rejectionPush, newUserPush, securityPush, send, can };
