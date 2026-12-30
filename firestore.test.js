const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { default: firebase } = require('firebase/compat/app');
require('firebase/compat/firestore');
const {
  initializeTestEnvironment,
  assertSucceeds,
  assertFails,
} = require('@firebase/rules-unit-testing');

const PROJECT_ID = 'tera-benteng';
const DB_HOST = '127.0.0.1';
const DB_PORT = 8085;

let testEnv;

test.before(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      rules: fs.readFileSync('firestore.rules', 'utf8'),
      host: DB_HOST,
      port: DB_PORT,
    },
  });
});

test.after(async () => {
  if (testEnv) await testEnv.cleanup();
});

test.beforeEach(async () => {
  await testEnv.clearFirestore();
});

const now = () => firebase.firestore.FieldValue.serverTimestamp();
const wibKey = (offsetDays = 0) =>
  new Date(Date.now() + 7 * 3600e3 + offsetDays * 86400e3).toISOString().slice(0, 10);

const as = (uid, verified = true) => testEnv.authenticatedContext(uid, { email: `${uid}@bps.go.id`, email_verified: verified }).firestore();
const seed = (path, data) =>
  testEnv.withSecurityRulesDisabled((c) => c.firestore().doc(path).set(data));

const user = (uid, extra = {}) => ({
  userId: uid, nip: 'CS-017', nama: 'Rina Marlina', email: `${uid}@bps.go.id`,
  divisi: 'CLEANING', role: 'OFFICER', jabatan: 'Petugas Cleaning Service',
  siteId: 'bps-bengkulu-tengah', siteName: 'BPS Kabupaten Bengkulu Tengah',
  shiftCode: 'Pagi', shiftTimeRange: '07.00 - 15.00 WIB', zoneName: 'Lantai 1',
  supervisorName: 'Supervisor BPS', deviceId: 'ABC12345', status: 'ACTIVE',
  createdAt: now(), updatedAt: now(), ...extra,
});
const attendance = (uid, extra = {}) => ({
  userId: uid, userName: 'Rina Marlina', nip: 'CS-017', division: 'CLEANING',
  dateKey: wibKey(), dateLabel: 'Hari ini', checkInTimeLabel: '07.03 WIB',
  gpsDistanceMeters: 12, insideGeofence: true, mockDetected: false,
  latitude: -3.719684, longitude: 102.317756, selfieRef: `attendance/${uid}/x.jpg`,
  status: 'CHECKED_IN', createdAt: now(), updatedAt: now(), ...extra,
});
const execution = (uid, extra = {}) => ({
  userId: uid, userName: 'Rina Marlina', nip: 'CS-017', checkpointId: 'cp1',
  dateKey: wibKey(), dateLabel: 'Hari ini', timeLabel: '08.15 WIB', qrCode: 'QR-LOBBY',
  locationName: 'Lobby', division: 'CLEANING', summary: 'Selesai', checklistDone: 1,
  checklistTotal: 1, verificationStatus: 'PENDING', proofMode: 'AFTER_ONLY',
  afterPhotoRef: `executions/${uid}/a.jpg`, createdAt: now(), updatedAt: now(), ...extra,
});
const guest = (uid, extra = {}) => ({
  createdByUid: uid, officerName: 'Hendra', visitorName: 'Budi', originAndPurpose: 'Koordinasi',
  badgeNumber: 'T-04', checkInTime: '09.10 WIB', status: 'INSIDE', createdAt: now(), updatedAt: now(), ...extra,
});
const incident = (uid, extra = {}) => ({
  pelaporUid: uid, pelaporNama: 'Hendra', title: 'Kebakaran', location: 'Gerbang', priority: 'SOS',
  description: 'Asap di gudang', reportedAt: 'Hari ini', resolved: false, createdAt: now(), updatedAt: now(), ...extra,
});

async function seedPeople() {
  await seed('users/alice', user('alice'));
  await seed('users/off', user('off', { status: 'INACTIVE' }));
  await seed('users/baru', user('baru', { status: 'PENDING' }));
  await seed('users/sec1', user('sec1', { divisi: 'SECURITY' }));
  await seed('users/sec2', user('sec2', { divisi: 'SECURITY' }));
  await seed('users/spv', user('spv', { role: 'SUPERVISOR' }));
  await seed('users/mgr', user('mgr', { role: 'MANAGER' }));
  await seed('checkpoints/cp1', { qrCode: 'QR-LOBBY', division: 'CLEANING' });
}

