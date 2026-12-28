# TERA Benteng

**Terpadu, Evaluatif, Responsif, Akuntabel.** Sistem monitoring kerja Cleaning Service dan Security BPS Kabupaten Bengkulu Tengah.

Petugas bekerja lewat aplikasi Android. Supervisor dan Manajer memantau lewat aplikasi yang sama atau lewat dashboard web. Keduanya memakai satu basis data Firebase.

**Dashboard web:** https://tera-benteng.web.app (masuk dengan akun Google)

**Versi 15.0**

## Tampilan

Gambar memakai data contoh.

### Dashboard web, tema Tera

Tampilan bawaan. Garis waktu menunjukkan jam tiap titik dikunjungi: hijau diterima, kuning perlu dicek, merah diminta ulang.

![Beranda tema Tera](docs/web-tera.png)

### Dashboard web, tema BPS

Bergaya tabel publikasi statistik BPS. Tema diganti lewat menu akun; di HP lewat menu Lainnya.

![Beranda tema BPS](docs/web-bps.png)

### Dashboard web, tema Klasik

Rancangan web awal oleh Imelda Cyntia: kartu angka, grafik, peta absen, dan aktivitas terbaru.

![Beranda tema Klasik](docs/web-klasik.png)

### Aplikasi Android

Masuk, beranda Cleaning Service, beranda Security, hasil scan patroli, jadwal shift, serta riwayat dan KPI.

![Layar aplikasi Android](docs/aplikasi.png)

## Fitur

**Petugas (Android)**

- Absen masuk dan pulang dengan lokasi GPS (radius bawaan 50 m) dan swafoto, dengan penolakan lokasi palsu.
- Akun terikat ke satu HP untuk mencegah titip absen.
- Pindai QR di titik tugas, isi daftar cek, dan lampirkan foto bukti.
- Laporan kejadian (biasa, penting, darurat) dan buku tamu.
- Kalender shift, pengingat shift, riwayat tugas, dan kinerja bulanan.
- Masuk dengan Google, atau dengan ID dan kata sandi, sidik jari, atau wajah.
- Data pribadi hanya bisa dilihat pemiliknya dan Manajer.

**Supervisor dan Manajer (web dan Android)**

- Memeriksa laporan tugas: diterima atau diminta ulang.
- Memantau kejadian, petugas terlambat, dan patroli terlewat, serta mengirim pengumuman.
- Mengelola titik QR dan jadwal.
- Rekap bulanan yang bisa diunduh (web).
- Menyetujui petugas dan mengatur lokasi kantor (khusus Manajer).

Akun baru berstatus menunggu sampai disetujui Manajer.

## Teknologi

| Bagian | Yang dipakai |
|---|---|
| Aplikasi Android | Kotlin, Jetpack Compose (Android 7.0 ke atas) |
| Dashboard web | React 18, TypeScript, Vite, Tailwind CSS, Leaflet |
| Server | Firebase Authentication, Firestore, Storage, Cloud Functions (Node.js 22), Hosting |

## Menjalankan dashboard web

```bash
cd web
cp .env.example .env.local   # isi VITE_FIREBASE_API_KEY dan VITE_FIREBASE_APP_ID
npm install
npm run dev
```

Buka http://localhost:5173. Penjelasan variabel dan emulator ada di [web/README.md](web/README.md).

## Membangun aplikasi Android

APK di halaman Releases belum diperbarui ke versi 15.0, jadi bangun sendiri.

Perlu JDK 21, Android SDK 37, dan berkas `app/google-services.json` dari Firebase Console (tidak disimpan di repositori).

```bash
base64 -d debug.keystore.base64 > debug.keystore
./gradlew :app:assembleDebug
```

Di Windows, buka folder ini dengan Android Studio. Untuk membuat `debug.keystore`, jalankan `certutil -decode debug.keystore.base64 debug.keystore`.

## Pengujian

```bash
./gradlew :app:testDebugUnitTest       # aplikasi Android
(cd functions && npm ci && npm test)   # Cloud Functions
(cd web && npm ci && npm run typecheck) # dashboard web
```

## Deploy

Ikuti [PRODUCTION_SETUP.md](PRODUCTION_SETUP.md). Di Windows, `deploy-web.bat` menjalankan deploy server dan web sekaligus.

Aturan server sejak versi 10 tidak cocok dengan aplikasi versi lama, jadi perbarui server dan APK di semua HP secara berurutan.

## Isi repositori

| Folder atau berkas | Isi |
|---|---|
| `app/` | Aplikasi Android |
| `web/` | Dashboard web |
| `functions/` | Notifikasi push |
| `firestore.rules`, `storage.rules` | Aturan keamanan |
| `.github/workflows/` | Build APK dan deploy otomatis |

## Keamanan

Repositori ini publik. Jangan menaruh kunci, kata sandi, berkas Service Account, atau data pribadi petugas di sini.
