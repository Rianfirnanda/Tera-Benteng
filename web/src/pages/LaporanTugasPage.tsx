import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { collection, deleteField, doc, query, serverTimestamp, updateDoc, where } from "firebase/firestore";
import { db } from "../lib/firebase";
import { useAuth } from "../lib/AuthContext";
import { useDemoMode } from "../lib/demoMode";
import { getDemoData } from "../data/dummyData";
import { useCollection } from "../lib/hooks/useCollection";
import { useStorageUrl } from "../lib/hooks/useStorageUrl";
import {
  COLLECTIONS,
  type CheckpointDoc,
  type Division,
  type ExecutionLogDoc,
  type UserProfileDoc,
  type VerificationStatus,
  type WithId,
} from "../lib/types";
import { errorText } from "../lib/errors";
import { clock, daysAgoKey, formatDateKey, millis, toDateKey, formatDateTime } from "../utils/date";
import Icon from "../components/Icon";
import { Empty, FieldError, Notice, Photo, SkeletonRows, divisionLabel } from "../components/ui";

const REASONS = ["Foto buram atau gelap", "Area belum bersih", "Foto tidak sesuai lokasi"];
const QUEUE_PAGE_SIZE = 6;

const pct = (n: number, total: number) => (total > 0 ? Math.round((n / total) * 1000) / 10 : 0);
const fmtPct = (n: number) => `${n.toLocaleString("id-ID", { maximumFractionDigits: 1 })}%`;

function formatVerifiedClock(iso?: string): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  const t = d.toLocaleTimeString("en-GB", { timeZone: "Asia/Jakarta", hour: "2-digit", minute: "2-digit", hour12: false });
  return `${t} WIB`;
}

function CircularRing({ value }: { value: number }) {
  const size = 54;
  const stroke = 6;
  const r = (size - stroke) / 2;
  return (
    <span className="relative inline-grid shrink-0 place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#C7E8D8" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="#2E9B72"
          strokeWidth={stroke}
          strokeLinecap="round"
          pathLength={100}
          strokeDasharray={`${Math.min(value, 100)} 100`}
        />
      </svg>
      <span className="absolute text-[13px] font-bold tabular-nums text-success-text">{fmtPct(value)}</span>
    </span>
  );
}

function QueueThumb({ path }: { path?: string }) {
  const { url } = useStorageUrl(path);
  if (url) {
    return <img src={url} alt="" className="h-11 w-14 shrink-0 rounded border border-outline-variant object-cover" loading="lazy" />;
  }
  return (
    <span className="grid h-11 w-14 shrink-0 place-items-center rounded border border-dashed border-outline bg-surface-2 text-muted">
      <Icon name="photo" size={18} />
    </span>
  );
}

const SimBadge = () => (
  <span className="inline-flex items-center rounded border border-outline bg-surface-2 px-1.5 py-px text-[13px] font-semibold uppercase leading-4 tracking-wide text-muted">
    Data Simulasi
  </span>
);

function StatusBadge({ status }: { status: VerificationStatus }) {
  if (status === "APPROVED") {
    return <span className="inline-flex items-center rounded-full bg-success px-2.5 py-0.5 text-[13px] font-semibold text-white">Disetujui</span>;
  }
  if (status === "REJECTED") {
    return <span className="inline-flex items-center rounded-full bg-danger px-2.5 py-0.5 text-[13px] font-semibold text-white">Ditolak</span>;
  }
  return <span className="inline-flex items-center rounded-full bg-warning px-2.5 py-0.5 text-[13px] font-semibold text-shell">Menunggu</span>;
}

