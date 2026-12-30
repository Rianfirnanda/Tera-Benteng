import { useCallback, useState, type FormEvent } from "react";
import { collection, doc, query, serverTimestamp, setDoc, where } from "firebase/firestore";
import { useAuth } from "../lib/AuthContext";
import { useDemoMode } from "../lib/demoMode";
import { errorText } from "../lib/errors";
import { db } from "../lib/firebase";
import { useBranding } from "../lib/hooks/useBranding";
import { useCollection } from "../lib/hooks/useCollection";
import { notify } from "../lib/toast";
import { COLLECTIONS, type KpiSet, type PortalMonth, type SignOffDoc } from "../lib/types";
import { formatDateKey, formatDateTime } from "../utils/date";
import Icon from "./Icon";
import { Signature, SignaturePad } from "./Signature";
import { Empty, Modal, Notice, SkeletonRows, StatusChip, divisionLabel } from "./ui";

export const monthName = (month: string) => formatDateKey(`${month}-01`, { weekday: undefined, day: undefined, month: "long", year: "numeric" });
const show = (n: number | null) => (n === null ? "–" : `${n.toLocaleString("id-ID", { maximumFractionDigits: 1 })}%`);

const ROWS: { key: keyof KpiSet; label: string; weight: string; target: string; min: number }[] = [
  { key: "attendance", label: "Kehadiran", weight: "25%", target: "98%", min: 98 },
  { key: "tasks", label: "Kepatuhan SOP", weight: "35%", target: "100%", min: 100 },
  { key: "quality", label: "Kualitas pekerjaan", weight: "25%", target: "95%", min: 95 },
  { key: "incidents", label: "Respons insiden dalam 15 menit", weight: "15%", target: "100%", min: 100 },
];

function Reached({ value, min }: { value: number | null; min: number }) {
  if (value === null) return <span className="text-muted">Belum ada data</span>;
  return value >= min ? <StatusChip label="Tercapai" icon="tick" tone="success" /> : <StatusChip label="Belum" icon="error" tone="danger" />;
}

function SignForm({ report, onClose }: { report: PortalMonth; onClose: () => void }) {
  const { firebaseUser, profile, nameOfRole } = useAuth();
  const [strokes, setStrokes] = useState("");
  const [decision, setDecision] = useState<SignOffDoc["decision"]>("ACCEPTED");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const keep = useCallback((p: string) => { setStrokes(p); if (p) setError(null); }, []);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!firebaseUser || !profile) return;
    if (decision === "NOTED" && note.trim().length < 5) return setError("Tulis catatannya dulu.");
    if (strokes.length < 20) return setError("Tanda tangan dulu di bidang putih.");
    setBusy(true);
    setError(null);
    try {
      await setDoc(doc(db, COLLECTIONS.signOffs, `${report.month}_${firebaseUser.uid}`), {
        period: report.month, uid: firebaseUser.uid, name: profile.nama, title: nameOfRole(profile.role, profile.divisi).slice(0, 80),
        decision, note: note.trim(), strokes, kpi: report.kpi, createdAt: serverTimestamp(),
      });
      notify(`Laporan ${monthName(report.month)} sudah ditandatangani.`);
      onClose();
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  }

  return (
    <Modal title={`Tanda tangani laporan ${monthName(report.month)}`} onClose={onClose}>
      <form onSubmit={submit} noValidate className="space-y-4">
        <div className="grid gap-2">
          {([["ACCEPTED", "Laporan diterima"], ["NOTED", "Diterima dengan catatan"]] as const).map(([v, label]) => (
            <label key={v} className="flex min-h-[48px] cursor-pointer items-center gap-3 rounded border border-outline px-3 hover:bg-surface-2">
              <input type="radio" name="keputusan" className="h-5 w-5 accent-[#217B91]" checked={decision === v} onChange={() => setDecision(v)} />{label}
            </label>
          ))}
        </div>
        <div>
          <label className="label" htmlFor="s-note">Catatan{decision === "ACCEPTED" && " (boleh kosong)"}</label>
          <textarea id="s-note" className="input min-h-[80px]" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
        </div>
        <div><span className="label">Tanda tangan {profile?.nama}</span><SignaturePad onChange={keep} /></div>
        {error && <Notice tone="danger">{error}</Notice>}
        <Notice tone="warning">Tidak bisa diubah setelah dikirim.</Notice>
        <button className="btn-primary" disabled={busy}>{busy ? "Mengirim..." : "Tanda tangani"}</button>
      </form>
    </Modal>
  );
}

