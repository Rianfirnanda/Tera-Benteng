import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { collection, deleteField, doc, query, serverTimestamp, updateDoc, where } from "firebase/firestore";
import { db } from "../lib/firebase";
import { useAuth } from "../lib/AuthContext";
import { useCollection } from "../lib/hooks/useCollection";
import { COLLECTIONS, type Division, type ExecutionLogDoc, type VerificationStatus } from "../lib/types";
import { errorText } from "../lib/errors";
import { clock, daysAgoKey, formatDateKey, millis } from "../utils/date";
import Icon from "../components/Icon";
import { DivisionFilter, Empty, FieldError, Notice, PageHeader, Photo, SkeletonRows, Tabs, VerificationChip } from "../components/ui";

// Paling tinggi setinggi layar, supaya foto dan tombol terlihat bersamaan.
const PHOTO_H = "max-h-[52vh] @5xl:max-h-[calc(100dvh-270px)]";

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
  const [reasonError, setReasonError] = useState<string | null>(null);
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

  // Buka tab yang sesuai setiap kali parameter ?id= berubah ke laporan tertentu.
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
    setAsking(false);
    setReason("");
    setReasonError(null);
    setError(null);
  }, [current?.id]);

  async function decide(decision: "APPROVED" | "REJECTED") {
    if (!current || !firebaseUser || saving) return;
    if (decision === "REJECTED" && reason.trim().length < 3) {
      setReasonError("Tulis dulu apa yang perlu diperbaiki (minimal 3 karakter)");
      requestAnimationFrame(() => document.getElementById("reason")?.focus());
      return;
    }
    setSaving(true);
    setError(null);
    setReasonError(null);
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
      <div className={wanted ? "hidden @2xl:block" : ""}><PageHeader title="Laporan tugas" /></div>
      <div className={`flex-wrap items-center gap-x-8 gap-y-3 ${wanted ? "hidden @2xl:flex" : "flex"}`}>
        <Tabs
          value={status}
          onChange={(s) => { setStatus(s); setParams({}, { replace: true }); }}
          options={[
            { value: "PENDING", label: `Perlu dicek (${count("PENDING")})` },
            { value: "REJECTED", label: "Diminta ulang" },
            { value: "APPROVED", label: "Diterima" },
          ]}
        />
        <div className="flex w-full gap-3 sm:gap-6 @4xl:w-auto"><DivisionFilter value={division} onChange={setDivision} />
        <input
          type="search" aria-label="Cari lokasi atau petugas" placeholder="Cari lokasi atau petugas"
          value={search} onChange={(e) => setSearch(e.target.value)} className="input min-w-0 flex-1 sm:max-w-64"
        /></div>
      </div>
      {(pending.error || recent.error) && <Notice tone="warning">Laporan gagal dimuat. Muat ulang halaman.</Notice>}

      <div className="grid items-start gap-4 @2xl:grid-cols-[240px_minmax(0,1fr)] @4xl:grid-cols-[300px_minmax(0,1fr)]">
        <section className={`panel overflow-y-auto @2xl:block @2xl:max-h-[calc(100dvh-220px)] ${wanted ? "hidden" : ""}`}>
          <h2 className="bps-only bg-primary px-4 py-2.5 !text-sm !font-semibold text-white">Daftar laporan ({list.length})</h2>
          {loading ? <SkeletonRows rows={5} /> : list.length === 0 ? (
            <Empty>{status === "PENDING" ? "Semua laporan sudah dicek" : "Belum ada laporan"}</Empty>
          ) : (
            <ul className="divide-y divide-outline-variant">
              {list.map((r) => (
                <li key={r.id}>
                  <button
                    type="button"
                    aria-current={r.id === current?.id}
                    onClick={() => {
                      setParams({ id: r.id }, { replace: true });
                      const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
                      requestAnimationFrame(() =>
                        detailRef.current?.scrollIntoView({ block: "nearest", behavior: reduced ? "auto" : "smooth" }),
                      );
                    }}
                    className={`row w-full cursor-pointer text-left transition-colors duration-150 focus-visible:-outline-offset-2 ${r.id === current?.id ? "@2xl:bg-primary-container" : "hover:bg-surface-2"}`}
                  >
                    <div className="truncate font-semibold">{r.locationName}</div>
                    <div className="truncate text-sm text-muted tabular-nums">{r.userName}, {formatDateKey(r.dateKey)} {clock(r.timeLabel)}</div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {current && (list.length > 0 || wanted) && (
          <section ref={detailRef} className={`box items-start gap-5 @2xl:grid @5xl:grid-cols-[minmax(0,max-content)_300px] @5xl:gap-x-8 ${wanted ? "grid" : "hidden"} @5xl:grid-rows-[auto_auto_1fr]`}>
            <button type="button" onClick={() => setParams({}, { replace: true })} className="-ml-2 flex min-h-[48px] cursor-pointer items-center gap-1 justify-self-start px-2 font-semibold text-primary @2xl:hidden"><Icon name="chevronLeft" size={18} />Semua laporan</button>
            <div className="flex flex-wrap items-start justify-between gap-3 @5xl:order-2 @5xl:col-start-2 @5xl:flex-col">
              <div>
                <h2 className="text-xl leading-7">{current.locationName}</h2>
                <p className="text-sm text-muted tabular-nums">{current.userName}, {formatDateKey(current.dateKey)} pukul {clock(current.timeLabel)}</p>
              </div>
              <VerificationChip status={current.verificationStatus} />
            </div>

            <div className={`@5xl:order-1 @5xl:row-span-3 @5xl:row-start-1 ${current.beforePhotoRef ? "grid grid-cols-2 gap-3" : ""}`}>
              {current.beforePhotoRef && (
                <figure>
                  <Photo path={current.beforePhotoRef} alt="Sebelum" hug className={PHOTO_H} />
                  <figcaption className="mt-1 text-center text-sm text-muted">Sebelum</figcaption>
                </figure>
              )}
              <figure>
                <Photo path={current.afterPhotoRef} alt="Sesudah" hug className={PHOTO_H} />
                {current.beforePhotoRef && <figcaption className="mt-1 text-center text-sm text-muted">Sesudah</figcaption>}
              </figure>
            </div>

            <dl className="grid grid-cols-[auto_1fr] gap-x-5 gap-y-2 @5xl:order-3 @5xl:col-start-2 @5xl:grid-cols-1 @5xl:gap-y-0 @5xl:[&>dd]:mb-3">
              <dt className="text-muted">Checklist</dt><dd className="tabular-nums">{current.checklistDone} dari {current.checklistTotal} dikerjakan</dd>
              <dt className="text-muted">Catatan</dt><dd className="break-words">{current.summary || "–"}</dd>
              {current.rejectionReason && (<><dt className="text-muted">Diminta ulang karena</dt><dd className="text-danger-text">{current.rejectionReason}</dd></>)}
            </dl>

            <div className="sticky -bottom-4 space-y-3 border-t border-outline-variant bg-surface py-3 md:-bottom-6 @5xl:static @5xl:order-4 @5xl:col-start-2 @5xl:border-t-0 @5xl:py-0">
            {error && <Notice tone="danger">{error}</Notice>}
            {current.verificationStatus === "PENDING" && !asking && (
              <div className="grid grid-cols-2 gap-3 @5xl:grid-cols-1">
                <button type="button" disabled={saving} onClick={() => setAsking(true)} className="btn-secondary @5xl:order-2">Minta ulang</button>
                <button type="button" disabled={saving} onClick={() => decide("APPROVED")} className="btn-success">{saving ? "Menyimpan..." : "Terima"}</button>
              </div>
            )}
            {current.verificationStatus === "PENDING" && asking && (
              <div className="space-y-3">
                <label className="label" htmlFor="reason">Apa yang perlu diperbaiki?</label>
                <div className="flex flex-wrap gap-2">
                  {REASONS.map((r) => (
                    <button
                      key={r}
                      type="button"
                      aria-pressed={reason === r}
                      onClick={() => { setReason(r); setReasonError(null); }}
                      className={`btn-secondary btn-sm ${reason === r ? "!border-primary !bg-primary-container !text-primary" : ""}`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
                <div>
                  <textarea
                    id="reason"
                    autoFocus
                    rows={2}
                    maxLength={300}
                    value={reason}
                    aria-invalid={Boolean(reasonError)}
                    aria-describedby={reasonError ? "reason-err" : undefined}
                    onChange={(e) => { setReason(e.target.value); if (reasonError) setReasonError(null); }}
                    className="input py-2"
                  />
                  <FieldError id="reason-err">{reasonError}</FieldError>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <button type="button" onClick={() => setAsking(false)} className="btn-secondary">Batal</button>
                  <button type="button" disabled={saving} onClick={() => decide("REJECTED")} className="btn-danger">{saving ? "Mengirim..." : "Kirim ke petugas"}</button>
                </div>
              </div>
            )}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