test('tanpa login semua ditolak', async () => {
  const db = testEnv.unauthenticatedContext().firestore();
  await assertFails(db.doc('users/u1').get());
  await assertFails(db.collection('checkpoints').get());
  await assertFails(db.doc(`attendance_logs/u1_${wibKey()}`).set(attendance('u1')));
});

test('pendaftar baru harus menunggu persetujuan Manajer', async () => {
  await seedPeople();
  const x = as('x');
  await assertFails(x.doc('users/x').set(user('x')));
  await assertFails(x.doc('users/x').set(user('x', { status: 'PENDING', role: 'MANAGER' })));
  await assertFails(x.doc('users/x').set(user('x', { status: 'PENDING', email: 'lain@bps.go.id' })));
  await assertFails(as('x', false).doc('users/x').set(user('x', { status: 'PENDING' })));
  await assertSucceeds(x.doc('users/x').set(user('x', { status: 'PENDING' })));
  await assertFails(x.doc('users/x').update({ status: 'ACTIVE', updatedAt: now() }));
  await assertFails(as('spv').doc('users/x').update({ status: 'ACTIVE', updatedAt: now() }));
  await assertSucceeds(as('mgr').doc('users/x').update({ status: 'ACTIVE', updatedAt: now() }));
});

test('akun belum disetujui atau nonaktif tidak bisa membaca QR maupun mengirim data', async () => {
  await seedPeople();
  for (const uid of ['off', 'baru', 'takdikenal']) {
    const db = as(uid);
    await assertFails(db.collection('checkpoints').get());
    await assertFails(db.collection('broadcast_notifications').get());
    await assertFails(db.doc(`attendance_logs/${uid}_${wibKey()}`).set(attendance(uid)));
    await assertFails(db.doc('execution_logs/e').set(execution(uid)));
    await assertFails(db.doc('incident_tickets/i').set(incident(uid)));
  }
  await assertSucceeds(as('alice').collection('checkpoints').get());
});

test('ganti HP hanya lewat reset Manajer', async () => {
  await seedPeople();
  const alice = as('alice').doc('users/alice');
  await assertFails(alice.update({ deviceId: 'HP-LAIN', updatedAt: now() }));
  await assertFails(alice.update({ divisi: 'SECURITY', updatedAt: now() }));
  await assertSucceeds(as('mgr').doc('users/alice').update({ deviceId: '', updatedAt: now() }));
  await assertSucceeds(alice.update({ deviceId: 'HP-BARU', updatedAt: now() }));
});

test('absensi: sekali sehari, tanggal server, jarak dihitung ulang', async () => {
  await seedPeople();
  const db = as('alice');
  const today = db.doc(`attendance_logs/alice_${wibKey()}`);
  await assertFails(db.doc('attendance_logs/acak').set(attendance('alice')));
  await assertFails(db.doc(`attendance_logs/alice_${wibKey(-1)}`).set(attendance('alice', { dateKey: wibKey(-1) })));
  await assertFails(today.set(attendance('alice', { createdAt: new Date(Date.now() - 3600e3) })));
  await assertFails(today.set(attendance('alice', { latitude: 0, longitude: 0 })));
  await assertFails(today.set(attendance('alice', { mockDetected: true })));
  await assertSucceeds(today.set(attendance('alice')));
  await assertFails(today.set(attendance('alice')));
  await assertFails(as('sec1').doc(today.path).get());
  await assertSucceeds(as('spv').doc(today.path).get());
  const out = { checkOutTimeLabel: '15.02 WIB', status: 'CHECKED_OUT', updatedAt: now() };
  const proof = { checkOutSelfieRef: 'attendance/alice/x/y.jpg', checkOutDistanceMeters: 5 };
  await assertFails(today.update({ ...out, ...proof }));
  await assertFails(today.update({ ...out, ...proof, checkOutLatitude: 0, checkOutLongitude: 0 }));
  await assertSucceeds(today.update(out));
  await assertFails(today.update({ ...out, checkOutTimeLabel: '17.00 WIB' }));
  await assertFails(today.delete());
});

