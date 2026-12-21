import { useMemo, useState } from "react";
import { collection, query } from "firebase/firestore";
import { db } from "../lib/firebase";
import { useCollection } from "../lib/hooks/useCollection";
import { useStorageUrl } from "../lib/hooks/useStorageUrl";
import { COLLECTIONS, type GuestLogDoc, type GuestStatus, type WithId } from "../lib/types";
import { toDateKey } from "../utils/date";
import Icon from "../components/Icon";
import { StatusChip } from "../components/ui";

function KtpPreviewModal({
  guest,
  onClose,
}: {
  guest: WithId<GuestLogDoc>;
  onClose: () => void;
}) {
  const { url, error, isLocalDevicePath } = useStorageUrl(guest.idCardPhotoRef);

  return (
    <div
      className="fixed inset-0 z-40 grid place-items-center overflow-y-auto bg-ink/50 p-4"
      onClick={onClose}
    >
      <div
        className="my-4 max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-lg border border-outline bg-surface p-4 sm:p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-outline pb-3">
          <div>
            <h2>Foto Identitas Tamu</h2>
            <p className="text-xs text-muted">
              {guest.visitorName} · No. Kartu {guest.badgeNumber}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="grid h-8 w-8 place-items-center rounded hover:bg-surface-2"
          >
            <Icon name="close" size={18} />
          </button>
        </div>

        <div className="mt-4 grid aspect-video place-items-center overflow-hidden rounded-md border border-outline bg-surface-2 p-3 text-center text-xs text-muted">
          {isLocalDevicePath ? (
            <span className="text-warning-text">{error}</span>
          ) : error ? (
            <span className="text-danger-text">Gagal memuat foto KTP.</span>
          ) : url ? (
            <a href={url} target="_blank" rel="noreferrer" className="block h-full w-full">
              <img src={url} alt={`KTP ${guest.visitorName}`} className="h-full w-full object-contain" />
            </a>
          ) : (
            "Memuat foto..."
          )}
        </div>
      </div>
    </div>
  );
}

