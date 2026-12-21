import { useEffect, useState, type FormEvent } from "react";
import { doc, serverTimestamp, setDoc } from "firebase/firestore";
import { Circle, CircleMarker, MapContainer, Popup, TileLayer, useMapEvents } from "react-leaflet";
import { db } from "../lib/firebase";
import { useAuth } from "../lib/AuthContext";
import { useOfficeConfig } from "../lib/hooks/useOfficeConfig";
import { COLLECTIONS } from "../lib/types";
import { OFFICE_CONFIG, formatCoordinates, isValidLatLng } from "../utils/office";
import Icon from "../components/Icon";
import { SectionHeader, StatusChip } from "../components/ui";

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

export default function PengaturanPage() {
  const { firebaseUser, role } = useAuth();
  const isManager = role === "MANAGER";
  const live = useOfficeConfig();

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

  const parsedLat = Number(latText);
  const parsedLng = Number(lngText);
  const parsedRadius = Number(radiusText);
  const mapLat = isValidLatLng(parsedLat, parsedLng) ? parsedLat : live.latitude;
  const mapLng = isValidLatLng(parsedLat, parsedLng) ? parsedLng : live.longitude;
  const mapRadius =
    Number.isFinite(parsedRadius) && parsedRadius >= 10 && parsedRadius <= 5000
      ? parsedRadius
      : live.geofenceRadiusMeters;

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
        setNotice(
          `Koordinat GPS perangkat diambil (akurasi ±${Math.round(pos.coords.accuracy)} m). Klik Simpan untuk menerapkan ke Web & Android.`,
        );
        setLocating(false);
      },
      (err) => {
        setError(`Gagal membaca lokasi browser: ${err.message}`);
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 },
    );
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    if (!isManager || !firebaseUser || saving) return;

    const cleanSiteId = siteId.trim();
    const cleanSiteName = siteName.trim();
    if (cleanSiteId.length < 2 || cleanSiteName.length < 2) {
      setError("Site ID dan Nama Lokasi minimal 2 karakter.");
      return;
    }
    if (!isValidLatLng(parsedLat, parsedLng)) {
      setError("Koordinat Latitude/Longitude tidak valid.");
      return;
    }
    if (!Number.isFinite(parsedRadius) || parsedRadius < 10 || parsedRadius > 5000) {
      setError("Radius geofence harus antara 10 hingga 5000 meter.");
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
      setNotice(
        "Konfigurasi GPS & geofence berhasil disimpan ke Firestore. Web Dashboard dan Android Smart Shift Check-in akan memakai titik terbaru secara real-time.",
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan konfigurasi GPS.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1>Pengaturan GPS &amp; Geofence</h1>
          <p className="text-sm text-muted">
            Sinkronisasi titik pusat kantor &amp; radius geofence untuk Web Dashboard dan Android Smart Shift Check-in.
          </p>
        </div>
        <StatusChip
          label={live.isSyncedFromFirestore ? "Tersinkron Firestore" : "Memakai default bawaan"}
          icon={live.isSyncedFromFirestore ? "check" : "info"}
          tone={live.isSyncedFromFirestore ? "success" : "primary"}
        />
      </div>

      {live.error && (
        <div className="flex gap-2 rounded-md bg-warning-container p-3 text-sm text-warning-text">
          <Icon name="info" size={18} />
          Gagal memuat konfigurasi dari Firestore (sementara memakai default): {live.error}
        </div>
      )}

      {notice && (
        <div className="flex items-center gap-2 rounded-md bg-success-container p-3 text-xs font-medium text-success-text">
          <Icon name="check" size={16} />
          {notice}
        </div>
      )}

      {error && (
        <div role="alert" className="flex gap-2 rounded-md bg-danger-container p-3 text-xs text-danger-text">
          <Icon name="error" size={16} />
          {error}
        </div>
      )}

      <div className="grid items-stretch gap-4 lg:grid-cols-2">
        <form onSubmit={handleSave} className="card card-pad-lg flex flex-col justify-between space-y-4">
          <div className="space-y-4">
            <SectionHeader
              title="Titik Pusat Kantor (Smart Shift Check-in)"
              right={
                isManager && (
                  <button
                    type="button"
                    disabled={locating}
                    onClick={handleUseCurrentLocation}
                    className="btn-secondary btn-sm"
                  >
                    <Icon name="info" size={14} />
                    {locating ? "Membaca GPS..." : "Ambil Lokasi Saya"}
                  </button>
                )
              }
            />

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="cfg-site-id" className="label">
                  Site ID
                </label>
                <input
                  id="cfg-site-id"
                  required
                  disabled={!isManager}
                  value={siteId}
                  onChange={(e) => setSiteId(e.target.value)}
                  className="input !min-h-[42px] font-mono text-xs"
                />
              </div>
              <div>
                <label htmlFor="cfg-site-name" className="label">
                  Nama Kantor / Lokasi
                </label>
                <input
                  id="cfg-site-name"
                  required
                  disabled={!isManager}
                  value={siteName}
                  onChange={(e) => setSiteName(e.target.value)}
                  className="input !min-h-[42px]"
                />
              </div>
              <div>
                <label htmlFor="cfg-lat" className="label">
                  Latitude
                </label>
                <input
                  id="cfg-lat"
                  type="number"
                  step="0.000001"
                  required
                  disabled={!isManager}
                  value={latText}
                  onChange={(e) => setLatText(e.target.value)}
                  className="input !min-h-[42px] font-mono text-sm tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="cfg-lng" className="label">
                  Longitude
                </label>
                <input
                  id="cfg-lng"
                  type="number"
                  step="0.000001"
                  required
                  disabled={!isManager}
                  value={lngText}
                  onChange={(e) => setLngText(e.target.value)}
                  className="input !min-h-[42px] font-mono text-sm tabular-nums"
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="cfg-radius" className="label">
                  Radius Geofence Maksimal (meter, 10–5000)
                </label>
                <input
                  id="cfg-radius"
                  type="number"
                  min={10}
                  max={5000}
                  required
                  disabled={!isManager}
                  value={radiusText}
                  onChange={(e) => setRadiusText(e.target.value)}
                  className="input !min-h-[42px] tabular-nums"
                />
              </div>
            </div>

            <div className="rounded-md border border-outline bg-surface-2 p-3 text-xs text-muted">
              Dokumen Firestore: <code className="text-ink">app_config/office_geofence</code>. Klik pada
              peta di samping atau gunakan tombol <strong>Ambil Lokasi Saya</strong> untuk menentukan
              titik gedung kantor secara presisi.
            </div>
          </div>

          {isManager && (
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setLatText(String(OFFICE_CONFIG.lat));
                  setLngText(String(OFFICE_CONFIG.lng));
                  setRadiusText(String(OFFICE_CONFIG.geofenceRadiusMeters));
                }}
                className="btn-secondary btn-sm !min-h-[42px] !px-4"
              >
                Reset Default
              </button>
              <button disabled={saving} className="btn-primary btn-sm !min-h-[42px] !px-5">
                {saving ? "Menyimpan..." : "Simpan Konfigurasi GPS"}
              </button>
            </div>
          )}
        </form>

        <section className="card flex flex-col">
          <SectionHeader
            title="Pratinjau Radius Geofence"
            right={
              <span className="font-mono text-xs text-muted">
                {formatCoordinates(mapLat, mapLng)} · {mapRadius} m
              </span>
            }
          />
          <div className="h-80 w-full flex-1">
            <MapContainer
              center={[mapLat, mapLng]}
              zoom={17}
              className="h-full min-h-[320px] w-full rounded-md border border-outline"
              key={`${mapLat},${mapLng}`}
            >
              <TileLayer
                attribution="&copy; OpenStreetMap"
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              <MapClickPicker
                enabled={isManager}
                onPick={(lat, lng) => {
                  setLatText(String(lat));
                  setLngText(String(lng));
                  setNotice("Titik koordinat diperbarui dari peta. Klik Simpan untuk menerapkan.");
                }}
              />
              <Circle
                center={[mapLat, mapLng]}
                radius={mapRadius}
                pathOptions={{
                  color: "#1E4B8F",
                  fillColor: "#1E4B8F",
                  fillOpacity: 0.14,
                  weight: 2,
                  dashArray: "6 4",
                }}
              />
              <CircleMarker
                center={[mapLat, mapLng]}
                radius={7}
                pathOptions={{ color: "#1E4B8F", fillColor: "#1E4B8F", fillOpacity: 0.9 }}
              >
                <Popup>
                  <div className="text-xs">
                    <div className="font-semibold text-ink">{siteName}</div>
                    <div className="text-muted">Radius ≤ {mapRadius} m</div>
                    <div className="font-mono text-[11px] text-muted">
                      {formatCoordinates(mapLat, mapLng)}
                    </div>
                  </div>
                </Popup>
              </CircleMarker>
            </MapContainer>
          </div>
          <p className="mt-2.5 text-xs text-muted">
            {isManager
              ? "Tip: klik langsung pada lokasi gedung kantor di peta untuk memindahkan titik pusat."
              : "Hanya Manajer yang dapat mengubah konfigurasi titik GPS."}
          </p>
        </section>
      </div>
    </div>
  );
}
