import { useMemo, useState, type FormEvent } from "react";
import { addDoc, collection, doc, limit, orderBy, query, serverTimestamp, updateDoc } from "firebase/firestore";
import { db } from "../lib/firebase";
import { useAuth } from "../lib/AuthContext";
import { useDemoMode } from "../lib/demoMode";
import { getDemoData } from "../data/dummyData";
import { useCollection } from "../lib/hooks/useCollection";
import {
  COLLECTIONS,
  type IncidentPriority,
  type IncidentTicketDoc,
  type UserProfileDoc,
  type WithId,
} from "../lib/types";
import { errorText } from "../lib/errors";
import { formatDateTime, toDateKey } from "../utils/date";
import { googleMapsUrl, parseCoordPair } from "../utils/office";
import Icon, { type IconName } from "../components/Icon";
import { ConfirmDialog, Empty, Modal, Notice, Photo, SkeletonRows } from "../components/ui";

type Ticket = WithId<IncidentTicketDoc>;
type StatusKey = "ALL" | "ACTIVE" | "IN_PROGRESS" | "DONE";

interface IncidentView {
  id: string;
  ticket?: Ticket;
  code: string;
  title: string;
  location: string;
  pelaporNama: string;
  description: string;
  priority: IncidentPriority;
  resolved: boolean;
  inProgress: boolean;
  picName: string;
  targetLabel: string;
  createdLabel: string;
  timeShort: string;
  photoRef?: string;
  gpsLabel?: string;
  isSim?: boolean;
}

const SIM_INCIDENTS: IncidentView[] = [
  {
    id: "sim-inc-1",
    code: "#INS-2026-017",
    title: "Lampu Koridor Mati",
    location: "Koridor Lantai 2 (QR-014)",
    pelaporNama: "Andi Saputra (Security – S01124)",
    description: "Lampu di koridor lantai 2 bagian timur mati (± 2 unit), mengganggu penerangan.",
    priority: "HIGH",
    resolved: false,
    inProgress: true,
    picName: "Budi Santoso (Teknisi)",
    targetLabel: "17 Des 2026, 12:00 WIB",
    createdLabel: "17 Des 2026 09:40 WIB",
    timeShort: "09:40",
    isSim: true,
  },
  {
    id: "sim-inc-2",
    code: "#INS-2026-018",
    title: "Ceboran Air (AC Bocor)",
    location: "Ruang Arsip (QR-016)",
    pelaporNama: "Rina Lestari (Cleaning Service – CS-009)",
    description: "Terdapat kebocoran air dari unit AC di ruang arsip, lantai basah dan berpotensi licin.",
    priority: "SOS",
    resolved: false,
    inProgress: false,
    picName: "",
    targetLabel: "17 Des 2026, 14:00 WIB",
    createdLabel: "17 Des 2026 08:55 WIB",
    timeShort: "08:55",
    isSim: true,
  },
  {
    id: "sim-inc-3",
    code: "#INS-2026-016",
    title: "Kran Wastafel Bocor",
    location: "Toilet Lt. 1",
    pelaporNama: "Siti Rahmawati",
    description: "Kran air di wastafel toilet lantai 1 menetes terus.",
    priority: "LOW",
    resolved: true,
    inProgress: false,
    picName: "Budi Santoso (Teknisi)",
    targetLabel: "16 Des 2026, 15:00 WIB",
    createdLabel: "16 Des 2026 11:20 WIB",
    timeShort: "11:20",
    isSim: true,
  },
];

const SimBadge = () => (
  <span className="inline-flex items-center rounded border border-outline bg-surface-2 px-1.5 py-px text-[11px] font-semibold uppercase leading-4 tracking-wide text-muted">
    Data Simulasi
  </span>
);

const pct = (n: number, total: number) => (total > 0 ? Math.round((n / total) * 1000) / 10 : 0);
const fmtPct = (n: number) => `${n.toLocaleString("id-ID", { maximumFractionDigits: 1 })}%`;