test('absen pulang dengan swafoto dari kantor', async () => {
  await seedPeople();
  const today = as('alice').doc(`attendance_logs/alice_${wibKey()}`);
  await assertSucceeds(today.set(attendance('alice')));
  const { latitude, longitude } = attendance('alice');
  await assertSucceeds(today.update({
    checkOutTimeLabel: '15.02 WIB', status: 'CHECKED_OUT', updatedAt: now(), checkOutSelfieRef: 'attendance/alice/x/y.jpg',
    checkOutDistanceMeters: 5, checkOutLatitude: latitude, checkOutLongitude: longitude,
  }));
});

test('absensi mengikuti lokasi kantor yang diatur Manajer', async () => {
  await seedPeople();
  await seed('app_config/office_geofence', { latitude: -3.8, longitude: 102.3, geofenceRadiusMeters: 50 });
  const ref = as('alice').doc(`attendance_logs/alice_${wibKey()}`);
  await assertFails(ref.set(attendance('alice')));
  await assertSucceeds(ref.set(attendance('alice', { latitude: -3.8, longitude: 102.3 })));
});

test('laporan tugas: harus cocok dengan titik QR dan tidak bisa menyetujui sendiri', async () => {
  await seedPeople();
  const db = as('alice');
  await assertFails(db.doc('execution_logs/e').set(execution('alice', { verificationStatus: 'APPROVED' })));
  await assertFails(db.doc('execution_logs/e').set(execution('alice', { qrCode: 'QR-PALSU' })));
  await assertFails(db.doc('execution_logs/e').set(execution('alice', { checkpointId: 'tidakada' })));
  await assertFails(db.doc('execution_logs/e').set(execution('alice', { dateKey: wibKey(-1) })));
  await assertSucceeds(db.doc('execution_logs/e').set(execution('alice')));
  await assertFails(db.doc('execution_logs/e').update({ verificationStatus: 'APPROVED', updatedAt: now() }));
  await assertFails(db.doc('execution_logs/e').update({ afterPhotoRef: 'executions/alice/lain.jpg', updatedAt: now() }));
  const verify = (uid) => as(uid).doc('execution_logs/e').update({
    verificationStatus: 'REJECTED', verifiedBy: uid, verifiedByName: 'Dewi', verifiedAt: '10.00', rejectionReason: 'Lantai basah', updatedAt: now(),
  });
  await assertFails(verify('sec1'));
  await assertSucceeds(verify('spv'));
});

test('buku tamu dipakai bersama petugas Security', async () => {
  await seedPeople();
  await assertFails(as('alice').doc('guest_logs/g').set(guest('alice')));
  await assertSucceeds(as('sec1').doc('guest_logs/g').set(guest('sec1')));
  await assertSucceeds(as('spv').doc('guest_logs/web').set(guest('spv')));
  await assertFails(as('alice').doc('guest_logs/g').get());
  await assertSucceeds(as('sec2').collection('guest_logs').orderBy('createdAt', 'desc').limit(100).get());
  await assertSucceeds(as('sec2').doc('guest_logs/g').update({ checkOutTime: '10.30 WIB', status: 'OUT', updatedAt: now() }));
});

test('kejadian hanya bisa ditutup pengawas', async () => {
  await seedPeople();
  await assertSucceeds(as('sec1').doc('incident_tickets/t').set(incident('sec1')));
  await assertSucceeds(as('sec1').doc('incident_tickets/dua').set(incident('sec1', { photoRef: 'incidents/sec1/a.jpg', photoRef2: 'incidents/sec1/b.jpg' })));
  await assertFails(as('sec1').doc('incident_tickets/t2').set(incident('sec1', { resolved: true })));
  await assertFails(as('sec2').doc('incident_tickets/t').get());
  await assertFails(as('sec1').doc('incident_tickets/t').update({ resolved: true, updatedAt: now() }));
  await assertFails(as('sec1').doc('incident_tickets/t').update({ picName: 'Budi', assignedAt: now(), updatedAt: now() }));
  await assertSucceeds(as('spv').doc('incident_tickets/t').update({ picName: 'Budi', assignedAt: now(), updatedAt: now() }));
  await assertSucceeds(as('spv').doc('incident_tickets/t').update({ resolved: true, resolvedAt: now(), updatedAt: now() }));
  await assertFails(as('spv').doc('incident_tickets/t').update({ resolved: false, updatedAt: now() }));
});

