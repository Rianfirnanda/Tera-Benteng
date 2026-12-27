import { useState } from "react";
import { collection, deleteDoc, doc } from "firebase/firestore";
import { db } from "../lib/firebase";
import { useAuth } from "../lib/AuthContext";
import { useCollection } from "../lib/hooks/useCollection";
import { useOfficeConfig } from "../lib/hooks/useOfficeConfig";
import { COLLECTIONS, type CheckpointDoc, type Division, type WithId } from "../lib/types";
import { errorText } from "../lib/errors";
import CheckpointFormModal, { FREQ_LABEL } from "../components/CheckpointFormModal";
import { BulkQrPrintView, SingleRoomQrPrintView } from "../components/QrPrintViews";
import { ColNumbers, ConfirmDialog, DivisionFilter, Empty, Notice, PageHeader, SkeletonRows, Source, divisionLabel } from "../components/ui";

type Point = WithId<CheckpointDoc>;

export default function TitikQrPage() {
  const { firebaseUser } = useAuth();
  const office = useOfficeConfig();
  const { data, loading, error } = useCollection<CheckpointDoc>(() => collection(db, COLLECTIONS.checkpoints), []);
  const [division, setDivision] = useState<"ALL" | Division>("ALL");
  const [search, setSearch] = useState("");
  const [form, setForm] = useState<{ editing: Point | null } | null>(null);
  const [print, setPrint] = useState<Point | "ALL" | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Point | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);

  const list = data
    .filter((c) => (division === "ALL" || c.division === division) && `${c.title} ${c.area} ${c.qrCode}`.toLowerCase().includes(search.trim().toLowerCase()))
    .sort((a, b) => a.division.localeCompare(b.division) || a.routeOrder - b.routeOrder);

  async function confirmRemove() {
    if (!confirmDelete || deleting) return;
    setDeleting(true);
    try {
      await deleteDoc(doc(db, COLLECTIONS.checkpoints, confirmDelete.id));
      setConfirmDelete(null);
    } catch (e) {
      setConfirmDelete(null);
      setFailed(errorText(e, "Gagal menghapus."));
    } finally {
      setDeleting(false);
    }
  }

  if (print === "ALL") return <BulkQrPrintView checkpoints={list} onBack={() => setPrint(null)} />;
  if (print) return <SingleRoomQrPrintView checkpoint={print} onBack={() => setPrint(null)} />;

  return (
    <div className="space-y-4">
      <PageHeader title="Titik QR">
        <button type="button" disabled={list.length === 0} onClick={() => setPrint("ALL")} className="btn-secondary btn-sm">Cetak semua</button>
        <button type="button" onClick={() => setForm({ editing: null })} className="btn-primary btn-sm">Tambah titik</button>
      </PageHeader>
      <div className="flex gap-3 sm:gap-6">
        <DivisionFilter value={division} onChange={setDivision} />
        <input type="search" aria-label="Cari titik" placeholder="Cari ruangan" value={search} onChange={(e) => setSearch(e.target.value)} className="input min-w-0 flex-1 sm:max-w-72" />
      </div>
      {error && <Notice tone="warning">Data gagal dimuat. Muat ulang halaman.</Notice>}
      {failed && <Notice tone="danger">{failed}</Notice>}
      <div className="panel overflow-x-auto" tabIndex={0} role="region" aria-label="Tabel titik QR">
        {loading ? (
          <SkeletonRows rows={5} />
        ) : list.length === 0 ? (
          <Empty>Belum ada titik QR</Empty>
        ) : (
          <>
            <table className="table-flat hidden @[740px]:table">
              <caption className="sr-only">Daftar titik QR</caption>
              <thead>
                <tr>
                  <th scope="col">Ruangan</th>
                  <th scope="col" className="hidden @[740px]:table-cell">Unit</th>
                  <th scope="col" className="hidden @[740px]:table-cell">Dikerjakan</th>
                  <th scope="col" className="hidden @[740px]:table-cell">Kunci lokasi</th>
                  <th scope="col"><span className="sr-only">Aksi</span></th>
                </tr>
                <ColNumbers n={5} />
              </thead>
              <tbody>
                {list.map((c) => (
                  <tr key={c.id}>
                    <th scope="row"><div className="font-semibold">{c.title}</div><div className="text-xs text-muted">{c.area}, {c.qrCode}</div></th>
                    <td className="hidden @[740px]:table-cell">{divisionLabel(c.division)}</td>
                    <td className="hidden @[740px]:table-cell">{FREQ_LABEL[c.frequency]}</td>
                    <td className="hidden @[740px]:table-cell tabular-nums">{c.latitude != null ? `${c.radiusMeters ?? 25} m` : <span className="text-muted">Tidak</span>}</td>
                    <td>
                      <div className="flex justify-end gap-2">
                        <button type="button" onClick={() => setPrint(c)} className="btn-secondary btn-sm">Cetak</button>
                        <button type="button" onClick={() => setForm({ editing: c })} className="btn-secondary btn-sm">Ubah</button>
                        <button type="button" onClick={() => setConfirmDelete(c)} className="btn-secondary btn-sm !text-danger-text">Hapus</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot><tr><th scope="row" colSpan={5}>Jumlah: {list.length} titik</th></tr></tfoot>
            </table>
            <ul className="divide-y divide-outline-variant @[740px]:hidden">
              {list.map((c) => (
                <li key={c.id} className="row">
                  <div className="font-semibold">{c.title}</div>
                  <div className="text-sm text-muted">{c.area}, {divisionLabel(c.division)}, {FREQ_LABEL[c.frequency].toLowerCase()}</div>
                  <div className="mt-2 flex flex-wrap gap-2 font-semibold text-primary">
                    <button type="button" className="min-h-[44px] cursor-pointer px-2 hover:underline" onClick={() => setPrint(c)}>Cetak</button>
                    <button type="button" className="min-h-[44px] cursor-pointer px-2 hover:underline" onClick={() => setForm({ editing: c })}>Ubah</button>
                    <button type="button" className="min-h-[44px] cursor-pointer px-2 text-danger-text hover:underline" onClick={() => setConfirmDelete(c)}>Hapus</button>
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
        <Source>daftar titik yang stikernya dipindai petugas</Source>
      </div>
      {form && firebaseUser && (
        <CheckpointFormModal
          initial={{ editing: form.editing, routeOrder: Math.max(0, ...data.map((c) => c.routeOrder)) + 1 }}
          existingCodes={data.map((c) => c.qrCode)}
          office={office}
          uid={firebaseUser.uid}
          onClose={() => setForm(null)}
          onSaved={(saved, openPrint) => { setForm(null); if (openPrint && saved) setPrint(saved); }}
        />
      )}
      {confirmDelete && (
        <ConfirmDialog
          title={`Hapus titik "${confirmDelete.title}"?`}
          description="Stiker QR-nya tidak bisa dipakai lagi."
          confirmLabel="Hapus"
          tone="danger"
          busy={deleting}
          onConfirm={confirmRemove}
          onCancel={() => setConfirmDelete(null)}
        />
      )}
    </div>
  );
}
