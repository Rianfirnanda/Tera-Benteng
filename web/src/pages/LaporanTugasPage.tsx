import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { collection, deleteField, doc, query, serverTimestamp, updateDoc, where } from "firebase/firestore";
import { db } from "../lib/firebase";
import { useAuth } from "../lib/AuthContext";
import { useCollection } from "../lib/hooks/useCollection";
import { COLLECTIONS, type Division, type ExecutionLogDoc, type VerificationStatus } from "../lib/types";
import { errorText } from "../lib/errors";
import { daysAgoKey, formatDateKey, millis } from "../utils/date";
import { DIVISION_TABS, Empty, Notice, PageHeader, Photo, Tabs, VerificationChip } from "../components/ui";

const REASONS = ["Foto buram atau gelap", "Area belum bersih", "Foto tidak sesuai lokasi"];

export default function LaporanTugasPage() {
  const { firebaseUser } = useAuth();
  const [params, setParams] = useSearchParams();
  const since = daysAgoKey(30);
  // Yang belum dicek diambil tanpa batas tanggal supaya tidak ada yang terlewat.
  const pending = useCollection<ExecutionLogDoc>(
    () => query(collection(db, COLLECTIONS.executionLogs), where("verificationStatus", "==", "PENDING")),
    [],
  );
  const recent = useCollection<ExecutionLogDoc>(
    () => query(collection(db, COLLECTIONS.executionLogs), where("dateKey", ">=", since)),
    [since],
  );

  const [status, setStatus] = useState<VerificationStatus>("PENDING");
  const [division, setDivision] = useState<"ALL" | Division>("ALL");
  const [search, setSearch] = useState("");
  const [asking, setAsking] = useState(false);
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const detailRef = useRef<HTMLElement | null>(null);

  const all = useMemo(() => {
    const map = new Map([...recent.data, ...pending.data].map((r) => [r.id, r]));
    return [...map.values()].sort((a, b) => millis(b.createdAt) - millis(a.createdAt));
  }, [recent.data, pending.data]);

  const list = all.filter(
    (r) =>
      r.verificationStatus === status &&
      (division === "ALL" || r.division === division) &&
      `${r.locationName} ${r.userName}`.toLowerCase().includes(search.trim().toLowerCase()),
  );
  const wanted = params.get("id");
  const current = all.find((r) => r.id === wanted) ?? list[0];

  // Buka tab yang sesuai saat datang dari tautan Beranda.
  const linked = useRef(wanted);
  useEffect(() => {
    const target = linked.current && all.find((r) => r.id === linked.current);
    if (target) {
      setStatus(target.verificationStatus);
      linked.current = null;
    }
  }, [all]);

  useEffect(() => {
    setAsking(false);
    setReason("");
    setError(null);
  }, [current?.id]);

  async function decide(decision: "APPROVED" | "REJECTED") {
    if (!current || !firebaseUser || saving) return;
    if (decision === "REJECTED" && reason.trim().length < 3) {
      setError("Tulis dulu apa yang perlu diperbaiki.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await updateDoc(doc(db, COLLECTIONS.executionLogs, current.id), {
        verificationStatus: decision,
        verifiedBy: firebaseUser.uid,
        verifiedAt: new Date().toISOString(),
        updatedAt: serverTimestamp(),
        rejectionReason: decision === "REJECTED" ? reason.trim().slice(0, 300) : deleteField(),
      });
      const next = list[list.findIndex((r) => r.id === current.id) + 1];
      setParams(next ? { id: next.id } : {}, { replace: true });
    } catch (e) {
      setError(errorText(e));
    } finally {
      setSaving(false);
    }
  }

  const count = (s: VerificationStatus) => all.filter((r) => r.verificationStatus === s).length;
  const loading = pending.loading || recent.loading;

  return (
    <div className="space-y-4">
      <PageHeader title="Laporan tugas" />
      <div className="flex flex-wrap items-center gap-3">
        <Tabs
          value={status}
          onChange={(s) => { setStatus(s); setParams({}, { replace: true }); }}
          options={[
            { value: "PENDING", label: `Perlu dicek (${count("PENDING")})` },
            { value: "REJECTED", label: "Diminta ulang" },
            { value: "APPROVED", label: "Diterima" },
          ]}
        />
        <Tabs value={division} onChange={setDivision} options={DIVISION_TABS} />
        <input
          type="search" aria-label="Cari lokasi atau petugas" placeholder="Cari lokasi atau petugas"
          value={search} onChange={(e) => setSearch(e.target.value)} className="input !w-full sm:!w-64"
        />
      </div>
      {(pending.error || recent.error) && <Notice tone="warning">Laporan gagal dimuat. Muat ulang halaman.</Notice>}

      <div className="grid items-start gap-4 lg:grid-cols-[340px_1fr]">
        <section className="card max-h-[38vh] overflow-y-auto !p-0 lg:max-h-[calc(100dvh-220px)]">
          {loading ? <Empty>Memuat...</Empty> : list.length === 0 ? (
            <Empty>{status === "PENDING" ? "Semua laporan sudah dicek." : "Belum ada laporan."}</Empty>
          ) : (
            <ul className="divide-y divide-outline-variant">
              {list.map((r) => (
                <li key={r.id}>
                  <button
                    type="button"
                    aria-current={r.id === current?.id}
                    onClick={() => { setParams({ id: r.id }, { replace: true }); requestAnimationFrame(() => detailRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" })); }}
                    className={`w-full px-4 py-3 text-left ${r.id === current?.id ? "bg-primary-container" : "hover:bg-canvas"}`}
                  >
                    <div className="truncate font-semibold">{r.locationName}</div>
                    <div className="truncate text-xs text-muted">{r.userName}, {formatDateKey(r.dateKey)} {r.timeLabel}</div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {current && (list.length > 0 || wanted) && (
          <section ref={detailRef} className="card card-pad-lg space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-xl">{current.locationName}</h2>
                <p className="text-sm text-muted">{current.userName}, {formatDateKey(current.dateKey)} pukul {current.timeLabel}</p>
              </div>
              <VerificationChip status={current.verificationStatus} />
            </div>

            <div className={current.beforePhotoRef ? "grid gap-3 sm:grid-cols-2" : ""}>
              {current.beforePhotoRef && (
                <figure>
                  <Photo path={current.beforePhotoRef} alt="Sebelum" className="h-80" />
                  <figcaption className="mt-1 text-center text-sm text-muted">Sebelum</figcaption>
                </figure>
              )}
              <figure>
                <Photo path={current.afterPhotoRef} alt="Sesudah" className={current.beforePhotoRef ? "h-80" : "h-[420px]"} />
                {current.beforePhotoRef && <figcaption className="mt-1 text-center text-sm text-muted">Sesudah</figcaption>}
              </figure>
            </div>

            <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-[auto_1fr]">
              <dt className="text-muted">Checklist</dt><dd>{current.checklistDone} dari {current.checklistTotal} dikerjakan</dd>
              <dt className="text-muted">Catatan</dt><dd className="break-words">{current.summary || "–"}</dd>
              {current.rejectionReason && (<><dt className="text-muted">Diminta ulang karena</dt><dd className="text-danger-text">{current.rejectionReason}</dd></>)}
            </dl>

            {error && <Notice tone="danger">{error}</Notice>}
            {current.verificationStatus === "PENDING" && !asking && (
              <div className="grid gap-3 sm:grid-cols-2">
                <button type="button" disabled={saving} onClick={() => setAsking(true)} className="btn-secondary">Minta ulang</button>
                <button type="button" disabled={saving} onClick={() => decide("APPROVED")} className="btn-success">{saving ? "Menyimpan..." : "Terima"}</button>
              </div>
            )}
            {current.verificationStatus === "PENDING" && asking && (
              <div className="space-y-3">
                <label className="label" htmlFor="reason">Apa yang perlu diperbaiki?</label>
                <div className="flex flex-wrap gap-2">
                  {REASONS.map((r) => (
                    <button key={r} type="button" onClick={() => setReason(r)} className="btn-secondary btn-sm">{r}</button>
                  ))}
                </div>
                <textarea id="reason" autoFocus rows={2} maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} className="input py-2" />
                <div className="grid gap-3 sm:grid-cols-2">
                  <button type="button" onClick={() => setAsking(false)} className="btn-secondary">Batal</button>
                  <button type="button" disabled={saving} onClick={() => decide("REJECTED")} className="btn-danger">{saving ? "Mengirim..." : "Kirim ke petugas"}</button>
                </div>
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
