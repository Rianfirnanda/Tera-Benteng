import { useEffect, useMemo, useState, type FormEvent } from "react";
import { doc, serverTimestamp, setDoc } from "firebase/firestore";
import { Circle, MapContainer, useMapEvents } from "react-leaflet";
import { db } from "../lib/firebase";
import { useAuth } from "../lib/AuthContext";
import { useOfficeConfig } from "../lib/hooks/useOfficeConfig";
import { COLLECTIONS } from "../lib/types";
import {
  OFFICE_CONFIG,
  isValidLatLng,
  parseCoordPair,
} from "../utils/office";
import { errorText } from "../lib/errors";
import {
  BaseMapLayers,
  DraggablePinMarker,
  MapControlBridge,
  MapResizeGuard,
  MapSmoothCenter,
  useMapLayerMode,
} from "../components/MapBase";
import { useTheme } from "../lib/theme";
import { FieldError, Notice, PageHeader, SkeletonRows } from "../components/ui";

function MapClickPicker({
  onPick,
  enabled,
}: {
  onPick: (lat: number, lng: number) => void;
  enabled: boolean;
}) {
  useMapEvents({
    click(e) {
      if (!enabled) return;
      onPick(Number(e.latlng.lat.toFixed(6)), Number(e.latlng.lng.toFixed(6)));
    },
  });
  return null;
}

type LokasiFieldErrors = {
  siteName?: string;
  radius?: string;
  lat?: string;
  lng?: string;
};

export default function LokasiPage() {
  const { firebaseUser, role } = useAuth();
  const isManager = role === "MANAGER";
  const [theme] = useTheme();
  const pinColor = theme === "tera" ? "#0D4F45" : "#0B5C9E";
  const live = useOfficeConfig();
  const [layerMode, setLayerMode] = useMapLayerMode();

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
        setNotice("Lokasi Anda sudah dipilih. Tekan Simpan.");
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

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    if (!isManager || !firebaseUser || saving) return;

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
      if (!Number.isFinite(parsedLat) || parsedLat < -90 || parsedLat > 90) {
        errs.lat = "Lintang tidak valid, contoh: -3.719684";
      }
      if (!Number.isFinite(parsedLng) || parsedLng < -180 || parsedLng > 180) {
        errs.lng = "Bujur tidak valid, contoh: 102.317756";
      }
      if (!errs.lat && !errs.lng) {
        errs.lat = "Koordinat tidak valid";
      }
    }

    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      setError(null);
      setNotice(null);
      const firstId = errs.radius
        ? "cfg-radius"
        : errs.siteName
          ? "cfg-site-name"
          : errs.lat
            ? "cfg-lat"
            : "cfg-lng";
      document.getElementById(firstId)?.focus();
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
      setNotice("Lokasi kantor disimpan");
    } catch (err) {
      setError(errorText(err));
    } finally {
      setSaving(false);
    }
  }

  if (live.loading) {
    return (
      <div className="space-y-4">
        <PageHeader title="Lokasi kantor" />
        <div className="panel"><SkeletonRows rows={4} /></div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <PageHeader title="Lokasi kantor" />
      <p className="text-muted">Petugas hanya bisa absen di dalam lingkaran ini. Klik peta atau geser pin untuk memindahkan.</p>
      {live.error && <Notice tone="warning">Pengaturan gagal dimuat. Muat ulang halaman.</Notice>}
      <div
        role="region"
        aria-label="Peta batas lokasi kantor"
        className="relative h-[46vh] min-h-[300px] w-full overflow-hidden rounded-md border border-outline"
      >
        <MapContainer center={officeCenter} zoom={18} maxZoom={20} className="h-full w-full">
          <BaseMapLayers mode={layerMode} />
          <MapResizeGuard />
          <MapSmoothCenter lat={mapLat} lng={mapLng} zoom={18} />
          <MapControlBridge mode={layerMode} onChangeMode={setLayerMode} officeCenter={officeCenter} fitZoom={18} />
          <MapClickPicker enabled={isManager} onPick={pick} />
          <Circle center={officeCenter} radius={mapRadius} pathOptions={{ color: pinColor, fillColor: pinColor, fillOpacity: 0.16, weight: 2 }} />
          <DraggablePinMarker lat={mapLat} lng={mapLng} color={pinColor} onMove={pick} />
        </MapContainer>
      </div>
      <p className="text-sm tabular-nums text-muted">
        Titik aktif: {mapLat.toFixed(6)}, {mapLng.toFixed(6)} · radius {Math.round(mapRadius)} m
      </p>
      <form onSubmit={handleSave} noValidate className="box space-y-4">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor="cfg-radius" className="label">Jarak absen maksimal (m)</label>
            <input
              id="cfg-radius"
              type="number"
              min={10}
              max={5000}
              required
              value={radiusText}
              aria-invalid={Boolean(fieldErrors.radius)}
              aria-describedby={fieldErrors.radius ? "cfg-radius-err" : undefined}
              onChange={(e) => { setRadiusText(e.target.value); clearField("radius"); }}
              className="input tabular-nums"
            />
            <FieldError id="cfg-radius-err">{fieldErrors.radius}</FieldError>
          </div>
          <div>
            <label htmlFor="cfg-site-name" className="label">Nama kantor</label>
            <input
              id="cfg-site-name"
              required
              value={siteName}
              aria-invalid={Boolean(fieldErrors.siteName)}
              aria-describedby={fieldErrors.siteName ? "cfg-site-name-err" : undefined}
              onChange={(e) => { setSiteName(e.target.value); clearField("siteName"); }}
              className="input"
            />
            <FieldError id="cfg-site-name-err">{fieldErrors.siteName}</FieldError>
          </div>
          <div>
            <label htmlFor="cfg-lat" className="label">Lintang</label>
            <input
              id="cfg-lat"
              inputMode="decimal"
              required
              value={latText}
              aria-invalid={Boolean(fieldErrors.lat)}
              aria-describedby={fieldErrors.lat ? "cfg-lat-err" : undefined}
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
              aria-invalid={Boolean(fieldErrors.lng)}
              aria-describedby={fieldErrors.lng ? "cfg-lng-err" : undefined}
              onChange={(e) => { setLngText(e.target.value); clearField("lng"); }}
              className="input tabular-nums"
            />
            <FieldError id="cfg-lng-err">{fieldErrors.lng}</FieldError>
          </div>
        </div>
        {notice && <Notice tone="success">{notice}</Notice>}
        {error && <Notice tone="danger">{error}</Notice>}
        <div className="flex flex-wrap gap-3">
          <button disabled={saving} className="btn-primary sm:!w-auto sm:!px-10">{saving ? "Menyimpan..." : "Simpan"}</button>
          <button type="button" disabled={locating} onClick={handleUseCurrentLocation} className="btn-secondary sm:!w-auto">{locating ? "Mencari lokasi..." : "Pakai lokasi saya"}</button>
        </div>
      </form>
    </div>
  );
}