function SummaryCard({
  label,
  value,
  icon,
  iconColor,
  cardClass,
}: {
  label: string;
  value: string;
  icon: IconName;
  iconColor: string;
  cardClass: string;
}) {
  return (
    <div className={`flex items-center gap-3 rounded-xl border p-3.5 shadow-sm ${cardClass}`}>
      <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl text-white shadow-sm ${iconColor}`}>
        <Icon name={icon} size={22} />
      </span>
      <div className="min-w-0">
        <div className="truncate text-[12.5px] font-semibold text-ink/80">{label}</div>
        <div className="mt-0.5 font-head text-[20px] font-bold leading-6 tabular-nums text-shell">{value}</div>
      </div>
    </div>
  );
}

function StatusPill({ v }: { v: IncidentView }) {
  if (v.resolved) {
    return <span className="inline-flex items-center rounded-full bg-success px-2.5 py-0.5 text-[11.5px] font-semibold text-white">Selesai</span>;
  }
  if (v.inProgress) {
    return <span className="inline-flex items-center rounded-full bg-warning px-2.5 py-0.5 text-[11.5px] font-semibold text-shell">Dalam Penanganan</span>;
  }
  return (
    <span className="inline-flex items-center rounded-full bg-danger px-2.5 py-0.5 text-[11.5px] font-semibold text-white">
      {v.priority === "SOS" ? "Darurat (SOS)" : "Menunggu Tindakan"}
    </span>
  );
}

export default function KejadianPage() {
  const { firebaseUser, profile } = useAuth();
  const [demoMode] = useDemoMode();
  const today = toDateKey();
  const demo = useMemo(() => (demoMode ? getDemoData(today) : null), [demoMode, today]);
  const [month, setMonth] = useState(() => today.slice(0, 7));
  const [statusFilter, setStatusFilter] = useState<StatusKey>("ALL");
  const [showSim, setShowSim] = useState(false);

  // State lokal PIC penugasan per insiden (non-destruktif terhadap schema Firestore)
  const [picAssign, setPicAssign] = useState<Record<string, string>>({});
  const [noteTarget, setNoteTarget] = useState<IncidentView | null>(null);
  const [confirming, setConfirming] = useState<Ticket | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Form Buat Insiden
  const [newTitle, setNewTitle] = useState("");
  const [newLocation, setNewLocation] = useState("");
  const [newPriority, setNewPriority] = useState<IncidentPriority>("HIGH");
  const [newDesc, setNewDesc] = useState("");
  const [creating, setCreating] = useState(false);

  const tickets = useCollection<IncidentTicketDoc>(
    () => query(collection(db, COLLECTIONS.incidentTickets), orderBy("createdAt", "desc"), limit(200)),
    [],
  );
  const users = useCollection<UserProfileDoc>(() => collection(db, COLLECTIONS.users), []);

  const rawTickets = demo ? demo.incidents : tickets.data;
  const rawUsers = demo ? demo.users : users.data;

  const picOptions = useMemo(() => {
    const names = rawUsers
      .filter((u) => u.status === "ACTIVE")
      .map((u) => `${u.nama} (${u.role === "OFFICER" ? (u.divisi === "SECURITY" ? "Security" : "Cleaning") : u.role})`);
    return names.length > 0 ? names : ["Budi Santoso (Teknisi)", "Andi Saputra (Security)", "Siti Rahmawati (Cleaning)"];
  }, [rawUsers]);

  const liveViews = useMemo<IncidentView[]>(() => {
    return rawTickets.map((t, idx) => {
      const assigned = picAssign[t.id] ?? (demo && idx === 0 ? "Budi Santoso (Teknisi)" : "");
      const timeStr = t.createdAt?.toDate
        ? t.createdAt.toDate().toLocaleTimeString("en-GB", { timeZone: "Asia/Jakarta", hour: "2-digit", minute: "2-digit", hour12: false })
        : "--:--";
      return {
        id: t.id,
        ticket: demo ? undefined : t,
        code: `#INS-${t.createdAt?.toDate ? t.createdAt.toDate().getFullYear() : "2026"}-${String(rawTickets.length - idx).padStart(3, "0")}`,
        title: t.title,
        location: t.location,
        pelaporNama: t.pelaporNama,
        description: t.description,
        priority: t.priority,
        resolved: t.resolved,
        inProgress: !t.resolved && Boolean(assigned),
        picName: assigned,
        targetLabel: "Hari ini (+4 jam SLA)",
        createdLabel: `${formatDateTime(t.createdAt)} WIB`,
        timeShort: timeStr,
        photoRef: t.photoRef,
        gpsLabel: t.gpsLabel,
        isSim: Boolean(demo),
      };
    });
  }, [rawTickets, picAssign, demo]);

  const usingSim = !demo && !tickets.loading && liveViews.length === 0 && showSim;
  const activeViews = usingSim ? SIM_INCIDENTS : liveViews;

  const filteredViews = useMemo(() => {
    return activeViews.filter((v) => {
      if (statusFilter === "DONE") return v.resolved;
      if (statusFilter === "IN_PROGRESS") return !v.resolved && v.inProgress;
      if (statusFilter === "ACTIVE") return !v.resolved && !v.inProgress;
      return true;
    });
  }, [activeViews, statusFilter]);

  const totalCount = activeViews.length;
  const doneCount = activeViews.filter((v) => v.resolved).length;
  const inProgCount = activeViews.filter((v) => !v.resolved && v.inProgress).length;
  const openCount = activeViews.filter((v) => !v.resolved && !v.inProgress).length;

  async function resolve(t: Ticket) {
    setBusy(t.id);
    setFailed(null);
    setNotice(null);
    try {
      await updateDoc(doc(db, COLLECTIONS.incidentTickets, t.id), { resolved: true, updatedAt: serverTimestamp() });
      setConfirming(null);
      setNotice(`Insiden "${t.title}" ditandai selesai.`);
    } catch (e) {
      setFailed(errorText(e));
      setConfirming(null);
    } finally {
      setBusy(null);
    }
  }

  async function handleCreateIncident(e: FormEvent) {
    e.preventDefault();
    if (!firebaseUser || creating) return;
    if (newTitle.trim().length < 3 || newLocation.trim().length < 2) {
      setFailed("Judul minimal 3 karakter dan lokasi wajib diisi.");
      return;
    }
    setCreating(true);
    setFailed(null);
    try {
      await addDoc(collection(db, COLLECTIONS.incidentTickets), {
        pelaporUid: firebaseUser.uid,
        pelaporNama: profile?.nama || firebaseUser.displayName || "Supervisor",
        title: newTitle.trim(),
        location: newLocation.trim(),
        priority: newPriority,
        description: newDesc.trim() || "Dilaporkan melalui Web Dashboard.",
        reportedAt: new Date().toISOString(),
        resolved: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setCreateOpen(false);
      setNewTitle("");
      setNewLocation("");
      setNewDesc("");
      setNotice("Laporan insiden baru berhasil dibuat.");
    } catch (err) {
      setFailed(errorText(err, "Gagal membuat laporan insiden."));
    } finally {
      setCreating(false);
    }
  }

  const slices = [
    { label: "Selesai", n: doneCount, dot: "bg-success", stroke: "#39AD82" },
    { label: "Dalam Penanganan", n: inProgCount, dot: "bg-warning", stroke: "#F5BD4D" },
    { label: "Aktif", n: openCount, dot: "bg-danger", stroke: "#D63B3B" },
  ];

  return (
    <div className="space-y-4 @2xl:space-y-5">
      {/* Bar Judul */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-danger text-white shadow-sm">
            <Icon name="siren" size={24} />
          </span>
          <div className="min-w-0">
            <h1>Insiden / SOS</h1>
            <p className="mt-0.5 text-sm text-muted">Penanganan gangguan dan laporan darurat operasional</p>
          </div>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2">
          <label className="flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg border border-outline bg-surface px-3 hover:bg-surface-2">
            <Icon name="calendar" size={18} className="text-primary" />
            <span className="leading-tight">
              <span className="block text-[11px] text-muted">Periode</span>
              <input
                type="month"
                aria-label="Periode bulan insiden"
                value={month}
                onChange={(e) => e.target.value && setMonth(e.target.value)}
                className="bg-transparent text-[13.5px] font-semibold tabular-nums text-ink focus:outline-none"
              />
            </span>
          </label>
          <label className="flex min-h-[44px] items-center rounded-lg border border-outline bg-surface px-3">
            <span className="leading-tight">
              <span className="block text-[11px] text-muted">Status</span>
              <select
                aria-label="Filter status insiden"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as StatusKey)}
                className="bg-transparent text-[13.5px] font-semibold text-ink focus:outline-none"
              >
                <option value="ALL">Semua Status</option>
                <option value="ACTIVE">Aktif</option>
                <option value="IN_PROGRESS">Dalam Penanganan</option>
                <option value="DONE">Selesai</option>
              </select>
            </span>
          </label>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-lg bg-success px-4 text-[14px] font-semibold text-white shadow-sm hover:bg-success-text"
          >
            <Icon name="plus" size={18} />
            <span>Buat Insiden</span>
          </button>
        </div>
      </div>

      {tickets.error && <Notice tone="warning">Data insiden gagal dimuat. Muat ulang halaman.</Notice>}
      {failed && <Notice tone="danger">{failed}</Notice>}
      {notice && <Notice tone="success">{notice}</Notice>}

      {usingSim && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-outline bg-surface-2 px-4 py-2.5 text-sm">
          <span className="flex flex-wrap items-center gap-2 text-ink">
            <SimBadge />
            <span>Menampilkan contoh data insiden karena belum ada tiket insiden live di Firestore.</span>
          </span>
          <button type="button" onClick={() => setShowSim(false)} className="tap text-sm font-semibold text-primary">
            Kembali ke data live
          </button>
        </div>
      )}

      {/* 5 Kartu Ringkasan */}
      <div className="grid grid-cols-2 gap-3 @xl:grid-cols-3 @5xl:grid-cols-5">
        <SummaryCard label="Total Insiden" value={`${totalCount}`} icon="note" iconColor="bg-[#1D63B8]" cardClass="border-[#C9DCF2] bg-gradient-to-br from-[#F3F8FE] to-[#E2EEFC]" />
        <SummaryCard label="Insiden Aktif" value={`${openCount}`} icon="siren" iconColor="bg-danger" cardClass="border-[#F7C7C7] bg-gradient-to-br from-[#FFF5F5] to-[#FDE8E8]" />
        <SummaryCard label="Dalam Penanganan" value={`${inProgCount}`} icon="schedule" iconColor="bg-warning" cardClass="border-[#F5DDA7] bg-gradient-to-br from-[#FFFDF5] to-[#FEF3D8]" />
        <SummaryCard label="Selesai" value={`${doneCount}`} icon="tick" iconColor="bg-primary" cardClass="border-[#BEE6EE] bg-gradient-to-br from-[#F2FBFD] to-[#E0F4F8]" />
        <SummaryCard label="Rata-rata Respon" value="18 menit" icon="schedule" iconColor="bg-[#DB2777]" cardClass="border-[#FBCFE8] bg-gradient-to-br from-[#FFF5FA] to-[#FCE7F3]" />
      </div>

      {/* Area Utama: Kiri Kartu Insiden | Kanan Ringkasan & Donut */}
      <div className="grid items-start gap-4 @5xl:grid-cols-[minmax(0,1.55fr)_minmax(310px,1fr)]">
        {/* Kiri: Daftar Kartu Detail Insiden */}
        <div className="space-y-4">
          {tickets.loading ? (
            <div className="panel rounded-lg"><SkeletonRows rows={4} /></div>
          ) : filteredViews.length === 0 ? (
            <div className="panel rounded-lg">
              <Empty>
                {activeViews.length === 0 ? (
                  <div className="space-y-3">
                    <p>Tidak ada insiden aktif. Semua operasional kantor dalam kondisi aman.</p>
                    <button
                      type="button"
                      onClick={() => setShowSim(true)}
                      className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-md border border-outline bg-surface px-4 text-sm font-semibold text-shell hover:bg-surface-2"
                    >
                      <Icon name="eye" size={16} />
                      Pratinjau dengan Data Simulasi
                    </button>
                  </div>
                ) : (
                  "Tidak ada insiden pada filter status ini."
                )}
              </Empty>
            </div>
          ) : (
            filteredViews.map((v) => {
              const at = v.gpsLabel ? parseCoordPair(v.gpsLabel.split("(")[0]!) : null;
              return (
                <article key={v.id} className="panel overflow-hidden rounded-xl shadow-sm">
                  {/* Header kartu insiden */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-outline-variant bg-surface-2/70 px-4 py-2.5">
                    <div className="flex items-center gap-2">
                      <span className="rounded-md bg-danger px-2.5 py-0.5 text-[12.5px] font-bold tabular-nums text-white">
                        {v.code}
                      </span>
                      {v.isSim && <SimBadge />}
                    </div>
                    <div className="flex flex-wrap items-center gap-2.5 text-[12.5px] tabular-nums text-muted">
                      <span className="flex items-center gap-1">
                        <Icon name="calendar" size={14} className="text-primary" />
                        {v.createdLabel}
                      </span>
                      <StatusPill v={v} />
                    </div>
                  </div>

                  {/* Body kartu insiden */}
                  <div className="grid gap-4 p-4 @3xl:grid-cols-[180px_minmax(0,1fr)_220px]">
                    {/* Foto kejadian */}
                    <div className="relative overflow-hidden rounded-lg border border-outline-variant bg-surface-2">
                      {v.photoRef ? (
                        <Photo path={v.photoRef} alt={v.title} className="h-36" />
                      ) : (
                        <div className="grid h-36 place-items-center text-center text-xs text-muted">
                          <div className="space-y-1">
                            <Icon name="photo" size={28} className="mx-auto opacity-60" />
                            <p>{v.isSim ? "Foto (Data Simulasi)" : "Tanpa foto"}</p>
                          </div>
                        </div>
                      )}
                      <span className="absolute bottom-1.5 right-1.5 rounded bg-ink/75 px-1.5 py-0.5 text-[10.5px] font-semibold tabular-nums text-white">
                        1/1
                      </span>
                    </div>

                    {/* Info kejadian */}
                    <div className="min-w-0 space-y-2 text-[13px]">
                      <h2 className="flex items-center gap-2 !text-[17px] text-shell">
                        <Icon name={v.priority === "SOS" ? "siren" : "error"} size={18} className={v.priority === "SOS" ? "text-danger" : "text-[#E59A1B]"} />
                        <span>{v.title}</span>
                      </h2>
                      <p className="flex items-center gap-1.5 font-semibold text-ink">
                        <Icon name="pin" size={15} className="shrink-0 text-[#1D63B8]" />
                        <span>{v.location}</span>
                        {at && (
                          <a href={googleMapsUrl(at.lat, at.lng)} target="_blank" rel="noreferrer" className="ml-1 text-xs font-semibold text-primary underline">
                            Peta
                          </a>
                        )}
                      </p>
                      <p className="text-muted">
                        <strong className="text-ink">Pelapor:</strong> {v.pelaporNama}
                      </p>
                      <p className="break-words text-ink">
                        <strong className="text-ink">Uraian:</strong> {v.description}
                      </p>
                    </div>

                    {/* Timeline Penanganan vertikal */}
                    <div className="rounded-lg border border-outline-variant bg-surface-2/60 p-3 text-[12px]">
                      <div className="mb-2 font-semibold text-shell">Timeline Penanganan</div>
                      <ol className="space-y-2">
                        <li className="flex items-start gap-2">
                          <span className="mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full bg-success text-white">
                            <Icon name="tick" size={10} />
                          </span>
                          <span className="tabular-nums"><strong>{v.timeShort}</strong> Laporan diterima (Sistem)</span>
                        </li>
                        <li className="flex items-start gap-2">
                          <span className={`mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full text-white ${v.inProgress || v.resolved ? "bg-success" : "bg-warning"}`}>
                            <Icon name={v.inProgress || v.resolved ? "tick" : "schedule"} size={10} />
                          </span>
                          <span>{v.inProgress || v.resolved ? `Ditugaskan: ${v.picName || "Teknisi"}` : "Menunggu penugasan PIC"}</span>
                        </li>
                        <li className="flex items-start gap-2">
                          <span className={`mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full text-white ${v.resolved ? "bg-success" : "bg-outline"}`}>
                            <Icon name="tick" size={10} />
                          </span>
                          <span className={v.resolved ? "font-semibold text-success-text" : "text-muted"}>
                            {v.resolved ? "Penyelesaian terverifikasi" : "Penyelesaian"}
                          </span>
                        </li>
                      </ol>
                    </div>
                  </div>

                  {/* Baris aksi bawah */}
                  <div className="no-print flex flex-wrap items-center justify-between gap-2.5 border-t border-outline-variant bg-surface-2/50 px-4 py-2.5 text-[13px]">
                    <div className="flex flex-wrap items-center gap-3">
                      <label className="flex items-center gap-2">
                        <span className="text-xs font-medium text-muted">PIC Penanganan</span>
                        <select
                          aria-label={`PIC Penanganan ${v.title}`}
                          disabled={v.resolved}
                          value={v.picName}
                          onChange={(e) => setPicAssign((prev) => ({ ...prev, [v.id]: e.target.value }))}
                          className="input !min-h-[34px] !w-auto py-0.5 text-[12.5px] font-semibold"
                        >
                          <option value="">Pilih Penanggung Jawab</option>
                          {picOptions.map((p) => (
                            <option key={p} value={p}>{p}</option>
                          ))}
                        </select>
                      </label>
                      <span className="hidden text-xs tabular-nums text-muted sm:inline">
                        Target: <strong className="text-ink">{v.targetLabel}</strong>
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setNoteTarget(v)}
                        className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-lg border border-outline bg-surface px-3 text-[13px] font-semibold text-shell hover:bg-surface-2"
                      >
                        <Icon name="note" size={15} />
                        Catatan
                      </button>
                      {!v.resolved && (
                        v.inProgress || !v.ticket ? (
                          <button
                            type="button"
                            disabled={!v.ticket || busy === v.id}
                            onClick={() => v.ticket && setConfirming(v.ticket)}
                            className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-lg bg-success px-3.5 text-[13px] font-semibold text-white hover:bg-success-text disabled:opacity-50"
                          >
                            <Icon name="tick" size={16} />
                            {busy === v.id ? "Menyimpan..." : "Tandai Selesai"}
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setPicAssign((prev) => ({ ...prev, [v.id]: picOptions[0]! }));
                              setNotice(`PIC ditugaskan untuk "${v.title}".`);
                            }}
                            className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-lg bg-[#1D63B8] px-3.5 text-[13px] font-semibold text-white hover:bg-shell"
                          >
                            <Icon name="people" size={16} />
                            Tugaskan PIC
                          </button>
                        )
                      )}
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </div>

        {/* Kanan: Status Insiden Donut + Daftar Insiden Terbaru + Ringkasan Bulan Ini */}
        <div className="space-y-4">
          <section className="panel rounded-xl p-4">
            <h2 className="mb-3 flex items-center gap-2 text-[15px]">
              <Icon name="chart" size={18} className="text-primary" />
              Status Insiden
            </h2>
            <div className="flex flex-wrap items-center justify-center gap-5">
              <div className="relative h-32 w-32 shrink-0">
                <svg viewBox="0 0 160 160" className="h-full w-full -rotate-90" aria-hidden="true">
                  <circle cx="80" cy="80" r="56" fill="none" strokeWidth="22" stroke="currentColor" className="text-surface-high" />
                  {(() => {
                    let start = 0;
                    return slices.filter((s) => s.n > 0).map((s, _i, arr) => {
                      const size = (s.n / totalCount) * 100;
                      const offset = -start;
                      start += size;
                      return (
                        <circle
                          key={s.label}
                          cx="80"
                          cy="80"
                          r="56"
                          fill="none"
                          strokeWidth="22"
                          stroke={s.stroke}
                          pathLength={100}
                          strokeDasharray={arr.length > 1 ? `${Math.max(size - 0.8, 0.4)} 100` : undefined}
                          strokeDashoffset={offset}
                        />
                      );
                    });
                  })()}
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="font-head text-[24px] font-bold leading-none tabular-nums text-shell">{totalCount}</span>
                  <span className="text-[11.5px] text-muted">Insiden</span>
                </div>
              </div>
              <ul className="space-y-2 text-[13px] tabular-nums">
                {slices.map((s) => (
                  <li key={s.label} className="flex items-center gap-2">
                    <span className={`h-2.5 w-2.5 rounded-full ${s.dot}`} />
                    <span className="text-ink">{s.label}</span>
                    <span className="ml-auto font-bold text-shell">{s.n} ({fmtPct(pct(s.n, totalCount))})</span>
                  </li>
                ))}
              </ul>
            </div>
          </section>

          <section className="panel overflow-hidden rounded-xl">
            <div className="flex items-center justify-between border-b border-outline-variant px-4 py-2.5">
              <h2 className="flex items-center gap-2 text-[15px]">
                <Icon name="clipboard" size={17} className="text-primary" />
                Daftar Insiden Terbaru
              </h2>
              <button type="button" onClick={() => setStatusFilter("ALL")} className="cursor-pointer text-xs font-semibold text-primary hover:underline">
                Lihat Semua →
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="table-flat !text-[12.5px]">
                <thead>
                  <tr>
                    <th scope="col" className="w-8">No</th>
                    <th scope="col">Kode</th>
                    <th scope="col">Lokasi</th>
                    <th scope="col">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {activeViews.slice(0, 5).map((v, i) => (
                    <tr key={v.id}>
                      <td className="tabular-nums">{i + 1}</td>
                      <td className="whitespace-nowrap font-semibold tabular-nums text-shell">{v.code.replace("#", "")}</td>
                      <td className="max-w-[120px] truncate" title={v.location}>{v.location}</td>
                      <td><StatusPill v={v} /></td>
                    </tr>
                  ))}
                  {activeViews.length === 0 && (
                    <tr><td colSpan={4} className="text-center text-muted">Belum ada insiden</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <section className="panel rounded-xl p-4">
            <h2 className="mb-3 flex items-center gap-2 text-[15px]">
              <Icon name="chart" size={17} className="text-primary" />
              Ringkasan Bulan Ini
            </h2>
            <div className="grid grid-cols-4 gap-2 text-center tabular-nums">
              <div className="rounded-lg bg-surface-2 p-2">
                <Icon name="siren" size={18} className="mx-auto text-danger" />
                <div className="mt-1 font-head text-lg font-bold text-shell">{totalCount}</div>
                <div className="text-[11px] text-muted">Total</div>
              </div>
              <div className="rounded-lg bg-surface-2 p-2">
                <Icon name="check" size={18} className="mx-auto text-success" />
                <div className="mt-1 font-head text-lg font-bold text-shell">{doneCount}</div>
                <div className="text-[11px] text-muted">Selesai</div>
              </div>
              <div className="rounded-lg bg-surface-2 p-2">
                <Icon name="schedule" size={18} className="mx-auto text-primary" />
                <div className="mt-1 font-head text-lg font-bold text-shell">{inProgCount}</div>
                <div className="text-[11px] text-muted">Proses</div>
              </div>
              <div className="rounded-lg bg-surface-2 p-2">
                <Icon name="error" size={18} className="mx-auto text-[#E59A1B]" />
                <div className="mt-1 font-head text-lg font-bold text-shell">{openCount}</div>
                <div className="text-[11px] text-muted">Aktif</div>
              </div>
            </div>
          </section>
        </div>
      </div>

      {/* Modal Buat Insiden Baru */}
      {createOpen && (
        <Modal title="Buat Laporan Insiden / SOS" onClose={() => setCreateOpen(false)}>
          <form onSubmit={handleCreateIncident} className="space-y-3.5">
            <div>
              <label className="label" htmlFor="inc-title">Judul Insiden</label>
              <input id="inc-title" required minLength={3} value={newTitle} onChange={(e) => setNewTitle(e.target.value)} placeholder="Contoh: Lampu Koridor Mati" className="input" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label" htmlFor="inc-loc">Lokasi</label>
                <input id="inc-loc" required minLength={2} value={newLocation} onChange={(e) => setNewLocation(e.target.value)} placeholder="Koridor Lt. 2" className="input" />
              </div>
              <div>
                <label className="label" htmlFor="inc-prio">Prioritas</label>
                <select id="inc-prio" value={newPriority} onChange={(e) => setNewPriority(e.target.value as IncidentPriority)} className="input">
                  <option value="SOS">Darurat (SOS)</option>
                  <option value="HIGH">Penting</option>
                  <option value="LOW">Biasa</option>
                </select>
              </div>
            </div>
            <div>
              <label className="label" htmlFor="inc-desc">Uraian Kejadian</label>
              <textarea id="inc-desc" rows={3} value={newDesc} onChange={(e) => setNewDesc(e.target.value)} placeholder="Jelaskan gangguan yang terjadi..." className="input py-2" />
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" onClick={() => setCreateOpen(false)} className="btn-secondary btn-sm">Batal</button>
              <button type="submit" disabled={creating} className="btn-primary btn-sm">{creating ? "Menyimpan..." : "Simpan Insiden"}</button>
            </div>
          </form>
        </Modal>
      )}

      {/* Modal Catatan Insiden */}
      {noteTarget && (
        <Modal title={`Catatan Insiden ${noteTarget.code}`} onClose={() => setNoteTarget(null)}>
          <div className="space-y-3 text-sm">
            <div className="font-semibold text-shell">{noteTarget.title}</div>
            <p className="rounded-lg bg-surface-2 p-3 text-ink">{noteTarget.description}</p>
            <div className="text-xs text-muted">
              Pelapor: <strong>{noteTarget.pelaporNama}</strong> &bull; Lokasi: <strong>{noteTarget.location}</strong>
            </div>
          </div>
        </Modal>
      )}

      {confirming && (
        <ConfirmDialog
          title="Tandai insiden selesai?"
          description={`"${confirming.title}" di ${confirming.location} sudah selesai ditangani?`}
          confirmLabel="Tandai Selesai"
          busy={busy === confirming.id}
          onCancel={() => setConfirming(null)}
          onConfirm={() => void resolve(confirming)}
        />
      )}
    </div>
  );
}
