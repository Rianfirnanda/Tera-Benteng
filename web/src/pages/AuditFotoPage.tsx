import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { collection, doc, query, serverTimestamp, updateDoc, where } from "firebase/firestore";
import { db } from "../lib/firebase";
import { useAuth } from "../lib/AuthContext";
import { useCollection } from "../lib/hooks/useCollection";
import { useStorageUrl } from "../lib/hooks/useStorageUrl";
import { COLLECTIONS, type ExecutionLogDoc, type WithId } from "../lib/types";
import Icon from "../components/Icon";
import { DivisionChip, FlatProgressBar, VerificationChip } from "../components/ui";

function Photo({ label, path }: { label: string; path?: string }) {
  const { url, error, isLocalDevicePath } = useStorageUrl(path);
  return (
    <figure className="space-y-1.5">
      <figcaption className="text-xs font-semibold text-muted">{label}</figcaption>
      <div className="grid aspect-video place-items-center overflow-hidden rounded-md border border-outline bg-surface-2 p-2 text-center text-xs text-muted">
        {!path ? (
          "Tidak ada foto"
        ) : isLocalDevicePath ? (
          <span className="text-warning-text">{error}</span>
        ) : error ? (
          <span className="text-danger-text">Gagal memuat foto</span>
        ) : url ? (
          <a href={url} target="_blank" rel="noreferrer" className="block h-full w-full">
            <img src={url} alt={label} className="h-full w-full object-contain" />
          </a>
        ) : (
          "Memuat..."
        )}
      </div>
    </figure>
  );
}

