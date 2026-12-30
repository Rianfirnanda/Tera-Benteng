import { useState, type FormEvent } from "react";
import { collection, deleteDoc, doc, serverTimestamp, setDoc } from "firebase/firestore";
import { db } from "../lib/firebase";
import { useAuth } from "../lib/AuthContext";
import { PERMISSIONS, SUPERVISOR_DEFAULTS, permissionsOf, type Permission } from "../lib/access";
import { errorText } from "../lib/errors";
import { useCollection } from "../lib/hooks/useCollection";
import { useDemoMode } from "../lib/demoMode";
import { notify } from "../lib/toast";
import { COLLECTIONS, type UserProfileDoc } from "../lib/types";
import Icon from "./Icon";
import { ConfirmDialog, FieldError, Modal, Notice, StatusChip } from "./ui";

interface Draft { id: string; name: string; permissions: Permission[]; field: boolean }

const GROUPS = [...new Set(PERMISSIONS.map((p) => p.group))];

function RoleForm({ draft, isNew, taken, onClose }: { draft: Draft; isNew: boolean; taken: string[]; onClose: () => void }) {
  const [f, setF] = useState(draft);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [nameError, setNameError] = useState<string | null>(null);
  const builtIn = f.id === "SUPERVISOR";
  const toggle = (key: Permission) => {
    const on = f.permissions.includes(key);
    let next = on ? f.permissions.filter((p) => p !== key) : [...f.permissions, key];
    // Semua hak lain membutuhkan data dasarnya.
    if (on && key === "monitor") next = [];
    if (!on && !next.includes("monitor")) next = ["monitor", ...next];
    // Akun klien terpisah dari data mentah, jadi haknya tidak bisa dicampur.
    if (key === "client") return setF({ ...f, permissions: on ? [] : ["client"], field: false });
    setF({ ...f, permissions: next.filter((p) => p !== "client") });
  };

  async function save(e: FormEvent) {
    e.preventDefault();
    const name = f.name.trim();
    if (name.length < 2) return setNameError("Nama peran minimal 2 huruf");
    if (taken.includes(name.toLowerCase())) return setNameError("Nama peran ini sudah dipakai");
    if (f.permissions.length === 0 && !f.field) return setError("Pilih minimal satu hak akses, atau nyalakan \"Ikut absen dan mengerjakan tugas\".");
    setBusy(true);
    setError(null);
    try {
      const ref = f.id ? doc(db, COLLECTIONS.roles, f.id) : doc(collection(db, COLLECTIONS.roles));
      await setDoc(ref, { name, permissions: f.permissions, field: f.field, updatedAt: serverTimestamp() });
      notify(isNew ? `Peran ${name} dibuat.` : `Peran ${name} disimpan.`);
      onClose();
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  }

  return (
    <Modal title={isNew ? "Peran baru" : `Ubah peran ${draft.name}`} onClose={onClose} wide>
      <form onSubmit={save} noValidate className="space-y-5">
        <div>
          <label className="label" htmlFor="r-name">Nama peran</label>
          <input id="r-name" className="input" maxLength={40} placeholder="Contoh: Komandan Regu" value={f.name} disabled={builtIn} aria-invalid={Boolean(nameError)} aria-describedby="r-name-err" onChange={(e) => { setF({ ...f, name: e.target.value }); setNameError(null); }} />
          <FieldError id="r-name-err">{nameError}</FieldError>
        </div>
        {!builtIn && (
          <label className="flex min-h-[48px] cursor-pointer items-center gap-3 rounded border border-outline px-3 py-2 hover:bg-surface-2">
            <input type="checkbox" className="h-5 w-5 accent-[#217B91]" checked={f.field} onChange={(e) => setF({ ...f, field: e.target.checked, permissions: f.permissions.filter((p) => p !== "client") })} />
            <span className="font-medium">Ikut absen dan mengerjakan tugas di aplikasi</span>
          </label>
        )}
        {GROUPS.filter((g) => !(builtIn && g === "Klien")).map((g) => (
          <fieldset key={g}>
            <legend className="label">{g}</legend>
            <div className="divide-y divide-outline-variant rounded border border-outline-variant">
              {PERMISSIONS.filter((p) => p.group === g).map((p) => (
                <label key={p.key} className="flex min-h-[48px] cursor-pointer items-center gap-3 px-3 py-2 hover:bg-surface-2">
                  <input type="checkbox" className="h-5 w-5 shrink-0 accent-[#217B91]" checked={f.permissions.includes(p.key)} onChange={() => toggle(p.key)} />
                  <span>{p.label}</span>
                </label>
              ))}
            </div>
          </fieldset>
        ))}
        {error && <Notice tone="danger">{error}</Notice>}
        <div className="flex flex-wrap gap-2">
          <button className="btn-primary flex-1" disabled={busy}>{busy ? "Menyimpan..." : "Simpan peran"}</button>
          {builtIn && <button type="button" className="btn-secondary sm:!w-auto" onClick={() => setF({ ...f, permissions: SUPERVISOR_DEFAULTS })}>Pakai hak bawaan</button>}
        </div>
      </form>
    </Modal>
  );
}

/** Daftar peran dan hak aksesnya. Hanya Admin yang bisa mengubah. */
export default function RolesPanel() {
  const { roles, isAdmin } = useAuth();
  const [demoMode] = useDemoMode();
  const users = useCollection<UserProfileDoc>(() => collection(db, COLLECTIONS.users), []);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [removing, setRemoving] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);
  const canEdit = isAdmin && !demoMode;

  const count = (id: string) => users.data.filter((u) => u.role === id && u.status !== "INACTIVE").length;
  const custom = Object.entries(roles).filter(([id]) => id !== "SUPERVISOR").map(([id, r]) => ({ id, name: r.name, permissions: r.permissions, field: r.field })).sort((a, b) => a.name.localeCompare(b.name));
  const list: (Draft & { locked?: string })[] = [
    { id: "MANAGER", name: "Admin", permissions: permissionsOf("MANAGER", roles), field: false, locked: "Semua hak, termasuk mengatur peran" },
    { id: "SUPERVISOR", name: "Supervisor", permissions: permissionsOf("SUPERVISOR", roles), field: false },
    ...custom,
    { id: "OFFICER", name: "Petugas", permissions: [], field: true, locked: "Absen, tugas, dan laporan miliknya sendiri" },
  ];

  async function remove() {
    if (!removing) return;
    setBusy(true);
    try {
      await deleteDoc(doc(db, COLLECTIONS.roles, removing.id));
      notify(`Peran ${removing.name} dihapus.`);
    } catch (e) {
      notify(errorText(e), "danger");
    }
    setBusy(false);
    setRemoving(null);
  }

  return (
    <section className="panel">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-outline-variant px-4 py-3 @2xl:px-6">
        <h2>Peran dan hak akses</h2>
        {canEdit && <button type="button" className="btn-primary btn-sm" onClick={() => setDraft({ id: "", name: "", permissions: [], field: false })}><Icon name="plus" size={18} />Tambah peran</button>}
      </div>
      <ul className="divide-y divide-outline-variant">
        {list.map((r) => (
          <li key={r.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 @2xl:px-6">
            <div className="min-w-[180px] flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold">{r.name}</span>
                {r.field && <StatusChip label="Petugas lapangan" icon="tick" tone="neutral" />}
              </div>
              <p className="mt-0.5 text-sm text-muted">
                {r.locked ?? (r.permissions.length ? PERMISSIONS.filter((p) => r.permissions.includes(p.key)).map((p) => p.label).join(". ") + "." : "Tidak bisa membuka web")}
              </p>
            </div>
            <span className="text-sm tabular-nums text-muted">{count(r.id)} orang</span>
            {canEdit && !r.locked && (
              <div className="flex gap-1">
                <button type="button" aria-label={`Ubah peran ${r.name}`} title="Ubah" className="grid h-11 w-11 cursor-pointer place-items-center rounded text-primary hover:bg-primary-container" onClick={() => setDraft(r)}><Icon name="edit" size={18} /></button>
                {r.id !== "SUPERVISOR" && (
                  <button type="button" aria-label={`Hapus peran ${r.name}`} title={count(r.id) ? "Masih dipakai" : "Hapus"} className="grid h-11 w-11 cursor-pointer place-items-center rounded text-danger hover:bg-danger-container"
                    onClick={() => (count(r.id) ? notify(`Peran ${r.name} masih dipakai ${count(r.id)} orang. Ganti peran mereka dulu.`, "danger") : setRemoving(r))}><Icon name="trash" size={18} /></button>
                )}
              </div>
            )}
          </li>
        ))}
      </ul>
      {draft && <RoleForm draft={draft} isNew={!draft.id} taken={list.filter((r) => r.id !== draft.id).map((r) => r.name.toLowerCase())} onClose={() => setDraft(null)} />}
      {removing && <ConfirmDialog title={`Hapus peran ${removing.name}?`} confirmLabel="Hapus peran" tone="danger" busy={busy} onConfirm={() => void remove()} onCancel={() => setRemoving(null)} />}
    </section>
  );
}
