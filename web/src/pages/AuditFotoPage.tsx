import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { collection, deleteField, doc, query, serverTimestamp, updateDoc } from "firebase/firestore";
import { ref as storageRef, uploadBytes } from "firebase/storage";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { db, storage } from "../lib/firebase";
import { useAuth } from "../lib/AuthContext";
import { useCollection } from "../lib/hooks/useCollection";
import { useStorageUrl } from "../lib/hooks/useStorageUrl";
import {
  COLLECTIONS,
  type ExecutionLogDoc,
  type IncidentTicketDoc,
  type VerificationStatus,
  type WithId,
} from "../lib/types";
import { googleMapsUrl, parseCoordPair } from "../utils/office";
import Icon from "../components/Icon";
import { DivisionChip, FlatProgressBar, SectionHeader, StatusChip, VerificationChip } from "../components/ui";

const pct = (n: number, d: number) => (d > 0 ? Math.round((n / d) * 100) : 0);

const ALLOWED_IMAGE_EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

function Photo({
  label,
  path,
  tone,
  onUpload,
  uploading,
  onZoom,
}: {
  label: string;
  path?: string;
  tone: "before" | "after";
  onUpload?: (file: File) => void;
  uploading?: boolean;
  onZoom?: (url: string, label: string) => void;
}) {
  const { url, error, isLocalDevicePath } = useStorageUrl(path);
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <figure className="space-y-1.5">
      <figcaption className="flex items-center justify-between gap-2 text-xs font-semibold">
        <span className={tone === "after" ? "text-success-text" : "text-muted"}>{label}</span>
        <div className="flex items-center gap-1.5">
          {tone === "after" && url && <StatusChip label="Bukti akhir" icon="check" tone="success" />}
          {onUpload && (
            <>
              <input
                ref={inputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) onUpload(file);
                  e.target.value = "";
                }}
              />
              <button
                type="button"
                disabled={uploading}
                onClick={() => inputRef.current?.click()}
                className="rounded border border-outline bg-surface px-2 py-0.5 text-[11px] font-semibold text-primary hover:bg-primary-container disabled:opacity-50"
              >
                {uploading ? "Mengunggah..." : url ? "Ganti" : "Unggah Foto"}
              </button>
            </>
          )}
        </div>
      </figcaption>
      <div className="grid aspect-video place-items-center overflow-hidden rounded-md border border-outline bg-surface-2 p-2 text-center text-xs text-muted">
        {uploading ? (
          <span className="text-primary">Mengunggah foto ke Firebase Storage...</span>
        ) : !path ? (
          <div className="space-y-1">
            <div>Belum ada foto bukti.</div>
            {onUpload && (
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className="text-[11px] font-semibold text-primary underline"
              >
                Pilih foto untuk diunggah
              </button>
            )}
          </div>
        ) : isLocalDevicePath ? (
          <div className="max-w-[230px] space-y-1.5">
            <div className="font-semibold text-warning-text">Arsip lama (belum tersinkron ke cloud)</div>
            <div className="text-[11px] leading-snug text-muted">
              Foto akan otomatis muncul saat petugas membuka APK terbaru, atau unggah langsung dari sini.
            </div>
            {onUpload && (
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className="mt-1 inline-flex items-center gap-1 rounded bg-primary px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-launcher"
              >
                Unggah Foto Sekarang
              </button>
            )}
          </div>
        ) : error ? (
          <span className="text-danger-text">Gagal memuat foto: {error}</span>
        ) : url ? (
          <button
            type="button"
            onClick={() => onZoom?.(url, label)}
            className="block h-full w-full cursor-zoom-in"
            title="Klik untuk perbesar foto"
          >
            <img src={url} alt={label} className="h-full w-full object-contain" />
          </button>
        ) : (
          "Memuat foto..."
        )}
      </div>
    </figure>
  );
}

