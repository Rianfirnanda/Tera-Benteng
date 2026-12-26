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
import { Empty, Notice, PageHeader } from "../components/ui";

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

export default function LokasiPage() {
  const { firebaseUser, role } = useAuth();
  const isManager = role === "MANAGER";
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

  function handleLatChange(raw: string) {
    const pair = parseCoordPair(raw);
    if (pair) {
      setLatText(String(pair.lat));
      setLngText(String(pair.lng));
      setError(null);
      
      return;
    }
    setLatText(raw);
  }

  function handleUseCurrentLocation() {
    if (!navigator.geolocation) {
      setError("Browser tidak mendukung pembacaan GPS (Geolocation).");
      return;
    }
    setLocating(true);
    setError(null);
    setNotice(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatText(pos.coords.latitude.toFixed(6));
        setLngText(pos.coords.longitude.toFixed(6));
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
    setNotice(null);
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    if (!isManager || !firebaseUser || saving) return;

    const cleanSiteId = siteId.trim();
    const cleanSiteName = siteName.trim();
    if (cleanSiteId.length < 2 || cleanSiteName.length < 2) {
      setError("Nama kantor belum diisi.");
      return;
    }
    if (!isValidLatLng(parsedLat, parsedLng)) {
      setError("Koordinat tidak valid. Contoh: -3.719684, 102.317756");
      return;
    }
    if (!Number.isFinite(parsedRadius) || parsedRadius < 10 || parsedRadius > 5000) {
      setError("Jarak harus antara 10 sampai 5000 meter.");
      return;
    }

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
      setNotice("Lokasi kantor disimpan.");
    } catch (err) {
      setError(errorText(err));
    } finally {
      setSaving(false);
    }
  }

  if (live.loading) return <Empty>Memuat...</Empty>;

  return (
    <div className="space-y-4">
      <PageHeader title="Lokasi kantor" />
      <p className="text-muted">Petugas hanya bisa absen di dalam lingkaran ini. Klik peta atau geser pin untuk memindahkan.</p>
      {live.error && <Notice tone="warning">Pengaturan gagal dimuat. Muat ulang halaman.</Notice>}
      <div className="relative h-[46vh] min-h-[300px] w-full overflow-hidden rounded-md border border-outline">
        <MapContainer center={officeCenter} zoom={18} maxZoom={20} className="h-full w-full">
          <BaseMapLayers mode={layerMode} />
          <MapResizeGuard />
          <MapSmoothCenter lat={mapLat} lng={mapLng} zoom={18} />
          <MapControlBridge mode={layerMode} onChangeMode={setLayerMode} officeCenter={officeCenter} fitZoom={18} />
          <MapClickPicker enabled={isManager} onPick={pick} />
          <Circle center={officeCenter} radius={mapRadius} pathOptions={{ color: "#1E4B8F", fillColor: "#1E4B8F", fillOpacity: 0.16, weight: 2 }} />
          <DraggablePinMarker lat={mapLat} lng={mapLng} color="#1E4B8F" onMove={pick} />
        </MapContainer>
      </div>
      <form onSubmit={handleSave} className="card card-pad-lg space-y-4">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor="cfg-radius" className="label">Jarak absen maksimal (m)</label>
            <input id="cfg-radius" type="number" min={10} max={5000} required value={radiusText} onChange={(e) => setRadiusText(e.target.value)} className="input tabular-nums" />
          </div>
          <div>
            <label htmlFor="cfg-site-name" className="label">Nama kantor</label>
            <input id="cfg-site-name" required value={siteName} onChange={(e) => setSiteName(e.target.value)} className="input" />
          </div>
          <div>
            <label htmlFor="cfg-lat" className="label">Lintang</label>
            <input id="cfg-lat" inputMode="decimal" required value={latText} onChange={(e) => handleLatChange(e.target.value)} className="input tabular-nums" />
          </div>
          <div>
            <label htmlFor="cfg-lng" className="label">Bujur</label>
            <input id="cfg-lng" inputMode="decimal" required value={lngText} onChange={(e) => setLngText(e.target.value)} className="input tabular-nums" />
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