function escapeCsv(val: string | undefined): string {
  const s = val ?? "";
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export default function BukuTamuPage() {
  const { data, loading, error } = useCollection<GuestLogDoc>(
    () => query(collection(db, COLLECTIONS.guestLogs)),
    [],
  );

  const [dateFilter, setDateFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | GuestStatus>("ALL");
  const [search, setSearch] = useState("");
  const [previewGuest, setPreviewGuest] = useState<WithId<GuestLogDoc> | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data
      .filter((g) => {
        if (statusFilter !== "ALL" && g.status !== statusFilter) return false;
        if (dateFilter) {
          const docDate = g.createdAt?.toDate ? toDateKey(g.createdAt.toDate()) : "";
          if (docDate !== dateFilter) return false;
        }
        if (q) {
          const hay = `${g.visitorName} ${g.originAndPurpose} ${g.badgeNumber} ${g.officerName}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
  }, [data, statusFilter, dateFilter, search]);

  const insideCount = useMemo(() => filtered.filter((g) => g.status === "INSIDE").length, [filtered]);

  function handleExportCsv() {
    const headers = [
      "Tanggal",
      "Nama Tamu",
      "Asal & Keperluan",
      "No. Kartu Tamu",
      "Petugas Security",
      "Jam Masuk",
      "Jam Keluar",
      "Status",
    ];
    const rows = filtered.map((g) => [
      g.createdAt?.toDate ? toDateKey(g.createdAt.toDate()) : "",
      g.visitorName,
      g.originAndPurpose,
      g.badgeNumber,
      g.officerName,
      g.checkInTime,
      g.checkOutTime ?? "-",
      g.status === "INSIDE" ? "Di dalam" : "Keluar",
    ]);
    const csv =
      "\uFEFF" +
      [headers, ...rows].map((row) => row.map(escapeCsv).join(",")).join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `buku-tamu-${dateFilter || toDateKey()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1>Buku Tamu Digital</h1>
          <p className="text-sm text-muted">
            Logbook kunjungan tamu yang dicatat petugas Security.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <StatusChip label={`${insideCount} di dalam`} icon="info" tone={insideCount ? "primary" : "neutral"} />
          <button
            type="button"
            disabled={filtered.length === 0}
            onClick={handleExportCsv}
            className="btn-secondary btn-sm !min-h-[40px]"
          >
            <Icon name="download" size={16} />
            Export CSV
          </button>
        </div>
      </div>

      {error && (
        <div className="flex gap-2 rounded-md bg-warning-container p-3 text-sm text-warning-text">
          <Icon name="info" size={18} />
          Gagal memuat buku tamu: {error}
        </div>
      )}

      {/* Filter bar */}
      <div className="card grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <div>
          <label htmlFor="guest-search" className="label">
            Cari tamu / instansi / kartu
          </label>
          <input
            id="guest-search"
            type="text"
            placeholder="Ketik nama atau keperluan..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="input !min-h-[40px]"
          />
        </div>
        <div>
          <label htmlFor="guest-date" className="label">
            Tanggal kunjungan
          </label>
          <div className="flex gap-2">
            <input
              id="guest-date"
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="input !min-h-[40px]"
            />
            {dateFilter && (
              <button
                type="button"
                onClick={() => setDateFilter("")}
                className="btn-secondary btn-sm !min-h-[40px]"
              >
                Reset
              </button>
            )}
          </div>
        </div>
        <div>
          <label htmlFor="guest-status" className="label">
            Status
          </label>
          <select
            id="guest-status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as "ALL" | GuestStatus)}
            className="input !min-h-[40px]"
          >
            <option value="ALL">Semua status</option>
            <option value="INSIDE">Di dalam</option>
            <option value="OUT">Keluar</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="card overflow-x-auto !p-0">
        <table className="table-flat min-w-[760px]">
          <thead>
            <tr>
              <th>Tamu &amp; Keperluan</th>
              <th>No. Kartu</th>
              <th>Petugas</th>
              <th>Masuk / Keluar</th>
              <th>Status</th>
              <th>Foto KTP</th>
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr>
                <td colSpan={6} className="py-8 text-center text-muted">
                  Memuat buku tamu...
                </td>
              </tr>
            )}
            {!loading && filtered.length === 0 && (
              <tr>
                <td colSpan={6} className="py-8 text-center text-muted">
                  Belum ada data tamu sesuai filter.
                </td>
              </tr>
            )}
            {filtered.map((g) => (
              <tr key={g.id} className="hover:bg-canvas/70">
                <td>
                  <div className="font-semibold text-ink">{g.visitorName}</div>
                  <div className="text-xs text-muted">{g.originAndPurpose}</div>
                </td>
                <td className="break-words font-medium tabular-nums">{g.badgeNumber}</td>
                <td className="text-muted">{g.officerName}</td>
                <td className="text-xs tabular-nums">
                  <div>Masuk: {g.checkInTime}</div>
                  <div className="text-muted">Keluar: {g.checkOutTime ?? "-"}</div>
                </td>
                <td>
                  {g.status === "INSIDE" ? (
                    <StatusChip label="Di dalam" icon="schedule" tone="warning" />
                  ) : (
                    <StatusChip label="Keluar" icon="check" tone="success" />
                  )}
                </td>
                <td>
                  {g.idCardPhotoRef ? (
                    <button
                      type="button"
                      onClick={() => setPreviewGuest(g)}
                      className="btn-secondary btn-sm"
                    >
                      <Icon name="eye" size={14} />
                      Lihat
                    </button>
                  ) : (
                    <span className="text-xs text-muted">-</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {previewGuest && (
        <KtpPreviewModal guest={previewGuest} onClose={() => setPreviewGuest(null)} />
      )}
    </div>
  );
}