export default function AuditFotoPage() {
  const { firebaseUser } = useAuth();
  const [statusFilter, setStatusFilter] = useState<"ALL" | VerificationStatus>("PENDING");
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [uploadingTarget, setUploadingTarget] = useState<{ id: string; slot: "before" | "after" } | null>(null);
  const [zoomPhoto, setZoomPhoto] = useState<{ url: string; label: string } | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const reasonRef = useRef<HTMLTextAreaElement>(null);

  const { data, loading, error } = useCollection<ExecutionLogDoc>(
    () => query(collection(db, COLLECTIONS.executionLogs)),
    [],
  );
  const incidents = useCollection<IncidentTicketDoc>(
    () => query(collection(db, COLLECTIONS.incidentTickets)),
    [],
  );

  const counts = useMemo(() => {
    const pending = data.filter((l) => l.verificationStatus === "PENDING").length;
    const approved = data.filter((l) => l.verificationStatus === "APPROVED").length;
    const rejected = data.filter((l) => l.verificationStatus === "REJECTED").length;
    return { pending, approved, rejected, total: data.length };
  }, [data]);

  const queue = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data
      .filter((l) => {
        if (statusFilter !== "ALL" && l.verificationStatus !== statusFilter) return false;
        if (q) {
          const hay = `${l.userName} ${l.locationName} ${l.qrCode} ${l.nip}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
  }, [data, statusFilter, search]);

  const current: WithId<ExecutionLogDoc> | undefined =
    queue.find((l) => l.id === selectedId) ?? queue[0];

  const latestIncidents = useMemo(
    () =>
      [...incidents.data]
        .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0))
        .slice(0, 4),
    [incidents.data],
  );

  useEffect(() => {
    setReason(current?.rejectionReason ?? "");
    setActionError(null);
  }, [current?.id, current?.rejectionReason]);

  const submit = useCallback(
    async (decision: "APPROVED" | "REJECTED", prefixNote?: string) => {
      if (!current || !firebaseUser || saving) return;
      const finalReason = (prefixNote ? `${prefixNote}: ${reason.trim()}` : reason.trim()).slice(0, 300);
      if (decision === "REJECTED" && reason.trim().length < 3) {
        setActionError("Alasan penolakan / perbaikan wajib diisi (min. 3 karakter).");
        reasonRef.current?.focus();
        return;
      }
      setSaving(true);
      setActionError(null);
      try {
        await updateDoc(doc(db, COLLECTIONS.executionLogs, current.id), {
          verificationStatus: decision,
          verifiedBy: firebaseUser.uid,
          verifiedAt: new Date().toISOString(),
          updatedAt: serverTimestamp(),
          ...(decision === "REJECTED"
            ? { rejectionReason: finalReason }
            : { rejectionReason: deleteField() }),
        });
        setSelectedId(null);
      } catch (e) {
        setActionError(e instanceof Error ? e.message : "Gagal menyimpan.");
      } finally {
        setSaving(false);
      }
    },
    [current, firebaseUser, reason, saving],
  );

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape" && zoomPhoto) {
        setZoomPhoto(null);
        return;
      }
      if (zoomPhoto || e.ctrlKey || e.metaKey || e.altKey) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "TEXTAREA" || tag === "INPUT" || tag === "SELECT" || tag === "BUTTON" || tag === "A") return;
      if (e.key.toLowerCase() === "a") void submit("APPROVED");
      if (e.key.toLowerCase() === "r") {
        e.preventDefault();
        reasonRef.current?.focus();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [submit, zoomPhoto]);

  const handleUploadPhoto = useCallback(
    async (slot: "before" | "after", file: File) => {
      if (!current || !firebaseUser || uploadingTarget) return;
      const ext = ALLOWED_IMAGE_EXT[file.type.toLowerCase()];
      if (!ext) {
        setActionError("Format foto harus JPEG, PNG, atau WebP.");
        return;
      }
      if (file.size === 0 || file.size > 5 * 1024 * 1024) {
        setActionError("Ukuran foto harus antara 1 byte dan 5 MB.");
        return;
      }
      const targetId = current.id;
      const safeDateKey =
        (current.dateKey || new Date().toISOString().slice(0, 10)).replace(/[^0-9-]/g, "") ||
        new Date().toISOString().slice(0, 10);
      setUploadingTarget({ id: targetId, slot });
      setActionError(null);
      try {
        // Simpan di folder UID supervisor yang login agar selaras dengan aturan kepemilikan Storage.
        const path = `executions/${firebaseUser.uid}/${safeDateKey}/web_${targetId}_${slot}_${Date.now()}.${ext}`;
        await uploadBytes(storageRef(storage, path), file, {
          contentType: file.type,
        });
        await updateDoc(doc(db, COLLECTIONS.executionLogs, targetId), {
          [slot === "before" ? "beforePhotoRef" : "afterPhotoRef"]: path,
          updatedAt: serverTimestamp(),
        });
      } catch (e) {
        setActionError(e instanceof Error ? `Gagal mengunggah foto: ${e.message}` : "Gagal mengunggah foto.");
      } finally {
        setUploadingTarget(null);
      }
    },
    [current, firebaseUser, uploadingTarget],
  );

  const checklistPct = current
    ? current.checklistTotal > 0
      ? (current.checklistDone / current.checklistTotal) * 100
      : 0
    : 0;

  const statusSlices = [
    { name: "Disetujui", value: counts.approved, color: "#2E7D5B" },
    { name: "Menunggu", value: counts.pending, color: "#B7791F" },
    { name: "Ditolak", value: counts.rejected, color: "#C2413B" },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1>Audit Foto &amp; Verifikasi</h1>
          <p className="text-sm text-muted">
            Antrian audit bukti foto Sebelum/Sesudah · Target SLA audit ≤ 2 jam.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
          <StatusChip label={`${counts.pending} menunggu`} icon="schedule" tone="warning" />
          <StatusChip label={`${counts.approved} disetujui`} icon="check" tone="success" />
          <StatusChip label={`${counts.rejected} ditolak`} icon="error" tone="danger" />
          <span className="hidden sm:inline">
            <kbd className="rounded border border-outline bg-surface px-1.5">A</kbd> setujui ·{" "}
            <kbd className="rounded border border-outline bg-surface px-1.5">R</kbd> perbaikan
          </span>
        </div>
      </div>

      {error && (
        <div className="flex gap-2 rounded-md bg-warning-container p-3 text-sm text-warning-text">
          <Icon name="info" size={18} />
          Gagal memuat antrian: {error}
        </div>
      )}

      {/* Filter bar */}
      <div className="card flex flex-wrap items-center gap-3 !py-3">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ["PENDING", `Menunggu (${counts.pending})`],
              ["APPROVED", `Disetujui (${counts.approved})`],
              ["REJECTED", `Ditolak (${counts.rejected})`],
              ["ALL", `Semua (${counts.total})`],
            ] as const
          ).map(([val, label]) => (
            <button
              key={val}
              type="button"
              onClick={() => setStatusFilter(val)}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                statusFilter === val
                  ? "bg-bps text-white"
                  : "bg-surface-2 text-muted hover:text-ink"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="ml-auto w-full sm:w-64">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari petugas, lokasi, kode QR..."
            className="input !min-h-[36px] text-xs"
          />
        </div>
      </div>

      {/* Layout 3-Panel responsif: Antrian | Detail Kegiatan | Status & Insiden */}
      <div className="grid gap-4 md:grid-cols-[16rem_1fr] xl:grid-cols-[17.5rem_1fr_19rem]">
        {/* Panel Kiri: Daftar Antrian */}
        <div className="min-w-0 space-y-2">
          <div className="rounded-t-md bg-bps px-3 py-2 text-xs font-semibold text-white">
            Antrian Verifikasi ({queue.length})
          </div>
          <ul className="max-h-64 space-y-2 overflow-auto md:max-h-[70vh] xl:max-h-[72vh]">
            {loading && <li className="card text-sm text-muted">Memuat...</li>}
            {!loading && queue.length === 0 && (
              <li className="card text-center text-sm text-muted">
                Tidak ada laporan pada filter ini.
              </li>
            )}
            {queue.map((l) => (
              <li key={l.id}>
                <button
                  onClick={() => setSelectedId(l.id)}
                  className={`w-full rounded-md border p-3 text-left transition-colors ${
                    l.id === current?.id
                      ? "border-primary bg-primary-container"
                      : "border-outline bg-surface hover:bg-surface-2"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 truncate text-sm font-semibold text-ink">
                      {l.locationName}
                    </div>
                    <VerificationChip status={l.verificationStatus} />
                  </div>
                  <div className="mt-1 flex items-center justify-between gap-2 text-xs text-muted">
                    <span className="truncate">{l.userName}</span>
                    <span className="shrink-0 tabular-nums">{l.timeLabel}</span>
                  </div>
                </button>
              </li>
            ))}
          </ul>
        </div>

        {/* Panel Tengah: Detail Kegiatan + Foto Sebelum & Sesudah */}
        {current ? (
          <div className="card card-pad-lg space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-outline pb-3">
              <div>
                <h2 className="text-base font-bold text-ink">Detail Kegiatan: {current.locationName}</h2>
                <p className="text-xs text-muted tabular-nums">
                  {current.dateLabel} · {current.timeLabel} · QR {current.qrCode}
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <DivisionChip division={current.division} />
                <VerificationChip status={current.verificationStatus} />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <Photo
                label="Sebelum Pembersihan"
                path={current.beforePhotoRef}
                tone="before"
                uploading={uploadingTarget?.id === current.id && uploadingTarget.slot === "before"}
                onUpload={(file) => void handleUploadPhoto("before", file)}
                onZoom={(url, label) => setZoomPhoto({ url, label })}
              />
              <Photo
                label="Sesudah Pembersihan"
                path={current.afterPhotoRef}
                tone="after"
                uploading={uploadingTarget?.id === current.id && uploadingTarget.slot === "after"}
                onUpload={(file) => void handleUploadPhoto("after", file)}
                onZoom={(url, label) => setZoomPhoto({ url, label })}
              />
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              <div className="metric">
                <span className="text-base font-semibold tabular-nums">
                  {current.checklistDone}/{current.checklistTotal}
                </span>
                <span className="text-[11px] text-muted">Checklist</span>
              </div>
              <div className="metric">
                <span className="text-base font-semibold">
                  {current.proofMode === "BEFORE_AFTER" ? "2 foto" : "1 foto"}
                </span>
                <span className="text-[11px] text-muted">Mode bukti</span>
              </div>
              <div className="metric col-span-2 sm:col-span-1">
                <span className="break-words text-xs font-semibold text-ink">
                  {current.gpsLabel || "Tercatat"}
                </span>
                {(() => {
                  const pair = parseCoordPair(current.gpsLabel ?? "");
                  return pair ? (
                    <a
                      href={googleMapsUrl(pair.lat, pair.lng)}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[10px] font-semibold text-primary hover:underline"
                    >
                      Google Maps ↗
                    </a>
                  ) : (
                    <span className="text-[11px] text-muted">GPS &amp; Geofence</span>
                  );
                })()}
              </div>
            </div>
            <FlatProgressBar value={checklistPct} />

            <dl className="grid grid-cols-[6.5rem_1fr] gap-x-3 gap-y-1.5 rounded-md bg-canvas p-3 text-sm">
              <dt className="text-muted">Petugas</dt>
              <dd className="font-medium">
                {current.userName} ({current.nip})
              </dd>
              <dt className="text-muted">Catatan</dt>
              <dd>{current.summary || "-"}</dd>
            </dl>

            {/* Panel Keputusan Audit */}
            <div className="space-y-3 border-t border-outline pt-4">
              <div>
                <label htmlFor="reason" className="label">
                  Catatan / Alasan Penolakan (wajib untuk Tolak / Minta Perbaikan)
                </label>
                <textarea
                  id="reason"
                  ref={reasonRef}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  maxLength={300}
                  rows={2}
                  placeholder="Contoh: Area sudut lantai masih kotor, mohon foto ulang..."
                  className="input min-h-[68px] py-2"
                />
                <div className="mt-1 text-right text-[11px] text-muted tabular-nums">
                  {reason.length}/300
                </div>
              </div>

              {actionError && (
                <div role="alert" className="flex gap-2 rounded bg-danger-container p-3 text-xs text-danger-text">
                  <Icon name="error" size={16} />
                  {actionError}
                </div>
              )}

              <div className="grid gap-2 sm:grid-cols-3">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => submit("APPROVED")}
                  className="btn-success !min-h-[42px]"
                >
                  <Icon name="check" size={16} /> Setujui (A)
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => submit("REJECTED")}
                  className="btn-danger !min-h-[42px]"
                >
                  <Icon name="close" size={16} /> Tolak
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => submit("REJECTED", "Minta Perbaikan")}
                  className="btn-secondary !min-h-[42px] !border-warning !text-warning-text hover:!bg-warning-container"
                >
                  <Icon name="error" size={16} /> Minta Perbaikan
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="card grid place-items-center py-16 text-sm text-muted">
            Pilih item dari antrian verifikasi.
          </div>
        )}

        {/* Panel Kanan: Donut Status Kegiatan & Tiket Insiden Terbaru (Hal. 4) */}
        <div className="grid gap-4 md:col-span-2 md:grid-cols-2 xl:col-span-1 xl:block xl:space-y-4">
          <section className="card">
            <SectionHeader title="Status Kegiatan" />
            <div className="relative mx-auto h-40 w-40">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={
                      counts.total > 0
                        ? statusSlices
                        : [{ name: "Kosong", value: 1, color: "#EEF2F7" }]
                    }
                    dataKey="value"
                    innerRadius={44}
                    outerRadius={66}
                    paddingAngle={counts.total > 0 ? 2 : 0}
                    stroke="none"
                  >
                    {(counts.total > 0
                      ? statusSlices
                      : [{ name: "Kosong", value: 1, color: "#EEF2F7" }]
                    ).map((s) => (
                      <Cell key={s.name} fill={s.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    wrapperStyle={{ zIndex: 20, maxWidth: "200px" }}
                    contentStyle={{ borderRadius: 8, borderColor: "#DDE3EC", fontSize: 12 }}
                  />
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-xl font-bold text-ink tabular-nums">
                  {pct(counts.approved, counts.total)}%
                </span>
                <span className="text-[10px] text-muted">Disetujui</span>
              </div>
            </div>
            <div className="mt-3 space-y-1.5 text-xs">
              {statusSlices.map((s) => (
                <div key={s.name} className="flex items-center justify-between gap-3">
                  <span className="flex min-w-0 items-center gap-2 text-muted">
                    <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: s.color }} />
                    <span className="truncate">{s.name}</span>
                  </span>
                  <span className="shrink-0 whitespace-nowrap font-semibold text-ink tabular-nums">
                    {s.value} ({pct(s.value, counts.total)}%)
                  </span>
                </div>
              ))}
            </div>
          </section>

          <section className="card">
            <SectionHeader
              title="Tiket Insiden / SOS"
              right={
                <Link to="/insiden" className="text-xs font-semibold text-primary hover:underline">
                  Lihat Semua
                </Link>
              }
            />
            {latestIncidents.length === 0 ? (
              <p className="py-4 text-center text-xs text-muted">Belum ada tiket insiden.</p>
            ) : (
              <ul className="divide-y divide-outline-variant text-xs">
                {latestIncidents.map((t) => (
                  <li key={t.id} className="py-2.5 first:pt-0 last:pb-0">
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-semibold text-ink">{t.title}</span>
                      {t.resolved ? (
                        <StatusChip label="Selesai" icon="check" tone="success" />
                      ) : t.priority === "SOS" ? (
                        <span className="rounded-full bg-sos px-2 py-0.5 text-[10px] font-bold text-white">
                          SOS
                        </span>
                      ) : (
                        <StatusChip label="Proses" icon="schedule" tone="warning" />
                      )}
                    </div>
                    <div className="mt-0.5 text-[11px] text-muted">
                      {t.location} · {t.reportedAt}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>

      {/* Modal Lightbox Perbesar Foto */}
      {zoomPhoto && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-ink/80 p-4"
          onClick={() => setZoomPhoto(null)}
        >
          <div
            className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-lg border border-outline bg-surface"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-outline px-4 py-3">
              <div className="font-semibold text-ink">{zoomPhoto.label}</div>
              <div className="flex items-center gap-2">
                <a
                  href={zoomPhoto.url}
                  target="_blank"
                  rel="noreferrer"
                  className="btn-secondary btn-sm !min-h-[32px]"
                >
                  Buka tab baru ↗
                </a>
                <button
                  type="button"
                  onClick={() => setZoomPhoto(null)}
                  aria-label="Tutup"
                  className="grid h-8 w-8 place-items-center rounded hover:bg-surface-2"
                >
                  <Icon name="close" size={18} />
                </button>
              </div>
            </div>
            <div className="grid flex-1 place-items-center overflow-auto bg-surface-2 p-4">
              <img
                src={zoomPhoto.url}
                alt={zoomPhoto.label}
                className="max-h-[75vh] w-auto object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
