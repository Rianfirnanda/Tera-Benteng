import { useMemo, useState } from "react";
import { collection, doc, query, serverTimestamp, updateDoc } from "firebase/firestore";
import { db } from "../lib/firebase";
import { useCollection } from "../lib/hooks/useCollection";
import { useStorageUrl } from "../lib/hooks/useStorageUrl";
import {
  COLLECTIONS,
  type IncidentPriority,
  type IncidentTicketDoc,
  type WithId,
} from "../lib/types";
import { googleMapsUrl, parseCoordPair } from "../utils/office";
import Icon from "../components/Icon";
import { StatusChip } from "../components/ui";

const PRIORITY_RANK: Record<IncidentPriority, number> = { SOS: 0, HIGH: 1, LOW: 2 };

function PriorityChip({ priority }: { priority: IncidentPriority }) {
  if (priority === "SOS") {
    return (
      <span className="inline-flex animate-sos items-center gap-1 rounded-full bg-sos px-2.5 py-1 text-[11px] font-semibold leading-[14px] text-white">
        <Icon name="siren" size={14} />
        SOS
      </span>
    );
  }
  if (priority === "HIGH") return <StatusChip label="Tinggi" icon="error" tone="warning" />;
  return <StatusChip label="Rendah" icon="info" tone="neutral" />;
}

function TicketPhoto({ path }: { path?: string }) {
  const { url, error, isLocalDevicePath } = useStorageUrl(path);
  if (!path) {
    return (
      <div className="grid aspect-video place-items-center rounded-md border border-outline bg-surface-2 text-xs text-muted">
        Tidak ada foto lampiran
      </div>
    );
  }
  if (isLocalDevicePath) {
    return (
      <div className="grid aspect-video place-items-center rounded-md border border-outline bg-surface-2 p-3 text-center text-xs text-warning-text">
        {error}
      </div>
    );
  }
  if (error) {
    return (
      <div className="grid aspect-video place-items-center rounded-md border border-outline bg-surface-2 text-xs text-danger-text">
        Gagal memuat foto
      </div>
    );
  }
  if (!url) {
    return (
      <div className="grid aspect-video place-items-center rounded-md border border-outline bg-surface-2 text-xs text-muted">
        Memuat foto...
      </div>
    );
  }
  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      className="block aspect-video overflow-hidden rounded-md border border-outline bg-surface-2"
    >
      <img src={url} alt="Foto insiden" className="h-full w-full object-contain" />
    </a>
  );
}