test('jadwal hanya diatur Manajer', async () => {
  await seedPeople();
  const shift = {
    userId: 'alice', dayLabel: 'Senin', dateLabel: '20 Des 2026', timeRange: '07.00 - 15.00',
    shiftName: 'Pagi', division: 'CLEANING', createdAt: now(), updatedAt: now(),
  };
  await assertFails(as('alice').doc('shift_schedules/s').set(shift));
  await assertSucceeds(as('mgr').doc('shift_schedules/s').set(shift));
  await assertSucceeds(as('alice').collection('shift_schedules').where('userId', '==', 'alice').get());
  await assertFails(as('sec1').doc('shift_schedules/s').get());
});

test('data pribadi hanya untuk pemilik dan Manajer', async () => {
  await seedPeople();
  const mine = as('alice').doc('user_private/alice');
  const data = { nik: '1703065305980002', birth: 'Bengkulu, 13 Mei 1998', phone: '0812', address: 'Taba Pasemah', updatedAt: now() };
  await assertFails(mine.set({ ...data, nik: '123' }));
  await assertFails(mine.set({ ...data, vendor: 'PT DOA' }));
  await assertSucceeds(mine.set(data));
  await assertSucceeds(mine.get());
  await assertFails(as('spv').doc('user_private/alice').get());
  await assertFails(as('sec1').doc('user_private/alice').get());
  await assertFails(as('mgr').collection('user_private').get());
  await assertSucceeds(as('mgr').doc('user_private/alice').set({ vendor: 'PT DOA', contractStart: '2026-01-01', contractEnd: '2026-12-31', updatedAt: now() }, { merge: true }));
  await assertFails(mine.update({ contractEnd: '2030-01-01', updatedAt: now() }));
  await assertSucceeds(mine.update({ phone: '0813', updatedAt: now() }));
});

test('tamu bisa ditolak, dan yang sudah selesai tidak bisa diubah lagi', async () => {
  await seedPeople();
  const db = as('sec1');
  await assertSucceeds(db.doc('guest_logs/a').set({ ...guest('sec1'), visitorPhone: '0812-3456' }));
  await assertSucceeds(db.doc('guest_logs/a').update({ status: 'REJECTED', checkOutTime: '10.30 WIB', updatedAt: now() }));
  await assertFails(db.doc('guest_logs/a').update({ status: 'OUT', updatedAt: now() }));
  await assertFails(db.doc('system_alerts/x').set({ a: 1 }));
});

test('token push hanya bisa ditulis pemiliknya dan tidak bisa dibaca', async () => {
  await seedPeople();
  const token = (uid) => ({ uid, token: 'token-panjang-123', updatedAt: now() });
  await assertSucceeds(as('alice').doc('device_tokens/hp1').set(token('alice')));
  await assertFails(as('sec1').doc('device_tokens/hp2').set(token('alice')));
  await assertFails(as('alice').doc('device_tokens/hp1').get());
  await assertFails(as('sec1').doc('device_tokens/hp1').delete());
  await assertSucceeds(as('alice').doc('device_tokens/hp1').delete());
});

test('query pantauan pengawas diizinkan, petugas tidak', async () => {
  await seedPeople();
  for (const [uid, check] of [['spv', assertSucceeds], ['alice', assertFails]]) {
    const db = as(uid);
    await check(db.collection('users').get());
    await check(db.collection('attendance_logs').where('dateKey', '>=', wibKey(-1)).get());
    await check(db.collection('execution_logs').where('dateKey', '>=', wibKey(-7)).get());
    await check(db.collection('incident_tickets').orderBy('createdAt', 'desc').limit(50).get());
  }
});

const role = (permissions, extra = {}) => ({ name: 'Komandan Regu', permissions, field: false, updatedAt: now(), ...extra });

