const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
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

const nowDate = () => new Date(Date.now() - 1000);

function validUserPayload(uid) {
  return {
    userId: uid,
    nip: 'CS-017',
    nama: 'Rina Marlina',
    email: 'rina@bps.go.id',
    divisi: 'CLEANING',
    role: 'OFFICER',
    jabatan: 'Petugas Cleaning Service',
    siteId: 'bps-bengkulu-tengah',
    siteName: 'BPS Kabupaten Bengkulu Tengah',
    shiftCode: 'Pagi',
    shiftTimeRange: '07.00 - 15.00 WIB',
    zoneName: 'Lantai 1 & Area Layanan',
    supervisorName: 'Bambang Pratama',
    deviceId: 'ABC12345',
    status: 'ACTIVE',
    createdAt: nowDate(),
    updatedAt: nowDate(),
  };
}

function validAttendancePayload(uid) {
  return {
    userId: uid,
    userName: 'Rina Marlina',
    nip: 'CS-017',
    division: 'CLEANING',
    dateKey: '2026-12-20',
    dateLabel: '20 Des 2026',
    checkInTimeLabel: '07.03 WIB',
    gpsDistanceMeters: 12,
    insideGeofence: true,
    mockDetected: false,
    latitude: -3.719684,
    longitude: 102.317756,
    selfieRef: '/data/user/0/app/files/evidence/selfie.jpg',
    status: 'CHECKED_IN',
    createdAt: nowDate(),
    updatedAt: nowDate(),
  };
}

test('unauthenticated users cannot read or write any collection', async () => {
  const unauth = testEnv.unauthenticatedContext().firestore();
  await assertFails(unauth.collection('users').doc('u1').get());
  await assertFails(unauth.collection('checkpoints').get());
  await assertFails(unauth.collection('attendance_logs').doc('a1').set(validAttendancePayload('u1')));
});

test('user profile enforces owner-only get, denies list, prevents role escalation', async () => {
  const alice = testEnv.authenticatedContext('alice').firestore();
  const bob = testEnv.authenticatedContext('bob').firestore();

  await assertSucceeds(alice.collection('users').doc('alice').set(validUserPayload('alice')));
  await assertSucceeds(alice.collection('users').doc('alice').get());
  await assertFails(bob.collection('users').doc('alice').get());
  await assertFails(alice.collection('users').get());

  // Cannot escalate role on create
  const badRole = { ...validUserPayload('bob'), role: 'ADMIN' };
  await assertFails(bob.collection('users').doc('bob').set(badRole));

  // Cannot escalate role on update
  await assertFails(alice.collection('users').doc('alice').update({ role: 'ADMIN', updatedAt: nowDate() }));

  // Can update allowed profile fields
  await assertSucceeds(alice.collection('users').doc('alice').update({
    zoneName: 'Lantai 2',
    updatedAt: nowDate(),
  }));
});

test('attendance logs enforce anti-mock, geofence, owner scoping, and check-out only updates', async () => {
  const alice = testEnv.authenticatedContext('alice').firestore();
  const bob = testEnv.authenticatedContext('bob').firestore();

  // Valid check-in succeeds
  await assertSucceeds(alice.collection('attendance_logs').doc('att_1').set(validAttendancePayload('alice')));

  // Mock location rejected
  await assertFails(alice.collection('attendance_logs').doc('att_mock').set({
    ...validAttendancePayload('alice'),
    mockDetected: true,
  }));

  // Outside geofence rejected
  await assertFails(alice.collection('attendance_logs').doc('att_far').set({
    ...validAttendancePayload('alice'),
    insideGeofence: false,
  }));

  // Cross-user read denied
  await assertFails(bob.collection('attendance_logs').doc('att_1').get());

  // Owner check-out update succeeds
  await assertSucceeds(alice.collection('attendance_logs').doc('att_1').update({
    checkOutTimeLabel: '15.02 WIB',
    status: 'CHECKED_OUT',
    updatedAt: nowDate(),
  }));

  // Delete denied
  await assertFails(alice.collection('attendance_logs').doc('att_1').delete());
});

test('execution logs enforce PENDING status and immutability', async () => {
  const alice = testEnv.authenticatedContext('alice').firestore();
  const execPayload = {
    userId: 'alice',
    userName: 'Rina Marlina',
    nip: 'CS-017',
    checkpointId: 'cp_lobby',
    dateKey: '2026-12-20',
    dateLabel: '20 Des 2026',
    timeLabel: '08.15 WIB',
    qrCode: 'QR-CS-L1-LOBBY',
    locationName: 'Lobby utama',
    division: 'CLEANING',
    summary: 'Pembersihan selesai.',
    checklistDone: 4,
    checklistTotal: 4,
    verificationStatus: 'PENDING',
    proofMode: 'AFTER_ONLY',
    afterPhotoRef: '/files/evidence/after.jpg',
    gpsLabel: '-3.719684, 102.317756 (12 m)',
    createdAt: nowDate(),
    updatedAt: nowDate(),
  };

  // Self-approved rejected
  await assertFails(alice.collection('execution_logs').doc('ex_bad').set({
    ...execPayload,
    verificationStatus: 'APPROVED',
  }));

  await assertSucceeds(alice.collection('execution_logs').doc('ex_1').set(execPayload));
  // Cannot self-update after submit
  await assertFails(alice.collection('execution_logs').doc('ex_1').update({
    verificationStatus: 'APPROVED',
    updatedAt: nowDate(),
  }));
});

test('guest logs & incident tickets enforce ownership and status transitions', async () => {
  const sec = testEnv.authenticatedContext('sec1').firestore();
  const other = testEnv.authenticatedContext('sec2').firestore();

  const guest = {
    createdByUid: 'sec1',
    officerName: 'Hendra Wijaya',
    visitorName: 'Budi Santoso',
    originAndPurpose: 'Dinas Kominfo - Koordinasi',
    badgeNumber: 'T-04',
    checkInTime: '09.10 WIB',
    status: 'INSIDE',
    createdAt: nowDate(),
    updatedAt: nowDate(),
  };
  await assertSucceeds(sec.collection('guest_logs').doc('g1').set(guest));
  await assertFails(other.collection('guest_logs').doc('g1').get());
  await assertSucceeds(sec.collection('guest_logs').doc('g1').update({
    checkOutTime: '10.30 WIB',
    status: 'OUT',
    updatedAt: nowDate(),
  }));

  const incident = {
    pelaporUid: 'sec1',
    pelaporNama: 'Hendra Wijaya',
    title: 'SOS darurat',
    location: 'Gerbang utama',
    priority: 'SOS',
    description: 'Kendaraan mencurigakan.',
    reportedAt: '20 Des 2026 • 11.00 WIB',
    resolved: false,
    createdAt: nowDate(),
    updatedAt: nowDate(),
  };
  await assertSucceeds(sec.collection('incident_tickets').doc('t1').set(incident));
  await assertFails(other.collection('incident_tickets').doc('t1').get());
  await assertFails(sec.collection('incident_tickets').doc('t2').set({ ...incident, resolved: true }));
});
