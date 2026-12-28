import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { collection, doc, serverTimestamp, setDoc } from "firebase/firestore";
import { Circle, MapContainer, useMapEvents } from "react-leaflet";
import { db } from "../lib/firebase";
import { useAuth } from "../lib/AuthContext";
import { useCollection } from "../lib/hooks/useCollection";
import { useOfficeConfig } from "../lib/hooks/useOfficeConfig";
import { useTheme } from "../lib/theme";
import { useDemoMode } from "../lib/demoMode";
import { getDemoData } from "../data/dummyData";
import { COLLECTIONS, type UserProfileDoc, type UserRole } from "../lib/types";
import { OFFICE_CONFIG, isValidLatLng, parseCoordPair } from "../utils/office";
import { errorText } from "../lib/errors";
import Icon, { type IconName } from "../components/Icon";
import {
  BaseMapLayers,
  DraggablePinMarker,
  MapControlBridge,
  MapResizeGuard,
  MapSmoothCenter,
  useMapLayerMode,
} from "../components/MapBase";
import { FieldError, Notice, SkeletonRows, divisionLabel } from "../components/ui";

function MapClickPicker({ onPick, enabled }: { onPick: (lat: number, lng: number) => void; enabled: boolean }) {
  useMapEvents({
    click(e) {
      if (!enabled) return;
      onPick(Number(e.latlng.lat.toFixed(6)), Number(e.latlng.lng.toFixed(6)));
    },
  });
  return null;
}

type LokasiFieldErrors = { siteName?: string; radius?: string; lat?: string; lng?: string };
type SettingTab = "umum" | "pengguna" | "kpi" | "notifikasi" | "master" | "integrasi" | "log";

const TABS: { id: SettingTab; label: string; icon: IconName }[] = [
  { id: "umum", label: "Umum", icon: "settings" },
  { id: "pengguna", label: "Pengguna & Peran", icon: "people" },
  { id: "kpi", label: "KPI & SLA", icon: "chart" },
  { id: "notifikasi", label: "Notifikasi", icon: "bell" },
  { id: "master", label: "Master Data", icon: "clipboard" },
  { id: "integrasi", label: "Integrasi", icon: "gps" },
  { id: "log", label: "Log Aktivitas", icon: "note" },
];

const ROLES_INFO = [
  { name: "Administrator", cls: "bg-[#ECE4FB] text-[#5B35A0]", access: "Semua menu, konfigurasi, dan manajemen data" },
  { name: "Supervisor", cls: "bg-[#E2EEFC] text-[#19539E]", access: "Verifikasi tugas, audit, laporan, dan KPI" },
  { name: "Petugas Cleaning", cls: "bg-[#DFF3EA] text-[#1E7552]", access: "Absensi, scan QR, tugas, foto, dan laporan" },
  { name: "Petugas Security", cls: "bg-[#FEF4DA] text-[#92600A]", access: "Absensi, patroli QR, log pengunjung, insiden" },
  { name: "Pimpinan", cls: "bg-[#FCE7F3] text-[#9D174D]", access: "Dashboard, laporan, dan evaluasi kinerja" },
];

const KPI_WEIGHTS = [
  { label: "Kehadiran (Attendance)", weight: 25, color: "#1D63B8" },
  { label: "Kepatuhan SOP (Compliance)", weight: 35, color: "#39AD82" },
  { label: "Kualitas Pekerjaan (Quality)", weight: 25, color: "#F5BD4D" },
  { label: "Kecepatan Respons (Response)", weight: 15, color: "#7C3AED" },
];

const ROLE_LABEL: Record<UserRole, string> = { OFFICER: "Petugas", SUPERVISOR: "Supervisor", MANAGER: "Administrator" };
const initials = (name: string) => name.split(/\s+/).slice(0, 2).map((w) => w[0] ?? "").join("").toUpperCase();

const OPS_KEY = "tb_ops_prefs";

interface OpsPrefs {
  tz: string;
  dateFmt: string;
  hours: string;
  maxPhotoMb: string;
  autoSave: boolean;
}

