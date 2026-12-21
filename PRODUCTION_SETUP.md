# Panduan Aktivasi Produksi 100% — Tera Benteng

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
2. Buat 1 titik QR baru di Dashboard Web (`QR Checkpoint`), cetak/tampilkan di layar, lalu pindai dari menu **Scan QR** (Cleaning) atau **Patroli QR** (Security) di Android.
3. Lakukan Check-in GPS di kantor BPS, unggah foto bukti, lalu pastikan foto muncul di menu **Audit Foto** Dashboard Web.
4. Uji tombol **Tolak / Minta Perbaikan** di Web dan pastikan kartu di Android otomatis menampilkan alasan penolakan serta bisa dikirim ulang.
