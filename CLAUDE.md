# Tera Benteng

Aplikasi absen dan laporan kerja Cleaning Service & Security, BPS Kabupaten Bengkulu Tengah.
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
- Acuan bentuknya lembar kontrol di balik pintu toilet: baris titik, kolom jam, kotak tanda (`ControlSheet.tsx`, `TaskMark`).
- Warna punya arti tetap: biru = tindakan, oranye = menunggu, hijau = selesai, merah = masalah. Status selalu ikon + teks.
- Daftar memakai garis pemisah, bukan kartu. Kotak bergaris hanya untuk isi yang berdiri sendiri. Sudut 8, kotak tanda 4.
- Huruf: Lexend untuk judul dan angka besar, Source Sans 3 untuk teks.
- Klasik adalah rancangan rekan pemilik proyek: jangan ubah warna, menu samping, dan Beranda-nya.
- Web punya dua tema, Modern dan Klasik (`web/src/index.css`). Setiap perubahan harus benar di keduanya.
- Lihat hasil render di ukuran HP dan laptop sebelum menyatakan selesai.
