const test = require("node:test");
const assert = require("node:assert/strict");
const { statusOf, isNewer } = require("./status");

const t = (n) => ({ toMillis: () => n });

test("status titik memakai waktu dikerjakan, dan laporan lama tidak menimpa yang baru", () => {
  const late = statusOf("r1", { checkpointId: "p", division: "CLEANING", userId: "a", userName: "Budi", verificationStatus: "PENDING", timeLabel: "08.00 WIB", createdAt: t(900), capturedAt: t(100), afterPhotoRef: "x" });
  assert.equal(late.madeAt.toMillis(), 100);
  assert.ok(!("afterPhotoRef" in late));
  const newer = { reportId: "r2", madeAt: t(500) };
  assert.equal(isNewer(newer, late), false);
  assert.equal(isNewer(undefined, late), true);
  // Perubahan pada laporan yang sama (diterima atau ditolak) selalu ditulis.
  assert.equal(isNewer({ reportId: "r1", madeAt: t(100) }, late), true);
});
