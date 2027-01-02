import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../lib/AuthContext";
import type { Permission } from "../lib/access";

/** Menolak akses jika belum login, atau perannya tidak punya hak `need`. */
export default function RoleGuard({ need }: { need?: Permission }) {
  const { firebaseUser, profile, role, can, isField, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <div className="grid h-full place-items-center text-sm text-muted">Memverifikasi akun...</div>;
  }
  if (!firebaseUser || !role) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  if (need && !can(need)) {
    if (need === "monitor" && can("client")) return <Navigate to="/klien" replace />;
    if (profile && !can("monitor") && !can("client") && isField(profile)) {
      return <Navigate to="/kerja" replace />;
    }
    return (
      <div className="grid h-full place-items-center p-10 text-center">
        <div>
          <h2>Halaman ini tidak termasuk hak akses Anda</h2>
          <p className="mt-1 text-muted">Minta Admin menambahkannya bila Anda membutuhkannya.</p>
        </div>
      </div>
    );
  }
  return <Outlet />;
}