test('peran buatan: hanya Admin yang mengatur, dan haknya dijaga server', async () => {
  await seedPeople();
  await seed('users/danru', user('danru', { role: 'danru', divisi: 'SECURITY' }));
  await assertFails(as('spv').doc('roles/danru').set(role(['monitor'])));
  await assertFails(as('danru').doc('roles/danru').set(role(['monitor'])));
  await assertFails(as('danru').collection('users').get());
  const mgr = as('mgr');
  await assertFails(mgr.doc('roles/danru').set(role(['reports'])));
  await assertFails(mgr.doc('roles/danru').set(role(['monitor', 'semua'])));
  await assertFails(mgr.doc('roles/MANAGER').set(role([])));
  await assertFails(mgr.doc('roles/OFFICER').set(role(['monitor'])));
  await assertSucceeds(mgr.doc('roles/danru').set(role(['monitor', 'reports'])));

  await seed('execution_logs/e', { ...execution('alice'), createdAt: new Date(), updatedAt: new Date() });
  const danru = as('danru');
  const check = { verificationStatus: 'APPROVED', verifiedBy: 'danru', verifiedAt: 'x', updatedAt: now() };
  await assertSucceeds(danru.collection('users').get());
  await assertSucceeds(danru.doc('execution_logs/e').update(check));
  await assertFails(danru.doc('user_private/alice').get());
  await assertFails(danru.collection('guest_logs').get());
  await assertFails(danru.doc('checkpoints/cp1').delete());
  await assertFails(danru.doc('users/alice').update({ status: 'INACTIVE', updatedAt: now() }));
  await assertFails(danru.doc('app_config/office_geofence').set({}));
  // Peran lapangan di Security bisa membuka buku tamu.
  await assertSucceeds(mgr.doc('roles/danru').set(role([], { field: true })));
  await assertSucceeds(danru.collection('guest_logs').get());
  await assertFails(danru.collection('users').get());
});

test('hak Supervisor bisa diubah Admin', async () => {
  await seedPeople();
  await assertSucceeds(as('spv').doc('checkpoints/cp1').delete());
  await assertSucceeds(as('mgr').doc('roles/SUPERVISOR').set(role(['monitor'], { name: 'Supervisor' })));
  await seed('checkpoints/cp1', { qrCode: 'QR-LOBBY', division: 'CLEANING' });
  await assertFails(as('spv').doc('checkpoints/cp1').delete());
  await assertSucceeds(as('spv').collection('users').get());
});

test('pengelola petugas tidak bisa menaikkan hak siapa pun', async () => {
  await seedPeople();
  await seed('users/hrd', user('hrd', { role: 'hrd' }));
  await seed('roles/hrd', role(['monitor', 'people', 'schedules']));
  const hrd = as('hrd');
  await assertSucceeds(hrd.doc('users/baru').update({ status: 'ACTIVE', nama: 'Baru Sekali', updatedAt: now() }));
  await assertFails(hrd.doc('users/baru').update({ role: 'MANAGER', updatedAt: now() }));
  await assertFails(hrd.doc('users/hrd').update({ role: 'MANAGER', updatedAt: now() }));
  await assertFails(hrd.doc('users/hrd').update({ nama: 'Saya Sendiri', updatedAt: now() }));
  await assertFails(hrd.doc('users/mgr').update({ status: 'INACTIVE', updatedAt: now() }));
  await assertSucceeds(as('mgr').doc('users/baru').update({ role: 'hrd', updatedAt: now() }));
});

test('jenis shift buatan sendiri', async () => {
  await seedPeople();
  const type = (timeRange) => ({ name: 'Shift Tengah', timeRange, order: 1, updatedAt: now() });
  await assertFails(as('spv').doc('shift_types/t').set(type('10.00 - 18.00 WIB')));
  await assertFails(as('mgr').doc('shift_types/t').set(type('jam sepuluh')));
  await assertSucceeds(as('mgr').doc('shift_types/t').set(type('10.00 - 18.00 WIB')));
  await assertSucceeds(as('mgr').doc('shift_types/l').set(type('Libur')));
  await assertSucceeds(as('alice').collection('shift_types').get());
  await assertFails(as('alice').doc('shift_types/t').delete());
});

test('foto profil hanya diganti pemiliknya; Admin hanya bisa menghapus', async () => {
  await seedPeople();
  const alice = as('alice').doc('users/alice');
  await assertSucceeds(alice.update({ photoRef: 'profiles/alice/1.jpg', updatedAt: now() }));
  await assertFails(alice.update({ photoRef: 'profiles/sec1/1.jpg', updatedAt: now() }));
  await assertFails(alice.update({ photoRef: 'https://jahat.example/x.jpg', updatedAt: now() }));
  await assertFails(as('sec1').doc('users/alice').update({ photoRef: '', updatedAt: now() }));
  await assertSucceeds(as('mgr').doc('users/alice').update({ photoRef: '', updatedAt: now() }));
});

