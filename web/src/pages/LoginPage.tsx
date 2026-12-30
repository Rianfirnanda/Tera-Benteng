import { useEffect, useState } from "react";
import { Navigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../lib/AuthContext";
import { isFirebaseConfigured } from "../lib/firebase";
import Icon, { type IconName } from "../components/Icon";
import { AppName, Notice } from "../components/ui";

function GoogleG() {
  return (
    <span className="grid h-[22px] w-[22px] shrink-0 place-items-center rounded-full bg-white shadow-sm">
      <svg width="14" height="14" viewBox="0 0 48 48" aria-hidden="true">
        <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5Z" />
        <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.6 5.9c4.4-4.1 7-10.1 7-17.6Z" />
        <path fill="#FBBC05" d="M10.5 28.7a14.5 14.5 0 0 1 0-9.4l-7.9-6.1a24 24 0 0 0 0 21.6l7.9-6.1Z" />
        <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.6-5.9c-2.1 1.4-4.9 2.3-8.3 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48Z" />
      </svg>
    </span>
  );
}

const HIGHLIGHTS: { title: string; desc: string; icon: IconName; accent: string }[] = [
  {
    title: "Absensi Anti-Curang",
    desc: "GPS radius bawaan 50 m + swafoto, penolakan Fake GPS, lompatan lokasi mustahil, jam HP diubah, dan kunci 1 HP.",
    icon: "gps",
    accent: "bg-[#0E7490] text-white",
  },
  {
    title: "Patroli & Tugas QR",
    desc: "Pindai kode QR di tiap titik tugas, isi daftar checklist SOP, dan lampirkan foto bukti kerja secara langsung.",
    icon: "qr",
    accent: "bg-[#0B2545] text-white",
  },
  {
    title: "Alarm SOS Real-Time",
    desc: "Tahan 1 detik di Beranda; nama & koordinat terkirim dan alarm HP pengawas berbunyi hingga ditangani.",
    icon: "siren",
    accent: "bg-[#D63B3B] text-white",
  },
  {
    title: "Bekerja Offline",
    desc: "Absen, laporan tugas, buku tamu, dan kejadian tersimpan lokal di HP lalu tersinkron otomatis tanpa catatan dobel.",
    icon: "check",
    accent: "bg-[#14B8A6] text-white",
  },
];

type FeatureTab = "petugas" | "pengawas" | "klien";

const FEATURE_TABS: Record<
  FeatureTab,
  { label: string; badge: string; headline: string; summary: string; items: string[] }
> = {
  petugas: {
    label: "Petugas (Android)",
    badge: "Aplikasi Lapangan",
    headline: "Dirancang cepat dan andal untuk Cleaning Service & Security",
    summary: "Semua aktivitas harian mulai dari absensi, scan QR, patroli, hingga tombol darurat SOS dalam satu aplikasi Android.",
    items: [
      "Absen masuk & pulang dengan GPS (radius bawaan 50 m) dan swafoto, menolak lokasi palsu, lompatan mustahil, serta perubahan jam HP.",
      "Akun terikat ke satu perangkat HP untuk mencegah titip absen.",
      "Pindai QR di titik tugas, isi daftar checklist SOP, dan lampirkan foto bukti.",
      "Tombol SOS di Beranda: tahan 1 detik, nama & lokasi terkirim, dan petugas melihat siapa yang menangani.",
      "Bekerja tanpa internet (offline): absen, laporan, tamu, dan kejadian tersimpan di HP lalu terkirim otomatis tanpa dobel.",
      "Laporan kejadian (biasa, penting, darurat), buku tamu dengan kendaraan, serta serah terima barang jaga.",
      "Kalender shift, pengingat shift otomatis, riwayat tugas, dan pemantauan kinerja bulanan.",
      "Masuk dengan Google, atau ID & kata sandi, sidik jari, maupun pengenalan wajah.",
      "Foto profil dari kamera/galeri, tarik layar ke bawah untuk sinkron data, dan privasi data pribadi terjaga.",
    ],
  },
  pengawas: {
    label: "Pengawas (Web & Android)",
    badge: "Monitoring & Audit",
    headline: "Kendali operasional penuh secara real-time di Web maupun HP",
    summary: "Supervisor dan Admin memantau kehadiran, memvalidasi foto bukti, mengelola jadwal, hingga menerbitkan laporan KPI resmi.",
    items: [
      "Audit laporan tugas: terima atau minta ulang beserta alasan perbaikan.",
      "Alarm SOS di HP: berbunyi & bergetar berulang di layar terkunci sampai pengawas menekan 'Saya tangani'.",
      "Pantau kejadian, petugas terlambat, tugas/patroli terlewat, dan kirim pengumuman siaran.",
      "Kelola titik QR, jenis shift dengan nama & jam kustom, serta jadwal massal untuk banyak petugas dan hari sekaligus.",
      "Rekap bulanan, nilai KPI berbobot, dan tren kinerja 6 bulan dari data aktual (Web).",
      "Catat hadir manual dengan alasan tercatat saat HP petugas bermasalah (Web).",
      "Laporan bulanan resmi dengan nama & logo pelanggan, perbandingan vendor, dan tanda tangan digital (Web).",
      "Pencarian cepat menu, petugas, dan titik QR menggunakan pintasan Ctrl+K (Web).",
      "Persetujuan akun petugas baru serta pengaturan titik & radius geofence kantor.",
    ],
  },
  klien: {
    label: "Klien (Web Portal)",
    badge: "Portal Eksekutif",
    headline: "Transparan untuk pimpinan & pelanggan, aman bagi privasi petugas",
    summary: "Akses portal web khusus yang menyajikan capaian layanan harian dan bulanan tanpa mengekspos data pribadi petugas.",
    items: [
      "Menampilkan ringkasan angka operasional hari ini dan rekap laporan bulanan secara ringkas dan akurat.",
      "Nama petugas, foto pribadi, dan koordinat GPS tidak pernah dikirimkan ke akun klien (dijaga di sisi server).",
      "Mendukung penandatanganan digital untuk laporan bulanan resmi yang sudah final.",
    ],
  },
};

const PREVIEWS = [
  {
    src: "/preview/web.png",
    title: "Dashboard Web Operasional",
    desc: "Pantau kehadiran, capaian tugas, audit foto, insiden, dan tren KPI dari laptop, tablet, maupun HP.",
    tag: "Web Dashboard",
  },
  {
    src: "/preview/web-jadwal.png",
    title: "Jadwal & Jenis Shift Fleksibel",
    desc: "Atur jenis shift dengan nama dan jam sendiri, serta kelola penugasan banyak petugas sekaligus.",
    tag: "Manajemen Shift",
  },
  {
    src: "/preview/aplikasi.png",
    title: "Aplikasi Android Petugas & Pengawas",
    desc: "Tampilan masuk, beranda Cleaning Service, peran Komandan Regu, absensi GPS, jadwal shift, dan KPI.",
    tag: "Android App",
  },
];

const ROLES_TABLE = [
  {
    role: "Admin",
    badge: "bg-[#0B2545] text-white",
    desc: "Semua hak akses operasional, serta satu-satunya peran yang mengatur peran dan hak akses.",
  },
  {
    role: "Supervisor",
    badge: "bg-[#0E7490] text-white",
    desc: "Bawaan: memantau, memeriksa laporan, insiden, buku tamu, pengumuman, titik QR, dan rekap. Dapat disesuaikan.",
  },
  {
    role: "Petugas",
    badge: "bg-[#14B8A6] text-white",
    desc: "Absen masuk/pulang, pengerjaan tugas QR, dan melihat riwayat laporan miliknya sendiri.",
  },
  {
    role: "Peran Buatan Sendiri",
    badge: "bg-[#F59E0B] text-[#0B2545]",
    desc: "Dipilih bebas dari 11 hak akses (mis. Komandan Regu) dan dapat sekaligus bertugas di lapangan.",
  },
  {
    role: "Klien",
    badge: "bg-slate-200 text-[#0B2545]",
    desc: "Peran khusus dengan satu hak: Portal Klien (ringkasan angka & tanda tangan laporan bulanan).",
  },
];

const TECH_STACK: { title: string; icon: IconName; color: string; items: string[] }[] = [
  {
    title: "Aplikasi Android",
    icon: "gps",
    color: "from-[#0E7490] to-[#14B8A6]",
    items: ["Kotlin", "Jetpack Compose", "Android 7.0+", "Offline Outbox Sync", "Biometrik & GPS Trust"],
  },
  {
    title: "Dashboard Web",
    icon: "chart",
    color: "from-[#0B2545] to-[#1D4E89]",
    items: ["React 18", "TypeScript", "Vite", "Tailwind CSS", "Leaflet Maps", "Ctrl+K Quick Search"],
  },
  {
    title: "Server & Keamanan",
    icon: "shield",
    color: "from-[#B45309] to-[#F59E0B]",
    items: ["Firebase Authentication", "Cloud Firestore", "Firebase Storage", "Cloud Functions (Node 22)", "Firebase Hosting", "firestore.rules"],
  },
];

export default function LoginPage() {
  const { firebaseUser, role, signInWithGoogle, error, loading } = useAuth();
  const [params, setParams] = useSearchParams();
  const [launching, setLaunching] = useState(false);
  const [activeTab, setActiveTab] = useState<FeatureTab>("petugas");
  const [lightbox, setLightbox] = useState<{ src: string; title: string } | null>(null);
  const showSignIn = params.get("mode") === "signin";

  useEffect(() => {
    document.title = showSignIn
      ? "Masuk ke Dashboard — AKUSO"
      : "AKUSO — Smart Workforce & Operational Management";
  }, [showSignIn]);

  if (!loading && firebaseUser && role) return <Navigate to="/" replace />;

  async function onGoogle() {
    setLaunching(true);
    try {
      await signInWithGoogle();
    } finally {
      setLaunching(false);
    }
  }

  const busy = loading || launching;
  const tabData = FEATURE_TABS[activeTab];

  // Halaman Login khusus (split-screen gaya command center) saat tombol "Masuk ke dashboard" diklik
  if (showSignIn) {
    return (
      <div className="grid min-h-[100dvh] bg-white text-[#0F172A] lg:grid-cols-[minmax(0,46fr)_minmax(0,54fr)]">
        {/* Kolom Kiri: Form Login Google */}
        <div className="flex flex-col justify-between px-6 py-8 sm:px-12 lg:px-16">
          <div>
            <button
              type="button"
              onClick={() => setParams({}, { replace: true })}
              className="inline-flex cursor-pointer items-center gap-1.5 text-sm font-medium text-slate-500 transition-colors hover:text-[#0B2545]"
            >
              <span aria-hidden="true">←</span>
              <span>Kembali ke website AKUSO</span>
            </button>
          </div>

          <div className="mx-auto my-10 w-full max-w-[420px]">
            <div className="flex items-center gap-3.5">
              <div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl border border-slate-200 bg-slate-50 p-1.5 shadow-sm">
                <img src="/logo-akuso.png" alt="Logo AKUSO" className="h-full w-full object-contain" />
              </div>
              <div className="leading-tight">
                <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#0E7490]">
                  Secure Login
                </div>
                <div className="font-head text-lg font-bold text-[#0B2545]">AKUSO Admin</div>
              </div>
            </div>

            <h1 className="mt-7 font-head !text-3xl font-bold !leading-tight text-[#0B2545]">
              Masuk ke dashboard
            </h1>
            <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
              Gunakan akun Google yang terdaftar sebagai Admin, Supervisor, atau Klien untuk membuka akses data operasional, laporan lapangan, dan audit real-time.
            </p>

            <div className="mt-7 space-y-4">
              {!isFirebaseConfigured && (
                <Notice tone="warning">Konfigurasi Firebase belum diisi (.env.local)</Notice>
              )}
              {error && <Notice tone="danger">{error}</Notice>}

              <button
                type="button"
                onClick={onGoogle}
                disabled={busy || !isFirebaseConfigured}
                data-testid="google_sign_in_button"
                className="flex min-h-[52px] w-full cursor-pointer items-center justify-center gap-3 rounded-xl bg-gradient-to-r from-[#0B2545] to-[#0E7490] px-5 text-[15px] font-bold text-white shadow-md shadow-[#0B2545]/20 transition-all hover:brightness-110 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {!busy && <GoogleG />}
                <span>{busy ? "Memeriksa akun..." : "Masuk dengan Google"}</span>
                {!busy && <span aria-hidden="true">→</span>}
              </button>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <Icon name="shield" size={14} className="text-[#0E7490]" />
                <span>Autentikasi Google Firebase aktif.</span>
              </span>
              <a
                href="https://wa.me/6282281071626?text=Halo%20CS%20AKUSO%2C%20saya%20butuh%20bantuan%20login%20dashboard."
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-[#0E7490] hover:underline"
              >
                Butuh bantuan CS?
              </a>
            </div>
            <p className="mt-2 text-xs text-slate-400">
              Akun baru berstatus menunggu sampai disetujui oleh Admin.
            </p>
          </div>

          <div className="text-xs text-slate-400">
            &copy; {new Date().getFullYear()} AKUSO — Smart Workforce &amp; Operational Management
          </div>
        </div>

        {/* Kolom Kanan: Panel Command Center Navy */}
        <div
          className="relative hidden flex-col justify-center overflow-hidden bg-gradient-to-br from-[#0B2545] via-[#0F3460] to-[#0E5C78] px-10 py-12 text-white lg:flex xl:px-14"
          style={{
            backgroundImage:
              "radial-gradient(circle at 80% 20%, rgba(20,184,166,0.22), transparent 45%), linear-gradient(135deg, #0B2545 0%, #0F3460 55%, #0E5C78 100%)",
          }}
        >
          <div className="mx-auto w-full max-w-xl">
            <div className="flex flex-col items-center text-center">
              <div className="inline-flex items-center gap-2.5 rounded-full border border-white/15 bg-white/10 px-4 py-1.5 text-xs font-bold tracking-widest text-white backdrop-blur-sm">
                <img src="/logo-akuso.png" alt="" className="h-5 w-5 object-contain" />
                <span>AKUSO COMMAND CENTER</span>
              </div>
              <div className="mt-2.5 inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[11px] font-medium text-slate-200">
                <Icon name="sparkle" size={12} className="text-[#5EEAD4]" />
                <span>Operational Command Center</span>
              </div>

              <h2 className="mt-5 font-head !text-3xl font-bold !leading-[1.25] !text-white xl:!text-[36px]">
                Kendalikan operasi lapangan dari satu dashboard.
              </h2>
              <p className="mt-3 max-w-lg text-sm leading-relaxed text-slate-200">
                Cleaning Service, Security, absensi GPS 50 m, patroli QR, alarm SOS, dan evaluasi KPI terhubung dalam satu alur kerja.
              </p>
            </div>

            <div className="mt-8 grid grid-cols-2 gap-3.5">
              {[
                {
                  icon: "shield" as IconName,
                  title: "Security & Patrol",
                  desc: "Patroli digital QR, buku tamu, dan laporan insiden SOS tetap sinkron.",
                },
                {
                  icon: "sparkle" as IconName,
                  title: "Cleaning Service",
                  desc: "Checklist SOP, foto bukti sebelum–sesudah, dan evaluasi area lebih tertib.",
                },
                {
                  icon: "gps" as IconName,
                  title: "Absensi GPS & Offline",
                  desc: "Validasi radius 50 m, swafoto anti-curang, dan sinkron otomatis saat online.",
                },
                {
                  icon: "chart" as IconName,
                  title: "KPI & Portal Klien",
                  desc: "Rekap kinerja bulanan, tren 6 bulan, tanda tangan digital, dan laporan resmi.",
                },
              ].map((card) => (
                <div
                  key={card.title}
                  className="rounded-xl border border-white/12 bg-white/[0.07] p-4 backdrop-blur-xs"
                >
                  <span className="inline-grid h-8 w-8 place-items-center rounded-lg bg-white/10 text-[#5EEAD4]">
                    <Icon name={card.icon} size={17} />
                  </span>
                  <div className="mt-2.5 text-sm font-bold text-white">{card.title}</div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-300">{card.desc}</p>
                </div>
              ))}
            </div>

            <ul className="mt-5 space-y-2 rounded-xl border border-white/12 bg-white/[0.06] px-5 py-4 text-xs text-slate-200">
              <li className="flex items-center gap-2">
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#5EEAD4]" />
                Hak akses Admin, Supervisor, Petugas, dan Klien terpisah rapi di server.
              </li>
              <li className="flex items-center gap-2">
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#5EEAD4]" />
                Akun terikat 1 HP dan menolak lokasi palsu serta manipulasi jam perangkat.
              </li>
              <li className="flex items-center gap-2">
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#5EEAD4]" />
                Dashboard web dan aplikasi Android terhubung real-time dalam satu Firebase.
              </li>
            </ul>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh] scroll-smooth bg-[#F8FAFC] text-[#0F172A]">
      {/* 1. Navbar Sticky */}
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#0B2545]/95 text-white backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
          <a href="#beranda" className="flex items-center gap-2.5 focus-visible:outline-white">
            <img src="/logo-akuso.png" alt="Logo Perisai AKUSO" className="h-9 w-9 object-contain" />
            <AppName height={30} />
          </a>

          <nav aria-label="Navigasi landing page" className="hidden items-center gap-7 text-sm font-medium text-slate-200 md:flex">
            <a href="#beranda" className="transition-colors hover:text-[#14B8A6]">Beranda</a>
            <a href="#fitur" className="transition-colors hover:text-[#14B8A6]">Fitur</a>
            <a href="#tampilan" className="transition-colors hover:text-[#14B8A6]">Tampilan</a>
            <a href="#peran" className="transition-colors hover:text-[#14B8A6]">Peran &amp; Akses</a>
            <a href="#teknologi" className="transition-colors hover:text-[#14B8A6]">Teknologi</a>
          </nav>

          <div className="group relative">
            <button
              type="button"
              onClick={() => setParams({ mode: "signin" })}
              aria-label="Masuk ke dashboard"
              title="Masuk ke dashboard"
              className="grid h-10 w-10 cursor-pointer place-items-center rounded-full border border-white/25 bg-[#0E7490] text-white shadow-md transition-all hover:scale-105 hover:bg-[#14B8A6] focus-visible:outline-white"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" />
                <polyline points="10 17 15 12 10 7" />
                <line x1="15" y1="12" x2="3" y2="12" />
              </svg>
            </button>
            <div className="pointer-events-none absolute right-0 top-[calc(100%+10px)] flex translate-y-1 items-center gap-2 whitespace-nowrap rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-bold text-[#0B2545] opacity-0 shadow-lg transition-all duration-150 group-hover:translate-y-0 group-hover:opacity-100 group-focus-within:translate-y-0 group-focus-within:opacity-100">
              <span className="h-2.5 w-2.5 rounded-full bg-[#10B981] ring-4 ring-[#10B981]/20" aria-hidden="true" />
              <span>Masuk ke dashboard</span>
            </div>
          </div>
        </div>
      </header>

      {/* 2. Hero Section */}
      <section
        id="beranda"
        className="relative overflow-hidden bg-gradient-to-br from-[#0B2545] via-[#0F3460] to-[#0E7490] text-white"
      >
        {/* Aksen cahaya latar */}
        <div aria-hidden="true" className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full bg-[#14B8A6]/20 blur-3xl" />
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-28 left-1/3 h-80 w-80 rounded-full bg-[#F59E0B]/15 blur-3xl" />

        <div className="relative mx-auto grid max-w-7xl items-center gap-10 px-4 py-14 sm:px-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:px-8 lg:py-20">
          {/* Kolom Kiri */}
          <div className="space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3.5 py-1.5 text-xs font-semibold tracking-wide text-[#FDE68A] backdrop-blur-sm">
              <span className="h-2 w-2 rounded-full bg-[#F59E0B]" aria-hidden="true" />
              Versi 19.0 &bull; Smart Workforce &amp; Operational Management
            </div>

            <h1 className="font-head !text-3xl font-bold !leading-[1.32] !tracking-normal !text-white sm:!text-4xl sm:!leading-[1.28] lg:!text-[44px] lg:!leading-[1.28]">
              AKUSO — Sistem Monitoring Kerja{" "}
              <span className="text-[#5EEAD4]">Cleaning Service</span> &amp;{" "}
              <span className="text-[#FCD34D]">Security</span>
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-slate-200 sm:text-lg">
              Petugas bekerja lewat aplikasi Android. Supervisor dan Admin memantau lewat aplikasi yang sama atau dashboard web dalam satu basis data Firebase.
            </p>

            {!isFirebaseConfigured && (
              <Notice tone="warning">Konfigurasi Firebase belum diisi (.env.local)</Notice>
            )}
            {error && <Notice tone="danger">{error}</Notice>}

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <a
                href="#fitur"
                className="inline-flex min-h-[50px] items-center justify-center gap-2 rounded-xl border border-white/30 bg-white/10 px-6 text-base font-semibold text-white backdrop-blur-sm transition-colors hover:bg-white/20"
              >
                <span>Pelajari Fitur</span>
                <Icon name="chevronDown" size={18} />
              </a>
            </div>

            <p className="text-xs text-slate-300">
              Akun baru berstatus menunggu sampai disetujui Admin. &bull; Satu basis data real-time Android &amp; Web.
            </p>
          </div>

          {/* Kolom Kanan: Visual Perisai 3D AKUSO + Preview Mockup */}
          <div className="relative">
            <div className="relative overflow-hidden rounded-2xl border border-white/20 bg-white/10 p-5 shadow-2xl backdrop-blur-md">
              <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-3">
                  <img
                    src="/logo-akuso.png"
                    alt="Perisai 3D AKUSO"
                    className="h-20 w-20 shrink-0 object-contain drop-shadow-[0_10px_20px_rgba(0,0,0,0.4)] sm:h-24 sm:w-24"
                  />
                  <div>
                    <AppName height={36} />
                    <p className="mt-1 text-xs font-medium text-slate-200">
                      Android + Web Dashboard Terpadu
                    </p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#14B8A6]/25 px-3 py-1 text-xs font-semibold text-[#99F6E4] ring-1 ring-[#14B8A6]/40">
                  <span className="h-2 w-2 rounded-full bg-[#2DD4BF]" />
                  Real-Time Sync
                </span>
              </div>

              <div className="mt-4 overflow-hidden rounded-xl border border-white/15 bg-[#0B2545]/80 shadow-inner">
                <img
                  src="/preview/web.png"
                  alt="Pratinjau Dashboard Web AKUSO"
                  className="h-52 w-full object-cover object-top sm:h-60"
                />
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2 text-center text-xs">
                <div className="rounded-lg bg-[#0B2545]/60 px-2 py-2">
                  <div className="font-bold text-[#5EEAD4]">50 m GPS</div>
                  <div className="text-[11px] text-slate-300">Anti Fake GPS</div>
                </div>
                <div className="rounded-lg bg-[#0B2545]/60 px-2 py-2">
                  <div className="font-bold text-[#FCD34D]">SOS 1 Detik</div>
                  <div className="text-[11px] text-slate-300">Alarm Real-Time</div>
                </div>
                <div className="rounded-lg bg-[#0B2545]/60 px-2 py-2">
                  <div className="font-bold text-white">11 Hak Akses</div>
                  <div className="text-[11px] text-slate-300">Peran Kustom</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Strip 4 Kartu Highlight Keunggulan */}
      <section className="relative z-10 mx-auto -mt-8 max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {HIGHLIGHTS.map((h) => (
            <div
              key={h.title}
              className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-md shadow-slate-900/5 transition-transform duration-150 hover:-translate-y-0.5"
            >
              <span className={`grid h-11 w-11 place-items-center rounded-xl shadow-sm ${h.accent}`}>
                <Icon name={h.icon} size={22} />
              </span>
              <h2 className="mt-3.5 font-head !text-base font-bold text-[#0B2545]">{h.title}</h2>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{h.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 4. Section Fitur Utama (3 Tab) */}
      <section id="fitur" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="mx-auto max-w-2xl text-center">
          <span className="inline-block rounded-full bg-[#E0F2FE] px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-[#0E7490]">
            Fitur Lengkap
          </span>
          <h2 className="mt-3 font-head !text-2xl font-bold text-[#0B2545] sm:!text-3xl">
            Satu Platform untuk Petugas, Pengawas, dan Klien
          </h2>
          <p className="mt-2 text-sm text-slate-600 sm:text-base">
            Setiap peran mendapatkan antarmuka yang ringkas dan fokus sesuai tugas operasional harian.
          </p>
        </div>

        {/* Tab Selector */}
        <div className="mt-8 flex flex-wrap justify-center gap-2" role="tablist" aria-label="Kategori fitur AKUSO">
          {(["petugas", "pengawas", "klien"] as const).map((key) => {
            const active = activeTab === key;
            return (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(key)}
                className={`min-h-[44px] cursor-pointer rounded-xl px-5 text-sm font-bold transition-all ${
                  active
                    ? "bg-[#0B2545] text-white shadow-md"
                    : "border border-slate-200 bg-white text-slate-700 hover:border-[#0E7490] hover:text-[#0E7490]"
                }`}
              >
                {FEATURE_TABS[key].label}
              </button>
            );
          })}
        </div>

        {/* Tab Panel */}
        <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-5">
            <div className="max-w-2xl">
              <span className="inline-block rounded-md bg-[#CCFBF1] px-2.5 py-0.5 text-xs font-bold text-[#0F766E]">
                {tabData.badge}
              </span>
              <h3 className="mt-2 font-head text-xl font-bold text-[#0B2545] sm:text-2xl">{tabData.headline}</h3>
              <p className="mt-1 text-sm text-slate-600">{tabData.summary}</p>
            </div>
          </div>

          <ul className="mt-6 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            {tabData.items.map((item) => (
              <li
                key={item}
                className="flex items-start gap-2.5 rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 text-sm leading-relaxed text-slate-700"
              >
                <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-[#14B8A6] text-white">
                  <Icon name="tick" size={13} />
                </span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* 5. Section Tampilan Aplikasi & Dashboard */}
      <section id="tampilan" className="border-y border-slate-200 bg-slate-100/70 py-16 lg:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <span className="inline-block rounded-full bg-[#FEF3C7] px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-[#B45309]">
              Tampilan Nyata
            </span>
            <h2 className="mt-3 font-head !text-2xl font-bold text-[#0B2545] sm:!text-3xl">
              Pratinjau Dashboard Web &amp; Aplikasi Android
            </h2>
            <p className="mt-2 text-sm text-slate-600 sm:text-base">
              Tampilan bersih dan responsif di HP, tablet, maupun laptop. Klik gambar untuk memperbesar.
            </p>
          </div>

          <div className="mt-10 grid gap-6 lg:grid-cols-3">
            {PREVIEWS.map((p) => (
              <article
                key={p.title}
                className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition-shadow hover:shadow-lg"
              >
                <button
                  type="button"
                  onClick={() => setLightbox({ src: p.src, title: p.title })}
                  className="relative block cursor-zoom-in overflow-hidden bg-[#0B2545]/5"
                  aria-label={`Perbesar gambar ${p.title}`}
                >
                  <img
                    src={p.src}
                    alt={p.title}
                    loading="lazy"
                    className="h-56 w-full object-cover object-top transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                  <span className="absolute left-3 top-3 rounded-md bg-[#0B2545]/90 px-2.5 py-1 text-xs font-semibold text-white">
                    {p.tag}
                  </span>
                </button>
                <div className="flex flex-1 flex-col p-5">
                  <h3 className="font-head text-base font-bold text-[#0B2545]">{p.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{p.desc}</p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 6. Section Peran & Hak Akses */}
      <section id="peran" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)]">
          <div className="space-y-4">
            <span className="inline-block rounded-full bg-[#E0F2FE] px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-[#0E7490]">
              Peran &amp; Hak Akses
            </span>
            <h2 className="font-head !text-2xl font-bold text-[#0B2545] sm:!text-3xl">
              Kontrol Akses Fleksibel, Dijaga Langsung di Server
            </h2>
            <p className="text-sm leading-relaxed text-slate-600 sm:text-base">
              Buat peran kustom di menu <strong>Pengaturan &gt; Peran dan hak akses</strong>, lalu pasangkan di <strong>Data Petugas</strong>. Seluruh hak akses ditegakkan langsung oleh <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs font-semibold text-[#0B2545]">firestore.rules</code> dan berlaku seketika.
            </p>
            <div className="rounded-xl border border-[#0E7490]/20 bg-[#F0FDFA] p-4 text-sm text-[#0F766E]">
              <strong>Privasi Klien Terjamin:</strong> Akun Portal Klien hanya menerima agregat angka harian &amp; laporan bulanan — tanpa nama, foto, maupun koordinat petugas.
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#0B2545] text-white">
                <tr>
                  <th scope="col" className="px-5 py-3.5 font-semibold">Peran</th>
                  <th scope="col" className="px-5 py-3.5 font-semibold">Cakupan Hak Akses</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {ROLES_TABLE.map((r) => (
                  <tr key={r.role} className="hover:bg-slate-50/70">
                    <th scope="row" className="whitespace-nowrap px-5 py-4 align-top font-semibold">
                      <span className={`inline-flex rounded-md px-2.5 py-1 text-xs font-bold ${r.badge}`}>
                        {r.role}
                      </span>
                    </th>
                    <td className="px-5 py-4 leading-relaxed text-slate-700">{r.desc}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* 7. Section Teknologi & Keamanan */}
      <section id="teknologi" className="border-t border-slate-200 bg-white py-16 lg:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <span className="inline-block rounded-full bg-[#CCFBF1] px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-[#0F766E]">
              Arsitektur Modern
            </span>
            <h2 className="mt-3 font-head !text-2xl font-bold text-[#0B2545] sm:!text-3xl">
              Teknologi &amp; Keamanan Terverifikasi
            </h2>
            <p className="mt-2 text-sm text-slate-600 sm:text-base">
              Dibangun dengan stack produksi modern dan aturan keamanan server-side Firebase untuk keandalan harian.
            </p>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {TECH_STACK.map((t) => (
              <div key={t.title} className="overflow-hidden rounded-2xl border border-slate-200 bg-[#F8FAFC] shadow-sm">
                <div className={`flex items-center gap-3 bg-gradient-to-r px-5 py-4 text-white ${t.color}`}>
                  <Icon name={t.icon} size={22} />
                  <h3 className="font-head text-base font-bold">{t.title}</h3>
                </div>
                <div className="flex flex-wrap gap-2 p-5">
                  {t.items.map((tech) => (
                    <span
                      key={tech}
                      className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#0B2545] shadow-2xs"
                    >
                      {tech}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 8. Footer CTA */}
      <footer className="bg-gradient-to-br from-[#0B2545] via-[#0F3460] to-[#0E7490] text-white">
        <div className="mx-auto max-w-5xl px-4 py-14 text-center sm:px-6 lg:px-8">
          <img src="/logo-akuso.png" alt="Logo AKUSO" className="mx-auto h-16 w-16 object-contain" />
          <h2 className="mt-4 font-head !text-2xl font-bold !text-white sm:!text-3xl">
            Siap Memantau Operasional Secara Real-Time?
          </h2>
          <p className="mx-auto mt-2 max-w-xl text-sm text-slate-200 sm:text-base">
            Masuk ke Dashboard Web AKUSO menggunakan akun Google yang terdaftar sebagai Admin, Supervisor, atau Klien melalui tombol di kanan atas.
          </p>
          <p className="mt-3 text-xs text-slate-300">
            Akun baru berstatus menunggu sampai disetujui Admin.
          </p>

          {/* Kontak Customer Service & Tombol WhatsApp */}
          <div className="mx-auto mt-8 flex max-w-xl flex-wrap items-center justify-center gap-4 rounded-2xl border border-white/15 bg-white/10 px-5 py-4 backdrop-blur-sm">
            <div className="text-left">
              <div className="text-xs font-semibold uppercase tracking-wider text-[#5EEAD4]">
                Customer Service (CS) AKUSO
              </div>
              <a
                href="tel:+6282281071626"
                className="mt-0.5 block font-head text-lg font-bold tracking-wide tabular-nums text-white hover:text-[#FCD34D]"
              >
                0822-8107-1626
              </a>
            </div>
            <a
              href="https://wa.me/6282281071626?text=Halo%20CS%20AKUSO%2C%20saya%20ingin%20bertanya%20mengenai%20layanan%20AKUSO."
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#25D366] px-5 text-sm font-bold text-white shadow-md transition-colors hover:bg-[#1EBE5D]"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M20.52 3.48A11.86 11.86 0 0 0 12.05 0C5.49 0 .16 5.33.16 11.89c0 2.1.55 4.15 1.6 5.95L0 24l6.33-1.66a11.86 11.86 0 0 0 5.72 1.46h.01c6.56 0 11.89-5.33 11.89-11.89 0-3.18-1.24-6.17-3.43-8.43ZM12.06 21.8h-.01a9.87 9.87 0 0 1-5.03-1.38l-.36-.21-3.76.99 1-3.66-.24-.38a9.86 9.86 0 0 1-1.51-5.27c0-5.46 4.44-9.9 9.91-9.9 2.65 0 5.14 1.03 7.01 2.9a9.84 9.84 0 0 1 2.89 7.01c0 5.46-4.44 9.9-9.9 9.9Zm5.43-7.42c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.64.07-.3-.15-1.26-.46-2.39-1.48-.88-.79-1.48-1.76-1.65-2.06-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.07-.15-.67-1.61-.92-2.21-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48 0 1.46 1.07 2.88 1.22 3.08.15.2 2.1 3.21 5.08 4.5.71.31 1.26.49 1.69.63.71.23 1.36.2 1.87.12.57-.09 1.76-.72 2.01-1.41.25-.7.25-1.29.17-1.41-.07-.12-.27-.2-.57-.35Z" />
              </svg>
              <span>Hubungi via WhatsApp</span>
            </a>
          </div>
        </div>

        <div className="border-t border-white/15 bg-[#081C36]/70">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-4 text-xs text-slate-300 sm:px-6 lg:px-8">
            <div className="flex items-center gap-2 font-semibold text-white">
              <img src="/logo-akuso.png" alt="" className="h-5 w-5 object-contain" />
              <span>AKUSO — Smart Workforce &amp; Operational Management</span>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <a
                href="https://wa.me/6282281071626"
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-[#5EEAD4] hover:underline"
              >
                CS WhatsApp: 082281071626
              </a>
              <span>&bull;</span>
              <span>Versi 19.0 &bull; &copy; {new Date().getFullYear()} AKUSO</span>
            </div>
          </div>
        </div>
      </footer>

      {/* Lightbox Pratinjau Gambar */}
      {lightbox && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={lightbox.title}
          onClick={() => setLightbox(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
        >
          <div className="relative max-h-[90dvh] max-w-5xl" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setLightbox(null)}
              aria-label="Tutup pratinjau"
              className="absolute -right-2 -top-2 grid h-10 w-10 cursor-pointer place-items-center rounded-full bg-white text-[#0B2545] shadow-lg hover:bg-slate-100"
            >
              <Icon name="close" size={20} />
            </button>
            <img
              src={lightbox.src}
              alt={lightbox.title}
              className="max-h-[85dvh] w-auto rounded-xl border border-white/20 object-contain shadow-2xl"
            />
            <p className="mt-2 text-center text-sm font-semibold text-white">{lightbox.title}</p>
          </div>
        </div>
      )}
    </div>
  );
}
