import { useMemo, useState, type FormEvent } from "react";
import { collection, doc, query, serverTimestamp, setDoc, updateDoc } from "firebase/firestore";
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
import { OFFICE_CONFIG } from "../utils/office";
import Icon from "../components/Icon";
import { DivisionChip, Initials, StatusChip } from "../components/ui";

interface ManualUserForm {
  userId: string;
  nip: string;
  nama: string;
  email: string;
  role: UserRole;
  divisi: Division;
  status: UserStatus;
  siteId: string;
  siteName: string;
}

const EMPTY_FORM: ManualUserForm = {
  userId: "",
  nip: "",
  nama: "",
  email: "",
  role: "OFFICER",
  divisi: "CLEANING",
  status: "ACTIVE",
  siteId: OFFICE_CONFIG.siteId,
  siteName: OFFICE_CONFIG.siteName,
};

function defaultJabatan(role: UserRole, divisi: Division): string {
  if (role === "MANAGER") return "Manajer Operasional";
  if (role === "SUPERVISOR") return "Supervisor Lapangan";
  return divisi === "SECURITY" ? "Petugas Security" : "Petugas Cleaning Service";
}

export default function UsersPage() {
  const { firebaseUser, role } = useAuth();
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
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<ManualUserForm>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data
      .filter((u) => {
        if (divFilter !== "ALL" && u.divisi !== divFilter) return false;
        if (roleFilter !== "ALL" && u.role !== roleFilter) return false;
        if (statusFilter !== "ALL" && u.status !== statusFilter) return false;
        if (q) {
          const hay = `${u.nama} ${u.nip} ${u.email} ${u.zoneName} ${u.jabatan} ${u.siteName}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => a.nama.localeCompare(b.nama));
  }, [data, divFilter, roleFilter, statusFilter, search]);

  const activeCount = useMemo(() => filtered.filter((u) => u.status === "ACTIVE").length, [filtered]);

  function openCreateModal() {
    setForm(EMPTY_FORM);
    setFormError(null);
    setModalOpen(true);
  }

  async function handleCreateManual(e: FormEvent) {
    e.preventDefault();
    if (!isManager || saving) return;

    const customUid = form.userId.trim();
    const nama = form.nama.trim();
    const email = form.email.trim().toLowerCase();
    const siteId = form.siteId.trim();
    const siteName = form.siteName.trim();
    const nip =
      form.nip.trim() ||
      `${form.divisi === "SECURITY" ? "SEC" : "CS"}-${String(Date.now()).slice(-4)}`;

    if (customUid && !/^[a-zA-Z0-9_-]{1,128}$/.test(customUid)) {
      setFormError("UID hanya boleh berisi huruf, angka, tanda hubung (-), atau garis bawah (_).");
      return;
    }
    if (nama.length < 2 || nama.length > 100) {
      setFormError("Nama harus 2–100 karakter.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setFormError("Format email tidak valid.");
      return;
    }
    if (siteId.length < 2 || siteName.length < 2) {
      setFormError("Site ID dan Nama Lokasi minimal 2 karakter.");
      return;
    }

    setSaving(true);
    setFormError(null);
    setActionError(null);
    setActionNotice(null);
    try {
      const targetRef = customUid
        ? doc(db, COLLECTIONS.users, customUid)
        : doc(collection(db, COLLECTIONS.users));
      const payload = {
        userId: targetRef.id,
        nip,
        nama,
        email,
        divisi: form.divisi,
        role: form.role,
        jabatan: defaultJabatan(form.role, form.divisi),
        siteId,
        siteName,
        shiftCode: OFFICE_CONFIG.defaultShiftCode,
        shiftTimeRange: OFFICE_CONFIG.defaultShiftTimeRange,
        zoneName: OFFICE_CONFIG.defaultZoneName,
        supervisorName: OFFICE_CONFIG.defaultSupervisorName,
        deviceId: "",
        status: form.status,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await setDoc(targetRef, payload, { merge: false });
      setModalOpen(false);
      setActionNotice(`Profil ${nama} (${form.role}) berhasil ditambahkan ke koleksi users.`);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Gagal menyimpan profil pengguna.");
    } finally {
      setSaving(false);
    }
  }

  async function changeRole(u: WithId<UserProfileDoc>, nextRole: UserRole) {
    if (!isManager || busyId || nextRole === u.role) return;
    if (firebaseUser?.uid === u.id) {
      setActionError("Anda tidak dapat mengubah role akun Anda sendiri dari sini.");
      return;
    }
    if (!window.confirm(`Ubah role ${u.nama} dari ${u.role} menjadi ${nextRole}?`)) return;
    setBusyId(u.id);
    setActionError(null);
    setActionNotice(null);
    try {
      await updateDoc(doc(db, COLLECTIONS.users, u.id), {
        role: nextRole,
        jabatan: defaultJabatan(nextRole, u.divisi),
        updatedAt: serverTimestamp(),
      });
      setActionNotice(`Role ${u.nama} diperbarui menjadi ${nextRole}.`);
    } catch (e) {
      setActionError(e instanceof Error ? e.message : "Gagal memperbarui role pengguna.");
    } finally {
      setBusyId(null);
    }
  }

  async function toggleStatus(u: WithId<UserProfileDoc>) {
    if (!isManager || busyId) return;
    const next: UserStatus = u.status === "ACTIVE" ? "INACTIVE" : "ACTIVE";
    if (firebaseUser?.uid === u.id && next === "INACTIVE") {
      setActionError("Anda tidak dapat menonaktifkan akun Anda sendiri.");
      return;
    }
    const label = next === "ACTIVE" ? "mengaktifkan" : "menonaktifkan";
    if (!window.confirm(`Yakin ingin ${label} akun ${u.nama}?`)) return;
    setBusyId(u.id);
    setActionError(null);
    setActionNotice(null);
    try {
      await updateDoc(doc(db, COLLECTIONS.users, u.id), {
        status: next,
        updatedAt: serverTimestamp(),
      });
      setActionNotice(`Status ${u.nama} diperbarui menjadi ${next === "ACTIVE" ? "Aktif" : "Nonaktif"}.`);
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
    setActionNotice(null);
    try {
      await updateDoc(doc(db, COLLECTIONS.users, u.id), {
        deviceId: "",
        updatedAt: serverTimestamp(),
      });
      setActionNotice(`Device ID untuk ${u.nama} berhasil direset.`);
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
            Kelola profil, role akses, status aktif, dan perangkat terdaftar (device binding) pengguna Tera Benteng.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <StatusChip label={`${activeCount}/${filtered.length} aktif`} icon="people" tone="primary" />
          {isManager && (
            <button
              type="button"
              onClick={openCreateModal}
              className="btn-primary btn-sm !min-h-[40px]"
            >
              <Icon name="plus" size={16} />
              Tambah Akun Manual
            </button>
          )}
        </div>
      </div>

      {/* Catatan sinkronisasi Firebase Auth */}
      <div className="flex items-start gap-2 rounded-md border border-outline bg-primary-container/60 p-3 text-xs text-primary-onContainer">
        <Icon name="info" size={18} className="mt-0.5 shrink-0 text-primary" />
        <span>
          <strong>Info akun &amp; Firebase Auth:</strong> Form <em>Tambah Akun Manual</em> mendaftarkan
          profil &amp; role langsung ke koleksi Firestore <code>users</code>. Untuk kredensial login baru
          di <strong>Firebase Auth</strong> (email/password) tetap memerlukan sinkronisasi dengan{" "}
          <strong>login Google</strong> (gunakan UID Firebase Auth yang sama saat mendaftar) atau{" "}
          <strong>Firebase Cloud Function (Admin SDK)</strong>.
        </span>
      </div>

      {actionNotice && (
        <div className="flex items-center gap-2 rounded-md bg-success-container p-3 text-xs font-medium text-success-text">
          <Icon name="check" size={16} />
          {actionNotice}
        </div>
      )}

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
        <table className="table-flat min-w-[920px]">
          <thead>
            <tr>
              <th>Petugas</th>
              <th>Divisi &amp; Role</th>
              <th>Shift &amp; Lokasi</th>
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
              const isSelf = firebaseUser?.uid === u.id;
              return (
                <tr key={u.id} className="hover:bg-canvas/70">
                  <td>
                    <div className="flex items-center gap-2.5">
                      <Initials name={u.nama} size={34} />
                      <div className="min-w-0">
                        <div className="truncate font-semibold text-ink">
                          {u.nama}
                          {isSelf && (
                            <span className="ml-1.5 text-[11px] font-medium text-primary">(Anda)</span>
                          )}
                        </div>
                        <div className="truncate text-xs text-muted">
                          {u.nip} · {u.email}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <DivisionChip division={u.divisi} />
                      {isManager ? (
                        <select
                          aria-label={`Ubah role ${u.nama}`}
                          value={u.role}
                          disabled={isBusy || isSelf}
                          onChange={(e) => changeRole(u, e.target.value as UserRole)}
                          className="input !min-h-[30px] !w-auto !px-2 text-xs font-semibold"
                        >
                          <option value="OFFICER">OFFICER</option>
                          <option value="SUPERVISOR">SUPERVISOR</option>
                          <option value="MANAGER">MANAGER</option>
                        </select>
                      ) : (
                        <StatusChip
                          label={u.role}
                          icon="info"
                          tone={u.role === "MANAGER" ? "primary" : "neutral"}
                        />
                      )}
                    </div>
                  </td>
                  <td className="text-xs">
                    <div className="font-medium text-ink">
                      {u.shiftCode} ({u.shiftTimeRange})
                    </div>
                    <div className="text-muted">
                      {u.siteName || OFFICE_CONFIG.siteName}
                    </div>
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
                          disabled={isBusy || (isSelf && u.status === "ACTIVE")}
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

      {/* Modal Tambah Akun Manual (MANAGER) */}
      {modalOpen && isManager && (
        <div
          className="fixed inset-0 z-40 grid place-items-center overflow-y-auto bg-ink/50 p-4"
          onClick={() => setModalOpen(false)}
        >
          <form
            onSubmit={handleCreateManual}
            onClick={(e) => e.stopPropagation()}
            className="my-4 max-h-[92vh] w-full max-w-lg space-y-4 overflow-y-auto rounded-lg border border-outline bg-surface p-4 sm:p-5"
          >
            <div className="flex items-center justify-between border-b border-outline pb-3">
              <div>
                <h2>Tambah Akun Manual</h2>
                <p className="text-xs text-muted">
                  Daftarkan profil pengguna baru ke koleksi Firestore <code>users</code>.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Tutup"
                className="grid h-8 w-8 place-items-center rounded hover:bg-surface-2"
              >
                <Icon name="close" size={18} />
              </button>
            </div>

            {formError && (
              <div role="alert" className="flex gap-2 rounded bg-danger-container p-3 text-xs text-danger-text">
                <Icon name="error" size={16} />
                {formError}
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="label" htmlFor="m-uid">
                  Firebase Auth UID (opsional — isi agar langsung sinkron dengan login Google)
                </label>
                <input
                  id="m-uid"
                  value={form.userId}
                  onChange={(e) => setForm({ ...form, userId: e.target.value })}
                  placeholder="Kosongkan untuk ID otomatis, atau tempel UID dari Firebase Auth"
                  className="input !min-h-[42px] font-mono text-xs"
                />
              </div>

              <div>
                <label className="label" htmlFor="m-nama">
                  Nama Lengkap
                </label>
                <input
                  id="m-nama"
                  required
                  minLength={2}
                  maxLength={100}
                  value={form.nama}
                  onChange={(e) => setForm({ ...form, nama: e.target.value })}
                  placeholder="Nama petugas / supervisor"
                  className="input !min-h-[42px]"
                />
              </div>

              <div>
                <label className="label" htmlFor="m-email">
                  Email (akun Google)
                </label>
                <input
                  id="m-email"
                  type="email"
                  required
                  maxLength={120}
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="nama@bps.go.id"
                  className="input !min-h-[42px]"
                />
              </div>

              <div>
                <label className="label" htmlFor="m-nip">
                  NIP / ID Petugas (opsional)
                </label>
                <input
                  id="m-nip"
                  maxLength={40}
                  value={form.nip}
                  onChange={(e) => setForm({ ...form, nip: e.target.value })}
                  placeholder="Otomatis jika dikosongkan"
                  className="input !min-h-[42px]"
                />
              </div>

              <div>
                <label className="label" htmlFor="m-role">
                  Role Akses
                </label>
                <select
                  id="m-role"
                  value={form.role}
                  onChange={(e) => setForm({ ...form, role: e.target.value as UserRole })}
                  className="input !min-h-[42px]"
                >
                  <option value="OFFICER">OFFICER (Petugas Android)</option>
                  <option value="SUPERVISOR">SUPERVISOR (Web Dashboard)</option>
                  <option value="MANAGER">MANAGER (Akses Penuh)</option>
                </select>
              </div>

              <div>
                <label className="label" htmlFor="m-divisi">
                  Divisi
                </label>
                <select
                  id="m-divisi"
                  value={form.divisi}
                  onChange={(e) => setForm({ ...form, divisi: e.target.value as Division })}
                  className="input !min-h-[42px]"
                >
                  <option value="CLEANING">CLEANING</option>
                  <option value="SECURITY">SECURITY</option>
                </select>
              </div>

              <div>
                <label className="label" htmlFor="m-status">
                  Status
                </label>
                <select
                  id="m-status"
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value as UserStatus })}
                  className="input !min-h-[42px]"
                >
                  <option value="ACTIVE">ACTIVE</option>
                  <option value="INACTIVE">INACTIVE</option>
                </select>
              </div>

              <div>
                <label className="label" htmlFor="m-site-id">
                  Site ID
                </label>
                <input
                  id="m-site-id"
                  required
                  minLength={2}
                  maxLength={60}
                  value={form.siteId}
                  onChange={(e) => setForm({ ...form, siteId: e.target.value })}
                  className="input !min-h-[42px] font-mono text-xs"
                />
              </div>

              <div>
                <label className="label" htmlFor="m-site-name">
                  Nama Lokasi (Site Name)
                </label>
                <input
                  id="m-site-name"
                  required
                  minLength={2}
                  maxLength={120}
                  value={form.siteName}
                  onChange={(e) => setForm({ ...form, siteName: e.target.value })}
                  className="input !min-h-[42px]"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="btn-secondary btn-sm !min-h-[42px] !px-4"
              >
                Batal
              </button>
              <button disabled={saving} className="btn-primary btn-sm !min-h-[42px] !px-5">
                {saving ? "Menyimpan..." : "Simpan Akun"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