test('SOS dari petugas diterima, dan hanya pengawas yang bisa mencatat penanganannya', async () => {
  await seedPeople();
  const sos = { pelaporUid: 'alice', pelaporNama: 'Rina', title: 'Tombol SOS ditekan', location: 'Lobi', priority: 'SOS', description: 'Petugas membutuhkan bantuan segera.', reportedAt: '28 Des 2026 • 07.00 WIB', resolved: false, gpsLabel: '-3.7, 102.3', createdAt: now(), updatedAt: now() };
  await assertSucceeds(as('alice').doc('incident_tickets/s').set(sos));
  await assertFails(as('baru').doc('incident_tickets/s2').set({ ...sos, pelaporUid: 'baru' }));
  const taken = { picName: 'Dewi', assignedAt: now(), updatedAt: now() };
  await assertFails(as('alice').doc('incident_tickets/s').update(taken));
  await assertSucceeds(as('spv').doc('incident_tickets/s').update(taken));
});

test('akun lama yang isiannya tidak lengkap tetap bisa memasang foto dan mendaftarkan HP', async () => {
  await seedPeople();
  // Diubah langsung di Firebase: ada isian tambahan, ada yang kosong, dan tanpa tanggal dibuat.
  const { createdAt, ...old } = user('lama', { role: 'MANAGER', supervisorName: '', catatan: 'admin pertama', deviceId: '' });
  await seed('users/lama', old);
  const mine = as('lama').doc('users/lama');
  await assertSucceeds(mine.update({ photoRef: 'profiles/lama/1.jpg', updatedAt: now() }));
  await assertSucceeds(mine.update({ photoRef: '', updatedAt: now() }));
  await assertSucceeds(mine.update({ deviceId: 'HP-BARU', updatedAt: now() }));
  await assertFails(mine.update({ photoRef: 'profiles/alice/1.jpg', updatedAt: now() }));
  await assertFails(mine.update({ photoRef: 5, updatedAt: now() }));
  await assertFails(as('off').doc('users/off').update({ photoRef: 'profiles/off/1.jpg', updatedAt: now() }));
  await assertFails(as('alice').doc('users/alice').update({ photoRef: 'profiles/alice/1.jpg', role: 'MANAGER', updatedAt: now() }));
});

test('Admin bisa memberi peran dan melengkapi akun yang isiannya kurang, tetapi isian baru tetap diperiksa', async () => {
  await seedPeople();
  await seed('roles/developer', { name: 'Developer', permissions: ['monitor'], field: false });
  await seed('users/kurang', { nama: 'Imelda', email: 'i@contoh.id', status: 'ACTIVE' });
  const mgr = as('mgr').doc('users/kurang');
  await assertSucceeds(mgr.update({ role: 'developer', jabatan: 'Developer', nip: 'DEV-001', divisi: 'CLEANING', zoneName: 'Area Kantor', updatedAt: now() }));
  await assertSucceeds(mgr.update({ shiftCode: 'Shift Pagi', shiftTimeRange: '07.00 - 15.00 WIB', updatedAt: now() }));
  await assertSucceeds(mgr.update({ status: 'INACTIVE', updatedAt: now() }));
  for (const bad of [{ nip: 'x' }, { role: 'a b!' }, { status: 'APA' }, { divisi: 'LAIN' }, { userId: 'lain' }, { asing: 1 }, { shiftCode: '' }, { nama: 5 }])
    await assertFails(mgr.update({ ...bad, updatedAt: now() }));
  await assertFails(as('spv').doc('users/kurang').update({ role: 'MANAGER', updatedAt: now() }));
  await assertFails(as('alice').doc('users/kurang').update({ nama: 'Diubah', updatedAt: now() }));
});

const checkpoint = () => ({ qrCode: execution('x').qrCode, division: execution('x').division, title: 'Lobi' });
const stamp = (ms) => firebase.firestore.Timestamp.fromMillis(ms);
const HOUR = 3600e3;