export default function AuditFotoPage() {
  const { firebaseUser } = useAuth();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const reasonRef = useRef<HTMLTextAreaElement>(null);

  // Sort di klien agar tidak perlu composite index (verificationStatus + createdAt).
  const { data, loading, error } = useCollection<ExecutionLogDoc>(
    () =>
      query(collection(db, COLLECTIONS.executionLogs), where("verificationStatus", "==", "PENDING")),
    [],
  );
  const queue = useMemo(
    () => [...data].sort((a, b) => (a.createdAt?.toMillis?.() ?? 0) - (b.createdAt?.toMillis?.() ?? 0)),
    [data],
  );
  const current: WithId<ExecutionLogDoc> | undefined =
    queue.find((l) => l.id === selectedId) ?? queue[0];

  useEffect(() => {
    setReason("");
    setActionError(null);
  }, [current?.id]);

  const submit = useCallback(
    async (decision: "APPROVED" | "REJECTED") => {
      if (!current || !firebaseUser || saving) return;
      if (decision === "REJECTED" && reason.trim().length < 3) {
        setActionError("Alasan penolakan wajib diisi (maks. 300 karakter).");
        reasonRef.current?.focus();
        return;
      }
      setSaving(true);
      setActionError(null);
      try {
        await updateDoc(doc(db, COLLECTIONS.executionLogs, current.id), {
          verificationStatus: decision,
          verifiedBy: firebaseUser.uid,
          // Blueprint: verifiedAt bertipe string → ISO-8601.
          verifiedAt: new Date().toISOString(),
          updatedAt: serverTimestamp(),
          ...(decision === "REJECTED" ? { rejectionReason: reason.trim().slice(0, 300) } : {}),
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
      const tag = (e.target as HTMLElement).tagName;
      if (tag === "TEXTAREA" || tag === "INPUT") return;
      if (e.key.toLowerCase() === "a") void submit("APPROVED");
      if (e.key.toLowerCase() === "r") {
        e.preventDefault();
        reasonRef.current?.focus();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [submit]);

  const checklistPct = current
    ? current.checklistTotal > 0
      ? (current.checklistDone / current.checklistTotal) * 100
      : 0
    : 0;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1>Audit Foto & Verifikasi</h1>
          <p className="text-sm text-muted">Target SLA audit ≤ 2 jam sejak dikirim petugas.</p>
        </div>
        <div className="flex items-center gap-2 text-xs text-muted">
          <span className="chip-warning">
            <Icon name="schedule" size={14} />
            {queue.length} menunggu audit
          </span>
          <span className="hidden sm:inline">
            <kbd className="rounded border border-outline bg-surface px-1.5">A</kbd> setujui ·{" "}
            <kbd className="rounded border border-outline bg-surface px-1.5">R</kbd> tolak
          </span>
        </div>
      </div>

      {error && (
        <div className="flex gap-2 rounded-md bg-warning-container p-3 text-sm text-warning-text">
          <Icon name="info" size={18} />
          Gagal memuat antrian: {error}
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[20rem_1fr]">
        {/* Antrian */}
        <ul className="max-h-64 space-y-2 overflow-auto lg:max-h-[70vh]">
          {loading && <li className="card text-sm text-muted">Memuat...</li>}
          {!loading && queue.length === 0 && (
            <li className="card text-center text-sm text-muted">Antrian kosong. Semua sudah diaudit.</li>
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
                  <div className="min-w-0 font-semibold">{l.locationName}</div>
                  <VerificationChip status={l.verificationStatus} />
                </div>
                <div className="mt-1 text-xs text-muted">
                  {l.userName} · {l.dateLabel} {l.timeLabel}
                </div>
              </button>
            </li>
          ))}
        </ul>

        {/* Detail / split view */}
        {current ? (
          <div className="card card-pad-lg grid gap-5 xl:grid-cols-[1fr_20rem]">
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                {current.proofMode === "BEFORE_AFTER" && <Photo label="Sebelum" path={current.beforePhotoRef} />}
                <Photo label="Sesudah" path={current.afterPhotoRef} />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div className="metric">
                  <span className="text-base font-semibold tabular-nums">
                    {current.checklistDone}/{current.checklistTotal}
                  </span>
                  <span className="text-[11px] text-muted">Checklist</span>
                </div>
                <div className="metric">
                  <DivisionChip division={current.division} />
                  <span className="mt-0.5 text-[11px] text-muted">Divisi</span>
                </div>
                <div className="metric">
                  <span className="text-base font-semibold">{current.proofMode === "BEFORE_AFTER" ? "2 foto" : "1 foto"}</span>
                  <span className="text-[11px] text-muted">Bukti</span>
                </div>
              </div>
              <FlatProgressBar value={checklistPct} />

              <dl className="grid grid-cols-[7rem_1fr] gap-x-3 gap-y-2 text-sm">
                <dt className="text-muted">Petugas</dt>
                <dd className="font-medium">
                  {current.userName} ({current.nip})
                </dd>
                <dt className="text-muted">Lokasi</dt>
                <dd>{current.locationName}</dd>
                <dt className="text-muted">GPS</dt>
                <dd>{current.gpsLabel ?? "-"}</dd>
                <dt className="text-muted">Ringkasan</dt>
                <dd>{current.summary || "-"}</dd>
              </dl>
            </div>

            <div className="space-y-3 xl:border-l xl:border-outline xl:pl-5">
              <h2>Keputusan audit</h2>
              <button disabled={saving} onClick={() => submit("APPROVED")} className="btn-success">
                <Icon name="check" /> Setujui (A)
              </button>
              <div>
                <label htmlFor="reason" className="label">
                  Alasan penolakan (wajib untuk tolak)
                </label>
                <textarea
                  id="reason"
                  ref={reasonRef}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  maxLength={300}
                  rows={4}
                  className="input min-h-[96px] py-2"
                />
                <div className="mt-1 text-right text-[11px] text-muted tabular-nums">{reason.length}/300</div>
              </div>
              <button disabled={saving} onClick={() => submit("REJECTED")} className="btn-danger">
                <Icon name="error" /> Perlu perbaikan (R lalu klik)
              </button>
              {actionError && (
                <div role="alert" className="flex gap-2 rounded bg-danger-container p-3 text-xs text-danger-text">
                  <Icon name="error" size={16} />
                  {actionError}
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="card grid place-items-center py-16 text-sm text-muted">Pilih item dari antrian.</div>
        )}
      </div>
    </div>
  );
}
