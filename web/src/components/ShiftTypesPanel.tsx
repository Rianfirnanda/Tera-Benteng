import { useState, type FormEvent } from "react";
import { collection, doc, serverTimestamp, writeBatch } from "firebase/firestore";
import { db } from "../lib/firebase";
import { useAuth } from "../lib/AuthContext";
import { errorText } from "../lib/errors";
import { useDemoMode } from "../lib/demoMode";
import { useShiftTypes } from "../lib/hooks/useShiftTypes";
import { notify } from "../lib/toast";
import { COLLECTIONS } from "../lib/types";
import { hoursOf, isOff, makeRange, shiftTone, shortRange, type ShiftType } from "../utils/shift";
import Icon from "./Icon";
import { ConfirmDialog, FieldError, Modal } from "./ui";

/** Jenis shift buatan sendiri: nama dan jamnya bebas. */
export default function ShiftTypesPanel() {
  const { can } = useAuth();
  const [demoMode] = useDemoMode();
  const { types, saved } = useShiftTypes();
  const [edit, setEdit] = useState<{ id: string; name: string; start: string; end: string } | null>(null);
  const [removing, setRemoving] = useState<ShiftType | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const canEdit = can("schedules") && !demoMode;

  /** Simpanan pertama ikut menuliskan shift bawaan, supaya semuanya bisa diubah. */
  async function write(change: (put: (id: string, t: Omit<ShiftType, "id">) => void, drop: (id: string) => void) => void, done: string) {
    setBusy(true);
    try {
      const batch = writeBatch(db);
      const all = new Map(saved ? [] : types.map((t) => [t.id, t] as const));
      const gone = new Set<string>();
      change((id, t) => all.set(id, { id, ...t }), (id) => { all.delete(id); gone.add(id); });
      all.forEach((t) => batch.set(doc(db, COLLECTIONS.shiftTypes, t.id), { name: t.name, timeRange: t.timeRange, order: t.order, updatedAt: serverTimestamp() }));
      if (saved) gone.forEach((id) => batch.delete(doc(db, COLLECTIONS.shiftTypes, id)));
      await batch.commit();
      notify(done);
      return true;
    } catch (e) {
      notify(errorText(e), "danger");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!edit) return;
    const name = edit.name.trim();
    if (name.length < 2) return setError("Nama shift minimal 2 huruf");
    if (types.some((t) => t.id !== edit.id && t.name.toLowerCase() === name.toLowerCase())) return setError("Nama shift ini sudah ada");
    if (!edit.start || !edit.end) return setError("Isi jam mulai dan selesai");
    if (edit.start === edit.end) return setError("Jam mulai dan selesai tidak boleh sama");
    const old = types.find((t) => t.id === edit.id);
    const id = edit.id || doc(collection(db, COLLECTIONS.shiftTypes)).id;
    const ok = await write((put) => put(id, { name, timeRange: makeRange(edit.start, edit.end), order: old?.order ?? Math.max(-1, ...types.filter((t) => t.timeRange !== "Libur").map((t) => t.order)) + 1 }), `${name} disimpan.`);
    if (ok) setEdit(null);
  }

  return (
    <section className="panel">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-outline-variant px-4 py-3 @2xl:px-6">
        <h2>Jenis shift</h2>
        {canEdit && <button type="button" className="btn-primary btn-sm" onClick={() => { setError(null); setEdit({ id: "", name: "", start: "08:00", end: "16:00" }); }}><Icon name="plus" size={18} />Tambah shift</button>}
      </div>
      <ul className="divide-y divide-outline-variant">
        {types.map((t) => {
          const off = isOff({ shiftName: t.name, timeRange: t.timeRange });
          return (
            <li key={t.id} className="flex min-h-[60px] items-center gap-3 px-4 py-2 @2xl:px-6">
              <span className={`min-w-[104px] rounded px-3 py-1 text-center text-sm font-semibold ${shiftTone(t.timeRange)}`}>{t.name}</span>
              <span className="flex-1 tabular-nums text-muted">{off ? "Tidak masuk" : shortRange(t.timeRange)}</span>
              {canEdit && !off && (
                <span className="flex gap-1">
                  <button type="button" aria-label={`Ubah ${t.name}`} title="Ubah" className="grid h-11 w-11 cursor-pointer place-items-center rounded text-primary hover:bg-primary-container" onClick={() => { const h = hoursOf(t.timeRange); setError(null); setEdit({ id: t.id, name: t.name, start: h?.[0] ?? "", end: h?.[1] ?? "" }); }}><Icon name="edit" size={18} /></button>
                  <button type="button" aria-label={`Hapus ${t.name}`} title="Hapus" className="grid h-11 w-11 cursor-pointer place-items-center rounded text-danger hover:bg-danger-container" onClick={() => setRemoving(t)}><Icon name="trash" size={18} /></button>
                </span>
              )}
            </li>
          );
        })}
      </ul>
      {edit && (
        <Modal title={edit.id ? "Ubah shift" : "Shift baru"} onClose={() => setEdit(null)}>
          <form onSubmit={save} noValidate className="space-y-4">
            <div>
              <label className="label" htmlFor="s-name">Nama shift</label>
              <input id="s-name" className="input" maxLength={30} placeholder="Contoh: Shift Tengah" value={edit.name} onChange={(e) => { setEdit({ ...edit, name: e.target.value }); setError(null); }} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div><label className="label" htmlFor="s-start">Mulai</label><input id="s-start" type="time" className="input tabular-nums" value={edit.start} onChange={(e) => setEdit({ ...edit, start: e.target.value })} /></div>
              <div><label className="label" htmlFor="s-end">Selesai</label><input id="s-end" type="time" className="input tabular-nums" value={edit.end} onChange={(e) => setEdit({ ...edit, end: e.target.value })} /></div>
            </div>
            {edit.start && edit.end && edit.end < edit.start && <p className="text-sm text-muted">Selesai keesokan harinya.</p>}
            <FieldError id="s-err">{error}</FieldError>
            <button className="btn-primary" disabled={busy}>{busy ? "Menyimpan..." : "Simpan shift"}</button>
          </form>
        </Modal>
      )}
      {removing && <ConfirmDialog title={`Hapus ${removing.name}?`} description="Jadwal yang sudah dibuat tidak berubah." confirmLabel="Hapus shift" tone="danger" busy={busy} onConfirm={async () => { await write((_, drop) => drop(removing.id), `${removing.name} dihapus.`); setRemoving(null); }} onCancel={() => setRemoving(null)} />}
    </section>
  );
}