test('laporan offline diterima sampai tiga hari, dengan tanggal saat dibuat, dan tidak bisa dobel', async () => {
  await seedPeople();
  await seed(`checkpoints/${execution('x').checkpointId}`, checkpoint());
  const made = Date.now() - 26 * HOUR;
  const key = new Date(made + 7 * HOUR).toISOString().slice(0, 10);
  const doc = (id) => as('alice').doc(`execution_logs/${id}`);
  await assertSucceeds(doc('o1').get());
  await assertFails(doc('o1').set(execution('alice', { dateKey: key })));
  await assertFails(doc('o1').set(execution('alice', { capturedAt: stamp(made) })));
  await assertSucceeds(doc('o1').set(execution('alice', { dateKey: key, capturedAt: stamp(made) })));
  await assertFails(doc('o1').set(execution('alice', { dateKey: key, capturedAt: stamp(made) })));
  const old = Date.now() - 73 * HOUR;
  await assertFails(doc('o2').set(execution('alice', { dateKey: new Date(old + 7 * HOUR).toISOString().slice(0, 10), capturedAt: stamp(old) })));
  const later = Date.now() + 30 * 60e3;
  await assertFails(doc('o3').set(execution('alice', { dateKey: new Date(later + 7 * HOUR).toISOString().slice(0, 10), capturedAt: stamp(later) })));
  await assertSucceeds(as('alice').doc(`attendance_logs/alice_${key}`).set(attendance('alice', { dateKey: key, capturedAt: stamp(made), deviceId: 'ABC12345' })));
  await assertSucceeds(as('alice').doc(`attendance_logs/alice_${key}`).update({ checkOutTimeLabel: '15.00 WIB', checkOutLatitude: -3.719684, checkOutLongitude: 102.317756, checkOutDistanceMeters: 5, checkOutCapturedAt: stamp(made + HOUR), status: 'CHECKED_OUT', updatedAt: now() }));
});

test('absen dari HP lain ditolak, dan hanya pengawas yang bisa mencatat hadir dengan alasan', async () => {
  await seedPeople();
  const id = (u) => `attendance_logs/${u}_${wibKey()}`;
  await assertFails(as('alice').doc(id('alice')).set(attendance('alice', { deviceId: 'HP-LAIN' })));
  const { selfieRef, ...plain } = attendance('alice', { insideGeofence: false });
  const manual = { ...plain, manualBy: 'spv', manualByName: 'Dewi', manualReason: 'HP petugas rusak' };
  await assertFails(as('alice').doc(id('alice')).set({ ...manual, manualBy: 'alice' }));
  await assertFails(as('spv').doc(id('alice')).set({ ...manual, manualReason: '' }));
  await assertFails(as('spv').doc(id('spv')).set({ ...manual, userId: 'spv' }));
  await assertSucceeds(as('spv').doc(id('alice')).set(manual));
  await assertFails(as('alice').doc(id('alice')).update({ manualReason: 'diganti saja', updatedAt: now() }));
});

test('peringatan keamanan: satu per hari, tidak bisa dihapus petugas', async () => {
  await seedPeople();
  const e = { userId: 'alice', userName: 'Rina', kind: 'MOCK_GPS', detail: 'x', dateKey: wibKey(), createdAt: now() };
  const ref = (u) => as(u).doc(`security_events/alice_MOCK_GPS_${wibKey()}`);
  await assertSucceeds(ref('alice').set(e));
  await assertFails(ref('alice').set({ ...e, detail: 'y' }));
  await assertFails(ref('alice').delete());
  await assertFails(ref('alice').get());
  await assertSucceeds(ref('spv').get());
});

test('serah terima diterima orang lain, sekali saja', async () => {
  await seedPeople();
  await seed('users/sat1', user('sat1', { divisi: 'SECURITY' }));
  await seed('users/sat2', user('sat2', { divisi: 'SECURITY' }));
  const d = { fromUid: 'sat1', fromName: 'Satu', items: ['Kunci: 5'], note: '', createdAt: now() };
  const got = (uid) => ({ toUid: uid, toName: 'Dua', receivedAt: now() });
  await assertSucceeds(as('sat1').doc('handovers/h').set(d));
  await assertFails(as('alice').doc('handovers/h2').set({ ...d, fromUid: 'alice' }));
  await assertFails(as('sat1').doc('handovers/h').update(got('sat1')));
  await assertFails(as('sat2').doc('handovers/h').update({ ...got('sat2'), note: 'diubah' }));
  await assertSucceeds(as('sat2').doc('handovers/h').update(got('sat2')));
  await assertFails(as('sat2').doc('handovers/h').update(got('sat2')));
});

