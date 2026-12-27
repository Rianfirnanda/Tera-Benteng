import { useState, type FormEvent } from "react";
import { collection, doc, serverTimestamp, updateDoc } from "firebase/firestore";
import { db } from "../lib/firebase";
import { useAuth } from "../lib/AuthContext";
import { useCollection } from "../lib/hooks/useCollection";
import { COLLECTIONS, type Division, type UserProfileDoc, type UserRole, type UserStatus, type WithId } from "../lib/types";
import { errorText } from "../lib/errors";
import { ColNumbers, ConfirmDialog, DivisionFilter, Empty, FieldError, Modal, Notice, PageHeader, SkeletonRows, Source, StatusChip, divisionLabel } from "../components/ui";

type User = WithId<UserProfileDoc>;
type Editable = Pick<UserProfileDoc, "nama" | "nip" | "divisi" | "role" | "zoneName">;

const ROLE_LABEL: Record<UserRole, string> = { OFFICER: "Petugas", SUPERVISOR: "Supervisor", MANAGER: "Manajer" };

const jabatanFor = (role: UserRole, d: Division) =>
  role === "OFFICER" ? (d === "SECURITY" ? "Petugas Security" : "Petugas Cleaning Service") : ROLE_LABEL[role];

function StatusLabel({ status }: { status: UserStatus }) {
  if (status === "ACTIVE") return <StatusChip label="Aktif" icon="check" tone="success" />;
  if (status === "PENDING") return <StatusChip label="Menunggu" icon="schedule" tone="warning" />;
  return <StatusChip label="Nonaktif" icon="close" tone="neutral" />;
}

