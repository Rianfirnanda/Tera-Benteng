# AKUSO

Aplikasi absen dan laporan kerja Cleaning Service & Security. Dulu bernama TERA Benteng untuk BPS; sekarang produk komersial.
Jangan menampilkan nama, logo, atau gedung BPS maupun TERA Benteng. Nama tempat kerja diambil dari Pengaturan (`OfficeConfig`).
Nama teknis lama (proyek Firebase, `applicationId`, `siteId`, skema `terabenteng://` pada QR) tetap, supaya data dan stiker lama terbaca.
Android (`app/`), web pengawas (`web/`), push (`functions/`), aturan server (`firestore.rules`, `storage.rules`).

## Desain

Ini alat kerja harian, bukan halaman promosi. Penggunanya petugas lapangan dengan HP biasa, sering sambil berdiri.

Urutan pakai skill di `.claude/skills/`; jangan memuat semuanya sekaligus:
1. `frontend-design` untuk menentukan arah sebelum membuat atau merombak tampilan.
2. `impeccable` (mode Operate) untuk merapikan dan mengkritik layar yang sudah ada.
3. `web-design-guidelines` sebagai pemeriksaan akhir web.

Lainnya hanya bila perlu: `apple-design` dan `emil-design-eng` untuk gerak dan sentuhan, `mobile-native` untuk web di HP,
`ui-ux-pro-max` untuk mencari acuan, `design-taste-frontend` untuk halaman publik.

Bila skill bertentangan, aturan ini yang menang:
- Satu tindakan utama per layar, tombol minimal 48 dp, kontras teks minimal 4,5:1.
- Bahasa Indonesia sehari-hari. Tanpa istilah teknis, kalimat penjelas, slogan, atau subjudul yang mengulang judul.
- Tanpa gradien, kaca buram, bayangan berlapis, emoji, kartu di dalam kartu, atau angka hiasan.
- Tampilkan hanya data nyata yang membantu pengguna memutuskan sesuatu.
- Acuan bentuk Android: gambar layar di dokumen "TERA Benteng Final" (hal. 26, 30-34), ditiru sedekat mungkin atas permintaan pemilik.
  Karena itu gradien tipis (`sheen`, `headerBrush`), bayangan tipis, kepala panel navy, label status penuh (`StatusPill`), dan istilah
  Check-in/Check-out boleh di Android. Komponennya di `Brand.kt`: `BrandBar`, `ScreenTitle`, `SectionPanel`, `InfoRow`, `StatTile`, `GoldTabs`, `WaveFooter`.
  Pemilik minta sama persis: Scan QR sejajar di urutan kedua menu bawah, tanpa tombol tambahan di bagian atas Beranda.
  Tambahan yang tidak ada di gambar hanya Masuk dengan Google (cara mendaftar) dan Lapor Insiden di bawah daftar tugas Cleaning Service.
  Kepala halaman hanya memakai satu logo: perisai dan tulisan AKUSO.
  NIK, alamat, dan kontrak disimpan di `user_private` (hanya pemilik dan Manajer). Jangan pindahkan ke `users`.
  Foto petugas: `photoRef` (foto profil), kalau kosong swafoto absen; foto lokasi dari laporan terakhir di titik itu. Jangan pakai foto contoh.
  Animasi pembuka 1,15 detik (`OpeningScreen`), bersambung ke `BrandLoading` di posisi yang sama; `FortLoader` untuk memuat.
  Merek: `AppLogo` minimal 32 dp dan tidak diubah bentuknya; tulisan AKUSO memakai gambar dari logo (`BrandName`, di web `AppName`). Navy 193F70, teal 217B91, hijau 39AD82, emas F5BD4D.
- Web hanya punya satu tema (pemilik minta dua tema lain dihapus). Kepala navy ke teal, menu navy di samping, kartu angka berwarna, panel putih.
  Kartu dan grafik (`Donut`, `KpiTrend`) harus bisa ditekan untuk menyaring atau membuka rinciannya. Pesan singkat memakai `notify`.
  Angka selalu dari data sebenarnya; bila belum ada data tampilkan "–", jangan angka contoh. Data contoh hanya lewat Mode Demo.
  Tabel lima kolom ke atas otomatis bersusun di HP (`useStackedTables`); beri kelas `no-stack` bila tidak cocok.
- Web: `main` harus tetap `relative` (kalau tidak, teks `sr-only` membuat halaman tergulir ke luar layar). Dokumen Firestore dibaca lewat
  `useCollection` atau `complete`, karena isian akun lama bisa kosong. Halaman baru dibungkus `PageGuard` lewat `DashboardLayout`.
- Peran: `OFFICER`, `SUPERVISOR`, `MANAGER` (tampil "Admin"), atau ID di `/roles`. Jangan membandingkan nama peran; pakai `can(hak)` dan `isField`.
  Daftar hak ada di empat tempat dan harus sama: `firestore.rules`, `web/src/lib/access.ts`, `Access` di `Models.kt`, `functions/push.js`.
- SOS: tombol merah mengambang di Beranda petugas (`SosSheet`, ditahan satu detik), alarm pengawas di `push/SosAlarm.kt` dan `SosActivity`.
  Jangan menambah langkah sebelum SOS terkirim, dan jangan menulis "terkirim" bila belum sampai ke server.
- Kiriman petugas selalu lewat `Outbox` (disimpan di HP dulu, ID dokumen tetap, transaksi yang memeriksa isi server). Jangan menulis absen, laporan, tamu,
  atau kejadian langsung ke Firestore. Waktu pembuatan ada di `capturedAt`; pakai `madeAt` untuk menghitung jadwal.
- Pembagian tugas: `assignees` dan `claimMode` di titik, diatur di web (Jadwal > Pembagian Tugas). Penguncian antar-HP dibaca dari `task_status`,
  yang hanya ditulis `functions/status.js`. Laporan rekan sendiri tidak boleh dibaca petugas.
- Klien (hak `client`) hanya membaca `client_portal` dan `sign_offs`. Jangan menambahkan nama petugas, foto, atau koordinat ke `functions/portal.js`.
  Rumus KPI ada di tiga tempat dan harus sama: `web/src/utils/sla.ts`, `functions/kpi.js`, `Performance.kt` (respons = ditangani dalam 15 menit).
- Jenis shift ada di `/shift_types`; golongan pagi, sore, malam dihitung dari jam mulainya (lewat tengah malam = malam), bukan namanya.
- Warna punya arti tetap: teal = tindakan, oranye/kuning = menunggu, hijau = selesai, merah = masalah. Status selalu ikon + teks.
- Daftar memakai garis pemisah, bukan satu kartu per baris. Kotak bergaris hanya untuk isi yang berdiri sendiri. Android: sudut panel 16, tombol 12. Web: 8 untuk tombol, 16 untuk wadah.
- Huruf Android: Poppins untuk judul dan angka besar, Inter untuk teks. Web sama. Huruf web paling kecil 13 px.
- Lihat hasil render di ukuran HP, tablet (768), dan laptop sebelum menyatakan selesai.
  Isi halaman memakai titik pergantian menurut lebar ruang isi (`@2xl:` dan seterusnya), bukan lebar layar (`lg:`).
