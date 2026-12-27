import { useState } from "react";
import { collection, doc, limit, orderBy, query, serverTimestamp, updateDoc } from "firebase/firestore";
import { db } from "../lib/firebase";
import { useCollection } from "../lib/hooks/useCollection";
import { COLLECTIONS, type IncidentTicketDoc, type WithId } from "../lib/types";
import { errorText } from "../lib/errors";
import { formatDateTime } from "../utils/date";
import { googleMapsUrl, parseCoordPair } from "../utils/office";
import { ConfirmDialog, Empty, Notice, PageHeader, Photo, SkeletonRows, StatusChip, Tabs } from "../components/ui";

function PriorityChip({ t }: { t: IncidentTicketDoc }) {
  if (t.resolved) return <StatusChip label="Selesai" icon="check" tone="success" />;
  if (t.priority === "SOS") return <StatusChip label="Darurat" icon="siren" tone="danger" />;
  return t.priority === "HIGH"
    ? <StatusChip label="Penting" icon="error" tone="warning" />
    : <StatusChip label="Biasa" icon="info" tone="neutral" />;
}

export default function KejadianPage() {
  const { data, loading, error } = useCollection<IncidentTicketDoc>(
    () => query(collection(db, COLLECTIONS.incidentTickets), orderBy("createdAt", "desc"), limit(200)),
    [],
  );
  const [view, setView] = useState<"OPEN" | "DONE">("OPEN");
  const [confirming, setConfirming] = useState<WithId<IncidentTicketDoc> | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const list = data.filter((t) => t.resolved === (view === "DONE"));

  async function resolve(t: WithId<IncidentTicketDoc>) {
    setBusy(t.id);
    setFailed(null);
    try {
      await updateDoc(doc(db, COLLECTIONS.incidentTickets, t.id), { resolved: true, updatedAt: serverTimestamp() });
      setConfirming(null);
    } catch (e) {
      setFailed(errorText(e));
      setConfirming(null);
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-4">
      <PageHeader title="Kejadian" />
      <Tabs
        value={view}
        onChange={setView}
        options={[
          { value: "OPEN", label: `Belum selesai (${data.filter((t) => !t.resolved).length})` },
          { value: "DONE", label: "Selesai" },
        ]}
      />
      {error && <Notice tone="warning">Data gagal dimuat. Muat ulang halaman.</Notice>}
      {failed && <Notice tone="danger">{failed}</Notice>}
      {loading ? (
        <div className="panel"><SkeletonRows rows={4} /></div>
      ) : list.length === 0 ? (
        <div className="panel"><Empty>{view === "OPEN" ? "Tidak ada kejadian yang perlu ditangani" : "Belum ada kejadian"}</Empty></div>
      ) : (
        <ul className="panel divide-y divide-outline-variant">
          {list.map((t) => {
            const at = t.gpsLabel ? parseCoordPair(t.gpsLabel.split("(")[0]!) : null;
            return (
              <li key={t.id} className="row grid items-start gap-x-6 gap-y-3 !py-5 @lg:grid-cols-[minmax(0,1fr)_200px] @4xl:grid-cols-[minmax(0,1fr)_200px_180px]">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                    <h2>{t.title}</h2>
                    <PriorityChip t={t} />
                  </div>
                  <p className="break-words">{t.description}</p>
                  <p className="text-sm text-muted">
                    {t.location}
                    {at && <> (<a className="tap text-primary" href={googleMapsUrl(at.lat, at.lng)} target="_blank" rel="noreferrer">lihat peta</a>)</>}
                    , {t.pelaporNama}, {formatDateTime(t.createdAt)}
                  </p>
                </div>
                <div className={t.photoRef ? "" : "hidden @4xl:block"}>{t.photoRef && <Photo path={t.photoRef} alt={t.title} className="h-48 @lg:h-32" />}</div>
                {!t.resolved && (
                  <button type="button" disabled={busy === t.id} onClick={() => setConfirming(t)} className="btn-primary @lg:w-auto @lg:justify-self-start @4xl:w-full">
                    {busy === t.id ? "Menyimpan..." : "Tandai selesai"}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {confirming && (
        <ConfirmDialog
          title="Tandai kejadian selesai?"
          description={`"${confirming.title}" di ${confirming.location} sudah selesai ditangani?`}
          confirmLabel="Tandai selesai"
          busy={busy === confirming.id}
          onCancel={() => setConfirming(null)}
          onConfirm={() => resolve(confirming)}
        />
      )}
    </div>
  );
}
