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
  Foto petugas diambil dari swafoto absen; foto lokasi dari laporan terakhir di titik itu. Jangan pakai foto contoh.
  Animasi pembuka sekitar satu detik, dan `FortLoader` untuk memuat.
  Merek: `AppLogo` minimal 32 dp dan tidak diubah bentuknya; tulisan AKUSO memakai gambar dari logo (`BrandName`, di web `AppName`). Navy 193F70, teal 217B91, hijau 39AD82, emas F5BD4D.
- Acuan bentuk web Tera (bawaan): *tera* = cap tanda sah, *benteng* = denah berpojok. Cap benteng menandai laporan, garis waktu di Beranda
  menunjukkan jam kunjungan (`Fort.tsx`, `DayTimeline.tsx`). Hijau laut tua, abu batu, dan kuning hanya untuk hal yang menunggu. Menu satu baris di atas.
- Acuan bentuk web Biru: tabel publikasi statistik. Latar biru pucat, blok putih, kepala tabel biru, nomor kolom (1)(2)(3),
  baris Jumlah, dan baris Sumber (`ColNumbers`, `Source`, `PointsTable.tsx`). Menu biru tua di samping, di HP di bawah.
- Acuan bentuk web Klasik: rancangan web awal oleh Imelda Cyntia. Kepala biru, menu biru tua di samping, empat kartu angka berwarna,
  grafik, peta absen, dan aktivitas (`BerandaKlasik.tsx`, `StaffMap.tsx`). Pertahankan gayanya; aturan daftar tanpa kartu tidak berlaku di sini.
- Warna punya arti tetap: biru (di Android teal, di web Tera hijau laut tua) = tindakan, oranye/kuning = menunggu, hijau = selesai, merah = masalah. Status selalu ikon + teks.
- Daftar memakai garis pemisah, bukan satu kartu per baris. Kotak bergaris hanya untuk isi yang berdiri sendiri. Android: sudut panel 16, tombol 12. Web BPS: sudut 3. Web Tera: sudut 10 untuk tombol, 18 untuk wadah. Web Klasik: 8 dan 12.
- Huruf Android: Poppins untuk judul dan angka besar, Inter untuk teks. Web Tera: Instrument Sans. Web BPS: Archivo. Web Klasik: Plus Jakarta Sans. Huruf web paling kecil 13 px.
- Web punya tiga tema: AKUSO (kode `tera`), Biru (kode `bps`), dan Klasik (`web/src/index.css`, `NavBars.tsx`). Setiap perubahan harus benar di ketiganya.
- Lihat hasil render di ukuran HP, tablet (768), dan laptop sebelum menyatakan selesai.
  Isi halaman memakai titik pergantian menurut lebar ruang isi (`@2xl:` dan seterusnya), bukan lebar layar (`lg:`).
