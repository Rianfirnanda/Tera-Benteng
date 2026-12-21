import { useMemo, useState } from "react";
import { collection, doc, query, serverTimestamp, updateDoc } from "firebase/firestore";
import { db } from "../lib/firebase";
import { useAuth } from "../lib/AuthContext";
import { useCollection } from "../lib/hooks/useCollection";
import {
  COLLECTIONS,
  type Division,
  type UserProfileDoc,
  type UserRole,
  type UserStatus,
  type WithId,
} from "../lib/types";
import Icon from "../components/Icon";
import { DivisionChip, Initials, StatusChip } from "../components/ui";

export default function UsersPage() {
  const { role } = useAuth();
  const isManager = role === "MANAGER";

  const { data, loading, error } = useCollection<UserProfileDoc>(
    () => query(collection(db, COLLECTIONS.users)),
    [],
  );

  const [divFilter, setDivFilter] = useState<"ALL" | Division>("ALL");
  const [roleFilter, setRoleFilter] = useState<"ALL" | UserRole>("ALL");
  const [statusFilter, setStatusFilter] = useState<"ALL" | UserStatus>("ALL");
  const [search, setSearch] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data
      .filter((u) => {
        if (divFilter !== "ALL" && u.divisi !== divFilter) return false;
        if (roleFilter !== "ALL" && u.role !== roleFilter) return false;
        if (statusFilter !== "ALL" && u.status !== statusFilter) return false;
        if (q) {
          const hay = `${u.nama} ${u.nip} ${u.email} ${u.zoneName} ${u.jabatan}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => a.nama.localeCompare(b.nama));
  }, [data, divFilter, roleFilter, statusFilter, search]);

  const activeCount = useMemo(() => filtered.filter((u) => u.status === "ACTIVE").length, [filtered]);

  async function toggleStatus(u: WithId<UserProfileDoc>) {
    if (!isManager || busyId) return;
    const next: UserStatus = u.status === "ACTIVE" ? "INACTIVE" : "ACTIVE";
    const label = next === "ACTIVE" ? "mengaktifkan" : "menonaktifkan";
    if (!window.confirm(`Yakin ingin ${label} akun ${u.nama}?`)) return;
    setBusyId(u.id);
    setActionError(null);
    try {
      await updateDoc(doc(db, COLLECTIONS.users, u.id), {
        status: next,
        updatedAt: serverTimestamp(),
      });
    } catch (e) {
      setActionError(e instanceof Error ? e.message : "Gagal memperbarui status user.");
    } finally {
      setBusyId(null);
    }
  }

  async function resetDevice(u: WithId<UserProfileDoc>) {
    if (!isManager || busyId) return;
    if (
      !window.confirm(
        `Reset deviceId untuk ${u.nama}? Petugas perlu melakukan pairing ulang perangkat HP saat login berikutnya.`,
      )
    ) {
      return;
    }
    setBusyId(u.id);
    setActionError(null);
    try {
      await updateDoc(doc(db, COLLECTIONS.users, u.id), {
        deviceId: "",
        updatedAt: serverTimestamp(),
      });
    } catch (e) {
      setActionError(e instanceof Error ? e.message : "Gagal mereset deviceId.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1>Manajemen Petugas</h1>
          <p className="text-sm text-muted">
            Kelola status aktif dan perangkat terdaftar (device binding) pengguna Tera Benteng.
          </p>
        </div>
        <StatusChip label={`${activeCount}/${filtered.length} aktif`} icon="people" tone="primary" />
      </div>

      {/* Catatan Cloud Function untuk tambah akun Auth */}
      <div className="flex items-start gap-2 rounded-md border border-outline bg-primary-container/60 p-3 text-xs text-primary-onContainer">
        <Icon name="info" size={18} className="mt-0.5 text-primary" />
        <span>
          <strong>Catatan pembuatan akun baru:</strong> Penambahan akun Firebase Auth petugas baru
          nantinya dijalankan melalui <strong>Firebase Cloud Function (Admin SDK)</strong> agar
          kredensial admin tidak dipanggil dari browser. Saat ini Anda dapat mengelola status
          aktif/nonaktif serta reset <code>deviceId</code> untuk akun yang sudah terdaftar.
        </span>
      </div>

      {(error || actionError) && (
        <div role="alert" className="flex gap-2 rounded-md bg-danger-container p-3 text-sm text-danger-text">
          <Icon name="error" size={18} />
          {actionError ?? error}
        </div>
      )}

      {/* Filter bar */}
      <div className="card grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label htmlFor="u-search" className="label">
            Cari nama / NIP / email
          </label>
          <input
            id="u-search"
            type="text"
            placeholder="Ketik nama atau NIP..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="input !min-h-[40px]"
          />
        </div>
        <div>
          <label htmlFor="u-div" className="label">
            Divisi
          </label>
          <select
            id="u-div"
            value={divFilter}
            onChange={(e) => setDivFilter(e.target.value as "ALL" | Division)}
            className="input !min-h-[40px]"
          >
            <option value="ALL">Semua divisi</option>
            <option value="CLEANING">Cleaning</option>
            <option value="SECURITY">Security</option>
          </select>
        </div>
        <div>
          <label htmlFor="u-role" className="label">
            Role
          </label>
          <select
            id="u-role"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value as "ALL" | UserRole)}
            className="input !min-h-[40px]"
          >
            <option value="ALL">Semua role</option>
            <option value="OFFICER">Officer</option>
            <option value="SUPERVISOR">Supervisor</option>
            <option value="MANAGER">Manager</option>
          </select>
        </div>
        <div>
          <label htmlFor="u-status" className="label">
            Status
          </label>
          <select
            id="u-status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as "ALL" | UserStatus)}
            className="input !min-h-[40px]"
          >
            <option value="ALL">Semua status</option>
            <option value="ACTIVE">Aktif</option>
            <option value="INACTIVE">Nonaktif</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="card overflow-x-auto !p-0">
        <table className="table-flat min-w-[880px]">
          <thead>
            <tr>
              <th>Petugas</th>
              <th>Divisi &amp; Role</th>
              <th>Shift &amp; Zona</th>
              <th>Device ID</th>
              <th>Status</th>
              {isManager && <th className="text-right">Aksi</th>}
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr>
                <td colSpan={isManager ? 6 : 5} className="py-8 text-center text-muted">
                  Memuat daftar petugas...
                </td>
              </tr>
            )}
            {!loading && filtered.length === 0 && (
              <tr>
                <td colSpan={isManager ? 6 : 5} className="py-8 text-center text-muted">
                  Tidak ada petugas sesuai filter.
                </td>
              </tr>
            )}
            {filtered.map((u) => {
              const isBusy = busyId === u.id;
              return (
                <tr key={u.id} className="hover:bg-canvas/70">
                  <td>
                    <div className="flex items-center gap-2.5">
                      <Initials name={u.nama} size={34} />
                      <div className="min-w-0">
                        <div className="truncate font-semibold text-ink">{u.nama}</div>
                        <div className="truncate text-xs text-muted">
                          {u.nip} · {u.email}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <DivisionChip division={u.divisi} />
                      <StatusChip
                        label={u.role}
                        icon="info"
                        tone={u.role === "MANAGER" ? "primary" : "neutral"}
                      />
                    </div>
                  </td>
                  <td className="text-xs">
                    <div className="font-medium text-ink">
                      {u.shiftCode} ({u.shiftTimeRange})
                    </div>
                    <div className="text-muted">{u.zoneName}</div>
                  </td>
                  <td className="font-mono text-xs text-muted">
                    {u.deviceId ? (
                      <span title={u.deviceId}>
                        {u.deviceId.length > 14 ? `${u.deviceId.slice(0, 14)}…` : u.deviceId}
                      </span>
                    ) : (
                      <span className="italic text-warning-text">Belum terpasang</span>
                    )}
                  </td>
                  <td>
                    {u.status === "ACTIVE" ? (
                      <StatusChip label="Aktif" icon="check" tone="success" />
                    ) : (
                      <StatusChip label="Nonaktif" icon="error" tone="danger" />
                    )}
                  </td>
                  {isManager && (
                    <td>
                      <div className="flex justify-end gap-1.5">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => toggleStatus(u)}
                          className="btn-secondary btn-sm"
                        >
                          {u.status === "ACTIVE" ? "Nonaktifkan" : "Aktifkan"}
                        </button>
                        <button
                          type="button"
                          disabled={isBusy || !u.deviceId}
                          onClick={() => resetDevice(u)}
                          className="btn-secondary btn-sm"
                          title="Kosongkan deviceId agar petugas bisa pairing ulang HP"
                        >
                          Reset Device
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