test('klien hanya melihat portal, dan tanda tangannya harus sesuai angka di server', async () => {
  await seedPeople();
  await seed('roles/klien', { name: 'Klien', permissions: ['client'], field: false });
  await seed('users/kl', user('kl', { role: 'klien' }));
  await seed(`checkpoints/${execution('x').checkpointId}`, checkpoint());
  const kpi = { attendance: 98, tasks: 100, quality: null, incidents: null, total: 99.1 };
  await seed('client_portal/2026-11', { month: '2026-11', closed: true, kpi });
  await seed('client_portal/2026-12', { month: '2026-12', closed: false, kpi });
  const kl = as('kl');
  await assertSucceeds(kl.collection('client_portal').get());
  for (const c of ['users', 'attendance_logs', 'execution_logs', 'incident_tickets', 'guest_logs', 'checkpoints', 'broadcast_notifications', 'security_events', 'handovers', 'shift_schedules']) await assertFails(kl.collection(c).get());
  await assertFails(kl.doc('user_private/alice').get());
  await assertFails(kl.doc('client_portal/2026-11').set({ kpi }));
  await assertFails(kl.doc(`execution_logs/x`).set(execution('kl')));
  await assertFails(as('alice').doc('client_portal/2026-11').get());
  const sign = { period: '2026-11', uid: 'kl', name: 'Rina Marlina', title: 'Klien', decision: 'ACCEPTED', note: '', strokes: 'M1 1L20 20L30 10L40 40', kpi, createdAt: now() };
  const ref = kl.doc('sign_offs/2026-11_kl');
  await assertFails(ref.set({ ...sign, kpi: { ...kpi, total: 50 } }));
  await assertFails(ref.set({ ...sign, name: 'Orang Lain' }));
  await assertFails(ref.set({ ...sign, strokes: '<script>alert(1)</script>aaaa' }));
  await assertFails(kl.doc('sign_offs/2026-12_kl').set({ ...sign, period: '2026-12' }));
  await assertSucceeds(ref.set(sign));
  await assertFails(ref.update({ decision: 'NOTED', note: 'berubah pikiran' }));
  await assertFails(ref.delete());
  await assertFails(as('mgr').doc('roles/campur').set({ name: 'Campur', permissions: ['monitor', 'client'], field: false, updatedAt: now() }));
  await assertSucceeds(as('mgr').doc('roles/klien2').set({ name: 'Klien 2', permissions: ['client'], field: false, updatedAt: now() }));
});

test('identitas pelanggan hanya diubah yang berhak, dan logonya harus gambar', async () => {
  await seedPeople();
  const b = { customerName: 'PT Contoh', address: 'Jl. Satu', logo: 'data:image/png;base64,AAAA', updatedBy: 'mgr', updatedAt: now() };
  await assertSucceeds(as('mgr').doc('app_config/branding').set(b));
  await assertFails(as('mgr').doc('app_config/branding').set({ ...b, logo: 'javascript:alert(1)' }));
  await assertFails(as('alice').doc('app_config/branding').set({ ...b, updatedBy: 'alice' }));
  await assertSucceeds(as('alice').doc('app_config/branding').get());
});

test('petugas melihat status titik rekannya tanpa bisa mengubah, dan pembagian tugas hanya diatur yang berhak', async () => {
  await seedPeople();
  await seed('task_status/cp1', { checkpointId: 'cp1', division: 'CLEANING', userId: 'x', userName: 'Budi', status: 'PENDING' });
  await assertSucceeds(as('alice').collection('task_status').where('division', '==', 'CLEANING').get());
  await assertFails(as('alice').doc('task_status/cp1').set({ status: 'REJECTED' }));
  const cp = { qrCode: 'QR-1', title: 'Lobi', area: 'Lantai 1', division: 'CLEANING', frequency: 'DAILY', scheduleWindow: '07.00 - 15.00 WIB', slaMinutes: 30, proofMode: 'AFTER_ONLY', routeOrder: 1, checklistItems: [], createdByUid: 'spv', createdAt: now(), updatedAt: now() };
  await assertSucceeds(as('spv').doc('checkpoints/baru').set(cp));
  await assertSucceeds(as('spv').doc('checkpoints/baru').update({ assignees: ['alice'], claimMode: 'EACH', updatedAt: now() }));
  await assertFails(as('spv').doc('checkpoints/baru').update({ claimMode: 'LAIN', updatedAt: now() }));
  await assertFails(as('alice').doc('checkpoints/baru').update({ assignees: [], updatedAt: now() }));
});
