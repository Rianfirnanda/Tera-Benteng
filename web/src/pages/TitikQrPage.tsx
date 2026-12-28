import { useEffect, useMemo, useState } from "react";
import { collection, deleteDoc, doc } from "firebase/firestore";
import { Circle, CircleMarker, MapContainer, Popup } from "react-leaflet";
import { db } from "../lib/firebase";
import { useAuth } from "../lib/AuthContext";
import { useTheme } from "../lib/theme";
import { useDemoMode } from "../lib/demoMode";
import { getDemoData } from "../data/dummyData";
import { useCollection } from "../lib/hooks/useCollection";
import { useOfficeConfig } from "../lib/hooks/useOfficeConfig";
import { COLLECTIONS, type CheckpointDoc, type Division, type WithId } from "../lib/types";
import { errorText } from "../lib/errors";
import { downloadCsv } from "../utils/csv";
import { formatDateTime } from "../utils/date";
import { isValidLatLng } from "../utils/office";
import { generateQrDataUrl } from "../utils/qr";
import CheckpointFormModal, { FREQ_LABEL } from "../components/CheckpointFormModal";
import Icon, { type IconName } from "../components/Icon";
import { BaseMapLayers, MapControlBridge, MapResizeGuard, MapSmoothCenter, useMapLayerMode } from "../components/MapBase";
import { BulkQrPrintView, SingleRoomQrPrintView } from "../components/QrPrintViews";
import { ConfirmDialog, Empty, Notice, SkeletonRows, divisionLabel } from "../components/ui";

type Point = WithId<CheckpointDoc>;

interface QrRow {
  id: string;
  point?: Point;
  qrCode: string;
  title: string;
  area: string;
  division: Division;
  radiusMeters: number;
  latitude?: number;
  longitude?: number;
  active: boolean;
  createdLabel: string;
  updatedLabel: string;
  isSim?: boolean;
}

const SIM_POINTS: QrRow[] = [
  { id: "sim-qr-1", qrCode: "RKU-001", title: "R. Kerja Subbag Umum", area: "Lantai 1", division: "CLEANING", radiusMeters: 50, latitude: -3.865421, longitude: 102.487693, active: true, createdLabel: "10 Des 2026, 14:20 WIB", updatedLabel: "15 Des 2026, 09:10 WIB", isSim: true },
  { id: "sim-qr-2", qrCode: "TL1-008", title: "Toilet Lantai 1", area: "Lantai 1", division: "CLEANING", radiusMeters: 50, latitude: -3.86548, longitude: 102.48772, active: true, createdLabel: "10 Des 2026, 14:25 WIB", updatedLabel: "15 Des 2026, 09:12 WIB", isSim: true },
  { id: "sim-qr-3", qrCode: "KOR-004", title: "Koridor Lantai 1", area: "Lantai 1", division: "CLEANING", radiusMeters: 50, latitude: -3.86539, longitude: 102.48765, active: true, createdLabel: "10 Des 2026, 14:30 WIB", updatedLabel: "15 Des 2026, 09:15 WIB", isSim: true },
  { id: "sim-qr-4", qrCode: "RRT-017", title: "Ruang Rapat", area: "Lantai 2", division: "CLEANING", radiusMeters: 50, latitude: -3.86544, longitude: 102.48762, active: true, createdLabel: "10 Des 2026, 14:35 WIB", updatedLabel: "15 Des 2026, 09:18 WIB", isSim: true },
  { id: "sim-qr-5", qrCode: "PRK-002", title: "Area Parkir", area: "Halaman Depan", division: "SECURITY", radiusMeters: 50, latitude: -3.86552, longitude: 102.48778, active: true, createdLabel: "10 Des 2026, 14:40 WIB", updatedLabel: "15 Des 2026, 09:20 WIB", isSim: true },
  { id: "sim-qr-6", qrCode: "GRT-001", title: "Gerbang Utama", area: "Pos Depan", division: "SECURITY", radiusMeters: 50, latitude: -3.86556, longitude: 102.48781, active: true, createdLabel: "10 Des 2026, 14:45 WIB", updatedLabel: "15 Des 2026, 09:22 WIB", isSim: true },
  { id: "sim-qr-7", qrCode: "HLM-003", title: "Halaman Belakang", area: "Area Belakang", division: "SECURITY", radiusMeters: 50, latitude: -3.86531, longitude: 102.48758, active: true, createdLabel: "10 Des 2026, 14:50 WIB", updatedLabel: "15 Des 2026, 09:25 WIB", isSim: true },
  { id: "sim-qr-8", qrCode: "ARS-016", title: "Ruang Arsip", area: "Lantai 2", division: "CLEANING", radiusMeters: 50, latitude: -3.86536, longitude: 102.48774, active: false, createdLabel: "10 Des 2026, 14:55 WIB", updatedLabel: "15 Des 2026, 09:30 WIB", isSim: true },
];