function EditUser({ user, isSelf, onClose, onSave }: {
  user: User;
  isSelf: boolean;
  onClose: () => void;
  onSave: (patch: Partial<UserProfileDoc>) => Promise<string | null>;
}) {
  const [f, setF] = useState<Editable>({ nama: user.nama, nip: user.nip, divisi: user.divisi, role: user.role, zoneName: user.zoneName });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{ nama?: string; nip?: string; zoneName?: string }>({});
  const [pendingAction, setPendingAction] = useState<null | "device" | "deactivate">(null);
  const isNew = user.status === "PENDING";

  async function run(patch: Partial<UserProfileDoc>) {
    setSaving(true);
    setError(await onSave(patch));
    setSaving(false);
    setPendingAction(null);
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    const nama = f.nama.trim();
    const nip = f.nip.trim();
    const zoneName = f.zoneName.trim();
    const errs: { nama?: string; nip?: string; zoneName?: string } = {};
    if (nama.length < 2) errs.nama = "Nama minimal 2 karakter";
    if (nip.length < 2) errs.nip = "NIP / nomor petugas minimal 2 karakter";
    if (zoneName.length < 2) errs.zoneName = "Area tugas minimal 2 karakter";
    if (errs.nama || errs.nip || errs.zoneName) {
      setFieldErrors(errs);
      setError(null);
      document.getElementById(errs.nama ? "u-nama" : errs.nip ? "u-nip" : "u-zone")?.focus();
      return;
    }
    setFieldErrors({});
    void run({
      nama, nip, zoneName, divisi: f.divisi, role: f.role,
      ...(f.role !== user.role || f.divisi !== user.divisi ? { jabatan: jabatanFor(f.role, f.divisi) } : {}),
      ...(isNew ? { status: "ACTIVE" as const } : {}),
    });
  }

  return (
    <Modal title={isNew ? "Setujui petugas baru" : "Ubah data petugas"} onClose={onClose}>
      <form onSubmit={submit} noValidate className="space-y-4">
        <p className="text-sm text-muted">{user.email}</p>
        <div>
          <label className="label" htmlFor="u-nama">Nama</label>
          <input
            id="u-nama"
            required
            minLength={2}
            maxLength={100}
            autoComplete="name"
            aria-invalid={Boolean(fieldErrors.nama)}
            aria-describedby={fieldErrors.nama ? "u-nama-err" : undefined}
            className="input"
            value={f.nama}
            onChange={(e) => {
              setF({ ...f, nama: e.target.value });
              if (fieldErrors.nama) setFieldErrors((prev) => ({ ...prev, nama: undefined }));
            }}
          />
          <FieldError id="u-nama-err">{fieldErrors.nama}</FieldError>
        </div>
        <div>
          <label className="label" htmlFor="u-nip">NIP / nomor petugas</label>
          <input
            id="u-nip"
            required
            minLength={2}
            maxLength={40}
            spellCheck={false}
            aria-invalid={Boolean(fieldErrors.nip)}
            aria-describedby={fieldErrors.nip ? "u-nip-err" : undefined}
            className="input tabular-nums"
            value={f.nip}
            onChange={(e) => {
              setF({ ...f, nip: e.target.value });
              if (fieldErrors.nip) setFieldErrors((prev) => ({ ...prev, nip: undefined }));
            }}
          />
          <FieldError id="u-nip-err">{fieldErrors.nip}</FieldError>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="u-role">Peran</label>
            <select id="u-role" disabled={isSelf} className="input" value={f.role} onChange={(e) => setF({ ...f, role: e.target.value as UserRole })}>
              {Object.entries(ROLE_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="u-div">Unit</label>
            <select id="u-div" className="input" value={f.divisi} onChange={(e) => setF({ ...f, divisi: e.target.value as Division })}>
              <option value="CLEANING">Cleaning</option><option value="SECURITY">Security</option>
            </select>
          </div>
        </div>
        <div>
          <label className="label" htmlFor="u-zone">Area tugas</label>
          <input
            id="u-zone"
            required
            minLength={2}
            maxLength={100}
            aria-invalid={Boolean(fieldErrors.zoneName)}
            aria-describedby={fieldErrors.zoneName ? "u-zone-err" : undefined}
            className="input"
            value={f.zoneName}
            onChange={(e) => {
              setF({ ...f, zoneName: e.target.value });
              if (fieldErrors.zoneName) setFieldErrors((prev) => ({ ...prev, zoneName: undefined }));
            }}
          />
          <FieldError id="u-zone-err">{fieldErrors.zoneName}</FieldError>
        </div>
        {error && <Notice tone="danger">{error}</Notice>}
        <button className="btn-primary" disabled={saving}>{saving ? "Menyimpan..." : isNew ? "Setujui" : "Simpan"}</button>
      </form>
      {!isSelf && (
        <div className="grid gap-2 border-t border-outline pt-4">
          {user.status === "ACTIVE" && user.deviceId && (
            <button type="button" className="btn-secondary" disabled={saving} onClick={() => setPendingAction("device")}>
              Izinkan ganti HP
            </button>
          )}
          {user.status === "INACTIVE" ? (
            <button type="button" className="btn-secondary" disabled={saving} onClick={() => run({ status: "ACTIVE" })}>Aktifkan lagi</button>
          ) : (
            <button type="button" className="btn-secondary !text-danger-text" disabled={saving} onClick={() => setPendingAction("deactivate")}>
              {isNew ? "Tolak" : "Nonaktifkan akun"}
            </button>
          )}
        </div>
      )}
      {pendingAction === "device" && (
        <ConfirmDialog
          title={`Izinkan ${user.nama} ganti HP?`}
          description="HP lama tidak bisa dipakai absen lagi."
          confirmLabel="Izinkan ganti HP"
          tone="primary"
          busy={saving}
          onConfirm={() => run({ deviceId: "" })}
          onCancel={() => setPendingAction(null)}
        />
      )}
      {pendingAction === "deactivate" && (
        <ConfirmDialog
          title={`${isNew ? "Tolak" : "Nonaktifkan"} ${user.nama}?`}
          description="Akun ini tidak bisa memakai aplikasi."
          confirmLabel={isNew ? "Tolak" : "Nonaktifkan akun"}
          tone="danger"
          busy={saving}
          onConfirm={() => run({ status: "INACTIVE" })}
          onCancel={() => setPendingAction(null)}
        />
      )}
    </Modal>
  );
}

export default function PetugasPage() {
  const { firebaseUser } = useAuth();
  const { data, loading, error } = useCollection<UserProfileDoc>(() => collection(db, COLLECTIONS.users), []);
  const [division, setDivision] = useState<"ALL" | Division>("ALL");
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<User | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const order: UserStatus[] = ["PENDING", "ACTIVE", "INACTIVE"];
  const list = data
    .filter((u) => (division === "ALL" || u.divisi === division) && `${u.nama} ${u.nip} ${u.email}`.toLowerCase().includes(search.trim().toLowerCase()))
    .sort((a, b) => order.indexOf(a.status) - order.indexOf(b.status) || a.nama.localeCompare(b.nama));

  async function save(user: User, patch: Partial<UserProfileDoc>): Promise<string | null> {
    try {
      await updateDoc(doc(db, COLLECTIONS.users, user.id), { ...patch, updatedAt: serverTimestamp() });
      setEditing(null);
      setNotice(`Data ${patch.nama ?? user.nama} disimpan`);
      return null;
    } catch (e) {
      return errorText(e);
    }
  }

  return (
    <div className="space-y-4">
      <PageHeader title="Petugas" />
      <p className="text-muted">Petugas baru cukup masuk dengan akun Google di aplikasi, lalu Anda setujui di sini.</p>
      <div className="flex gap-3 sm:gap-6">
        <DivisionFilter value={division} onChange={setDivision} />
        <input type="search" aria-label="Cari petugas" placeholder="Cari nama atau NIP" value={search} onChange={(e) => setSearch(e.target.value)} className="input min-w-0 flex-1 sm:max-w-72" />
      </div>
      {error && <Notice tone="warning">Data gagal dimuat. Muat ulang halaman.</Notice>}
      {notice && <Notice tone="success">{notice}</Notice>}
      <div className="panel overflow-x-auto" tabIndex={0} role="region" aria-label="Tabel petugas">
        {loading ? (
          <SkeletonRows rows={5} />
        ) : list.length === 0 ? (
          <Empty>Tidak ditemukan</Empty>
        ) : (
          <table className="table-flat">
            <caption className="sr-only">Daftar petugas</caption>
            <thead className="hidden @2xl:table-header-group">
              <tr>
                <th scope="col">Nama</th>
                <th scope="col" className="hidden @2xl:table-cell">Peran</th>
                <th scope="col" className="hidden @2xl:table-cell">Unit</th>
                <th scope="col" className="hidden @2xl:table-cell">Status</th>
                <th scope="col"><span className="sr-only">Aksi</span></th>
              </tr>
              <ColNumbers n={5} />
            </thead>
            <tbody>
              {list.map((u) => (
                <tr key={u.id}>
                  <th scope="row">
                    <div className="font-semibold">{u.nama}</div>
                    <div className="text-xs tabular-nums text-muted">{u.nip}<span className="@2xl:hidden">, {divisionLabel(u.divisi)}</span></div>
                    <div className="mt-1 @2xl:hidden"><StatusLabel status={u.status} /></div>
                  </th>
                  <td className="hidden @2xl:table-cell">{ROLE_LABEL[u.role]}</td>
                  <td className="hidden @2xl:table-cell">{divisionLabel(u.divisi)}</td>
                  <td className="hidden @2xl:table-cell"><StatusLabel status={u.status} /></td>
                  <td className="text-right">
                    <button type="button" onClick={() => { setNotice(null); setEditing(u); }} className={`${u.status === "PENDING" ? "btn-primary" : "btn-secondary"} btn-sm`}>
                      {u.status === "PENDING" ? "Periksa" : "Ubah"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot className="hidden @2xl:table-footer-group"><tr><th scope="row" colSpan={5}>Jumlah: {list.length} orang, {list.filter((u) => u.status === "ACTIVE").length} aktif</th></tr></tfoot>
          </table>
        )}
        <Source>data akun petugas</Source>
      </div>
      {editing && <EditUser key={editing.id} user={editing} isSelf={editing.id === firebaseUser?.uid} onClose={() => setEditing(null)} onSave={(p) => save(editing, p)} />}
    </div>
  );
}
