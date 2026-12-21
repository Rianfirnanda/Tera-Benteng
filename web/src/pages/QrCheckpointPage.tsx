import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from "firebase/firestore";
import { db } from "../lib/firebase";
import { useAuth } from "../lib/AuthContext";
import { useCollection } from "../lib/hooks/useCollection";
import {
  COLLECTIONS,
  type CheckpointDoc,
  type Division,
  type ExecutionLogDoc,
  type Frequency,
  type ProofMode,
  type ShiftScheduleDoc,
  type WithId,
} from "../lib/types";
import { toDateKey } from "../utils/date";
import { chunkArray, generateQrDataUrl } from "../utils/qr";
import { QR_SOP_PRESETS, type QrSopPreset } from "../utils/sop";
import Icon from "../components/Icon";
import SopReferencePanel from "../components/SopReferencePanel";
import { BpsLogo, BrandMark, DivisionChip, FlatProgressBar, SectionHeader, StatusChip } from "../components/ui";

const FREQ_LABEL: Record<Frequency, string> = {
  HOURLY: "Per 1 jam",
  DAILY: "Harian",
  WEEKLY: "Mingguan",
  PATROL_2H: "Per 2 jam (Siang)",
};

interface FormState {
  qrCode: string;
  title: string;
  area: string;
  division: Division;
  frequency: Frequency;
  scheduleWindow: string;
  slaMinutes: number;
  proofMode: ProofMode;
  routeOrder: number;
  checklistText: string;
}

const EMPTY_FORM: FormState = {
  qrCode: "",
  title: "",
  area: "",
  division: "CLEANING",
  frequency: "DAILY",
  scheduleWindow: "07.00 - 15.00 WIB",
  slaMinutes: 30,
  proofMode: "BEFORE_AFTER",
  routeOrder: 1,
  checklistText: "",
};

function QrImage({ value, size = 180 }: { value: string; size?: number }) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    generateQrDataUrl(value, size * 2)
      .then((url) => active && setSrc(url))
      .catch(() => active && setSrc(null));
    return () => {
      active = false;
    };
  }, [value, size]);

  if (!src) {
    return (
      <div
        className="grid place-items-center rounded bg-surface-2 text-[11px] text-muted"
        style={{ width: size, height: size }}
      >
        QR...
      </div>
    );
  }
  return <img src={src} alt={`QR ${value}`} width={size} height={size} className="rounded" />;
}

