# Panduan Aktivasi Produksi — AKUSO

## 0. Memperbarui ke versi 10.x

Aturan server versi ini **tidak cocok dengan aplikasi versi lama** (absen dan pendaftaran dari versi lama ditolak).
Lakukan berurutan, sebaiknya di luar jam kerja:

Di Windows cukup klik dua kali `deploy-web.bat` (langkah 1 dan 2 sekaligus). Cara manual:

1. Deploy server dari root repo (sekali `firebase login` dengan akun pemilik proyek):
   ```bash
   (cd functions && npm ci)
   firebase deploy --project tera-benteng --only firestore:rules,firestore:indexes,storage,functions
   ```
2. Deploy web (bagian 3).
3. Pasang APK 19.0 di semua HP. Buka aplikasi sekali dan izinkan notifikasi supaya HP terdaftar menerima push.

### Notifikasi push
Dikirim oleh Cloud Functions di folder `functions/` untuk pengumuman, kejadian, laporan yang diminta ulang, dan pendaftar baru.
Fungsi `watchDuty` berjalan tiap 10 menit untuk petugas yang terlambat check-in dan patroli yang terlewat (memakai Cloud Scheduler).
Pengingat shift di HP petugas tidak memerlukan server.

### Portal klien dan laporan resmi
1. **Pengaturan > Identitas laporan**: isi nama, alamat, dan logo pelanggan.
2. **Pengaturan > Peran dan hak akses > Tambah peran**: beri nama, lalu centang hanya **Hanya melihat portal klien**.
3. Klien masuk ke web dengan akun Google, lalu Admin menyetujui dan memberi peran itu di **Data Petugas**.

Angka hari ini diperbarui tiap 10 menit (`watchDuty`), angka bulanan tiap 6 jam (`monthlyReport`). Laporan bulan lalu ditutup tanggal 4,
karena laporan offline masih boleh menyusul tiga hari; setelah itu baru bisa ditandatangani. Perbandingan vendor memakai isian Vendor di Data Petugas.

### Alarm SOS
Diterima semua akun yang punya hak "Menangani insiden" (bawaan: Admin dan Supervisor). Di HP pengawas: izinkan notifikasi, lalu buka
**Notifikasi > Tes alarm SOS** dengan HP terkunci. Bila hanya muncul kecil di atas, tekan **Izinkan alarm SOS di layar terkunci**.
Alarm berhenti saat ada yang menekan "Saya tangani" (`onIncidentHandled`), atau sendiri setelah tiga menit; pesannya tetap tertinggal.

### Login dengan kata sandi
Nyalakan **Authentication > Sign-in method > Email/Password** (bukan Email link). Akun tetap dibuat lewat Google; petugas membuat kata sandinya di Profil.
Perlu paket **Blaze**. Pemasangan pertama dijalankan Pemilik; setelah itu GitHub yang memperbarui.

### Izin untuk GitHub
Setiap push ke `main` memasang aturan database, aturan foto, notifikasi, dan web. Service Account pada secret
`FIREBASE_SERVICE_ACCOUNT_TERA_BENTENG` (biasanya `firebase-adminsdk-...`) perlu tiga peran di IAM Google Cloud:
*Firebase Admin*, *Service Account User*, dan *Cloud Scheduler Admin*. Hasil tiap bagian tertulis di ringkasan Actions.

Push tidak sampai kalau aplikasi dimatikan lewat **Paksa berhenti**. Pada HP Xiaomi, Oppo, Vivo, dan Realme, nyalakan **Mulai otomatis** untuk AKUSO.

Seluruh kode Android, Dashboard Web, pemindai QR kamera (ML Kit), unggah foto ke Firebase Storage, indeks Firestore, aturan keamanan, dan alur otomatis GitHub Actions **sudah siap di repositori ini**. Aturan Firestore (`firestore.rules`) juga sudah di-deploy ke proyek `tera-benteng`.

Selesaikan langkah singkat berikut menggunakan akun pemilik proyek Firebase & GitHub Anda:

## 1. Firebase Console (`tera-benteng`)
1. **Aktifkan Firebase Storage**: Buka *Storage* → *Get Started* → gunakan bucket bawaan `tera-benteng.firebasestorage.app`.
2. **Deploy Aturan Storage & Indeks**: Jalankan sekali dari terminal lokal di root repo (setelah `firebase login`):
   ```bash
   firebase deploy --project tera-benteng --only firestore:rules,firestore:indexes,storage
   ```
3. **Authentication → Sign-in method**: Pastikan **Google** aktif dan tambahkan domain Hosting Web Anda (mis. `tera-benteng.web.app` dan `tera-benteng.firebaseapp.com`) ke **Authorized domains**.
4. **Registrasi SHA-1 Android**: Pastikan SHA-1 *debug keystore* dan *Play App Signing / release keystore* terdaftar di *Project Settings → Your apps → `com.aistudio.sipantaubps.bengkulu`*.
5. **Bootstrap Akun Manager Pertama**: Login sekali di aplikasi Android atau Web, lalu buka *Firestore Database* → database `ai-studio-android-bpsmonit-5a9c6683-4488-4114-9aa1-bdb39c5afbc5` → koleksi `users` → dokumen UID Anda → ubah `role` menjadi `MANAGER`.

## 2. GitHub Repository Secrets (`Rianfirnanda/Tera-Benteng`)
Buka **Settings → Secrets and variables → Actions → New repository secret**:

| Nama Secret | Isi | Wajib? |
|---|---|---|
| `GOOGLE_SERVICES_JSON_BASE64` | Base64 dari `app/google-services.json` (`base64 -w0 app/google-services.json`) | Ya (untuk APK dengan Login Google) |
| `VITE_FIREBASE_API_KEY` | `apiKey` Web App dari Firebase Console | Ya (untuk build Web otomatis) |
| `VITE_FIREBASE_APP_ID` | `appId` Web App dari Firebase Console | Ya (untuk build Web otomatis) |
| `FIREBASE_SERVICE_ACCOUNT_TERA_BENTENG` | JSON Service Account dari *Project Settings → Service accounts → Generate new private key* | Ya (untuk deploy otomatis Hosting/Rules/Storage) |
| `RELEASE_KEYSTORE_BASE64` | Base64 keystore rilis (`my-upload-key.jks`) | Opsional (jika build APK rilis via GitHub) |
| `RELEASE_STORE_PASSWORD` | Password keystore rilis | Opsional |
| `RELEASE_KEY_PASSWORD` | Password alias key `upload` | Opsional |

> **Catatan**: `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, dan `VITE_FIREBASE_FIRESTORE_DATABASE_ID` sudah memiliki nilai bawaan otomatis untuk `tera-benteng` di alur GitHub Actions.

## 3. Deploy Dashboard Web Manual (Alternatif Tanpa CI)
```bash
cd web
cp .env.example .env.local
# Isi VITE_FIREBASE_API_KEY dan VITE_FIREBASE_APP_ID di .env.local
npm install
npm run build
cd ..
firebase deploy --project tera-benteng --only hosting --config web/firebase.hosting.json
```

## 4. Uji Akhir Lapangan (HP Fisik)
1. Login Google di Android & Web dengan akun yang sama.
2. Buat 1 titik QR baru di Dashboard Web (`Titik QR`), cetak/tampilkan di layar, lalu pindai dari menu **Scan QR** di Android.
3. Absen di kantor, kirim satu laporan, lalu pastikan fotonya muncul di menu **Laporan Tugas** di web.
4. Tekan **Minta ulang** di web atau aplikasi Supervisor; petugas harus menerima notifikasi walau aplikasinya ditutup.
