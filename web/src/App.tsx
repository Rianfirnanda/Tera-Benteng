import { lazy, Suspense, type ComponentType } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import RoleGuard from "./components/RoleGuard";
import DashboardLayout from "./components/DashboardLayout";
import LoginPage from "./pages/LoginPage";
import { NAV_ITEMS } from "./nav";

const BerandaPage = lazy(() => import("./pages/BerandaPage"));
const AuditFotoPage = lazy(() => import("./pages/AuditFotoPage"));
const QrCheckpointPage = lazy(() => import("./pages/QrCheckpointPage"));
const JadwalShiftPage = lazy(() => import("./pages/JadwalShiftPage"));
const UsersPage = lazy(() => import("./pages/UsersPage"));
const BukuTamuPage = lazy(() => import("./pages/BukuTamuPage"));
const InsidenPage = lazy(() => import("./pages/InsidenPage"));
const LaporanPage = lazy(() => import("./pages/LaporanPage"));
const BroadcastPage = lazy(() => import("./pages/BroadcastPage"));
const PengaturanPage = lazy(() => import("./pages/PengaturanPage"));
const PlaceholderPage = lazy(() => import("./pages/PlaceholderPage"));

const READY: Record<string, ComponentType> = {
  "/beranda": BerandaPage,
  "/audit-foto": AuditFotoPage,
  "/qr-checkpoint": QrCheckpointPage,
  "/jadwal-shift": JadwalShiftPage,
  "/users": UsersPage,
  "/buku-tamu": BukuTamuPage,
  "/insiden": InsidenPage,
  "/laporan": LaporanPage,
  "/broadcast": BroadcastPage,
  "/pengaturan": PengaturanPage,
};

function PageLoader() {
  return <div className="grid py-16 place-items-center text-sm text-muted">Memuat halaman...</div>;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<RoleGuard allow={["SUPERVISOR", "MANAGER"]} />}>
        <Route element={<DashboardLayout />}>
          {NAV_ITEMS.map((i) => {
            const Page = READY[i.path] ?? PlaceholderPage;
            return (
              <Route key={i.path} element={<RoleGuard allow={i.roles} />}>
                <Route
                  path={i.path}
                  element={
                    <Suspense fallback={<PageLoader />}>
                      <Page />
                    </Suspense>
                  }
                />
              </Route>
            );
          })}
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/beranda" replace />} />
    </Routes>
  );
}
