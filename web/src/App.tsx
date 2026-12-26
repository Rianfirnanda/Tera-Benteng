import { lazy, Suspense, type ComponentType } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import RoleGuard from "./components/RoleGuard";
import DashboardLayout from "./components/DashboardLayout";
import LoginPage from "./pages/LoginPage";
import { NAV_ITEMS } from "./nav";

const PAGES: Record<string, ComponentType> = {
  "/beranda": lazy(() => import("./pages/BerandaPage")),
  "/laporan-tugas": lazy(() => import("./pages/LaporanTugasPage")),
  "/kejadian": lazy(() => import("./pages/KejadianPage")),
  "/buku-tamu": lazy(() => import("./pages/BukuTamuPage")),
  "/pengumuman": lazy(() => import("./pages/PengumumanPage")),
  "/petugas": lazy(() => import("./pages/PetugasPage")),
  "/jadwal": lazy(() => import("./pages/JadwalPage")),
  "/titik-qr": lazy(() => import("./pages/TitikQrPage")),
  "/rekap": lazy(() => import("./pages/RekapPage")),
  "/lokasi": lazy(() => import("./pages/LokasiPage")),
};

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

const loader = <div className="grid place-items-center py-16 text-sm text-muted">Memuat...</div>;

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<RoleGuard allow={["SUPERVISOR", "MANAGER"]} />}>
        <Route element={<DashboardLayout />}>
          {NAV_ITEMS.map((i) => {
            const Page = PAGES[i.path]!;
            return (
              <Route key={i.path} element={<RoleGuard allow={i.roles} />}>
                <Route path={i.path} element={<Suspense fallback={loader}><Page /></Suspense>} />
              </Route>
            );
          })}
        </Route>
      </Route>
      {Object.entries(OLD_PATHS).map(([from, to]) => (
        <Route key={from} path={from} element={<Navigate to={to} replace />} />
      ))}
      <Route path="*" element={<Navigate to="/beranda" replace />} />
    </Routes>
  );
}
