import { Suspense, useEffect, type ComponentType } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import RoleGuard from "./components/RoleGuard";
import DashboardLayout from "./components/DashboardLayout";
import { lazyPage } from "./components/PageGuard";
import { PageLoader } from "./components/ui";
import { useAuth } from "./lib/AuthContext";
import LoginPage from "./pages/LoginPage";
import { NAV_ITEMS } from "./nav";

const LOAD: Record<string, () => Promise<{ default: ComponentType }>> = {
  "/beranda": () => import("./pages/BerandaPage"),
  "/monitoring-tugas": () => import("./pages/MonitoringTugasPage"),
  "/laporan-tugas": () => import("./pages/LaporanTugasPage"),
  "/kejadian": () => import("./pages/KejadianPage"),
  "/buku-tamu": () => import("./pages/BukuTamuPage"),
  "/pengumuman": () => import("./pages/PengumumanPage"),
  "/petugas": () => import("./pages/PetugasPage"),
  "/jadwal": () => import("./pages/JadwalPage"),
  "/titik-qr": () => import("./pages/TitikQrPage"),
  "/rekap": () => import("./pages/RekapPage"),
  "/lokasi": () => import("./pages/LokasiPage"),
  "/klien": () => import("./pages/KlienPage"),
};

const PAGES = Object.fromEntries(Object.entries(LOAD).map(([path, load]) => [path, lazyPage(load)]));

/** Alamat lama yang mungkin sudah disimpan pengguna. */
const OLD_PATHS: Record<string, string> = {
  "/audit-foto": "/laporan-tugas",
  "/insiden": "/kejadian",
  "/broadcast": "/pengumuman",
  "/users": "/petugas",
  "/jadwal-shift": "/jadwal",
  "/qr-checkpoint": "/titik-qr",
  "/laporan": "/rekap",
  "/pengaturan": "/lokasi",
};

const loader = <PageLoader />;

/** Klien langsung ke portalnya; ia tidak punya Dashboard. */
function Home() {
  const { can, loading } = useAuth();
  return <Navigate to={loading || can("monitor") || !can("client") ? "/beranda" : "/klien"} replace />;
}

export default function App() {
  // Halaman lain diunduh saat senggang, supaya pindah menu tidak menunggu.
  useEffect(() => {
    const t = window.setTimeout(() => Object.values(LOAD).forEach((load) => void load().catch(() => {})), 2500);
    return () => window.clearTimeout(t);
  }, []);
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<RoleGuard />}>
        <Route element={<DashboardLayout />}>
          {NAV_ITEMS.map((i) => {
            const Page = PAGES[i.path]!;
            return (
              <Route key={i.path} element={<RoleGuard need={i.need} />}>
                <Route path={i.path} element={<Suspense fallback={loader}><Page /></Suspense>} />
              </Route>
            );
          })}
        </Route>
      </Route>
      {Object.entries(OLD_PATHS).map(([from, to]) => (
        <Route key={from} path={from} element={<Navigate to={to} replace />} />
      ))}
      <Route path="*" element={<Home />} />
    </Routes>
  );
}
