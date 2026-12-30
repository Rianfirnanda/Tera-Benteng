import { useEffect, useMemo, useState, type FormEvent } from "react";
import { doc, serverTimestamp, setDoc } from "firebase/firestore";
import { Circle, MapContainer, useMapEvents } from "react-leaflet";
import { db } from "../lib/firebase";
import { useAuth } from "../lib/AuthContext";
import { useOfficeConfig } from "../lib/hooks/useOfficeConfig";
import { useDemoMode } from "../lib/demoMode";
import { COLLECTIONS } from "../lib/types";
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
import { useSearchParams } from "react-router-dom";
import BrandingPanel from "../components/BrandingPanel";
import RolesPanel from "../components/RolesPanel";
import ShiftTypesPanel from "../components/ShiftTypesPanel";
import { FieldError, Notice, SkeletonRows } from "../components/ui";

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
type SettingTab = "umum" | "peran" | "shift" | "laporan";

export default function LokasiPage() {
  const { firebaseUser, can } = useAuth();
  const canSave = can("settings");
  const [demoMode] = useDemoMode();
  const pinColor = "#193F70";
  const live = useOfficeConfig();
  const [layerMode, setLayerMode] = useMapLayerMode();

  const [params] = useSearchParams();
  const [tab, setTab] = useState<SettingTab>(params.get("bagian") === "peran" ? "peran" : "umum");
  const [siteId, setSiteId] = useState<string>(OFFICE_CONFIG.siteId);
  const [siteName, setSiteName] = useState<string>(OFFICE_CONFIG.siteName);
  const [latText, setLatText] = useState<string>(String(OFFICE_CONFIG.lat));
  const [lngText, setLngText] = useState<string>(String(OFFICE_CONFIG.lng));
  const [radiusText, setRadiusText] = useState<string>(String(OFFICE_CONFIG.geofenceRadiusMeters));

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
    setFieldErrors({});
    setError(null);
    setNotice("Pengaturan dikembalikan ke nilai terakhir yang tersimpan.");
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    if (!canSave || !firebaseUser || saving) return;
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
      setNotice("Lokasi kerja disimpan. Aplikasi petugas langsung memakainya.");
    } catch (err) {
      setError(errorText(err));
    } finally {
      setSaving(false);
    }
  }

  const tabs: { id: SettingTab; label: string; icon: IconName }[] = [
    { id: "umum", label: "Lokasi kerja", icon: "pin" },
    { id: "peran", label: "Peran dan hak akses", icon: "people" },
    { id: "laporan", label: "Identitas laporan", icon: "photo" },
    ...(can("schedules") ? [{ id: "shift" as const, label: "Jenis shift", icon: "schedule" as const }] : []),
  ];

  return (
    <div className="space-y-4 @2xl:space-y-5">
      <h1>Pengaturan</h1>
      <div className="no-print flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Bagian pengaturan">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`inline-flex min-h-[44px] shrink-0 cursor-pointer items-center gap-2 rounded border px-4 text-sm font-semibold transition-colors ${
              tab === t.id ? "border-shell bg-shell text-white" : "border-outline bg-surface text-shell hover:bg-surface-2"
            }`}
          >
            <Icon name={t.icon} size={16} />{t.label}
          </button>
        ))}
      </div>

      {tab === "peran" && <RolesPanel />}
      {tab === "laporan" && <BrandingPanel />}
      {tab === "shift" && <ShiftTypesPanel />}
      {tab === "umum" && (live.loading ? <div className="panel"><SkeletonRows rows={5} /></div> : (
        <form onSubmit={handleSave} noValidate className="space-y-4">
          {live.error && <Notice tone="warning">Lokasi kerja gagal dimuat. Muat ulang halaman.</Notice>}
          {notice && <Notice tone="success">{notice}</Notice>}
          {error && <Notice tone="danger">{error}</Notice>}
          <section className="panel overflow-hidden">
            <div className="grid gap-4 p-4 @3xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
              <div
                role="region"
                aria-label="Peta interaktif geofence kantor"
                className="relative h-72 w-full @3xl:h-full @3xl:min-h-[380px] overflow-hidden rounded-lg border border-outline"
              >
                <MapContainer center={officeCenter} zoom={18} maxZoom={20} className="h-full w-full">
                  <BaseMapLayers mode={layerMode} />
                  <MapResizeGuard />
                  <MapSmoothCenter lat={mapLat} lng={mapLng} zoom={18} />
                  <MapControlBridge mode={layerMode} onChangeMode={setLayerMode} officeCenter={officeCenter} fitZoom={18} />
                  <MapClickPicker enabled={canSave} onPick={pick} />
                  <Circle center={officeCenter} radius={mapRadius} pathOptions={{ color: pinColor, fillColor: "#217B91", fillOpacity: 0.18, weight: 2 }} />
                  <DraggablePinMarker lat={mapLat} lng={mapLng} color={pinColor} onMove={pick} />
                </MapContainer>
              </div>

              <div className="space-y-3 text-sm">
                <div>
                  <label htmlFor="cfg-site-name" className="label">Nama tempat kerja</label>
                  <input
                    id="cfg-site-name"
                    required
                    value={siteName}
                    aria-invalid={Boolean(fieldErrors.siteName)}
                    onChange={(e) => { setSiteName(e.target.value); clearField("siteName"); }}
                    className="input"
                  />
                  <FieldError id="cfg-site-name-err">{fieldErrors.siteName}</FieldError>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label htmlFor="cfg-lat" className="label">Lintang</label>
                    <input
                      id="cfg-lat"
                      inputMode="decimal"
                      required
                      value={latText}
                      onChange={(e) => handleLatChange(e.target.value)}
                      className="input tabular-nums"
                    />
                    <FieldError id="cfg-lat-err">{fieldErrors.lat}</FieldError>
                  </div>
                  <div>
                    <label htmlFor="cfg-lng" className="label">Bujur</label>
                    <input
                      id="cfg-lng"
                      inputMode="decimal"
                      required
                      value={lngText}
                      onChange={(e) => { setLngText(e.target.value); clearField("lng"); }}
                      className="input tabular-nums"
                    />
                    <FieldError id="cfg-lng-err">{fieldErrors.lng}</FieldError>
                  </div>
                </div>
                <div>
                  <label htmlFor="cfg-radius" className="label">Radius absen (meter)</label>
                  <div className="flex items-center gap-2">
                    <input
                      id="cfg-radius"
                      type="number"
                      min={10}
                      max={5000}
                      required
                      value={radiusText}
                      onChange={(e) => { setRadiusText(e.target.value); clearField("radius"); }}
                      className="input tabular-nums"
                    />
                  </div>
                  <FieldError id="cfg-radius-err">{fieldErrors.radius}</FieldError>
                </div>
                <p className="text-sm text-muted">Klik peta atau geser pin untuk memindahkan titik.</p>
                <button type="button" disabled={locating} onClick={handleUseCurrentLocation} className="btn-secondary">
                  <Icon name="gps" size={18} />{locating ? "Mencari..." : "Pakai lokasi saya"}
                </button>
              </div>
            </div>
          </section>
          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" onClick={handleReset} className="btn-secondary btn-sm">Batalkan perubahan</button>
            <button type="submit" disabled={saving || !canSave} className="btn-primary btn-sm">{saving ? "Menyimpan..." : "Simpan"}</button>
          </div>
        </form>
      ))}
    </div>
  );
}
