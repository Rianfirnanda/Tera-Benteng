# Tera-Benteng Web Dashboard

Web Dashboard untuk **Supervisor** dan **Manajemen** sistem monitoring kinerja Cleaning Service & Security — **BPS Kabupaten Bengkulu Tengah**.

Dashboard ini merupakan client ke-2 yang membaca dan menulis ke database **Firebase Firestore** yang sama dengan aplikasi Android (`firebase-blueprint.json` di root repo).

## Tech Stack
- **Vite + React 18 + TypeScript**
- **Tailwind CSS 3** (palet warna, radius, dan tipografi `Plus Jakarta Sans` selaras dengan aplikasi Android)
- **Firebase JS SDK v10 (modular)** — Auth (Google Sign-In), Firestore, Storage
- **Recharts** (grafik kehadiran & KPI), **Leaflet** (peta geofence), **qrcode** (generator & cetak A4 12 QR)

---

## Menjalankan Secara Lokal

1. Masuk ke folder `web/` dan instal dependensi:
   ```bash
   cd web
   npm install
   ```
   > **Catatan Windows PowerShell:** Jika `npm` diblokir oleh *Execution Policy*, gunakan `npm.cmd` (mis. `npm.cmd install`, `npm.cmd run dev`, `npm.cmd run build`).

2. Salin `.env.example` menjadi `.env.local`, lalu isi nilai konfigurasi Firebase project Anda:
   ```bash
   cp .env.example .env.local
   ```

3. Jalankan server pengembangan:
   ```bash
   npm run dev
   ```
   Aplikasi berjalan di `http://localhost:5173`.

---

## Variabel Lingkungan (`.env.local`)

File `.env.local` otomatis diabaikan Git (`.gitignore`) — **jangan pernah commit API key ke repository publik**.

| Variabel | Keterangan |
|---|---|
| `VITE_FIREBASE_API_KEY` | API key Web App Firebase |
| `VITE_FIREBASE_AUTH_DOMAIN` | Auth domain (mis. `tera-benteng.firebaseapp.com`) |
| `VITE_FIREBASE_PROJECT_ID` | Project ID Firebase (`tera-benteng`) |
| `VITE_FIREBASE_STORAGE_BUCKET` | Storage bucket (`tera-benteng.firebasestorage.app`) |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | Messaging sender ID |
| `VITE_FIREBASE_APP_ID` | App ID Web Firebase |
| `VITE_FIREBASE_FIRESTORE_DATABASE_ID` | ID database Firestore bernama sesuai `firebase.json` di root repo (`ai-studio-android-bpsmonit-5a9c6683-4488-4114-9aa1-bdb39c5afbc5`). Kosongkan jika memakai `(default)`. |

---

## Build & Deploy Firebase Hosting

```bash
# Build produksi (typecheck + Vite build dengan code splitting)
npm run build

# Deploy preview channel untuk UAT (jalankan dari root repo)
firebase hosting:channel:deploy preview --config web/firebase.hosting.json

# Deploy produksi ke site tera-benteng (jalankan dari root repo)
firebase deploy --only hosting --config web/firebase.hosting.json
```

Pastikan provider **Google** sudah aktif di Firebase Console (`Authentication > Sign-in method`) serta `localhost` dan domain hosting terdaftar di **Authorized domains**.

---

## Catatan Perubahan `firestore.rules` (Koordinasi Tim)

File `firestore.rules` di root repo awalnya dibuat untuk role `OFFICER` (aplikasi Android). Agar seluruh modul Web Dashboard berjalan penuh, perubahan berikut perlu didiskusikan dan diuji via Firebase Emulator (`firestore.test.js`) sebelum deploy:

1. **Helper Role:** Tambahkan `userRole()` (baca `/users/{uid}`), `isSupervisor()`, `isManager()`, dan `isStaff()`.
2. **Koleksi `/users/{userId}`:**
   - Perluas enum `role` di `isValidUserProfile` dari `'OFFICER'` saja menjadi `['OFFICER', 'SUPERVISOR', 'MANAGER']` (selaraskan juga di model Android).
   - Izinkan `get, list` untuk `isStaff()`, serta `update` (status `ACTIVE`/`INACTIVE` & reset `deviceId`) untuk `isManager()`.
   - **Penting untuk fitur Reset Device:** Ubah syarat panjang `deviceId` pada `isValidUserProfile` dari `d.deviceId.size() >= 2` menjadi **`d.deviceId.size() >= 0`** agar `MANAGER` dapat mengosongkan `deviceId` (`""`) saat petugas ganti HP.
   - Penambahan akun Firebase Auth baru tetap dilakukan lewat **Cloud Function (Admin SDK)**, bukan dari browser.
3. **Koleksi `/attendance_logs/{attId}` & `/guest_logs/{guestId}`:** Izinkan `get, list` untuk `isStaff()`; pertahankan `delete: if false`.
4. **Koleksi `/execution_logs/{execId}`:**
   - Izinkan `get, list` untuk `isStaff()`.
   - Izinkan `update` untuk `isStaff()` **hanya** pada field `['verificationStatus', 'verifiedBy', 'verifiedAt', 'rejectionReason', 'updatedAt']`, dengan syarat status lama `PENDING`, `verifiedBy == request.auth.uid`, dan `isValidExecutionLog(incoming())`.
5. **Koleksi `/incident_tickets/{ticketId}`:** Izinkan `get, list` untuk `isStaff()`, serta `update` field `['resolved', 'updatedAt']` untuk tombol **Resolve**.
6. **Koleksi `/checkpoints/{cpId}` & `/shift_schedules/{schedId}`:** Izinkan `get, list` untuk `isStaff()`, serta `create, update, delete` untuk `isManager()` (lepaskan batasan `createdByUid == request.auth.uid` / `userId == request.auth.uid` khusus `MANAGER`).
7. **Opsional (fase berikutnya):** Tambah field `siteId` di koleksi log untuk isolasi multi-site `SUPERVISOR`, serta koleksi create-only `audit_trails` untuk modul 4.10.
