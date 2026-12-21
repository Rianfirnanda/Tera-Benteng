import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { collection, deleteDoc, doc, query, where } from "firebase/firestore";
import { db } from "../lib/firebase";
import { useAuth } from "../lib/AuthContext";
import { useCollection } from "../lib/hooks/useCollection";
import { useOfficeConfig } from "../lib/hooks/useOfficeConfig";
import {
  COLLECTIONS,
  type CheckpointDoc,
  type Division,
  type ExecutionLogDoc,
  type Frequency,
  type ShiftScheduleDoc,
  type WithId,
} from "../lib/types";
import { toDateKey } from "../utils/date";
import { formatCoordinates, googleMapsUrl, isValidLatLng } from "../utils/office";
import CheckpointFormModal, {
  FREQ_LABEL,
  type CheckpointFormInitial,
} from "../components/CheckpointFormModal";
import { CheckpointMapCard } from "../components/CheckpointMapCard";
import Icon from "../components/Icon";
import {
  BulkQrPrintView,
  downloadQrPng,
  QrCodeImg,
  SingleRoomQrPrintView,
} from "../components/QrPrintViews";
import SopReferencePanel from "../components/SopReferencePanel";
import { DivisionChip, FlatProgressBar, SectionHeader, StatusChip } from "../components/ui";

