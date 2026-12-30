/** Pekerjaan terakhir di tiap titik, untuk ditampilkan di HP rekan seunit. Tanpa foto, catatan, atau lokasi. */

const millis = (t) => t?.toMillis?.() ?? 0;

function statusOf(id, log) {
  return {
    checkpointId: log.checkpointId, division: log.division, reportId: id, userId: log.userId,
    userName: String(log.userName ?? "").slice(0, 100), status: log.verificationStatus, timeLabel: String(log.timeLabel ?? ""),
    madeAt: log.capturedAt ?? log.createdAt ?? null,
  };
}

/** Laporan offline bisa sampai belakangan; yang lebih lama tidak menimpa yang lebih baru. */
const isNewer = (old, next) => !old || old.reportId === next.reportId || millis(next.madeAt) > millis(old.madeAt);

async function update(db, id, log) {
  if (!log?.checkpointId) return;
  const next = statusOf(id, log);
  const ref = db.collection("task_status").doc(log.checkpointId);
  await db.runTransaction(async (tx) => {
    const old = (await tx.get(ref)).data();
    if (isNewer(old, next)) tx.set(ref, next);
  });
}

/** Melengkapi yang terlewat, termasuk laporan yang dibuat sebelum fitur ini ada. */
async function sync(db, now) {
  const since = new Date(now + 7 * 3_600_000 - 86_400_000).toISOString().slice(0, 10);
  const [logs, saved] = await Promise.all([db.collection("execution_logs").where("dateKey", ">=", since).get(), db.collection("task_status").get()]);
  const known = new Map(saved.docs.map((d) => [d.id, d.data()]));
  const best = new Map();
  for (const d of logs.docs) {
    const next = statusOf(d.id, d.data());
    if (next.checkpointId && isNewer(best.get(next.checkpointId), next)) best.set(next.checkpointId, next);
  }
  for (const [point, next] of best) {
    const old = known.get(point);
    if (isNewer(old, next) && (old?.reportId !== next.reportId || old?.status !== next.status)) await db.collection("task_status").doc(point).set(next);
  }
}

module.exports = { statusOf, isNewer, update, sync };