export default function LaporanTugasPage() {
  const { firebaseUser, profile } = useAuth();
  const [demoMode] = useDemoMode();
  const demo = useMemo(() => (demoMode ? getDemoData() : null), [demoMode]);
  const [params, setParams] = useSearchParams();
  const since = daysAgoKey(30);

  // Real-time Firestore collections
  const pending = useCollection<ExecutionLogDoc>(
    () => query(collection(db, COLLECTIONS.executionLogs), where("verificationStatus", "==", "PENDING")),
    [],
  );
  const recent = useCollection<ExecutionLogDoc>(
    () => query(collection(db, COLLECTIONS.executionLogs), where("dateKey", ">=", since)),
    [since],
  );
  const checkpoints = useCollection<CheckpointDoc>(() => collection(db, COLLECTIONS.checkpoints), []);
  const users = useCollection<UserProfileDoc>(() => collection(db, COLLECTIONS.users), []);

  const [dateFilter, setDateFilter] = useState("");
  const [division, setDivision] = useState<"ALL" | Division>("ALL");
  const [status, setStatus] = useState<VerificationStatus>("PENDING");
  const [queuePage, setQueuePage] = useState(1);
  const [showAllHistory, setShowAllHistory] = useState(false);

  // Form Tindak Lanjut Validasi
  const [presetReason, setPresetReason] = useState("");
  const [reason, setReason] = useState("");
  const [reasonError, setReasonError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const detailRef = useRef<HTMLElement | null>(null);

  const all = useMemo(() => {
    if (demo) return demo.executions;
    const map = new Map([...recent.data, ...pending.data].map((r) => [r.id, r]));
    return [...map.values()].sort((a, b) => millis(b.createdAt) - millis(a.createdAt));
  }, [recent.data, pending.data, demo]);

  const cpMap = useMemo(() => {
    const m = new Map<string, WithId<CheckpointDoc>>();
    for (const c of demo ? demo.checkpoints : checkpoints.data) m.set(c.id, c);
    return m;
  }, [checkpoints.data, demo]);

  const userMap = useMemo(() => {
    const m = new Map<string, WithId<UserProfileDoc>>();
    for (const u of demo ? demo.users : users.data) m.set(u.id, u);
    return m;
  }, [users.data, demo]);

  // Filter dasar (periode + unit) untuk ringkasan & daftar
  const scoped = useMemo(() => {
    return all.filter((r) => {
      if (dateFilter && r.dateKey !== dateFilter) return false;
      if (division !== "ALL" && r.division !== division) return false;
      return true;
    });
  }, [all, dateFilter, division]);

  const queueList = useMemo(
    () => scoped.filter((r) => r.verificationStatus === status),
    [scoped, status],
  );

  const historyList = useMemo(
    () => scoped.filter((r) => r.verificationStatus === "APPROVED" || r.verificationStatus === "REJECTED"),
    [scoped],
  );

  const wanted = params.get("id");
  const current = all.find((r) => r.id === wanted) ?? queueList[0] ?? null;

  // Sinkronkan status dropdown bila datang dari link ?id=
  const lastSyncedId = useRef<string | null>(null);
  useEffect(() => {
    if (!wanted) {
      lastSyncedId.current = null;
      return;
    }
    if (lastSyncedId.current === wanted) return;
    const target = all.find((r) => r.id === wanted);
    if (target) {
      setStatus(target.verificationStatus);
      lastSyncedId.current = wanted;
    }
  }, [wanted, all]);

  useEffect(() => {
    setQueuePage(1);
  }, [dateFilter, division, status]);

  useEffect(() => {
    setPresetReason("");
    setReason("");
    setReasonError(null);
    setError(null);
  }, [current?.id]);

  async function decide(decision: "APPROVED" | "REJECTED") {
    if (!current || !firebaseUser || saving) return;
    if (demoMode) {
      setError("Mode Demo aktif — perubahan validasi tidak ditulis ke Firestore. Matikan Mode Demo untuk memvalidasi data live.");
      return;
    }
    const note = reason.trim();
    if (decision === "REJECTED" && note.length < 3) {
      setReasonError("Tulis alasan penolakan / hal yang perlu diperbaiki (minimal 3 karakter).");
      requestAnimationFrame(() => document.getElementById("supervisor-note")?.focus());
      return;
    }
    setSaving(true);
    setError(null);
    setReasonError(null);
    try {
      await updateDoc(doc(db, COLLECTIONS.executionLogs, current.id), {
        verificationStatus: decision,
        verifiedBy: firebaseUser.uid,
        ...(profile?.nama ? { verifiedByName: profile.nama.slice(0, 100) } : {}),
        verifiedAt: new Date().toISOString(),
        updatedAt: serverTimestamp(),
        rejectionReason: decision === "REJECTED" ? note.slice(0, 300) : deleteField(),
      });
      const idx = queueList.findIndex((r) => r.id === current.id);
      const next = queueList[idx + 1] ?? queueList[idx - 1];
      setParams(next ? { id: next.id } : {}, { replace: true });
    } catch (e) {
      setError(errorText(e));
    } finally {
      setSaving(false);
    }
  }

  const loading = demo ? false : pending.loading || recent.loading;
  const totalSent = scoped.length;
  const approvedCount = scoped.filter((r) => r.verificationStatus === "APPROVED").length;
  const pendingCount = scoped.filter((r) => r.verificationStatus === "PENDING").length;

  const qTotalPages = Math.max(1, Math.ceil(queueList.length / QUEUE_PAGE_SIZE));
  const qSafePage = Math.min(queuePage, qTotalPages);
  const qPaged = queueList.slice((qSafePage - 1) * QUEUE_PAGE_SIZE, qSafePage * QUEUE_PAGE_SIZE);

  const visibleHistory = showAllHistory ? historyList : historyList.slice(0, 6);
  const currentCp = current ? cpMap.get(current.checkpointId) : undefined;
  const checklistItems = currentCp?.checklistItems ?? [];

  const queueHeading =
    status === "PENDING"
      ? `Daftar Tugas Menunggu Validasi (${queueList.length})`
      : status === "APPROVED"
        ? `Daftar Tugas Disetujui (${queueList.length})`
        : `Daftar Tugas Ditolak (${queueList.length})`;

  return (
    <div className="space-y-4 @2xl:space-y-5">
      {/* Bar Judul */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-shell text-white shadow-sm">
            <Icon name="clipboard" size={24} />
          </span>
          <div className="min-w-0">
            <h1>Audit &amp; Validasi</h1>
          </div>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2">
          <label className="flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg border border-outline bg-surface px-3 hover:bg-surface-2">
            <Icon name="calendar" size={18} className="text-primary" />
            <span className="leading-tight">
              <span className="block text-[13px] text-muted">Periode</span>
              <input
                type="date"
                aria-label="Filter periode tanggal"
                value={dateFilter}
                max={toDateKey()}
                onChange={(e) => setDateFilter(e.target.value)}
                className="bg-transparent text-[13.5px] font-semibold tabular-nums text-ink focus:outline-none"
              />
            </span>
            {dateFilter && (
              <button
                type="button"
                aria-label="Hapus filter tanggal"
                onClick={(e) => {
                  e.preventDefault();
                  setDateFilter("");
                }}
                className="ml-1 text-muted hover:text-ink"
              >
                <Icon name="close" size={15} />
              </button>
            )}
          </label>

          <label className="flex min-h-[44px] items-center rounded-lg border border-outline bg-surface px-3">
            <span className="leading-tight">
              <span className="block text-[13px] text-muted">Unit / Layanan</span>
              <select
                aria-label="Filter unit atau layanan"
                value={division}
                onChange={(e) => setDivision(e.target.value as "ALL" | Division)}
                className="bg-transparent text-[13.5px] font-semibold text-ink focus:outline-none"
              >
                <option value="ALL">Semua Unit</option>
                <option value="CLEANING">Cleaning Service</option>
                <option value="SECURITY">Security</option>
              </select>
            </span>
          </label>

          <label className="flex min-h-[44px] items-center rounded-lg border border-outline bg-surface px-3">
            <span className="leading-tight">
              <span className="block text-[13px] text-muted">Status</span>
              <select
                aria-label="Filter status audit"
                value={status}
                onChange={(e) => {
                  setStatus(e.target.value as VerificationStatus);
                  setParams({}, { replace: true });
                }}
                className="bg-transparent text-[13.5px] font-semibold text-ink focus:outline-none"
              >
                <option value="PENDING">Menunggu Validasi</option>
                <option value="APPROVED">Disetujui</option>
                <option value="REJECTED">Ditolak</option>
              </select>
            </span>
          </label>
        </div>
      </div>

      {(pending.error || recent.error) && (
        <Notice tone="warning">Sebagian laporan gagal dimuat. Muat ulang halaman.</Notice>
      )}

      {/* 3 Kartu Ringkasan */}
      <div className="grid grid-cols-1 gap-3 @xl:grid-cols-3 @5xl:gap-4">
        <div className="flex items-center justify-between gap-3 rounded-xl border border-[#C9DCF2] bg-gradient-to-br from-[#F3F8FE] to-[#E2EEFC] p-4 shadow-sm">
          <div className="flex items-center gap-3.5">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-[#1D63B8] text-white shadow-sm">
              <Icon name="clipboard" size={24} />
            </span>
            <div>
              <div className="text-[13.5px] font-semibold text-ink/80">Tugas Dikirim</div>
              <div className="mt-0.5 font-head text-[24px] font-bold leading-7 tabular-nums text-shell">{totalSent} tugas</div>
            </div>
          </div>
          <span className="text-xs font-medium text-muted">{dateFilter ? formatDateKey(dateFilter, { weekday: undefined }) : "30 hari terakhir"}</span>
        </div>

        <div className="flex items-center justify-between gap-3 rounded-xl border border-[#C3E8D8] bg-gradient-to-br from-[#F2FBF7] to-[#E1F5EC] p-4 shadow-sm">
          <div className="flex items-center gap-3.5">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-success text-white shadow-sm">
              <Icon name="tick" size={24} />
            </span>
            <div>
              <div className="text-[13.5px] font-semibold text-ink/80">Disetujui</div>
              <div className="mt-0.5 font-head text-[24px] font-bold leading-7 tabular-nums text-shell">{approvedCount} tugas</div>
              <div className="text-[13px] font-semibold tabular-nums text-success-text">({fmtPct(pct(approvedCount, totalSent))})</div>
            </div>
          </div>
          <CircularRing value={pct(approvedCount, totalSent)} />
        </div>

        <div className="flex items-center justify-between gap-3 rounded-xl border border-[#F5DDA7] bg-gradient-to-br from-[#FFFDF5] to-[#FEF3D8] p-4 shadow-sm">
          <div className="flex items-center gap-3.5">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-warning text-white shadow-sm">
              <Icon name="schedule" size={24} />
            </span>
            <div>
              <div className="text-[13.5px] font-semibold text-ink/80">Menunggu Validasi</div>
              <div className="mt-0.5 font-head text-[24px] font-bold leading-7 tabular-nums text-shell">{pendingCount} tugas</div>
              <div className="text-[13px] font-semibold tabular-nums text-warning-text">({fmtPct(pct(pendingCount, totalSent))})</div>
            </div>
          </div>
          <Icon name="search" size={34} className="shrink-0 text-[#D98218]/45" />
        </div>
      </div>

      {/* Area Tengah: Kiri Antrian | Kanan Detail Audit Pekerjaan */}
      <div className="grid items-start gap-4 @5xl:grid-cols-[330px_minmax(0,1fr)]">
        {/* Kiri: Daftar Antrian */}
        <section className="panel overflow-hidden rounded-lg">
          <div className="flex items-center gap-2 bg-shell px-4 py-2.5 text-white">
            <Icon name="clipboard" size={17} />
            <h2 className="truncate !text-[14.5px] !text-white">{queueHeading}</h2>
          </div>

          {loading ? (
            <SkeletonRows rows={5} />
          ) : qPaged.length === 0 ? (
            <Empty>{status === "PENDING" ? "Semua laporan sudah divalidasi." : "Belum ada laporan pada status ini."}</Empty>
          ) : (
            <ul className="divide-y divide-outline-variant">
              {qPaged.map((r) => {
                const isSel = r.id === current?.id;
                return (
                  <li key={r.id}>
                    <button
                      type="button"
                      aria-current={isSel}
                      onClick={() => {
                        setParams({ id: r.id }, { replace: true });
                        requestAnimationFrame(() => detailRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" }));
                      }}
                      className={`flex w-full cursor-pointer items-center gap-2.5 px-3 py-2.5 text-left transition-colors ${
                        isSel ? "bg-[#E2F5EE] ring-1 ring-inset ring-success/40" : "hover:bg-surface-2"
                      }`}
                    >
                      <QueueThumb path={r.afterPhotoRef ?? r.beforePhotoRef} />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[13.5px] font-semibold text-shell">{r.locationName}</div>
                        <div className="truncate text-[13px] tabular-nums text-muted">
                          {r.nip || r.userName} &bull; {formatDateKey(r.dateKey, { weekday: undefined })}, {clock(r.timeLabel)}
                        </div>
                      </div>
                      <StatusBadge status={r.verificationStatus} />
                      <Icon name="chevronRight" size={16} className="shrink-0 text-muted" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          {/* Pagination antrian */}
          {queueList.length > QUEUE_PAGE_SIZE && (
            <div className="flex items-center justify-center gap-1 border-t border-outline-variant bg-surface-2/60 px-3 py-2 text-[13px]">
              <button
                type="button"
                disabled={qSafePage <= 1}
                onClick={() => setQueuePage((p) => Math.max(1, p - 1))}
                aria-label="Halaman antrian sebelumnya"
                className="grid h-7 w-7 cursor-pointer place-items-center rounded border border-outline bg-surface font-semibold disabled:opacity-45"
              >
                ‹
              </button>
              {Array.from({ length: qTotalPages }, (_, i) => i + 1).slice(0, 5).map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setQueuePage(n)}
                  className={`grid h-7 min-w-[28px] cursor-pointer place-items-center rounded border px-1.5 font-semibold tabular-nums ${
                    n === qSafePage ? "border-shell bg-shell text-white" : "border-outline bg-surface text-ink"
                  }`}
                >
                  {n}
                </button>
              ))}
              <button
                type="button"
                disabled={qSafePage >= qTotalPages}
                onClick={() => setQueuePage((p) => Math.min(qTotalPages, p + 1))}
                aria-label="Halaman antrian berikutnya"
                className="grid h-7 w-7 cursor-pointer place-items-center rounded border border-outline bg-surface font-semibold disabled:opacity-45"
              >
                ›
              </button>
            </div>
          )}
        </section>

        {/* Kanan: Detail Audit Pekerjaan */}
        <section ref={detailRef} className="panel overflow-hidden rounded-lg">
          <div className="flex flex-wrap items-center justify-between gap-2 bg-shell px-4 py-2.5 text-white">
            <h2 className="flex items-center gap-2 !text-[15px] !text-white">
              <Icon name="sparkle" size={18} />
              Detail Audit Pekerjaan
            </h2>
            {current && (
              <div className="flex items-center gap-2">
                <span className="rounded bg-white/15 px-2.5 py-0.5 text-[13px] font-semibold tabular-nums">
                  ID Tugas : {current.id.slice(0, 12).toUpperCase()}
                </span>
                {wanted && (
                  <button
                    type="button"
                    aria-label="Tutup detail"
                    onClick={() => setParams({}, { replace: true })}
                    className="grid h-7 w-7 cursor-pointer place-items-center rounded hover:bg-white/15"
                  >
                    <Icon name="close" size={16} />
                  </button>
                )}
              </div>
            )}
          </div>

          {!current ? (
            <Empty>Pilih salah satu laporan dari daftar di sebelah kiri untuk melakukan audit dan validasi.</Empty>
          ) : (
            <div className="space-y-4 p-4">
              {/* Baris 1 Detail: Foto Sebelum -> Sesudah | Informasi Tugas */}
              <div className="grid gap-4 @4xl:grid-cols-[minmax(0,1.45fr)_minmax(240px,1fr)]">
                {/* Foto Sebelum -> Sesudah */}
                <div className="grid grid-cols-2 gap-3">
                  {(["Sebelum", "Sesudah"] as const).map((cap) => {
                    const ref = cap === "Sebelum" ? current.beforePhotoRef : current.afterPhotoRef;
                    return (
                      <figure key={cap} className="relative overflow-hidden rounded-lg border border-outline-variant bg-surface-2">
                        <span
                          className={`absolute left-2 top-2 z-10 rounded px-2 py-0.5 text-[13px] font-semibold text-white shadow-sm ${
                            cap === "Sesudah" ? "bg-success" : "bg-shell"
                          }`}
                        >
                          {cap}
                        </span>
                        {ref ? (
                          <Photo path={ref} alt={`Foto ${cap.toLowerCase()} ${current.locationName}`} className="h-48" />
                        ) : (
                          <div className="grid h-48 place-items-center px-3 text-center text-xs text-muted">
                            <div className="space-y-1">
                              <Icon name="photo" size={28} className="mx-auto opacity-60" />
                              <p>{cap === "Sebelum" && current.proofMode === "AFTER_ONLY" ? "Tidak diwajibkan" : "Tidak ada foto"}</p>
                            </div>
                          </div>
                        )}
                        <figcaption className="border-t border-outline-variant bg-surface px-2.5 py-1 text-[13px] font-medium tabular-nums text-muted">
                          {formatDateKey(current.dateKey, { weekday: undefined, year: "numeric" })}, {clock(current.timeLabel)} WIB
                        </figcaption>
                      </figure>
                    );
                  })}
                </div>

                {/* Informasi Tugas */}
                <div className="overflow-hidden rounded-lg border border-outline-variant">
                  <div className="flex items-center gap-2 bg-[#1D63B8] px-3 py-1.5 text-[13px] font-semibold text-white">
                    <Icon name="info" size={15} />
                    Informasi Tugas
                  </div>
                  <dl className="space-y-2 bg-surface p-3 text-[13px]">
                    <div className="flex justify-between gap-2">
                      <dt className="text-muted">Tanggal</dt>
                      <dd className="text-right font-semibold">{formatDateKey(current.dateKey, { weekday: "long", year: "numeric" })}</dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-muted">Petugas</dt>
                      <dd className="text-right font-semibold">
                        {current.userName} {current.nip ? `(${current.nip})` : ""}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-muted">Unit</dt>
                      <dd className="text-right font-semibold">{divisionLabel(current.division)}</dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-muted">Lokasi (QR)</dt>
                      <dd className="text-right font-semibold tabular-nums">
                        {current.locationName} ({current.qrCode})
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-muted">Waktu Kirim</dt>
                      <dd className="text-right font-semibold tabular-nums">{clock(current.timeLabel)} WIB</dd>
                    </div>
                    {current.capturedAt && (
                      <div className="flex justify-between gap-2">
                        <dt className="text-muted">Dibuat tanpa internet</dt>
                        <dd className="text-right font-semibold tabular-nums">Sampai {formatDateTime(current.createdAt)}</dd>
                      </div>
                    )}
                    <div className="flex justify-between gap-2">
                      <dt className="text-muted">Lokasi GPS</dt>
                      <dd className="flex items-center gap-1 text-right font-semibold text-success-text">
                        <span>{current.gpsLabel || "Dalam Area"}</span>
                        <Icon name="check" size={14} />
                      </dd>
                    </div>
                  </dl>
                </div>
              </div>

              {/* Baris 2 Detail: Checklist Pekerjaan | Catatan Petugas & Tindak Lanjut Validasi */}
              <div className="grid gap-4 @4xl:grid-cols-2">
                {/* Checklist Pekerjaan */}
                <div className="overflow-hidden rounded-lg border border-outline-variant">
                  <div className="flex items-center justify-between bg-shell px-3 py-1.5 text-[13px] font-semibold text-white">
                    <span className="flex items-center gap-1.5">
                      <Icon name="check" size={15} className="text-success" />
                      Checklist Pekerjaan ({current.checklistDone}/{current.checklistTotal})
                    </span>
                  </div>
                  <div className="bg-surface p-3 text-[13px]">
                    {checklistItems.length > 0 ? (
                      <ul className="space-y-2">
                        {checklistItems.map((item, i) => (
                          <li key={item} className="flex items-start gap-2">
                            <span
                              className={`mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded text-white ${
                                i < current.checklistDone ? "bg-success" : "bg-outline"
                              }`}
                            >
                              <Icon name="tick" size={12} />
                            </span>
                            <span className={i < current.checklistDone ? "text-ink" : "text-muted"}>{item}</span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-muted">
                        <strong className="text-ink tabular-nums">{current.checklistDone}</strong> dari{" "}
                        <strong className="text-ink tabular-nums">{current.checklistTotal}</strong> item checklist SOP telah ditandai selesai oleh petugas.
                      </p>
                    )}
                  </div>
                </div>

                {/* Catatan Petugas + Tindak Lanjut Validasi */}
                <div className="space-y-3">
                  <div className="overflow-hidden rounded-lg border border-outline-variant">
                    <div className="flex items-center gap-1.5 bg-shell px-3 py-1.5 text-[13px] font-semibold text-white">
                      <Icon name="note" size={15} />
                      Catatan Petugas
                    </div>
                    <p className="bg-surface p-3 text-[13px] italic text-ink">
                      {current.summary || "Pekerjaan telah dilaksanakan sesuai SOP."}
                    </p>
                  </div>

                  <div className="overflow-hidden rounded-lg border border-outline-variant">
                    <div className="flex items-center justify-between bg-shell px-3 py-1.5 text-[13px] font-semibold text-white">
                      <span className="flex items-center gap-1.5">
                        <Icon name="edit" size={15} />
                        Tindak Lanjut Validasi
                      </span>
                      <StatusBadge status={current.verificationStatus} />
                    </div>
                    <div className="space-y-3 bg-surface p-3">
                      {error && <Notice tone="danger">{error}</Notice>}

                      {current.verificationStatus === "PENDING" ? (
                        <>
                          <select
                            aria-label="Pilih template catatan supervisor"
                            value={presetReason}
                            onChange={(e) => {
                              setPresetReason(e.target.value);
                              if (e.target.value) {
                                setReason(e.target.value);
                                setReasonError(null);
                              }
                            }}
                            className="input !min-h-[38px] py-1 text-[13px]"
                          >
                            <option value="">Catatan Supervisor (Opsional untuk Setujui, Wajib untuk Tolak)</option>
                            {REASONS.map((r) => (
                              <option key={r} value={r}>{r}</option>
                            ))}
                          </select>
                          <div>
                            <textarea
                              id="supervisor-note"
                              rows={2}
                              maxLength={300}
                              placeholder="Tulis catatan verifikasi atau alasan perbaikan..."
                              value={reason}
                              aria-invalid={Boolean(reasonError)}
                              aria-describedby={reasonError ? "reason-err" : undefined}
                              onChange={(e) => {
                                setReason(e.target.value);
                                if (reasonError) setReasonError(null);
                              }}
                              className="input py-2 text-[13px]"
                            />
                            <FieldError id="reason-err">{reasonError}</FieldError>
                          </div>
                          <div className="grid grid-cols-2 gap-2.5">
                            <button
                              type="button"
                              disabled={saving}
                              onClick={() => void decide("APPROVED")}
                              className="inline-flex min-h-[42px] cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-success px-3 text-[13.5px] font-semibold text-white shadow-sm hover:bg-success-text disabled:opacity-55"
                            >
                              <Icon name="tick" size={17} />
                              {saving ? "Menyimpan..." : "Setujui Tugas"}
                            </button>
                            <button
                              type="button"
                              disabled={saving}
                              onClick={() => void decide("REJECTED")}
                              className="inline-flex min-h-[42px] cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-danger px-3 text-[13.5px] font-semibold text-white shadow-sm hover:bg-danger-text disabled:opacity-55"
                            >
                              <Icon name="close" size={17} />
                              {saving ? "Mengirim..." : "Tolak / Kembalikan"}
                            </button>
                          </div>
                        </>
                      ) : (
                        <div className="space-y-1.5 text-[13px]">
                          <p className="text-muted">
                            Divalidasi oleh{" "}
                            <strong className="text-ink">
                              {(current.verifiedBy && userMap.get(current.verifiedBy)?.nama) || "Supervisor"}
                            </strong>{" "}
                            pada <strong className="tabular-nums text-ink">{formatVerifiedClock(current.verifiedAt)}</strong>.
                          </p>
                          {current.rejectionReason && (
                            <Notice tone="danger">
                              <strong>Catatan penolakan:</strong> {current.rejectionReason}
                            </Notice>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Area Bawah: Riwayat Audit & Validasi (Terbaru) */}
      <section className="panel overflow-hidden rounded-lg">
        <div className="flex flex-wrap items-center justify-between gap-2 bg-shell px-4 py-2.5 text-white">
          <h2 className="flex items-center gap-2 !text-[15px] !text-white">
            <Icon name="note" size={17} />
            Riwayat Audit &amp; Validasi (Terbaru)
          </h2>
          {historyList.length > 6 && (
            <button
              type="button"
              onClick={() => setShowAllHistory((v) => !v)}
              className="cursor-pointer rounded bg-white/15 px-3 py-1 text-[13px] font-semibold text-white hover:bg-white/25"
            >
              {showAllHistory ? "Ringkas" : `Lihat Semua (${historyList.length}) →`}
            </button>
          )}
        </div>

        {loading ? (
          <SkeletonRows rows={4} />
        ) : visibleHistory.length === 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-6 text-sm text-muted">
            <span>Belum ada riwayat audit yang selesai pada periode ini.</span>
            <SimBadge />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="table-flat !text-[13px]">
              <caption className="sr-only">Riwayat audit dan validasi terbaru</caption>
              <thead>
                <tr className="bg-surface-2 [&>th]:!border-b [&>th]:!border-outline-variant [&>th]:!py-2.5 [&>th]:!font-semibold [&>th]:!text-shell">
                  <th scope="col" className="w-11 text-center">No</th>
                  <th scope="col">Tanggal</th>
                  <th scope="col">Tugas / Lokasi</th>
                  <th scope="col">Petugas</th>
                  <th scope="col">Unit / Layanan</th>
                  <th scope="col">Status</th>
                  <th scope="col">Validator</th>
                  <th scope="col">Waktu Validasi</th>
                  <th scope="col" className="w-14 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {visibleHistory.map((r, idx) => {
                  const validator = (r.verifiedBy && userMap.get(r.verifiedBy)?.nama) || "Supervisor";
                  return (
                    <tr key={r.id}>
                      <td className="text-center font-semibold tabular-nums">{idx + 1}</td>
                      <td className="whitespace-nowrap tabular-nums">{formatDateKey(r.dateKey, { weekday: undefined, year: "numeric" })}</td>
                      <th scope="row" className="!font-semibold">
                        {r.locationName} <span className="font-normal text-muted">({r.qrCode})</span>
                      </th>
                      <td className="whitespace-nowrap">{r.userName} {r.nip ? `(${r.nip})` : ""}</td>
                      <td className="whitespace-nowrap">{r.division === "SECURITY" ? "Security" : "Cleaning Service"}</td>
                      <td className="whitespace-nowrap"><StatusBadge status={r.verificationStatus} /></td>
                      <td className="whitespace-nowrap">{validator}</td>
                      <td className="whitespace-nowrap tabular-nums">{formatVerifiedClock(r.verifiedAt)}</td>
                      <td className="text-center">
                        <button
                          type="button"
                          aria-label={`Lihat detail audit ${r.locationName}`}
                          onClick={() => {
                            setStatus(r.verificationStatus);
                            setParams({ id: r.id }, { replace: true });
                            requestAnimationFrame(() => detailRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" }));
                          }}
                          className="inline-grid h-10 w-10 cursor-pointer place-items-center rounded-md text-[#1D63B8] hover:bg-[#E3EFFC]"
                        >
                          <Icon name="eye" size={17} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
