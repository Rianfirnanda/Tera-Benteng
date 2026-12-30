import { useState } from "react";
import { doc, serverTimestamp, updateDoc, writeBatch } from "firebase/firestore";
import { errorText } from "../lib/errors";
import { db } from "../lib/firebase";
import { notify } from "../lib/toast";
import { COLLECTIONS, type CheckpointDoc, type Division, type UserProfileDoc, type WithId } from "../lib/types";
import { FREQ_LABEL } from "./CheckpointFormModal";
import { ConfirmDialog, Empty, divisionLabel } from "./ui";

type Point = WithId<CheckpointDoc>;

/** Siapa mengerjakan titik mana. Perubahan langsung berlaku di HP petugas. */
export default function AssignmentPanel({ points, officers, canEdit }: { points: Point[]; officers: WithId<UserProfileDoc>[]; canEdit: boolean }) {
  const [division, setDivision] = useState<Division>("CLEANING");
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState<"split" | "clear" | null>(null);
  const staff = officers.filter((o) => o.divisi === division).sort((a, b) => a.nama.localeCompare(b.nama));
  const list = points.filter((p) => p.division === division).sort((a, b) => a.routeOrder - b.routeOrder);
  // Petugas yang sudah nonaktif atau pindah unit tidak ikut dihitung.
  const chosen = (p: Point) => (p.assignees ?? []).filter((id) => staff.some((o) => o.id === id));

  async function save(p: Point, patch: Pick<CheckpointDoc, "assignees" | "claimMode">) {
    try {
      await updateDoc(doc(db, COLLECTIONS.checkpoints, p.id), { ...patch, updatedAt: serverTimestamp() });
    } catch (e) {
      notify(errorText(e), "danger");
    }
  }

  async function all(kind: "split" | "clear") {
    setBusy(true);
    try {
      const batch = writeBatch(db);
      list.forEach((p, i) => batch.update(doc(db, COLLECTIONS.checkpoints, p.id), { assignees: kind === "split" ? [staff[i % staff.length]!.id] : [], updatedAt: serverTimestamp() }));
      await batch.commit();
      notify(kind === "split" ? `${list.length} titik dibagi ke ${staff.length} petugas.` : "Semua titik terbuka untuk semua petugas.");
    } catch (e) {
      notify(errorText(e), "danger");
    }
    setBusy(false);
    setAsking(null);
  }

  return (
    <section className="panel overflow-hidden rounded-b-lg rounded-tr-lg">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-outline-variant px-4 py-3">
        <h2>Pembagian tugas</h2>
        <div className="flex flex-wrap gap-2">
          <select aria-label="Unit" className="input !min-h-[44px] !w-auto" value={division} onChange={(e) => setDivision(e.target.value as Division)}>
            <option value="CLEANING">Cleaning Service</option>
            <option value="SECURITY">Security</option>
          </select>
          {canEdit && <button type="button" className="btn-secondary btn-sm" disabled={staff.length === 0 || list.length === 0} onClick={() => setAsking("split")}>Bagi rata</button>}
          {canEdit && <button type="button" className="btn-secondary btn-sm" disabled={!list.some((p) => p.assignees?.length)} onClick={() => setAsking("clear")}>Buka untuk semua</button>}
        </div>
      </div>
      {list.length === 0 ? <Empty>Belum ada titik QR untuk unit ini.</Empty> : (
        <ul className="divide-y divide-outline-variant">
          {list.map((p) => {
            const mine = chosen(p);
            return (
              <li key={p.id} className="grid gap-3 px-4 py-3 @3xl:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)_210px] @3xl:items-center">
                <div className="min-w-0">
                  <p className="break-words font-semibold">{p.title}</p>
                  <p className="text-sm text-muted">{FREQ_LABEL[p.frequency]}</p>
                </div>
                <div role="group" aria-label={`Petugas untuk ${p.title}`} className="flex flex-wrap gap-2">
                  <Chip on={!p.assignees?.length} disabled={!canEdit} onClick={() => void save(p, { assignees: [] })}>Semua petugas</Chip>
                  {staff.map((o) => (
                    <Chip key={o.id} on={mine.includes(o.id)} disabled={!canEdit} onClick={() => void save(p, { assignees: mine.includes(o.id) ? mine.filter((id) => id !== o.id) : [...mine, o.id] })}>{o.nama}</Chip>
                  ))}
                  {Boolean(p.assignees?.length) && mine.length === 0 && <p className="w-full text-sm font-semibold text-danger-text">Petugasnya sudah tidak aktif. Pilih yang lain.</p>}
                </div>
                <select aria-label={`Cara mengerjakan ${p.title}`} className="input !min-h-[44px]" disabled={!canEdit} value={p.claimMode ?? "ONCE"} onChange={(e) => void save(p, { claimMode: e.target.value as "ONCE" | "EACH" })}>
                  <option value="ONCE">Cukup satu orang</option>
                  <option value="EACH">Setiap petugas</option>
                </select>
              </li>
            );
          })}
        </ul>
      )}
      {asking && (
        <ConfirmDialog
          title={asking === "split" ? `Bagi rata ${list.length} titik ${divisionLabel(division)}?` : `Buka semua titik ${divisionLabel(division)}?`}
          description={asking === "split" ? `Dibagi bergiliran ke ${staff.length} petugas. Pembagian sebelumnya diganti.` : "Pembagian sebelumnya dihapus."}
          confirmLabel={asking === "split" ? "Bagi rata" : "Buka untuk semua"} tone="primary" busy={busy}
          onConfirm={() => void all(asking)} onCancel={() => setAsking(null)}
        />
      )}
    </section>
  );
}

function Chip({ on, disabled, onClick, children }: { on: boolean; disabled: boolean; onClick: () => void; children: string }) {
  return (
    <button type="button" aria-pressed={on} disabled={disabled} onClick={onClick} className={`min-h-[44px] cursor-pointer rounded border px-3 text-sm font-semibold transition-colors disabled:cursor-default ${on ? "border-primary bg-primary text-white" : "border-outline bg-surface text-ink hover:bg-surface-2"}`}>
      {on && "✓ "}{children}
    </button>
  );
}
