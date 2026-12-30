# AKUSO

**Smart Workforce & Operational Management.** Sistem monitoring kerja Cleaning Service dan Security.

Petugas bekerja lewat aplikasi Android. Supervisor dan Admin memantau lewat aplikasi yang sama atau lewat dashboard web. Keduanya memakai satu basis data Firebase.

**Dashboard web:** https://tera-benteng.web.app (masuk dengan akun Google)

**Versi 19.2**

## Tampilan

Gambar memakai data contoh.

### Dashboard web

Bisa dibuka di HP, tablet, dan laptop.

![Dashboard](docs/web.png)

![Jadwal dan jenis shift](docs/web-jadwal.png)

### Aplikasi Android

Masuk, beranda Cleaning Service, beranda Komandan Regu (contoh peran buatan), absensi, jadwal shift, serta riwayat dan KPI.

![Layar aplikasi Android](docs/aplikasi.png)

## Fitur

**Petugas (Android)**

- Absen masuk dan pulang dengan lokasi GPS (radius bawaan 50 m) dan swafoto, dengan penolakan lokasi palsu, lompatan lokasi yang mustahil, dan jam HP yang diubah. Percobaannya dilaporkan ke pengawas.
- Akun terikat ke satu HP untuk mencegah titip absen.
- Pindai QR di titik tugas, isi daftar cek, dan lampirkan foto bukti.
- Tombol SOS di Beranda: ditahan satu detik, nama dan lokasi ikut terkirim, dan petugas melihat siapa yang menangani.
- Bekerja tanpa internet: absen, laporan, tamu, dan kejadian tersimpan di HP lalu terkirim sendiri, tanpa catatan dobel.
- Laporan kejadian (biasa, penting, darurat), buku tamu dengan kendaraan, dan serah terima barang jaga.
- Kalender shift, pengingat shift, riwayat tugas, dan kinerja bulanan.
- Masuk dengan Google, atau dengan ID dan kata sandi, sidik jari, atau wajah.
- Foto profil dari kamera atau galeri.
- Tarik layar ke bawah untuk mengambil data terbaru.
- Data pribadi hanya bisa dilihat pemiliknya dan peran yang diberi hak.

**Pengawas (web dan Android, sesuai hak aksesnya)**

- Memeriksa laporan tugas: diterima atau diminta ulang.
- Alarm SOS di HP: berbunyi dan bergetar berulang, tampil di layar terkunci, sampai ada yang menekan "Saya tangani".
- Memantau kejadian, petugas terlambat, dan tugas atau patroli terlewat, serta mengirim pengumuman.
- Membagi tugas: tiap titik untuk semua petugas atau orang tertentu, dan cukup dikerjakan sekali atau oleh setiap petugas. Titik yang sudah selesai terkunci di HP rekan seunit.
- Mengelola titik QR, jenis shift dengan nama dan jam sendiri, serta jadwal untuk banyak orang dan hari sekaligus, atau diimpor dari tabel Excel dan CSV.
- Rekap bulanan, nilai KPI, dan tren enam bulan dari data sebenarnya (web).
- Mencatat hadir secara manual dengan alasan, bila HP petugas bermasalah (web).
- Laporan bulanan resmi dengan nama dan logo pelanggan, perbandingan vendor, dan tanda tangan digital (web).
- Cari menu, petugas, dan titik QR dengan Ctrl+K (web).
- Menyetujui petugas dan mengatur lokasi kantor (dengan hak yang sesuai).

**Klien (web)**

- Portal yang hanya berisi angka hari ini dan laporan bulanan. Nama petugas, foto, dan koordinat tidak pernah dikirim ke akun klien.
- Menandatangani laporan bulanan yang sudah final.

Akun baru berstatus menunggu sampai disetujui Admin.

## Peran dan hak akses

| Peran | Hak |
|---|---|
| Admin | Semua, dan satu-satunya yang mengatur peran |
| Supervisor | Bawaan: memantau, memeriksa laporan, insiden, buku tamu, pengumuman, titik QR, rekap. Bisa diubah |
| Petugas | Absen, tugas, dan laporan miliknya sendiri |
| Buatan sendiri | Dipilih dari 11 hak akses, dan bisa sekaligus bertugas di lapangan |
| Klien | Peran buatan dengan satu hak: portal klien |

Peran dibuat di web: **Pengaturan > Peran dan hak akses**, lalu dipasang di **Data Petugas**. Haknya dijaga di server (`firestore.rules`) dan berlaku saat itu juga.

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

APK di halaman Releases belum diperbarui ke versi 19.2, jadi bangun sendiri.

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
