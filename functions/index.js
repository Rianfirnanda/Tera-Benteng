const { initializeApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
const { getMessaging } = require("firebase-admin/messaging");
const { onDocumentCreated, onDocumentUpdated, onDocumentWritten } = require("firebase-functions/v2/firestore");
const { setGlobalOptions, logger } = require("firebase-functions/v2");
const { onSchedule } = require("firebase-functions/v2/scheduler");
const push = require("./push");
const watch = require("./watch");
const portal = require("./portal");
const status = require("./status");

const database = "ai-studio-android-bpsmonit-5a9c6683-4488-4114-9aa1-bdb39c5afbc5";

initializeApp();
setGlobalOptions({ region: "asia-southeast1", maxInstances: 5 });

async function deliver(message) {
  const sent = await push.send(getFirestore(database), getMessaging(), message);
  if (message) logger.info("push", { type: message.data.type, id: message.data.id, sent });
}

exports.onBroadcast = onDocumentCreated(
  { document: "broadcast_notifications/{id}", database },
  (e) => deliver(push.broadcastPush(e.params.id, e.data.data())),
);

exports.onIncident = onDocumentCreated(
  { document: "incident_tickets/{id}", database },
  (e) => deliver(push.incidentPush(e.params.id, e.data.data())),
);

exports.onIncidentHandled = onDocumentUpdated(
  { document: "incident_tickets/{id}", database },
  (e) => deliver(push.sosHandledPush(e.params.id, e.data.before.data(), e.data.after.data())),
);

exports.onReportVerified = onDocumentUpdated(
  { document: "execution_logs/{id}", database },
  (e) => deliver(push.rejectionPush(e.params.id, e.data.before.data(), e.data.after.data())),
);

/** Titik yang sudah dikerjakan langsung tertutup di HP rekan seunit. */
exports.onTaskReport = onDocumentWritten(
  { document: "execution_logs/{id}", database },
  (e) => status.update(getFirestore(database), e.params.id, e.data.after.data()),
);

exports.onNewUser = onDocumentCreated(
  { document: "users/{id}", database },
  (e) => deliver(push.newUserPush(e.params.id, e.data.data())),
);

exports.onSecurityEvent = onDocumentCreated(
  { document: "security_events/{id}", database },
  (e) => deliver(push.securityPush(e.params.id, e.data.data())),
);

/** Angka bulanan membaca semua catatan sebulan, jadi cukup beberapa kali sehari. */
exports.monthlyReport = onSchedule({ schedule: "every 6 hours", timeZone: "Asia/Jakarta" }, () => portal.run(getFirestore(database), Date.now(), deliver));

exports.watchDuty = onSchedule({ schedule: "every 10 minutes", timeZone: "Asia/Jakarta" }, async () => {
  const sent = await watch.run(getFirestore(database), Date.now(), deliver);
  logger.info("watch", { sent });
  await status.sync(getFirestore(database), Date.now());
  await portal.writeToday(getFirestore(database), Date.now());
});
