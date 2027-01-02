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
  "/kerja": () => import("./pages/PetugasAppPage"),
};

const PAGES = Object.fromEntries(Object.entries(LOAD).map(([path, load]) => [path, lazyPage(load)]));
const PetugasApp = PAGES["/kerja"]!;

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

/** Klien ke /klien, Petugas lapangan (OFFICER / iPhone Web) ke /kerja, Pengawas/Admin ke /beranda. */
function Home() {
  const { can, profile, isField, loading } = useAuth();
  if (loading) return loader;
  if (can("monitor")) return <Navigate to="/beranda" replace />;
  if (can("client")) return <Navigate to="/klien" replace />;
  if (profile && isField(profile)) return <Navigate to="/kerja" replace />;
  return <Navigate to="/beranda" replace />;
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
        <Route path="/kerja" element={<Suspense fallback={loader}><PetugasApp /></Suspense>} />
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