/** Laporan bulanan dengan identitas pelanggan. Yang dicetak hanya lembar ini. */
export default function MonthlyReport({ report, loading }: { report: PortalMonth | undefined; loading: boolean }) {
  const { firebaseUser } = useAuth();
  const [demoMode] = useDemoMode();
  const brand = useBranding();
  const [signing, setSigning] = useState(false);
  const month = report?.month ?? "";
  const signs = useCollection<SignOffDoc>(() => (month ? query(collection(db, COLLECTIONS.signOffs), where("period", "==", month)) : null), [month]);
  if (loading) return <section className="panel"><SkeletonRows rows={5} /></section>;
  if (!report) return <section className="panel"><Empty>Laporan bulan ini belum dibuat. Server menyusunnya beberapa kali sehari.</Empty></section>;
  const signed = signs.data.some((s) => s.uid === firebaseUser?.uid);

  return (
    <section className="panel p-4 @2xl:p-6">
      <header className="flex flex-wrap items-center gap-4 border-b-2 border-shell pb-4">
        {brand.logo && <img src={brand.logo} alt="" className="h-16 max-w-[160px] object-contain" />}
        <div className="min-w-0 flex-1">
          <p className="font-head text-lg font-bold text-shell">{brand.customerName || report.siteName}</p>
          {brand.address && <p className="text-sm text-muted">{brand.address}</p>}
        </div>
        <button type="button" className="btn-secondary btn-sm no-print" onClick={() => window.print()}><Icon name="download" size={16} />Cetak atau simpan PDF</button>
      </header>
      <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1">
        <h2>Laporan layanan {monthName(report.month)}</h2>
        {report.closed ? <StatusChip label="Final" icon="tick" tone="success" /> : <StatusChip label="Masih berjalan" icon="schedule" tone="warning" />}
      </div>
      <p className="mt-1 text-sm text-muted">{report.siteName}. Dihitung {formatDateTime(report.updatedAt)}.</p>

      <div className="mt-4 overflow-x-auto">
        <table className="table-flat no-stack !text-sm">
          <thead><tr><th scope="col">Penilaian</th><th scope="col" className="text-right">Bobot</th><th scope="col" className="text-right">Target</th><th scope="col" className="text-right">Hasil</th><th scope="col">Status</th></tr></thead>
          <tbody className="tabular-nums">
            {ROWS.map((r) => (
              <tr key={r.key}><th scope="row" className="!font-semibold">{r.label}</th><td className="text-right">{r.weight}</td><td className="text-right">{r.target}</td><td className="text-right font-semibold">{show(report.kpi[r.key])}</td><td><Reached value={report.kpi[r.key]} min={r.min} /></td></tr>
            ))}
            <tr><th scope="row" className="!font-bold">Nilai akhir</th><td /><td className="text-right">85%</td><td className="text-right font-bold">{show(report.kpi.total)}</td><td><Reached value={report.kpi.total} min={85} /></td></tr>
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-sm tabular-nums text-muted">
        Hadir {report.counts.present} dari {report.counts.expected} hari kerja. Laporan diterima {report.counts.accepted}, diulang {report.counts.rejected}, menunggu {report.counts.pending}. Insiden ditangani tepat waktu {report.counts.responded} dari {report.counts.incidents}.
      </p>

      {report.units.length > 0 && <Compare title="Per unit" first="Unit" rows={report.units.map((u) => ({ name: divisionLabel(u.division), ...u }))} />}
      {report.vendors.length > 0 && <Compare title="Perbandingan vendor" first="Vendor" rows={report.vendors} />}

      <h3 className="mb-2 mt-6 font-semibold">Tanda tangan</h3>
      {signs.data.length === 0 && <p className="text-sm text-muted">{report.closed ? "Belum ada yang menandatangani." : "Bisa ditandatangani setelah bulannya selesai, mulai tanggal 4."}</p>}
      <ul className="grid gap-4 @2xl:grid-cols-2">
        {signs.data.map((s) => (
          <li key={s.id} className="border-t border-outline-variant pt-2 text-sm">
            <Signature strokes={s.strokes} name={s.name} />
            <p className="font-semibold">{s.name}</p>
            <p className="text-muted">{s.title}, {formatDateTime(s.createdAt)}</p>
            <p>{s.decision === "ACCEPTED" ? "Laporan diterima." : "Diterima dengan catatan."} {s.note}</p>
          </li>
        ))}
      </ul>
      {report.closed && !signed && !signs.loading && !demoMode && <button type="button" className="btn-primary no-print mt-4 sm:!w-auto" onClick={() => setSigning(true)}>Tanda tangani laporan</button>}
      {signing && <SignForm report={report} onClose={() => setSigning(false)} />}
    </section>
  );
}

function Compare({ title, first, rows }: { title: string; first: string; rows: { name: string; officers: number; kpi: KpiSet }[] }) {
  return (
    <>
      <h3 className="mb-2 mt-6 font-semibold">{title}</h3>
      <div className="overflow-x-auto">
        <table className="table-flat !text-sm">
          <thead><tr><th scope="col">{first}</th><th scope="col" className="text-right">Petugas</th><th scope="col" className="text-right">Kehadiran</th><th scope="col" className="text-right">SOP</th><th scope="col" className="text-right">Kualitas</th><th scope="col" className="text-right">Nilai</th></tr></thead>
          <tbody className="tabular-nums">
            {rows.map((r) => <tr key={r.name}><th scope="row" className="!font-semibold">{r.name}</th><td className="text-right">{r.officers}</td><td className="text-right">{show(r.kpi.attendance)}</td><td className="text-right">{show(r.kpi.tasks)}</td><td className="text-right">{show(r.kpi.quality)}</td><td className="text-right font-bold">{show(r.kpi.total)}</td></tr>)}
          </tbody>
        </table>
      </div>
    </>
  );
}
