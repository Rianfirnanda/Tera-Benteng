# Tera-Benteng Web Dashboard

Web Dashboard untuk **Supervisor** dan **Manajemen** sistem monitoring kinerja Cleaning Service & Security — **BPS Kabupaten Bengkulu Tengah**.

Dashboard ini merupakan client ke-2 yang membaca dan menulis ke database **Firebase Firestore** yang sama dengan aplikasi Android (`firebase-blueprint.json` di root repo).

## Tech Stack
- **Vite + React 18 + TypeScript**
- **Tailwind CSS 3** (palet warna, radius, dan tipografi `Plus Jakarta Sans` selaras dengan aplikasi Android)
- **Firebase JS SDK v10 (modular)** — Auth (Google Sign-In), Firestore, Storage
- **Leaflet** (peta lokasi), **qrcode** (generator & cetak A4 12 QR)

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

## Uji Lokal dengan Emulator

```bash
# terminal 1, dari root repo
firebase emulators:start --only auth,firestore,storage --project tera-benteng
# terminal 2
cd web && VITE_USE_EMULATOR=1 npm run dev
```

## Peran

| Peran | Akses |
|---|---|
| Petugas | Aplikasi Android saja |
| Supervisor | Web dan aplikasi: cek laporan, kejadian, buku tamu, pengumuman, titik QR |
| Manajer | Semua di atas + setujui petugas, jadwal, lokasi kantor |

Akun baru (dari aplikasi maupun web) berstatus `PENDING` sampai disetujui Manajer di menu **Petugas**.