const SimBadge = () => (
  <span className="inline-flex items-center rounded border border-outline bg-surface-2 px-1.5 py-px text-[11px] font-semibold uppercase leading-4 tracking-wide text-muted">
    Data Simulasi
  </span>
);

function SummaryCard({
  label,
  count,
  icon,
  iconBg,
  cardClass,
}: {
  label: string;
  count: number;
  icon: IconName;
  iconBg: string;
  cardClass: string;
}) {
  return (
    <div className={`flex items-center gap-3 rounded-xl border p-3.5 shadow-sm ${cardClass}`}>
      <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl text-white shadow-sm ${iconBg}`}>
        <Icon name={icon} size={22} />
      </span>
      <div className="min-w-0">
        <div className="truncate text-[12.5px] font-semibold text-ink/80">{label}</div>
        <div className="mt-0.5 font-head text-[20px] font-bold leading-6 tabular-nums text-shell">{count} titik</div>
      </div>
    </div>
  );
}

/** Generate & cache data URL QR kecil atau besar. */
function QrImage({ code, size }: { code: string; size: number }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    void generateQrDataUrl(code, Math.max(size * 2, 120))
      .then((u) => {
        if (!cancelled) setUrl(u);
      })
      .catch(() => {
        if (!cancelled) setUrl(null);
      });
    return () => {
      cancelled = true;
    };
  }, [code, size]);

  if (!url) {
    return (
      <span
        style={{ width: size, height: size }}
        className="inline-grid shrink-0 place-items-center rounded border border-outline-variant bg-surface-2 text-shell"
      >
        <Icon name="qr" size={Math.round(size * 0.6)} />
      </span>
    );
  }
  return (
    <img
      src={url}
      alt={`QR ${code}`}
      width={size}
      height={size}
      className="shrink-0 rounded border border-outline-variant bg-white object-contain"
    />
  );
}

function UnitBadge({ division }: { division: Division }) {
  if (division === "SECURITY") {
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-[#E3EFFC] px-2 py-0.5 text-[12px] font-semibold text-[#19539E]">
        <Icon name="shield" size={13} />
        Security
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-md bg-[#E3F5FA] px-2 py-0.5 text-[12px] font-semibold text-primary">
      <Icon name="sparkle" size={13} />
      Cleaning
    </span>
  );
}

export default function TitikQrPage() {
  const { firebaseUser } = useAuth();
  const [theme] = useTheme();
  const [demoMode] = useDemoMode();
  const demo = useMemo(() => (demoMode ? getDemoData() : null), [demoMode]);
  const office = useOfficeConfig();
  const [mapMode, setMapMode] = useMapLayerMode();
  const { data, loading, error } = useCollection<CheckpointDoc>(() => collection(db, COLLECTIONS.checkpoints), []);

  const [division, setDivision] = useState<"ALL" | Division>("ALL");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(8);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showSim, setShowSim] = useState(false);

  const [form, setForm] = useState<{ editing: Point | null } | null>(null);
  const [print, setPrint] = useState<Point | "ALL" | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Point | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);

  useEffect(() => {
    setPage(1);
  }, [division, search, pageSize, showSim]);

  const rawPoints = demo ? demo.checkpoints : data;
  const isLoading = demo ? false : loading;

  const liveRows = useMemo<QrRow[]>(() => {
    return [...rawPoints]
      .sort((a, b) => a.division.localeCompare(b.division) || a.routeOrder - b.routeOrder)
      .map((c) => ({
        id: c.id,
        point: demo ? undefined : c,
        qrCode: c.qrCode,
        title: c.title,
        area: c.area,
        division: c.division,
        radiusMeters: c.radiusMeters ?? office.geofenceRadiusMeters,
        latitude: c.latitude,
        longitude: c.longitude,
        active: true,
        createdLabel: formatDateTime(c.createdAt),
        updatedLabel: formatDateTime(c.updatedAt),
        isSim: Boolean(demo),
      }));
  }, [rawPoints, office.geofenceRadiusMeters, demo]);

  const usingSim = !demo && !isLoading && liveRows.length === 0 && showSim;
  const activeRows = usingSim ? SIM_POINTS : liveRows;

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activeRows.filter((r) => {
      if (division !== "ALL" && r.division !== division) return false;
      if (q && !`${r.title} ${r.area} ${r.qrCode}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [activeRows, division, search]);

  const totalItems = filteredRows.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * pageSize;
  const pagedRows = filteredRows.slice(startIdx, startIdx + pageSize);
  const showFrom = totalItems === 0 ? 0 : startIdx + 1;
  const showTo = Math.min(startIdx + pageSize, totalItems);

  const selected = filteredRows.find((r) => r.id === selectedId) ?? pagedRows[0] ?? activeRows[0] ?? null;

  // Ringkasan 5 kartu
  const totalCount = usingSim ? 24 : activeRows.length;
  const activeCount = usingSim ? 22 : activeRows.filter((r) => r.active).length;
  const inactiveCount = usingSim ? 2 : activeRows.filter((r) => !r.active).length;
  const csCount = usingSim ? 14 : activeRows.filter((r) => r.division === "CLEANING").length;
  const secCount = usingSim ? 10 : activeRows.filter((r) => r.division === "SECURITY").length;

  const center = useMemo<[number, number]>(() => [office.latitude, office.longitude], [office.latitude, office.longitude]);
  const mapMarkers = useMemo(
    () => activeRows.filter((r) => isValidLatLng(r.latitude, r.longitude)),
    [activeRows],
  );

  async function confirmRemove() {
    if (!confirmDelete || deleting) return;
    setDeleting(true);
    try {
      await deleteDoc(doc(db, COLLECTIONS.checkpoints, confirmDelete.id));
      setConfirmDelete(null);
    } catch (e) {
      setConfirmDelete(null);
      setFailed(errorText(e, "Gagal menghapus."));
    } finally {
      setDeleting(false);
    }
  }

  function handleExportCsv() {
    const header = ["Kode QR", "Nama Lokasi", "Area", "Unit", "Frekuensi", "Radius Geofence (m)", "Latitude", "Longitude"];
    const rows = data.map((c) => [
      c.qrCode,
      c.title,
      c.area,
      divisionLabel(c.division),
      FREQ_LABEL[c.frequency],
      c.radiusMeters ?? office.geofenceRadiusMeters,
      c.latitude ?? "",
      c.longitude ?? "",
    ]);
    downloadCsv("titik-qr-tera-benteng.csv", [header, ...rows]);
  }

  const liveFilteredPoints = filteredRows.map((r) => r.point).filter((p): p is Point => Boolean(p));

  if (print === "ALL") return <BulkQrPrintView checkpoints={liveFilteredPoints.length > 0 ? liveFilteredPoints : data} onBack={() => setPrint(null)} />;
  if (print) return <SingleRoomQrPrintView checkpoint={print} onBack={() => setPrint(null)} />;

  return (
    <div className="space-y-4 @2xl:space-y-5">
      {/* Bar Judul */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-shell text-white shadow-sm">
            <Icon name="qr" size={24} />
          </span>
          <div className="min-w-0">
            <h1>
              Titik QR <span className="text-[16px] font-normal text-muted sm:text-[18px]">(Checkpoint Pekerjaan)</span>
            </h1>
            <p className="mt-0.5 text-sm text-muted">
              Pengelolaan lokasi, QR, dan geofence titik pekerjaan Cleaning Service &amp; Security
            </p>
          </div>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setForm({ editing: null })}
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-lg bg-success px-4 text-[14px] font-semibold text-white shadow-sm transition-colors hover:bg-success-text"
          >
            <Icon name="plus" size={18} />
            <span>Tambah Titik QR</span>
          </button>
          <button
            type="button"
            disabled={data.length === 0}
            onClick={() => setPrint("ALL")}
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-lg border border-outline bg-surface px-3.5 text-[14px] font-semibold text-shell hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Icon name="print" size={18} />
            <span>Cetak QR Massal</span>
          </button>
          <button
            type="button"
            disabled={data.length === 0}
            onClick={handleExportCsv}
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-lg border border-outline bg-surface px-3.5 text-[14px] font-semibold text-shell hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Icon name="download" size={18} />
            <span>Ekspor Data</span>
          </button>
        </div>
      </div>

      {error && <Notice tone="warning">Data titik QR gagal dimuat. Muat ulang halaman.</Notice>}
      {failed && <Notice tone="danger">{failed}</Notice>}

      {usingSim && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-outline bg-surface-2 px-4 py-2.5 text-sm">
          <span className="flex flex-wrap items-center gap-2 text-ink">
            <SimBadge />
            <span>Menampilkan contoh data Titik QR karena belum ada checkpoint live di Firestore.</span>
          </span>
          <button type="button" onClick={() => setShowSim(false)} className="tap text-sm font-semibold text-primary">
            Kembali ke data live
          </button>
        </div>
      )}

      {/* 5 Kartu Ringkasan */}
      <div className="grid grid-cols-2 gap-3 @xl:grid-cols-3 @5xl:grid-cols-5">
        <SummaryCard
          label="Total Titik QR"
          count={totalCount}
          icon="pin"
          iconBg="bg-[#1D63B8]"
          cardClass="border-[#C9DCF2] bg-gradient-to-br from-[#F3F8FE] to-[#E2EEFC]"
        />
        <SummaryCard
          label="Aktif"
          count={activeCount}
          icon="tick"
          iconBg="bg-success"
          cardClass="border-[#C3E8D8] bg-gradient-to-br from-[#F2FBF7] to-[#E1F5EC]"
        />
        <SummaryCard
          label="Tidak Aktif"
          count={inactiveCount}
          icon="schedule"
          iconBg="bg-warning"
          cardClass="border-[#F5DDA7] bg-gradient-to-br from-[#FFFDF5] to-[#FEF3D8]"
        />
        <SummaryCard
          label="Cleaning Service"
          count={csCount}
          icon="sparkle"
          iconBg="bg-[#7C3AED]"
          cardClass="border-[#DDD6FE] bg-gradient-to-br from-[#F9F7FF] to-[#EDE9FE]"
        />
        <SummaryCard
          label="Security / Patroli"
          count={secCount}
          icon="shield"
          iconBg="bg-shell"
          cardClass="border-[#C9DCF2] bg-gradient-to-br from-[#F3F8FE] to-[#E4EFFC]"
        />
      </div>

      {/* Area Utama: Kiri Daftar Titik QR | Kanan Peta + Pratinjau & Detail */}
      <div className="grid items-start gap-4 @5xl:grid-cols-[minmax(0,1.45fr)_minmax(340px,1fr)]">
        {/* Kiri: Daftar Titik QR */}
        <section className="panel overflow-hidden rounded-lg">
          <div className="no-print flex flex-wrap items-center justify-between gap-2.5 bg-shell px-4 py-3 text-white">
            <h2 className="flex items-center gap-2 !text-[15.5px] !text-white">
              <Icon name="qr" size={18} />
              Daftar Titik QR
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <input
                  type="search"
                  aria-label="Cari nama lokasi atau kode QR"
                  placeholder="Cari nama lokasi atau kode QR..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="min-h-[36px] w-52 rounded-md border border-white/25 bg-white px-3 pr-8 text-[13px] text-ink placeholder:text-muted focus:outline-none"
                />
                <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-muted">
                  <Icon name="search" size={15} />
                </span>
              </div>
              <select
                aria-label="Filter unit"
                value={division}
                onChange={(e) => setDivision(e.target.value as "ALL" | Division)}
                className="min-h-[36px] rounded-md border border-white/25 bg-white px-2.5 text-[13px] font-semibold text-ink focus:outline-none"
              >
                <option value="ALL">Semua Unit</option>
                <option value="CLEANING">Cleaning Service</option>
                <option value="SECURITY">Security</option>
              </select>
            </div>
          </div>

          {loading ? (
            <SkeletonRows rows={6} />
          ) : pagedRows.length === 0 ? (
            <Empty>
              {activeRows.length === 0 ? (
                <div className="space-y-3">
                  <p>Belum ada titik QR di Firestore.</p>
                  <div className="flex flex-wrap justify-center gap-3">
                    <button type="button" onClick={() => setForm({ editing: null })} className="btn-primary btn-sm">
                      + Tambah Titik QR
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowSim(true)}
                      className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-md border border-outline bg-surface px-4 text-sm font-semibold text-shell hover:bg-surface-2"
                    >
                      <Icon name="eye" size={16} />
                      Pratinjau Data Simulasi
                    </button>
                  </div>
                </div>
              ) : (
                "Tidak ada titik QR yang cocok dengan pencarian."
              )}
            </Empty>
          ) : (
            <div className="overflow-x-auto">
              <table className="table-flat !text-[13px]">
                <caption className="sr-only">Daftar titik QR checkpoint</caption>
                <thead>
                  <tr className={theme === "tera" ? "bg-surface-2 [&>th]:!border-b [&>th]:!border-outline-variant [&>th]:!py-2.5 [&>th]:!font-semibold [&>th]:!text-shell" : ""}>
                    <th scope="col" className="w-10 text-center">No</th>
                    <th scope="col" className="w-12 text-center">QR</th>
                    <th scope="col">Kode QR</th>
                    <th scope="col">Nama Lokasi / Titik</th>
                    <th scope="col">Unit / Kategori</th>
                    <th scope="col">Geofence</th>
                    <th scope="col">Status</th>
                    <th scope="col" className="text-center">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {pagedRows.map((row, idx) => {
                    const isSel = selected?.id === row.id;
                    return (
                      <tr
                        key={row.id}
                        onClick={() => setSelectedId(row.id)}
                        className={`cursor-pointer ${isSel ? "!bg-primary-container/50" : ""}`}
                      >
                        <td className="text-center font-semibold tabular-nums">{startIdx + idx + 1}</td>
                        <td className="text-center">
                          <QrImage code={row.qrCode} size={32} />
                        </td>
                        <td className="whitespace-nowrap font-semibold tabular-nums text-shell">{row.qrCode}</td>
                        <th scope="row" className="!font-semibold">
                          <div className="text-ink">{row.title}</div>
                          <div className="text-[11.5px] font-normal text-muted">{row.area}</div>
                        </th>
                        <td className="whitespace-nowrap">
                          <UnitBadge division={row.division} />
                        </td>
                        <td className="whitespace-nowrap font-medium tabular-nums text-ink">
                          <span className="inline-flex items-center gap-1">
                            <Icon name="pin" size={14} className="text-[#1D63B8]" />
                            {row.radiusMeters} m
                          </span>
                        </td>
                        <td className="whitespace-nowrap">
                          {row.active ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-success px-2.5 py-0.5 text-[11.5px] font-semibold text-white">
                              <Icon name="tick" size={12} />
                              Aktif
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-surface-high px-2.5 py-0.5 text-[11.5px] font-semibold text-muted">
                              Tidak Aktif
                            </span>
                          )}
                        </td>
                        <td className="whitespace-nowrap text-center" onClick={(e) => e.stopPropagation()}>
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              disabled={!row.point}
                              onClick={() => row.point && setForm({ editing: row.point })}
                              aria-label={`Ubah ${row.title}`}
                              title="Ubah titik"
                              className="grid h-8 w-8 cursor-pointer place-items-center rounded text-[#1D63B8] hover:bg-[#E3EFFC] disabled:cursor-not-allowed disabled:opacity-35"
                            >
                              <Icon name="edit" size={16} />
                            </button>
                            <button
                              type="button"
                              onClick={() => (row.point ? setPrint(row.point) : window.print())}
                              aria-label={`Cetak QR ${row.title}`}
                              title="Cetak QR"
                              className="grid h-8 w-8 cursor-pointer place-items-center rounded text-primary hover:bg-primary-container"
                            >
                              <Icon name="print" size={16} />
                            </button>
                            <button
                              type="button"
                              disabled={!row.point}
                              onClick={() => row.point && setConfirmDelete(row.point)}
                              aria-label={`Hapus ${row.title}`}
                              title="Hapus titik"
                              className="grid h-8 w-8 cursor-pointer place-items-center rounded text-danger hover:bg-danger-container disabled:cursor-not-allowed disabled:opacity-35"
                            >
                              <Icon name="trash" size={16} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination */}
          <div className="no-print flex flex-wrap items-center justify-between gap-2.5 border-t border-outline-variant bg-surface-2/60 px-4 py-2.5 text-[13px]">
            <div className="tabular-nums text-muted">
              Menampilkan <span className="font-semibold text-ink">{showFrom} – {showTo}</span> dari{" "}
              <span className="font-semibold text-ink">{totalItems}</span> data
              {usingSim && <span className="ml-2"><SimBadge /></span>}
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                aria-label="Halaman sebelumnya"
                className="grid h-8 w-8 cursor-pointer place-items-center rounded border border-outline bg-surface font-semibold disabled:opacity-45"
              >
                ‹
              </button>
              {Array.from({ length: totalPages }, (_, i) => i + 1).slice(0, 5).map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setPage(n)}
                  className={`grid h-8 min-w-[32px] cursor-pointer place-items-center rounded border px-2 font-semibold tabular-nums ${
                    n === safePage ? "border-shell bg-shell text-white" : "border-outline bg-surface text-ink"
                  }`}
                >
                  {n}
                </button>
              ))}
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                aria-label="Halaman berikutnya"
                className="grid h-8 w-8 cursor-pointer place-items-center rounded border border-outline bg-surface font-semibold disabled:opacity-45"
              >
                ›
              </button>
            </div>
            <label className="flex items-center gap-1.5 text-muted">
              <span>Tampil per halaman</span>
              <select
                aria-label="Tampil per halaman"
                value={pageSize}
                onChange={(e) => setPageSize(Number(e.target.value))}
                className="input !min-h-[32px] !w-auto py-0.5 text-[13px] font-semibold tabular-nums"
              >
                {[8, 15, 25].map((n) => (
                  <option key={n} value={n}>{n}</option>
                ))}
              </select>
            </label>
          </div>
        </section>

        {/* Kanan: Peta Titik QR + Pratinjau QR & Detail Titik */}
        <div className="space-y-4">
          {/* Peta Titik QR */}
          <section className="panel overflow-hidden rounded-lg">
            <div className="flex items-center justify-between bg-shell px-4 py-2.5 text-white">
              <h2 className="flex items-center gap-2 !text-[15px] !text-white">
                <Icon name="pin" size={17} />
                Peta Titik QR (Area Kantor BPS)
              </h2>
              {mapMarkers.length === 0 && <SimBadge />}
            </div>
            <div className="p-3">
              <div className="relative h-60 w-full overflow-hidden rounded-md border border-outline-variant">
                <MapContainer center={center} zoom={18} maxZoom={20} className="h-full w-full">
                  <BaseMapLayers mode={mapMode} />
                  <MapResizeGuard />
                  <MapSmoothCenter lat={center[0]} lng={center[1]} zoom={18} />
                  <MapControlBridge
                    mode={mapMode}
                    onChangeMode={setMapMode}
                    officeCenter={center}
                    fitPoints={mapMarkers.map((m) => [m.latitude!, m.longitude!])}
                    fitZoom={18}
                  />
                  <Circle
                    center={center}
                    radius={office.geofenceRadiusMeters}
                    pathOptions={{ color: "#1D63B8", fillColor: "#217B91", fillOpacity: 0.14, weight: 2, dashArray: "6 4" }}
                  />
                  <CircleMarker center={center} radius={7} pathOptions={{ color: "#ffffff", fillColor: "#D63B3B", fillOpacity: 1, weight: 2 }}>
                    <Popup>{office.siteName}</Popup>
                  </CircleMarker>
                  {mapMarkers.map((m) => (
                    <CircleMarker
                      key={m.id}
                      center={[m.latitude!, m.longitude!]}
                      radius={selected?.id === m.id ? 9 : 6}
                      pathOptions={{
                        color: "#ffffff",
                        fillColor: selected?.id === m.id ? "#F5BD4D" : "#39AD82",
                        fillOpacity: 0.95,
                        weight: 2,
                      }}
                      eventHandlers={{ click: () => setSelectedId(m.id) }}
                    >
                      <Popup>
                        <div className="text-xs">
                          <div className="font-bold">{m.title}</div>
                          <div className="text-muted">{m.qrCode} &bull; {divisionLabel(m.division)}</div>
                        </div>
                      </Popup>
                    </CircleMarker>
                  ))}
                </MapContainer>
              </div>
              <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-muted">
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-danger" />
                  Lokasi Kantor BPS
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-success" />
                  Titik QR Aktif ({mapMarkers.length})
                </span>
                <span className="flex items-center gap-1.5 tabular-nums">
                  <span className="h-2.5 w-2.5 rounded-full border-2 border-dashed border-[#1D63B8]" />
                  Batas Geofence (Radius {office.geofenceRadiusMeters} m)
                </span>
              </div>
            </div>
          </section>

          {/* Pratinjau QR & Detail Titik */}
          <div className="grid gap-3 @md:grid-cols-2">
            <section className="panel flex flex-col overflow-hidden rounded-lg">
              <div className="flex items-center gap-2 bg-shell px-3.5 py-2 text-white">
                <Icon name="qr" size={16} />
                <h2 className="!text-[14px] !text-white">Pratinjau QR</h2>
              </div>
              {selected ? (
                <div className="flex flex-1 flex-col items-center justify-between gap-3 p-3.5 text-center">
                  <QrImage code={selected.qrCode} size={132} />
                  <div className="w-full rounded-lg bg-shell px-3 py-2 text-white">
                    <div className="text-[13.5px] font-bold tabular-nums">{selected.qrCode}</div>
                    <div className="truncate text-[11.5px] text-white/85">{selected.title}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => (selected.point ? setPrint(selected.point) : window.print())}
                    className="inline-flex min-h-[38px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-outline bg-surface px-3 text-[13px] font-semibold text-shell hover:bg-surface-2"
                  >
                    <Icon name="print" size={16} />
                    Cetak QR
                  </button>
                </div>
              ) : (
                <Empty>Pilih titik di tabel</Empty>
              )}
            </section>

            <section className="panel flex flex-col overflow-hidden rounded-lg">
              <div className="flex items-center gap-2 bg-shell px-3.5 py-2 text-white">
                <Icon name="info" size={16} />
                <h2 className="!text-[14px] !text-white">Detail Titik</h2>
              </div>
              {selected ? (
                <div className="flex flex-1 flex-col justify-between gap-3 p-3.5 text-[12.5px]">
                  <dl className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <dt className="text-muted">Koordinat</dt>
                      <dd className="text-right font-semibold tabular-nums text-ink">
                        {isValidLatLng(selected.latitude, selected.longitude)
                          ? `${selected.latitude!.toFixed(6)}, ${selected.longitude!.toFixed(6)}`
                          : `${office.latitude.toFixed(6)}, ${office.longitude.toFixed(6)}`}
                      </dd>
                    </div>
                    <div className="flex items-start justify-between gap-2">
                      <dt className="text-muted">Radius Geofence</dt>
                      <dd className="font-semibold tabular-nums text-ink">{selected.radiusMeters} meter</dd>
                    </div>
                    <div className="flex items-start justify-between gap-2">
                      <dt className="text-muted">Unit / Kategori</dt>
                      <dd className="font-semibold text-ink">
                        {selected.division === "SECURITY" ? "Security" : "Cleaning Service"}
                      </dd>
                    </div>
                    <div className="flex items-start justify-between gap-2">
                      <dt className="text-muted">Dibuat</dt>
                      <dd className="text-right font-medium tabular-nums text-ink">{selected.createdLabel}</dd>
                    </div>
                    <div className="flex items-start justify-between gap-2">
                      <dt className="text-muted">Diperbarui</dt>
                      <dd className="text-right font-medium tabular-nums text-ink">{selected.updatedLabel}</dd>
                    </div>
                  </dl>
                  <div
                    className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-[13px] font-bold ${
                      selected.active ? "bg-success-container text-success-text" : "bg-surface-high text-muted"
                    }`}
                  >
                    <Icon name={selected.active ? "check" : "schedule"} size={17} />
                    <span>Status : {selected.active ? "Aktif" : "Tidak Aktif"}</span>
                  </div>
                </div>
              ) : (
                <Empty>Pilih titik di tabel</Empty>
              )}
            </section>
          </div>
        </div>
      </div>

      {/* Modal Tambah / Edit Checkpoint (existing) */}
      {form && firebaseUser && (
        <CheckpointFormModal
          initial={{ editing: form.editing, routeOrder: Math.max(0, ...data.map((c) => c.routeOrder)) + 1 }}
          existingCodes={data.map((c) => c.qrCode)}
          office={office}
          uid={firebaseUser.uid}
          onClose={() => setForm(null)}
          onSaved={(saved, openPrint) => {
            setForm(null);
            if (saved) setSelectedId(saved.id);
            if (openPrint && saved) setPrint(saved);
          }}
        />
      )}

      {confirmDelete && (
        <ConfirmDialog
          title={`Hapus titik "${confirmDelete.title}"?`}
          description="Stiker QR-nya tidak bisa dipakai lagi."
          confirmLabel="Hapus"
          tone="danger"
          busy={deleting}
          onConfirm={confirmRemove}
          onCancel={() => setConfirmDelete(null)}
        />
      )}
    </div>
  );
}