export default function QrCheckpointPage() {
  const { firebaseUser } = useAuth();
  const office = useOfficeConfig();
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
    };
  }, [schedules.data, today]);

  const [divFilter, setDivFilter] = useState<"ALL" | Division>("ALL");
  const [areaFilter, setAreaFilter] = useState("ALL");
  const [freqFilter, setFreqFilter] = useState<"ALL" | Frequency>("ALL");
  const [search, setSearch] = useState("");

  const [modalInitial, setModalInitial] = useState<CheckpointFormInitial | null>(null);
  const [previewQr, setPreviewQr] = useState<WithId<CheckpointDoc> | null>(null);
  const [printMode, setPrintMode] = useState(false);
  const [singlePrintCp, setSinglePrintCp] = useState<WithId<CheckpointDoc> | null>(null);
  const [pickMode, setPickMode] = useState(false);
  const [locating, setLocating] = useState(false);
  const [geoNotice, setGeoNotice] = useState<string | null>(null);

  const areas = useMemo(
    () => Array.from(new Set(data.map((c) => c.area).filter(Boolean))).sort(),
    [data],
  );
  const existingCodes = useMemo(() => data.map((c) => c.qrCode), [data]);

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

  function openCreateAt(latitude?: number | null, longitude?: number | null) {
    setPickMode(false);
    setGeoNotice(null);
    setModalInitial({
      editing: null,
      routeOrder: data.length + 1,
      latitude: latitude ?? null,
      longitude: longitude ?? null,
      radiusMeters: 25,
    });
  }

  function openEdit(cp: WithId<CheckpointDoc>) {
    setPickMode(false);
    setModalInitial({ editing: cp, routeOrder: cp.routeOrder });
  }

  function handleAddFromMyGps() {
    if (!navigator.geolocation) {
      setGeoNotice("Browser tidak mendukung pembacaan GPS perangkat.");
      return;
    }
    setLocating(true);
    setGeoNotice(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        setLocating(false);
        openCreateAt(lat, lng);
      },
      (err) => {
        setGeoNotice(`Gagal membaca GPS perangkat: ${err.message}`);
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 },
    );
  }

  async function handleDelete(cp: WithId<CheckpointDoc>) {
    if (!window.confirm(`Hapus checkpoint "${cp.title}" (${cp.qrCode})?`)) return;
    try {
      await deleteDoc(doc(db, COLLECTIONS.checkpoints, cp.id));
    } catch (err) {
      window.alert(err instanceof Error ? err.message : "Gagal menghapus checkpoint.");
    }
  }

  // Mode cetak stiker pintu 1 ruangan
  if (singlePrintCp) {
    return (
      <SingleRoomQrPrintView
        checkpoint={singlePrintCp}
        onBack={() => setSinglePrintCp(null)}
      />
    );
  }

  // Mode cetak massal A4 (12 QR per halaman)
  if (printMode) {
    return (
      <BulkQrPrintView
        checkpoints={filtered}
        onBack={() => setPrintMode(false)}
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1>Manajemen QR Checkpoint</h1>
          <p className="text-sm text-muted">
            Buat titik QR otomatis dari koordinat ruangan (manual / GPS / peta), cetak stiker, dan sinkron langsung ke Android.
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
          <button
            type="button"
            onClick={() => openCreateAt(null, null)}
            className="btn-primary btn-sm !min-h-[40px]"
          >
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

      {geoNotice && (
        <div className="flex gap-2 rounded-md bg-warning-container p-3 text-xs text-warning-text">
          <Icon name="info" size={16} />
          {geoNotice}
        </div>
      )}

      {/* Peta interaktif & tambah otomatis dari koordinat */}
      <CheckpointMapCard
        checkpoints={data}
        office={{
          siteName: office.siteName,
          latitude: office.latitude,
          longitude: office.longitude,
          geofenceRadiusMeters: office.geofenceRadiusMeters,
        }}
        locating={locating}
        pickMode={pickMode}
        onTogglePickMode={() => setPickMode((v) => !v)}
        onAddAtCoords={(lat, lng) => openCreateAt(lat, lng)}
        onAddFromMyGps={handleAddFromMyGps}
        onPreviewQr={(cp) => setPreviewQr(cp)}
        onEdit={openEdit}
      />

      {/* Ringkasan Jadwal Shift & Progres Patroli */}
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

      {/* Ringkasan SOP */}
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

      {/* Tabel Checkpoint */}
      <div className="card overflow-x-auto !p-0">
        <table className="table-flat min-w-[940px]">
          <thead>
            <tr>
              <th>Urut</th>
              <th>Kode QR &amp; Judul</th>
              <th>Area</th>
              <th>Divisi</th>
              <th>Koordinat GPS</th>
              <th>Frekuensi &amp; SLA</th>
              <th>Checklist</th>
              <th className="text-right">Aksi</th>
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr>
                <td colSpan={8} className="py-8 text-center text-muted">
                  Memuat checkpoint...
                </td>
              </tr>
            )}
            {!loading && filtered.length === 0 && (
              <tr>
                <td colSpan={8} className="py-8 text-center text-muted">
                  Belum ada checkpoint sesuai filter.
                </td>
              </tr>
            )}
            {filtered.map((cp) => {
              const hasGps = isValidLatLng(cp.latitude, cp.longitude);
              return (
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
                  <td>
                    {hasGps ? (
                      <div className="text-xs">
                        <div className="font-mono text-[11px] font-medium text-ink">
                          {formatCoordinates(cp.latitude as number, cp.longitude as number)}
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-[11px]">
                          <span className="text-success-text">
                            Scan ≤ {cp.radiusMeters ?? 25} m
                          </span>
                          <a
                            href={googleMapsUrl(cp.latitude as number, cp.longitude as number)}
                            target="_blank"
                            rel="noreferrer"
                            className="font-semibold text-primary hover:underline"
                          >
                            Maps ↗
                          </a>
                        </div>
                      </div>
                    ) : (
                      <StatusChip label="Belum ada GPS" icon="info" tone="neutral" />
                    )}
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
                        onClick={() => setSinglePrintCp(cp)}
                        className="btn-secondary btn-sm"
                        title="Cetak Stiker Ruangan"
                      >
                        <Icon name="print" size={14} />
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
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Modal Preview QR tunggal */}
      {previewQr && (
        <div
          className="fixed inset-0 z-40 grid place-items-center overflow-y-auto bg-ink/50 p-4"
          onClick={() => setPreviewQr(null)}
        >
          <div
            className="my-4 max-h-[92vh] w-full max-w-sm overflow-y-auto rounded-lg border border-outline bg-surface p-4 text-center sm:p-5"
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
              <QrCodeImg value={previewQr.qrCode} size={220} />
            </div>
            <div className="rounded bg-surface-2 px-3 py-1.5 font-mono text-sm font-semibold">
              {previewQr.qrCode}
            </div>
            {isValidLatLng(previewQr.latitude, previewQr.longitude) && (
              <div className="mt-2 space-y-0.5 font-mono text-[11px] text-muted">
                <div>
                  GPS: {formatCoordinates(previewQr.latitude as number, previewQr.longitude as number)}
                  {previewQr.radiusMeters ? ` · ≤${previewQr.radiusMeters} m` : ""}
                </div>
                <a
                  href={googleMapsUrl(previewQr.latitude as number, previewQr.longitude as number)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-block font-sans text-[11px] font-semibold text-primary hover:underline"
                >
                  Buka di Google Maps ↗
                </a>
              </div>
            )}
            <div className="mt-3 flex justify-center gap-2">
              <DivisionChip division={previewQr.division} />
              <StatusChip label={FREQ_LABEL[previewQr.frequency]} icon="schedule" tone="neutral" />
            </div>
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => downloadQrPng(previewQr)}
                className="btn-secondary btn-sm flex-1 !min-h-[40px]"
              >
                <Icon name="download" size={15} />
                Unduh PNG
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = previewQr;
                  setPreviewQr(null);
                  setSinglePrintCp(target);
                }}
                className="btn-primary btn-sm flex-1 !min-h-[40px]"
              >
                <Icon name="print" size={15} />
                Cetak Stiker
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Tambah / Edit Checkpoint */}
      {modalInitial && firebaseUser && (
        <CheckpointFormModal
          initial={modalInitial}
          existingCodes={existingCodes}
          office={{
            siteName: office.siteName,
            latitude: office.latitude,
            longitude: office.longitude,
            geofenceRadiusMeters: office.geofenceRadiusMeters,
          }}
          uid={firebaseUser.uid}
          onClose={() => setModalInitial(null)}
          onSaved={(saved, openPrint) => {
            setModalInitial(null);
            if (openPrint && saved) {
              setSinglePrintCp(saved);
            }
          }}
        />
      )}
    </div>
  );
}