export default function QrCheckpointPage() {
  const { firebaseUser } = useAuth();
  const today = toDateKey();
  const { data, loading, error } = useCollection<CheckpointDoc>(
    () => query(collection(db, COLLECTIONS.checkpoints)),
    [],
  );
  const execToday = useCollection<ExecutionLogDoc>(
    () => query(collection(db, COLLECTIONS.executionLogs), where("dateKey", "==", today)),
    [today],
  );
  const schedules = useCollection<ShiftScheduleDoc>(
    () => query(collection(db, COLLECTIONS.shiftSchedules)),
    [],
  );

  // Ringkasan Progres Patroli Security & Shift Hari Ini (Hal. 5)
  const patrolSummary = useMemo(() => {
    const secPoints = data
      .filter((c) => c.division === "SECURITY")
      .sort((a, b) => a.routeOrder - b.routeOrder);
    const scannedByCp = new Map<string, string>();
    for (const e of execToday.data) {
      if (e.division === "SECURITY" && !scannedByCp.has(e.checkpointId)) {
        scannedByCp.set(e.checkpointId, e.timeLabel);
      }
    }
    const done = secPoints.filter((c) => scannedByCp.has(c.id)).length;
    const pct = secPoints.length > 0 ? Math.round((done / secPoints.length) * 100) : 0;
    return { points: secPoints, scannedByCp, done, total: secPoints.length, pct };
  }, [data, execToday.data]);

  const shiftTodaySummary = useMemo(() => {
    const todayItems = schedules.data.filter((s) => s.dateLabel.trim() === today);
    const countBy = (kw: string) =>
      todayItems.filter((s) => s.shiftName.toLowerCase().includes(kw)).length;
    return {
      pagi: countBy("pagi"),
      siang: countBy("siang"),
      malam: countBy("malam"),
      total: todayItems.length,
    };
  }, [schedules.data, today]);

  const [divFilter, setDivFilter] = useState<"ALL" | Division>("ALL");
  const [areaFilter, setAreaFilter] = useState("ALL");
  const [freqFilter, setFreqFilter] = useState<"ALL" | Frequency>("ALL");
  const [search, setSearch] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<WithId<CheckpointDoc> | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [previewQr, setPreviewQr] = useState<WithId<CheckpointDoc> | null>(null);
  const [printMode, setPrintMode] = useState(false);

  const areas = useMemo(
    () => Array.from(new Set(data.map((c) => c.area).filter(Boolean))).sort(),
    [data],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data
      .filter((c) => {
        if (divFilter !== "ALL" && c.division !== divFilter) return false;
        if (areaFilter !== "ALL" && c.area !== areaFilter) return false;
        if (freqFilter !== "ALL" && c.frequency !== freqFilter) return false;
        if (q) {
          const hay = `${c.qrCode} ${c.title} ${c.area}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => a.routeOrder - b.routeOrder || a.title.localeCompare(b.title));
  }, [data, divFilter, areaFilter, freqFilter, search]);

  function openCreate() {
    setEditing(null);
    setForm({ ...EMPTY_FORM, routeOrder: data.length + 1 });
    setFormError(null);
    setModalOpen(true);
  }

  function openEdit(cp: WithId<CheckpointDoc>) {
    setEditing(cp);
    setForm({
      qrCode: cp.qrCode,
      title: cp.title,
      area: cp.area,
      division: cp.division,
      frequency: cp.frequency,
      scheduleWindow: cp.scheduleWindow,
      slaMinutes: cp.slaMinutes,
      proofMode: cp.proofMode,
      routeOrder: cp.routeOrder,
      checklistText: cp.checklistItems.join("\n"),
    });
    setFormError(null);
    setModalOpen(true);
  }

  function applySopPreset(preset: QrSopPreset) {
    setForm((prev) => ({
      ...prev,
      division: preset.division,
      frequency: preset.frequency,
      scheduleWindow: preset.scheduleWindow,
      slaMinutes: preset.slaMinutes,
      proofMode: preset.proofMode,
      checklistText: preset.checklistItems.join("\n"),
    }));
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    if (!firebaseUser || saving) return;

    const qrCode = form.qrCode.trim().toUpperCase();
    const title = form.title.trim();
    const area = form.area.trim();
    const scheduleWindow = form.scheduleWindow.trim();
    const checklistItems = form.checklistText
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);

    if (qrCode.length < 2 || qrCode.length > 60) {
      setFormError("Kode QR harus 2–60 karakter.");
      return;
    }
    if (title.length < 2 || area.length < 2 || scheduleWindow.length < 2) {
      setFormError("Judul, area, dan jadwal minimal 2 karakter.");
      return;
    }
    if (checklistItems.length > 20) {
      setFormError("Maksimal 20 item checklist per checkpoint.");
      return;
    }

    const slaMinutes = Math.max(5, Math.min(480, Math.round(Number(form.slaMinutes) || 30)));
    const routeOrder = Math.max(0, Math.min(999, Math.round(Number(form.routeOrder) || 0)));

    setSaving(true);
    setFormError(null);
    try {
      const payload = {
        qrCode,
        title,
        area,
        division: form.division,
        frequency: form.frequency,
        scheduleWindow,
        slaMinutes,
        proofMode: form.proofMode,
        routeOrder,
        checklistItems,
        updatedAt: serverTimestamp(),
      };
      if (editing) {
        await updateDoc(doc(db, COLLECTIONS.checkpoints, editing.id), payload);
      } else {
        await addDoc(collection(db, COLLECTIONS.checkpoints), {
          ...payload,
          createdByUid: firebaseUser.uid,
          createdAt: serverTimestamp(),
        });
      }
      setModalOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Gagal menyimpan checkpoint.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(cp: WithId<CheckpointDoc>) {
    if (!window.confirm(`Hapus checkpoint "${cp.title}" (${cp.qrCode})?`)) return;
    try {
      await deleteDoc(doc(db, COLLECTIONS.checkpoints, cp.id));
    } catch (err) {
      window.alert(err instanceof Error ? err.message : "Gagal menghapus checkpoint.");
    }
  }

  // Mode Cetak A4 (12 QR per halaman: 3 kolom × 4 baris)
  if (printMode) {
    const sheets = chunkArray(filtered, 12);
    return (
      <div className="space-y-4">
        <div className="no-print flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1>Pratinjau Cetak A4 (12 QR / lembar)</h1>
            <p className="text-sm text-muted">
              {filtered.length} QR dalam {sheets.length || 1} lembar A4 siap tempel.
            </p>
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={() => setPrintMode(false)} className="btn-secondary btn-sm !min-h-[40px]">
              Kembali
            </button>
            <button type="button" onClick={() => window.print()} className="btn-primary btn-sm !min-h-[40px]">
              <Icon name="print" size={16} />
              Cetak A4
            </button>
          </div>
        </div>

        {sheets.length === 0 ? (
          <div className="card py-12 text-center text-muted">Tidak ada checkpoint untuk dicetak.</div>
        ) : (
          sheets.map((sheet, idx) => (
            <div
              key={idx}
              className="print-sheet mx-auto grid max-w-[210mm] grid-cols-3 gap-3 rounded-md border border-outline bg-white p-4 print:border-0 print:p-0"
            >
              {sheet.map((cp) => (
                <div
                  key={cp.id}
                  className="flex flex-col items-center justify-between rounded-md border border-dashed border-outline p-3 text-center"
                >
                  <div className="flex items-center gap-1.5">
                    <BpsLogo size={16} />
                    <BrandMark size={18} />
                    <span className="text-[10px] font-bold uppercase tracking-wide text-primary">
                      Tera Benteng · BPS
                    </span>
                  </div>
                  <div className="my-2">
                    <QrImage value={cp.qrCode} size={120} />
                  </div>
                  <div className="w-full">
                    <div className="truncate text-xs font-bold text-ink">{cp.title}</div>
                    <div className="truncate text-[10px] text-muted">{cp.area}</div>
                    <div className="mt-1 rounded bg-surface-2 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-ink">
                      {cp.qrCode}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ))
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1>Manajemen QR Checkpoint</h1>
          <p className="text-sm text-muted">
            Kelola katalog ruangan &amp; titik patroli QR yang dipindai petugas lapangan.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={filtered.length === 0}
            onClick={() => setPrintMode(true)}
            className="btn-secondary btn-sm !min-h-[40px]"
          >
            <Icon name="print" size={16} />
            Cetak A4 (12 QR)
          </button>
          <button type="button" onClick={openCreate} className="btn-primary btn-sm !min-h-[40px]">
            <Icon name="plus" size={16} />
            Tambah Checkpoint
          </button>
        </div>
      </div>

      {error && (
        <div className="flex gap-2 rounded-md bg-warning-container p-3 text-sm text-warning-text">
          <Icon name="info" size={18} />
          Gagal memuat checkpoints: {error}
        </div>
      )}

      {/* Ringkasan Jadwal Shift & Progres Patroli Security Hari Ini (Hal. 5) */}
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card">
          <SectionHeader
            title="Jadwal & Shift Petugas Hari Ini"
            right={
              <Link to="/jadwal-shift" className="text-xs font-semibold text-primary hover:underline">
                Kelola Jadwal →
              </Link>
            }
          />
          <div className="grid grid-cols-3 gap-2">
            <div className="metric">
              <span className="text-lg font-bold text-primary tabular-nums">{shiftTodaySummary.pagi}</span>
              <span className="text-[11px] text-muted">Shift Pagi</span>
              <span className="text-[10px] text-muted">07.00–15.00</span>
            </div>
            <div className="metric">
              <span className="text-lg font-bold text-warning-text tabular-nums">{shiftTodaySummary.siang}</span>
              <span className="text-[11px] text-muted">Shift Siang</span>
              <span className="text-[10px] text-muted">15.00–23.00</span>
            </div>
            <div className="metric">
              <span className="text-lg font-bold text-ink tabular-nums">{shiftTodaySummary.malam}</span>
              <span className="text-[11px] text-muted">Shift Malam</span>
              <span className="text-[10px] text-muted">23.00–07.00</span>
            </div>
          </div>
        </section>

        <section className="card">
          <SectionHeader
            title="Progres Patroli Security (Hari Ini)"
            right={
              <span className="text-xs font-bold text-success-text tabular-nums">
                {patrolSummary.pct}% ({patrolSummary.done}/{patrolSummary.total} titik)
              </span>
            }
          />
          <FlatProgressBar value={patrolSummary.pct} tone="success" />
          <div className="mt-3 flex flex-wrap gap-1.5">
            {patrolSummary.points.length === 0 ? (
              <span className="text-xs text-muted">Belum ada checkpoint Security terdaftar.</span>
            ) : (
              patrolSummary.points.slice(0, 6).map((cp) => {
                const time = patrolSummary.scannedByCp.get(cp.id);
                return (
                  <StatusChip
                    key={cp.id}
                    label={time ? `${cp.title} (${time})` : cp.title}
                    icon={time ? "check" : "schedule"}
                    tone={time ? "success" : "neutral"}
                  />
                );
              })
            )}
          </div>
        </section>
      </div>

      {/* Panel Ringkasan SOP Operasional (SOP 5.1 & 5.2) */}
      <SopReferencePanel
        title="Ringkasan SOP Operasional Detail (SOP 5.1 & 5.2)"
        initialTab={divFilter === "SECURITY" ? "SECURITY" : "CLEANING"}
      />

      {/* Filter bar */}
      <div className="card grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label htmlFor="cp-search" className="label">
            Cari kode QR / judul
          </label>
          <input
            id="cp-search"
            type="text"
            placeholder="Mis. LOBBY-01..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="input !min-h-[40px]"
          />
        </div>
        <div>
          <label htmlFor="cp-div" className="label">
            Divisi
          </label>
          <select
            id="cp-div"
            value={divFilter}
            onChange={(e) => setDivFilter(e.target.value as "ALL" | Division)}
            className="input !min-h-[40px]"
          >
            <option value="ALL">Semua divisi</option>
            <option value="CLEANING">Cleaning</option>
            <option value="SECURITY">Security</option>
          </select>
        </div>
        <div>
          <label htmlFor="cp-area" className="label">
            Area
          </label>
          <select
            id="cp-area"
            value={areaFilter}
            onChange={(e) => setAreaFilter(e.target.value)}
            className="input !min-h-[40px]"
          >
            <option value="ALL">Semua area</option>
            {areas.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="cp-freq" className="label">
            Frekuensi
          </label>
          <select
            id="cp-freq"
            value={freqFilter}
            onChange={(e) => setFreqFilter(e.target.value as "ALL" | Frequency)}
            className="input !min-h-[40px]"
          >
            <option value="ALL">Semua frekuensi</option>
            {(Object.keys(FREQ_LABEL) as Frequency[]).map((f) => (
              <option key={f} value={f}>
                {FREQ_LABEL[f]}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="card overflow-x-auto !p-0">
        <table className="table-flat min-w-[820px]">
          <thead>
            <tr>
              <th>Urut</th>
              <th>Kode QR &amp; Judul</th>
              <th>Area</th>
              <th>Divisi</th>
              <th>Frekuensi &amp; SLA</th>
              <th>Checklist</th>
              <th className="text-right">Aksi</th>
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr>
                <td colSpan={7} className="py-8 text-center text-muted">
                  Memuat checkpoint...
                </td>
              </tr>
            )}
            {!loading && filtered.length === 0 && (
              <tr>
                <td colSpan={7} className="py-8 text-center text-muted">
                  Belum ada checkpoint sesuai filter.
                </td>
              </tr>
            )}
            {filtered.map((cp) => (
              <tr key={cp.id} className="hover:bg-canvas/70">
                <td className="font-semibold tabular-nums text-muted">#{cp.routeOrder}</td>
                <td>
                  <div className="font-semibold text-ink">{cp.title}</div>
                  <div className="font-mono text-xs text-muted">{cp.qrCode}</div>
                </td>
                <td>{cp.area}</td>
                <td>
                  <DivisionChip division={cp.division} />
                </td>
                <td className="text-xs">
                  <div className="font-medium text-ink">
                    {FREQ_LABEL[cp.frequency]} · SLA {cp.slaMinutes} mnt
                  </div>
                  <div className="text-muted">{cp.scheduleWindow}</div>
                </td>
                <td>
                  <StatusChip
                    label={`${cp.checklistItems.length} item · ${cp.proofMode === "BEFORE_AFTER" ? "2 foto" : "1 foto"}`}
                    icon="check"
                    tone="neutral"
                  />
                </td>
                <td>
                  <div className="flex justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => setPreviewQr(cp)}
                      className="btn-secondary btn-sm"
                      title="Lihat QR"
                    >
                      <Icon name="qr" size={14} />
                      QR
                    </button>
                    <button
                      type="button"
                      onClick={() => openEdit(cp)}
                      className="btn-secondary btn-sm"
                      title="Edit"
                    >
                      <Icon name="edit" size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(cp)}
                      className="btn-secondary btn-sm !text-danger-text hover:!bg-danger-container"
                      title="Hapus"
                    >
                      <Icon name="trash" size={14} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Modal Preview QR tunggal */}
      {previewQr && (
        <div
          className="fixed inset-0 z-40 grid place-items-center bg-ink/50 p-4"
          onClick={() => setPreviewQr(null)}
        >
          <div
            className="w-full max-w-sm rounded-lg border border-outline bg-surface p-5 text-center"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-outline pb-3 text-left">
              <div className="min-w-0">
                <h2 className="truncate">{previewQr.title}</h2>
                <p className="truncate text-xs text-muted">{previewQr.area}</p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewQr(null)}
                aria-label="Tutup"
                className="grid h-8 w-8 place-items-center rounded hover:bg-surface-2"
              >
                <Icon name="close" size={18} />
              </button>
            </div>
            <div className="my-5 flex justify-center">
              <QrImage value={previewQr.qrCode} size={220} />
            </div>
            <div className="rounded bg-surface-2 px-3 py-1.5 font-mono text-sm font-semibold">
              {previewQr.qrCode}
            </div>
            <div className="mt-3 flex justify-center gap-2">
              <DivisionChip division={previewQr.division} />
              <StatusChip label={FREQ_LABEL[previewQr.frequency]} icon="schedule" tone="neutral" />
            </div>
          </div>
        </div>
      )}

      {/* Modal Tambah / Edit Checkpoint */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-40 grid place-items-center overflow-y-auto bg-ink/50 p-4"
          onClick={() => setModalOpen(false)}
        >
          <form
            onSubmit={handleSave}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl space-y-4 rounded-lg border border-outline bg-surface p-5"
          >
            <div className="flex items-center justify-between border-b border-outline pb-3">
              <h2>{editing ? "Edit QR Checkpoint" : "Tambah QR Checkpoint"}</h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Tutup"
                className="grid h-8 w-8 place-items-center rounded hover:bg-surface-2"
              >
                <Icon name="close" size={18} />
              </button>
            </div>

            {formError && (
              <div role="alert" className="flex gap-2 rounded bg-danger-container p-3 text-xs text-danger-text">
                <Icon name="error" size={16} />
                {formError}
              </div>
            )}

            {/* Preset Template SOP per Divisi */}
            <div className="rounded-md border border-outline bg-canvas p-3">
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-ink">
                  Preset Template SOP ({form.division === "SECURITY" ? "Security" : "Cleaning Service"})
                </span>
                <span className="text-[11px] text-muted">Isi otomatis frekuensi, SLA &amp; checklist</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {QR_SOP_PRESETS.filter((p) => p.division === form.division).map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => applySopPreset(preset)}
                    title={preset.summary}
                    className="rounded-full border border-outline bg-surface px-2.5 py-1 text-[11px] font-semibold text-primary transition-colors hover:border-primary hover:bg-primary-container"
                  >
                    + {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="f-qr">
                  Kode QR (unik)
                </label>
                <input
                  id="f-qr"
                  required
                  minLength={2}
                  maxLength={60}
                  value={form.qrCode}
                  onChange={(e) => setForm({ ...form, qrCode: e.target.value })}
                  placeholder="BPS-CLN-LOBBY-01"
                  className="input !min-h-[42px] font-mono"
                />
              </div>
              <div>
                <label className="label" htmlFor="f-title">
                  Nama Ruangan / Titik
                </label>
                <input
                  id="f-title"
                  required
                  minLength={2}
                  maxLength={100}
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="Lobby Utama PST"
                  className="input !min-h-[42px]"
                />
              </div>
              <div>
                <label className="label" htmlFor="f-area">
                  Area / Zona
                </label>
                <input
                  id="f-area"
                  required
                  minLength={2}
                  maxLength={100}
                  value={form.area}
                  onChange={(e) => setForm({ ...form, area: e.target.value })}
                  placeholder="Lantai 1"
                  className="input !min-h-[42px]"
                />
              </div>
              <div>
                <label className="label" htmlFor="f-div">
                  Divisi
                </label>
                <select
                  id="f-div"
                  value={form.division}
                  onChange={(e) => setForm({ ...form, division: e.target.value as Division })}
                  className="input !min-h-[42px]"
                >
                  <option value="CLEANING">Cleaning</option>
                  <option value="SECURITY">Security</option>
                </select>
              </div>
              <div>
                <label className="label" htmlFor="f-freq">
                  Frekuensi
                </label>
                <select
                  id="f-freq"
                  value={form.frequency}
                  onChange={(e) => setForm({ ...form, frequency: e.target.value as Frequency })}
                  className="input !min-h-[42px]"
                >
                  {(Object.keys(FREQ_LABEL) as Frequency[]).map((f) => (
                    <option key={f} value={f}>
                      {FREQ_LABEL[f]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label" htmlFor="f-window">
                  Rentang Jadwal
                </label>
                <input
                  id="f-window"
                  required
                  minLength={2}
                  maxLength={60}
                  value={form.scheduleWindow}
                  onChange={(e) => setForm({ ...form, scheduleWindow: e.target.value })}
                  placeholder="07.00 - 15.00 WIB"
                  className="input !min-h-[42px]"
                />
              </div>
              <div>
                <label className="label" htmlFor="f-sla">
                  SLA (menit, 5–480)
                </label>
                <input
                  id="f-sla"
                  type="number"
                  min={5}
                  max={480}
                  required
                  value={form.slaMinutes}
                  onChange={(e) => setForm({ ...form, slaMinutes: Number(e.target.value) })}
                  className="input !min-h-[42px]"
                />
              </div>
              <div>
                <label className="label" htmlFor="f-proof">
                  Mode Bukti Foto
                </label>
                <select
                  id="f-proof"
                  value={form.proofMode}
                  onChange={(e) => setForm({ ...form, proofMode: e.target.value as ProofMode })}
                  className="input !min-h-[42px]"
                >
                  <option value="BEFORE_AFTER">Sebelum &amp; Sesudah (2 foto)</option>
                  <option value="AFTER_ONLY">Sesudah saja (1 foto)</option>
                </select>
              </div>
              <div>
                <label className="label" htmlFor="f-order">
                  Urutan Rute (0–999)
                </label>
                <input
                  id="f-order"
                  type="number"
                  min={0}
                  max={999}
                  required
                  value={form.routeOrder}
                  onChange={(e) => setForm({ ...form, routeOrder: Number(e.target.value) })}
                  className="input !min-h-[42px]"
                />
              </div>
            </div>

            <div>
              <label className="label" htmlFor="f-items">
                Daftar Checklist (1 item per baris, maks. 20)
              </label>
              <textarea
                id="f-items"
                rows={4}
                value={form.checklistText}
                onChange={(e) => setForm({ ...form, checklistText: e.target.value })}
                placeholder={"Sapu dan pel lantai\nLap meja layanan\nBuang sampah"}
                className="input min-h-[96px] py-2"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="btn-secondary btn-sm !min-h-[42px] !px-4"
              >
                Batal
              </button>
              <button disabled={saving} className="btn-primary btn-sm !min-h-[42px] !px-5">
                {saving ? "Menyimpan..." : "Simpan"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