export default function InsidenPage() {
  const { data, loading, error } = useCollection<IncidentTicketDoc>(
    () => query(collection(db, COLLECTIONS.incidentTickets)),
    [],
  );

  const [statusFilter, setStatusFilter] = useState<"OPEN" | "RESOLVED" | "ALL">("OPEN");
  const [priorityFilter, setPriorityFilter] = useState<"ALL" | IncidentPriority>("ALL");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [resolving, setResolving] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const openSosCount = useMemo(
    () => data.filter((t) => !t.resolved && t.priority === "SOS").length,
    [data],
  );
  const openCount = useMemo(() => data.filter((t) => !t.resolved).length, [data]);

  const filtered = useMemo(() => {
    return data
      .filter((t) => {
        if (statusFilter === "OPEN" && t.resolved) return false;
        if (statusFilter === "RESOLVED" && !t.resolved) return false;
        if (priorityFilter !== "ALL" && t.priority !== priorityFilter) return false;
        return true;
      })
      .sort((a, b) => {
        if (a.resolved !== b.resolved) return a.resolved ? 1 : -1;
        if (PRIORITY_RANK[a.priority] !== PRIORITY_RANK[b.priority]) {
          return PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
        }
        return (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0);
      });
  }, [data, statusFilter, priorityFilter]);

  const current: WithId<IncidentTicketDoc> | undefined =
    filtered.find((t) => t.id === selectedId) ?? filtered[0];

  async function handleResolve(ticket: WithId<IncidentTicketDoc>) {
    if (ticket.resolved || resolving) return;
    setResolving(true);
    setActionError(null);
    try {
      await updateDoc(doc(db, COLLECTIONS.incidentTickets, ticket.id), {
        resolved: true,
        updatedAt: serverTimestamp(),
      });
    } catch (e) {
      setActionError(e instanceof Error ? e.message : "Gagal menyelesaikan tiket.");
    } finally {
      setResolving(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1>Tiket Insiden &amp; SOS</h1>
          <p className="text-sm text-muted">
            Pantau laporan darurat dan insiden operasional secara real-time.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <StatusChip label={`${openCount} terbuka`} icon="schedule" tone={openCount ? "warning" : "success"} />
          {openSosCount > 0 && (
            <span className="inline-flex animate-sos items-center gap-1 rounded-full bg-sos px-2.5 py-1 text-[11px] font-semibold text-white">
              <Icon name="siren" size={14} />
              {openSosCount} SOS aktif
            </span>
          )}
        </div>
      </div>

      {openSosCount > 0 && (
        <div className="flex animate-sos items-center gap-3 rounded-md bg-sos p-4 text-white" role="alert">
          <Icon name="siren" size={24} />
          <div>
            <div className="font-semibold">{openSosCount} peringatan darurat SOS belum ditangani</div>
            <div className="text-xs opacity-90">Segera tindak lanjuti tiket bertanda merah di bawah ini.</div>
          </div>
        </div>
      )}

      {error && (
        <div className="flex gap-2 rounded-md bg-warning-container p-3 text-sm text-warning-text">
          <Icon name="info" size={18} />
          Gagal memuat tiket insiden: {error}
        </div>
      )}

      {/* Filter bar */}
      <div className="card flex flex-wrap items-center gap-3">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter status">
          {(
            [
              ["OPEN", "Terbuka"],
              ["RESOLVED", "Selesai"],
              ["ALL", "Semua"],
            ] as const
          ).map(([val, label]) => (
            <button
              key={val}
              type="button"
              onClick={() => setStatusFilter(val)}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                statusFilter === val
                  ? "bg-primary text-white"
                  : "bg-surface-2 text-muted hover:text-ink"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="ml-auto flex items-center gap-2">
          <label htmlFor="priority-filter" className="text-xs font-medium text-muted">
            Prioritas
          </label>
          <select
            id="priority-filter"
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value as "ALL" | IncidentPriority)}
            className="input !min-h-[36px] !w-auto text-xs"
          >
            <option value="ALL">Semua</option>
            <option value="SOS">SOS</option>
            <option value="HIGH">Tinggi</option>
            <option value="LOW">Rendah</option>
          </select>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[22rem_1fr]">
        {/* Inbox list */}
        <ul className="max-h-80 space-y-2 overflow-auto lg:max-h-[70vh]">
          {loading && <li className="card text-sm text-muted">Memuat tiket...</li>}
          {!loading && filtered.length === 0 && (
            <li className="card text-center text-sm text-muted">Tidak ada tiket sesuai filter.</li>
          )}
          {filtered.map((t) => {
            const isSosOpen = t.priority === "SOS" && !t.resolved;
            const selected = t.id === current?.id;
            return (
              <li key={t.id}>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedId(t.id);
                    setActionError(null);
                  }}
                  className={`w-full rounded-md border p-3 text-left transition-colors ${
                    isSosOpen
                      ? selected
                        ? "border-sos bg-danger-container"
                        : "border-sos/70 bg-danger-container/50 hover:bg-danger-container"
                      : selected
                        ? "border-primary bg-primary-container"
                        : "border-outline bg-surface hover:bg-surface-2"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 font-semibold text-ink">{t.title}</div>
                    <PriorityChip priority={t.priority} />
                  </div>
                  <div className="mt-1 truncate text-xs text-muted">
                    {t.location} · {t.pelaporNama}
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-muted">
                    <span className="tabular-nums">{t.reportedAt}</span>
                    {t.resolved ? (
                      <StatusChip label="Selesai" icon="check" tone="success" />
                    ) : (
                      <StatusChip label="Terbuka" icon="schedule" tone="warning" />
                    )}
                  </div>
                </button>
              </li>
            );
          })}
        </ul>

        {/* Detail panel */}
        {current ? (
          <div className="card card-pad-lg space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-outline pb-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <PriorityChip priority={current.priority} />
                  {current.resolved ? (
                    <StatusChip label="Selesai ditangani" icon="check" tone="success" />
                  ) : (
                    <StatusChip label="Menunggu penanganan" icon="schedule" tone="warning" />
                  )}
                </div>
                <h2 className="mt-2 text-lg">{current.title}</h2>
                <p className="text-xs text-muted tabular-nums">Dilaporkan: {current.reportedAt}</p>
              </div>
              {!current.resolved && (
                <button
                  type="button"
                  disabled={resolving}
                  onClick={() => handleResolve(current)}
                  className="btn-success btn-sm !min-h-[40px] !px-4"
                >
                  <Icon name="check" size={16} />
                  {resolving ? "Menyimpan..." : "Tandai Selesai (Resolve)"}
                </button>
              )}
            </div>

            {actionError && (
              <div role="alert" className="flex gap-2 rounded bg-danger-container p-3 text-xs text-danger-text">
                <Icon name="error" size={16} />
                {actionError}
              </div>
            )}

            <div className="grid gap-5 xl:grid-cols-2">
              <div className="space-y-3">
                <dl className="grid grid-cols-[5.5rem_1fr] gap-x-3 gap-y-2 text-sm sm:grid-cols-[6.5rem_1fr]">
                  <dt className="text-muted">Pelapor</dt>
                  <dd className="break-words font-medium">{current.pelaporNama}</dd>
                  <dt className="text-muted">Lokasi</dt>
                  <dd className="break-words">{current.location}</dd>
                  <dt className="text-muted">Koordinat GPS</dt>
                  <dd className="space-y-0.5 break-words tabular-nums">
                    <div>{current.gpsLabel || "-"}</div>
                    {(() => {
                      const pair = parseCoordPair(current.gpsLabel ?? "");
                      return pair ? (
                        <a
                          href={googleMapsUrl(pair.lat, pair.lng)}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-block text-xs font-semibold text-primary hover:underline"
                        >
                          Buka di Google Maps ↗
                        </a>
                      ) : null;
                    })()}
                  </dd>
                </dl>
                <div>
                  <div className="mb-1 text-xs font-semibold text-muted">Kronologi / Deskripsi</div>
                  <p className="whitespace-pre-line rounded-md border border-outline bg-canvas p-3 text-sm text-ink">
                    {current.description}
                  </p>
                </div>
              </div>
              <div>
                <div className="mb-1.5 text-xs font-semibold text-muted">Foto Bukti</div>
                <TicketPhoto path={current.photoRef} />
              </div>
            </div>
          </div>
        ) : (
          <div className="card grid place-items-center py-16 text-sm text-muted">
            Pilih tiket insiden dari daftar untuk melihat detail.
          </div>
        )}
      </div>
    </div>
  );
}