const DEFAULT_OPS: OpsPrefs = {
  tz: "WIB (UTC+7)",
  dateFmt: "dd MMMM yyyy",
  hours: "07:00 – 23:00",
  maxPhotoMb: "5 MB",
  autoSave: true,
};

function loadOps(): OpsPrefs {
  try {
    const raw = localStorage.getItem(OPS_KEY);
    return raw ? { ...DEFAULT_OPS, ...(JSON.parse(raw) as Partial<OpsPrefs>) } : DEFAULT_OPS;
  } catch {
    return DEFAULT_OPS;
  }
}

export default function LokasiPage() {
  const { firebaseUser, role } = useAuth();
  const isManager = role === "MANAGER";
  const [theme] = useTheme();
  const [demoMode] = useDemoMode();
  const demo = useMemo(() => (demoMode ? getDemoData() : null), [demoMode]);
  const pinColor = theme === "tera" ? "#193F70" : "#0B5C9E";
  const live = useOfficeConfig();
  const [layerMode, setLayerMode] = useMapLayerMode();
  const users = useCollection<UserProfileDoc>(() => collection(db, COLLECTIONS.users), []);

  const [tab, setTab] = useState<SettingTab>("umum");
  const [siteId, setSiteId] = useState<string>(OFFICE_CONFIG.siteId);
  const [siteName, setSiteName] = useState<string>(OFFICE_CONFIG.siteName);
  const [latText, setLatText] = useState<string>(String(OFFICE_CONFIG.lat));
  const [lngText, setLngText] = useState<string>(String(OFFICE_CONFIG.lng));
  const [radiusText, setRadiusText] = useState<string>(String(OFFICE_CONFIG.geofenceRadiusMeters));
  const [ops, setOps] = useState<OpsPrefs>(loadOps);
  const [userSearch, setUserSearch] = useState("");

  const [locating, setLocating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<LokasiFieldErrors>({});
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (live.loading) return;
    setSiteId(live.siteId);
    setSiteName(live.siteName);
    setLatText(String(live.latitude));
    setLngText(String(live.longitude));
    setRadiusText(String(live.geofenceRadiusMeters));
  }, [live.loading, live.siteId, live.siteName, live.latitude, live.longitude, live.geofenceRadiusMeters]);

  const parsedLat = latText.trim() === "" ? NaN : Number(latText);
  const parsedLng = lngText.trim() === "" ? NaN : Number(lngText);
  const parsedRadius = Number(radiusText);
  const mapLat = isValidLatLng(parsedLat, parsedLng) ? parsedLat : live.latitude;
  const mapLng = isValidLatLng(parsedLat, parsedLng) ? parsedLng : live.longitude;
  const officeCenter = useMemo<[number, number]>(() => [mapLat, mapLng], [mapLat, mapLng]);
  const mapRadius =
    Number.isFinite(parsedRadius) && parsedRadius >= 10 && parsedRadius <= 5000
      ? parsedRadius
      : live.geofenceRadiusMeters;

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    const list = demo ? demo.users : users.data;
    return list
      .filter((u) => !q || `${u.nama} ${u.nip} ${u.email} ${u.role}`.toLowerCase().includes(q))
      .slice(0, 8);
  }, [users.data, userSearch, demo]);

  function clearField(key: keyof LokasiFieldErrors) {
    setFieldErrors((prev) => (prev[key] ? { ...prev, [key]: undefined } : prev));
  }

  function handleLatChange(raw: string) {
    const pair = parseCoordPair(raw);
    if (pair) {
      setLatText(String(pair.lat));
      setLngText(String(pair.lng));
      setFieldErrors((prev) => ({ ...prev, lat: undefined, lng: undefined }));
      setError(null);
      return;
    }
    setLatText(raw);
    clearField("lat");
  }

  function handleUseCurrentLocation() {
    if (!navigator.geolocation) {
      setError("Browser tidak mendukung pembacaan lokasi GPS.");
      return;
    }
    setLocating(true);
    setError(null);
    setNotice(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatText(pos.coords.latitude.toFixed(6));
        setLngText(pos.coords.longitude.toFixed(6));
        setFieldErrors((prev) => ({ ...prev, lat: undefined, lng: undefined }));
        setNotice("Lokasi Anda sudah dipilih. Klik Simpan Perubahan.");
        setLocating(false);
      },
      () => {
        setError("Lokasi tidak terbaca. Izinkan akses lokasi di browser, atau klik peta.");
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 },
    );
  }

  function pick(lat: number, lng: number) {
    setLatText(String(lat));
    setLngText(String(lng));
    setFieldErrors((prev) => ({ ...prev, lat: undefined, lng: undefined }));
    setNotice(null);
  }

  function handleReset() {
    setSiteId(live.siteId);
    setSiteName(live.siteName);
    setLatText(String(live.latitude));
    setLngText(String(live.longitude));
    setRadiusText(String(live.geofenceRadiusMeters));
    setOps(DEFAULT_OPS);
    setFieldErrors({});
    setError(null);
    setNotice("Pengaturan dikembalikan ke nilai terakhir yang tersimpan.");
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    if (!isManager || !firebaseUser || saving) return;
    if (demoMode) {
      setError("Mode Demo aktif. Matikan dulu untuk menyimpan data.");
      return;
    }

    const cleanSiteId = siteId.trim();
    const cleanSiteName = siteName.trim();
    const errs: LokasiFieldErrors = {};
    if (!Number.isFinite(parsedRadius) || parsedRadius < 10 || parsedRadius > 5000) {
      errs.radius = "Isi antara 10 sampai 5000 meter";
    }
    if (cleanSiteId.length < 2 || cleanSiteName.length < 2) {
      errs.siteName = "Nama kantor minimal 2 karakter";
    }
    if (!isValidLatLng(parsedLat, parsedLng)) {
      if (!Number.isFinite(parsedLat) || parsedLat < -90 || parsedLat > 90) errs.lat = "Lintang tidak valid";
      if (!Number.isFinite(parsedLng) || parsedLng < -180 || parsedLng > 180) errs.lng = "Bujur tidak valid";
      if (!errs.lat && !errs.lng) errs.lat = "Koordinat tidak valid";
    }
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      setError(null);
      setNotice(null);
      return;
    }

    setFieldErrors({});
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      await setDoc(doc(db, COLLECTIONS.appConfig, "office_geofence"), {
        siteId: cleanSiteId,
        siteName: cleanSiteName,
        latitude: Number(parsedLat.toFixed(6)),
        longitude: Number(parsedLng.toFixed(6)),
        geofenceRadiusMeters: Math.round(parsedRadius),
        updatedBy: firebaseUser.uid,
        updatedAt: serverTimestamp(),
      });
      try {
        localStorage.setItem(OPS_KEY, JSON.stringify(ops));
      } catch {
        // Mode privat: abaikan localStorage
      }
      setNotice("Pengaturan geofence & preferensi operasional berhasil disimpan.");
    } catch (err) {
      setError(errorText(err));
    } finally {
      setSaving(false);
    }
  }

  if (live.loading) {
    return (
      <div className="space-y-4">
        <h1>Pengaturan Sistem</h1>
        <div className="panel rounded-lg"><SkeletonRows rows={5} /></div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSave} noValidate className="space-y-4 @2xl:space-y-5">
      {/* Bar Judul */}
      <div className="flex items-center gap-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-shell text-white shadow-sm">
          <Icon name="settings" size={24} />
        </span>
        <div className="min-w-0">
          <h1>Pengaturan Sistem</h1>
          <p className="mt-0.5 text-sm text-muted">
            Konfigurasi aplikasi, pengguna, peran, KPI, dan preferensi operasional TERA Benteng
          </p>
        </div>
      </div>

      {/* Tab Navigasi */}
      <div className="no-print flex gap-1.5 overflow-x-auto pb-1" role="tablist" aria-label="Kategori pengaturan">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`inline-flex min-h-[40px] shrink-0 cursor-pointer items-center gap-2 rounded-lg border px-3.5 text-[13.5px] font-semibold transition-colors ${
              tab === t.id
                ? "border-primary bg-primary text-white shadow-sm"
                : "border-outline bg-surface text-shell hover:bg-surface-2"
            }`}
          >
            <Icon name={t.icon} size={16} />
            <span>{t.label}</span>
          </button>
        ))}
      </div>

      {live.error && <Notice tone="warning">Pengaturan geofence gagal dimuat. Muat ulang halaman.</Notice>}
      {notice && <Notice tone="success">{notice}</Notice>}
      {error && <Notice tone="danger">{error}</Notice>}

      {/* Baris Atas: Pengaturan Geofence (Leaflet Live) & Pengaturan Operasional */}
      {(tab === "umum" || tab === "integrasi") && (
        <div className="grid gap-4 @5xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
          <section className="panel overflow-hidden rounded-xl">
            <div className="flex items-center justify-between bg-shell px-4 py-2.5 text-white">
              <h2 className="flex items-center gap-2 !text-[15px] !text-white">
                <Icon name="pin" size={17} />
                Pengaturan Geofence (Area Kantor)
              </h2>
              <button
                type="button"
                disabled={locating}
                onClick={handleUseCurrentLocation}
                className="cursor-pointer rounded bg-white/15 px-2.5 py-1 text-[12px] font-semibold text-white hover:bg-white/25"
              >
                {locating ? "Mencari..." : "Pakai Lokasi Saya"}
              </button>
            </div>
            <div className="grid gap-4 p-4 @lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
              <div
                role="region"
                aria-label="Peta interaktif geofence kantor"
                className="relative h-64 w-full overflow-hidden rounded-lg border border-outline"
              >
                <MapContainer center={officeCenter} zoom={18} maxZoom={20} className="h-full w-full">
                  <BaseMapLayers mode={layerMode} />
                  <MapResizeGuard />
                  <MapSmoothCenter lat={mapLat} lng={mapLng} zoom={18} />
                  <MapControlBridge mode={layerMode} onChangeMode={setLayerMode} officeCenter={officeCenter} fitZoom={18} />
                  <MapClickPicker enabled={isManager} onPick={pick} />
                  <Circle center={officeCenter} radius={mapRadius} pathOptions={{ color: pinColor, fillColor: "#217B91", fillOpacity: 0.18, weight: 2 }} />
                  <DraggablePinMarker lat={mapLat} lng={mapLng} color={pinColor} onMove={pick} />
                </MapContainer>
              </div>

              <div className="space-y-3 text-sm">
                <div>
                  <label htmlFor="cfg-site-name" className="mb-1 block text-xs font-semibold text-shell">Nama Lokasi</label>
                  <input
                    id="cfg-site-name"
                    required
                    value={siteName}
                    aria-invalid={Boolean(fieldErrors.siteName)}
                    onChange={(e) => { setSiteName(e.target.value); clearField("siteName"); }}
                    className="input !min-h-[38px] text-[13.5px]"
                  />
                  <FieldError id="cfg-site-name-err">{fieldErrors.siteName}</FieldError>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label htmlFor="cfg-lat" className="mb-1 block text-xs font-semibold text-shell">Lintang</label>
                    <input
                      id="cfg-lat"
                      inputMode="decimal"
                      required
                      value={latText}
                      onChange={(e) => handleLatChange(e.target.value)}
                      className="input !min-h-[38px] text-[13px] tabular-nums"
                    />
                    <FieldError id="cfg-lat-err">{fieldErrors.lat}</FieldError>
                  </div>
                  <div>
                    <label htmlFor="cfg-lng" className="mb-1 block text-xs font-semibold text-shell">Bujur</label>
                    <input
                      id="cfg-lng"
                      inputMode="decimal"
                      required
                      value={lngText}
                      onChange={(e) => { setLngText(e.target.value); clearField("lng"); }}
                      className="input !min-h-[38px] text-[13px] tabular-nums"
                    />
                    <FieldError id="cfg-lng-err">{fieldErrors.lng}</FieldError>
                  </div>
                </div>
                <div>
                  <label htmlFor="cfg-radius" className="mb-1 block text-xs font-semibold text-shell">Radius (meter)</label>
                  <div className="flex items-center gap-2">
                    <input
                      id="cfg-radius"
                      type="number"
                      min={10}
                      max={5000}
                      required
                      value={radiusText}
                      onChange={(e) => { setRadiusText(e.target.value); clearField("radius"); }}
                      className="input !min-h-[38px] text-[13.5px] tabular-nums"
                    />
                    <span className="inline-flex min-h-[38px] shrink-0 items-center gap-1 rounded-md bg-success px-3 text-xs font-bold text-white">
                      <Icon name="tick" size={14} />
                      Aktif
                    </span>
                  </div>
                  <FieldError id="cfg-radius-err">{fieldErrors.radius}</FieldError>
                </div>
                <div className="rounded-lg border border-[#C9DCF2] bg-[#F3F8FE] px-3 py-2 text-[12px] text-shell">
                  Lokasi absensi dan tugas hanya valid dalam radius <strong className="tabular-nums">{Math.round(mapRadius)} meter</strong> dari titik pusat. Klik peta atau geser pin untuk memindahkan.
                </div>
              </div>
            </div>
          </section>

          <section className="panel overflow-hidden rounded-xl">
            <div className="flex items-center gap-2 bg-shell px-4 py-2.5 text-white">
              <Icon name="settings" size={17} />
              <h2 className="!text-[15px] !text-white">Pengaturan Operasional</h2>
            </div>
            <div className="space-y-3 p-4 text-[13.5px]">
              <div className="grid grid-cols-[140px_minmax(0,1fr)] items-center gap-3">
                <label htmlFor="ops-tz" className="font-semibold text-shell">Zona Waktu</label>
                <select id="ops-tz" value={ops.tz} onChange={(e) => setOps({ ...ops, tz: e.target.value })} className="input !min-h-[38px] text-[13px]">
                  <option value="WIB (UTC+7)">WIB (UTC+7)</option>
                  <option value="WITA (UTC+8)">WITA (UTC+8)</option>
                  <option value="WIT (UTC+9)">WIT (UTC+9)</option>
                </select>
              </div>
              <div className="grid grid-cols-[140px_minmax(0,1fr)] items-center gap-3">
                <label htmlFor="ops-fmt" className="font-semibold text-shell">Format Tanggal</label>
                <select id="ops-fmt" value={ops.dateFmt} onChange={(e) => setOps({ ...ops, dateFmt: e.target.value })} className="input !min-h-[38px] text-[13px]">
                  <option value="dd MMMM yyyy">dd MMMM yyyy</option>
                  <option value="dd/MM/yyyy">dd/MM/yyyy</option>
                  <option value="yyyy-MM-dd">yyyy-MM-dd</option>
                </select>
              </div>
              <div className="grid grid-cols-[140px_minmax(0,1fr)] items-center gap-3">
                <label htmlFor="ops-hrs" className="font-semibold text-shell">Jam Operasional</label>
                <select id="ops-hrs" value={ops.hours} onChange={(e) => setOps({ ...ops, hours: e.target.value })} className="input !min-h-[38px] text-[13px] tabular-nums">
                  <option value="07:00 – 23:00">07:00 – 23:00</option>
                  <option value="06:00 – 22:00">06:00 – 22:00</option>
                  <option value="24 Jam (3 Shift)">24 Jam (3 Shift)</option>
                </select>
              </div>
              <div className="grid grid-cols-[140px_minmax(0,1fr)] items-center gap-3">
                <label htmlFor="ops-photo" className="font-semibold text-shell">Batas Foto (maks.)</label>
                <select id="ops-photo" value={ops.maxPhotoMb} onChange={(e) => setOps({ ...ops, maxPhotoMb: e.target.value })} className="input !min-h-[38px] text-[13px]">
                  <option value="2 MB">2 MB</option>
                  <option value="5 MB">5 MB</option>
                  <option value="10 MB">10 MB</option>
                </select>
              </div>
              <div className="grid grid-cols-[140px_minmax(0,1fr)] items-center gap-3 pt-1">
                <span className="font-semibold text-shell">Simpan Otomatis</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={ops.autoSave}
                  onClick={() => setOps({ ...ops, autoSave: !ops.autoSave })}
                  className={`relative inline-flex h-7 w-12 cursor-pointer items-center rounded-full transition-colors ${ops.autoSave ? "bg-success" : "bg-outline"}`}
                >
                  <span className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${ops.autoSave ? "translate-x-6" : "translate-x-1"}`} />
                </button>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* Baris Tengah: Manajemen Peran & Bobot Penilaian Kinerja (KPI) */}
      {(tab === "umum" || tab === "pengguna" || tab === "kpi") && (
        <div className="grid gap-4 @5xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
          <section className="panel overflow-hidden rounded-xl">
            <div className="flex items-center gap-2 bg-shell px-4 py-2.5 text-white">
              <Icon name="people" size={17} />
              <h2 className="!text-[15px] !text-white">Manajemen Peran (Role)</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="table-flat !text-[12.5px]">
                <thead>
                  <tr>
                    <th scope="col" className="w-10 text-center">No</th>
                    <th scope="col">Peran</th>
                    <th scope="col">Hak Akses Utama</th>
                    <th scope="col" className="w-20 text-center">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {ROLES_INFO.map((r, i) => (
                    <tr key={r.name}>
                      <td className="text-center tabular-nums">{i + 1}</td>
                      <td className="whitespace-nowrap">
                        <span className={`inline-flex rounded-md px-2.5 py-0.5 font-semibold ${r.cls}`}>{r.name}</span>
                      </td>
                      <td>{r.access}</td>
                      <td className="text-center">
                        <span className="rounded-full bg-success-container px-2.5 py-0.5 text-[11.5px] font-semibold text-success-text">Aktif</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="panel overflow-hidden rounded-xl">
            <div className="flex items-center justify-between bg-shell px-4 py-2.5 text-white">
              <h2 className="flex items-center gap-2 !text-[15px] !text-white">
                <Icon name="chart" size={17} />
                Bobot Penilaian Kinerja (KPI)
              </h2>
              <span className="rounded bg-white/15 px-2 py-0.5 text-[11px] font-semibold">Rumus Aktif</span>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-5 p-4">
              <div className="relative h-36 w-36 shrink-0">
                <svg viewBox="0 0 160 160" className="h-full w-full -rotate-90" aria-hidden="true">
                  {(() => {
                    let start = 0;
                    return KPI_WEIGHTS.map((k) => {
                      const offset = -start;
                      start += k.weight;
                      return (
                        <circle
                          key={k.label}
                          cx="80"
                          cy="80"
                          r="56"
                          fill="none"
                          strokeWidth="24"
                          stroke={k.color}
                          pathLength={100}
                          strokeDasharray={`${k.weight - 0.8} 100`}
                          strokeDashoffset={offset}
                        />
                      );
                    });
                  })()}
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-[11px] text-muted">Total</span>
                  <span className="font-head text-[20px] font-bold leading-none text-shell">100%</span>
                </div>
              </div>
              <ul className="flex-1 space-y-2 text-[13px] tabular-nums">
                {KPI_WEIGHTS.map((k) => (
                  <li key={k.label} className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2">
                      <span className="h-3 w-3 shrink-0 rounded-sm" style={{ backgroundColor: k.color }} />
                      <span className="text-ink">{k.label}</span>
                    </span>
                    <span className="font-bold text-shell">{k.weight}%</span>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        </div>
      )}

      {/* Tab lain info ringkas */}
      {(tab === "notifikasi" || tab === "master" || tab === "log") && (
        <section className="panel rounded-xl p-5 text-sm text-muted">
          <p className="font-semibold text-shell">
            {tab === "notifikasi" ? "Preferensi Notifikasi" : tab === "master" ? "Master Data Operasional" : "Log Aktivitas Sistem"}
          </p>
          <p className="mt-1">
            {tab === "notifikasi"
              ? "Notifikasi real-time untuk insiden SOS dan laporan menunggu audit aktif secara otomatis di browser dan panel lonceng header."
              : tab === "master"
                ? "Pengelolaan Master Data Titik QR, Jadwal Shift, dan Data Petugas terintegrasi langsung melalui menu di sidebar kiri."
                : "Seluruh perubahan geofence dan verifikasi tugas tercatat dengan stempel waktu server Firestore (updatedBy & updatedAt)."}
          </p>
        </section>
      )}

      {/* Baris Bawah: Daftar Pengguna Sistem + Tombol Simpan Perubahan & Reset */}
      <div className="grid items-end gap-4 @5xl:grid-cols-[minmax(0,1.55fr)_auto]">
        <section className="panel overflow-hidden rounded-xl">
          <div className="flex flex-wrap items-center justify-between gap-2 bg-shell px-4 py-2.5 text-white">
            <h2 className="flex items-center gap-2 !text-[15px] !text-white">
              <Icon name="people" size={17} />
              Daftar Pengguna Sistem
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="search"
                aria-label="Cari pengguna sistem"
                placeholder="Cari nama, ID, atau peran..."
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                className="min-h-[34px] w-48 rounded-md border border-white/25 bg-white px-3 text-[12.5px] text-ink placeholder:text-muted focus:outline-none"
              />
              <Link
                to="/petugas"
                className="inline-flex min-h-[34px] items-center gap-1 rounded-md bg-primary px-3 text-[12.5px] font-semibold text-white hover:bg-success"
              >
                <Icon name="plus" size={15} />
                Tambah Pengguna
              </Link>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="table-flat !text-[12.5px]">
              <thead>
                <tr>
                  <th scope="col" className="w-10 text-center">No</th>
                  <th scope="col">Nama</th>
                  <th scope="col">ID / NIP</th>
                  <th scope="col">Peran</th>
                  <th scope="col">Unit</th>
                  <th scope="col">Status</th>
                  <th scope="col" className="w-20 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {filteredUsers.map((u, i) => (
                  <tr key={u.id}>
                    <td className="text-center tabular-nums">{i + 1}</td>
                    <th scope="row" className="!font-semibold">
                      <span className="flex items-center gap-2 whitespace-nowrap">
                        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-primary-container text-[11px] font-bold text-primary-onContainer">
                          {initials(u.nama)}
                        </span>
                        {u.nama}
                      </span>
                    </th>
                    <td className="tabular-nums text-muted">{u.nip || "-"}</td>
                    <td>
                      <span className="rounded bg-[#E2EEFC] px-2 py-0.5 text-[11.5px] font-semibold text-[#19539E]">
                        {ROLE_LABEL[u.role]}
                      </span>
                    </td>
                    <td>{divisionLabel(u.divisi)}</td>
                    <td>
                      <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${u.status === "ACTIVE" ? "bg-success-container text-success-text" : u.status === "PENDING" ? "bg-warning-container text-warning-text" : "bg-surface-2 text-muted"}`}>
                        {u.status === "ACTIVE" ? "Aktif" : u.status === "PENDING" ? "Menunggu" : "Nonaktif"}
                      </span>
                    </td>
                    <td className="text-center">
                      <Link to="/petugas" className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline">
                        Kelola
                      </Link>
                    </td>
                  </tr>
                ))}
                {filteredUsers.length === 0 && (
                  <tr><td colSpan={7} className="text-center text-muted">Belum ada pengguna ditemukan.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        <div className="no-print flex flex-wrap items-center justify-end gap-2.5">
          <button
            type="submit"
            disabled={saving || !isManager}
            className="inline-flex min-h-[46px] cursor-pointer items-center gap-2 rounded-lg bg-primary px-6 text-[14.5px] font-semibold text-white shadow-sm transition-colors hover:bg-shell disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Icon name="tick" size={18} />
            {saving ? "Menyimpan..." : "Simpan Perubahan"}
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex min-h-[46px] cursor-pointer items-center gap-2 rounded-lg border border-outline bg-surface px-5 text-[14.5px] font-semibold text-shell hover:bg-surface-2"
          >
            <Icon name="redo" size={18} />
            Reset
          </button>
        </div>
      </div>
    </form>
  );
}
