import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../lib/AuthContext";
import type { DashboardRole } from "../lib/types";

/** Menolak akses jika belum login atau role tidak termasuk `allow`. */
export default function RoleGuard({ allow }: { allow: DashboardRole[] }) {
  const { firebaseUser, role, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <div className="grid h-full place-items-center text-sm text-muted">Memverifikasi akun...</div>;
  }
  if (!firebaseUser || !role) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  if (!allow.includes(role)) {
    return (
      <div className="grid h-full place-items-center p-10 text-center">
        <div>
          <h2>Akses ditolak</h2>
          <p className="mt-1 text-muted">Akun Anda tidak memiliki akses ke halaman ini</p>
        </div>
      </div>
    );
  }
  return <Outlet />;
}
