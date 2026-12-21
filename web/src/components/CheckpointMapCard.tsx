import { useMemo } from "react";
import { Circle, CircleMarker, MapContainer, Popup, useMapEvents } from "react-leaflet";
import type { CheckpointDoc, WithId } from "../lib/types";
import {
  formatCoordinates,
  googleMapsUrl,
  haversineDistanceMeters,
  isValidLatLng,
} from "../utils/office";
import Icon from "./Icon";
import {
  BaseMapLayers,
  DraggablePinMarker,
  MapControlBridge,
  MapResizeGuard,
  MapSmoothCenter,
  useMapLayerMode,
} from "./MapBase";
import { DivisionChip, SectionHeader, StatusChip } from "./ui";

interface OfficeTarget {
  siteName: string;
  latitude: number;
  longitude: number;
  geofenceRadiusMeters: number;
}

function MapClickHandler({
  enabled,
  onPick,
}: {
  enabled: boolean;
  onPick: (lat: number, lng: number) => void;
}) {
  useMapEvents({
    click(e) {
      if (!enabled) return;
      onPick(Number(e.latlng.lat.toFixed(6)), Number(e.latlng.lng.toFixed(6)));
    },
  });
  return null;
}

/**
 * Peta interaktif titik QR ruangan:
 * - Mendukung mode Satelit+ (default), Satelit, dan Jalan
 * - Menampilkan seluruh checkpoint yang sudah punya koordinat GPS
 * - Klik langsung di peta atau tekan "Tambah dari GPS Saya" untuk membuka form QR otomatis
 */
export function CheckpointMapCard({
  checkpoints,
  office,
  locating,
  pickMode,
  onTogglePickMode,
  onAddAtCoords,
  onAddFromMyGps,
  onPreviewQr,
  onEdit,
}: {
  checkpoints: WithId<CheckpointDoc>[];
  office: OfficeTarget;
  locating: boolean;
  pickMode: boolean;
  onTogglePickMode: () => void;
  onAddAtCoords: (lat: number, lng: number) => void;
  onAddFromMyGps: () => void;
  onPreviewQr: (cp: WithId<CheckpointDoc>) => void;
  onEdit: (cp: WithId<CheckpointDoc>) => void;
}) {
  const [layerMode, setLayerMode] = useMapLayerMode();

  const officeCenter = useMemo<[number, number]>(
    () => [office.latitude, office.longitude],
    [office.latitude, office.longitude],
  );
  const pinned = useMemo(
    () => checkpoints.filter((c) => isValidLatLng(c.latitude, c.longitude)),
    [checkpoints],
  );
  const fitPoints = useMemo<[number, number][]>(
    () => pinned.map((c) => [c.latitude as number, c.longitude as number]),
    [pinned],
  );
  const missingCount = checkpoints.length - pinned.length;

  return (
    <section className="card space-y-3">
      <SectionHeader
        title="Peta Titik QR Ruangan (Mode Satelit & Presisi GPS)"
        right={
          <div className="flex flex-wrap items-center gap-2">
            <StatusChip
              label={`${pinned.length} terpetakan`}
              icon="pin"
              tone={pinned.length > 0 ? "success" : "neutral"}
            />
            {missingCount > 0 && (
              <StatusChip
                label={`${missingCount} belum ada GPS`}
                icon="info"
                tone="warning"
              />
            )}
          </div>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-outline bg-canvas px-3 py-2">
        <p className="text-xs text-muted">
          {pickMode ? (
            <span className="font-semibold text-primary">
              Mode aktif: klik langsung atap/pintu ruangan di peta satelit untuk membuat titik QR baru otomatis.
            </span>
          ) : (
            "Aktifkan mode klik peta atau gunakan GPS perangkat untuk langsung menambahkan QR pada koordinat ruangan."
          )}
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={locating}
            onClick={onAddFromMyGps}
            className="btn-secondary btn-sm !min-h-[38px]"
          >
            <Icon name="gps" size={14} />
            {locating ? "Membaca GPS..." : "Tambah dari GPS Saya"}
          </button>
          <button
            type="button"
            onClick={onTogglePickMode}
            className={
              pickMode
                ? "btn-primary btn-sm !min-h-[38px]"
                : "btn-secondary btn-sm !min-h-[38px]"
            }
          >
            <Icon name="pin" size={14} />
            {pickMode ? "Batal Pilih di Peta" : "Klik Peta untuk Tambah QR"}
          </button>
        </div>
      </div>

      <div
        className={`relative h-72 w-full overflow-hidden rounded-md border border-outline sm:h-80 lg:h-96 ${
          pickMode ? "cursor-crosshair" : ""
        }`}
      >
        <MapContainer
          center={officeCenter}
          zoom={18}
          maxZoom={20}
          className="h-full w-full"
        >
          <BaseMapLayers mode={layerMode} />
          <MapResizeGuard />
          <MapSmoothCenter lat={office.latitude} lng={office.longitude} zoom={18} />
          <MapControlBridge
            mode={layerMode}
            onChangeMode={setLayerMode}
            officeCenter={officeCenter}
            fitPoints={fitPoints}
            fitZoom={18}
          />
          <MapClickHandler enabled={pickMode} onPick={onAddAtCoords} />

          {/* Area geofence kantor */}
          <Circle
            center={officeCenter}
            radius={office.geofenceRadiusMeters}
            pathOptions={{
              color: "#1E4B8F",
              fillColor: "#1E4B8F",
              fillOpacity: 0.1,
              weight: 2,
              dashArray: "6 4",
            }}
          />
          <CircleMarker
            center={officeCenter}
            radius={6}
            pathOptions={{ color: "#ffffff", fillColor: "#1E4B8F", fillOpacity: 0.95, weight: 2 }}
          >
            <Popup>
              <div className="space-y-1 text-xs">
                <div className="font-semibold text-ink">{office.siteName}</div>
                <div className="text-muted">Pusat kantor · radius ≤ {office.geofenceRadiusMeters} m</div>
                <div className="font-mono text-[10px] text-muted">
                  {formatCoordinates(office.latitude, office.longitude)}
                </div>
                <a
                  href={googleMapsUrl(office.latitude, office.longitude)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-block text-[11px] font-semibold text-primary hover:underline"
                >
                  Buka di Google Maps ↗
                </a>
              </div>
            </Popup>
          </CircleMarker>

          {/* Pin & radius scan tiap titik QR ruangan */}
          {pinned.map((cp) => {
            const lat = cp.latitude as number;
            const lng = cp.longitude as number;
            const radius = cp.radiusMeters ?? 25;
            const dist = Math.round(
              haversineDistanceMeters(office.latitude, office.longitude, lat, lng),
            );
            const color = cp.division === "SECURITY" ? "#2E7D5B" : "#1E4B8F";
            return (
              <CircleMarker
                key={cp.id}
                center={[lat, lng]}
                radius={8}
                pathOptions={{ color: "#ffffff", fillColor: color, fillOpacity: 0.92, weight: 2 }}
              >
                <Popup minWidth={200} maxWidth={260}>
                  <div className="space-y-1.5 text-xs text-ink">
                    <div className="font-bold">{cp.title}</div>
                    <div className="text-[11px] text-muted">{cp.area}</div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <DivisionChip division={cp.division} />
                      <span className="font-mono text-[10px] font-semibold text-ink">
                        {cp.qrCode}
                      </span>
                    </div>
                    <div className="font-mono text-[10px] text-muted">
                      {formatCoordinates(lat, lng)} · scan ≤ {radius} m
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-muted">
                      <span>{dist} m dari pusat kantor</span>
                      <a
                        href={googleMapsUrl(lat, lng)}
                        target="_blank"
                        rel="noreferrer"
                        className="font-semibold text-primary hover:underline"
                      >
                        Google Maps ↗
                      </a>
                    </div>
                    <div className="flex gap-1.5 pt-1">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onPreviewQr(cp);
                        }}
                        className="btn-primary btn-sm !min-h-[30px] !px-2.5 !text-[11px]"
                      >
                        <Icon name="print" size={12} />
                        QR / Cetak
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onEdit(cp);
                        }}
                        className="btn-secondary btn-sm !min-h-[30px] !px-2.5 !text-[11px]"
                      >
                        Edit
                      </button>
                    </div>
                  </div>
                </Popup>
              </CircleMarker>
            );
          })}
        </MapContainer>
      </div>
    </section>
  );
}

/** Mini map picker di dalam modal tambah/edit checkpoint dengan pin yang dapat digeser. */
export function MiniCoordPickerMap({
  lat,
  lng,
  radiusMeters,
  office,
  onPick,
}: {
  lat: number | null;
  lng: number | null;
  radiusMeters: number;
  office: OfficeTarget;
  onPick: (lat: number, lng: number) => void;
}) {
  const [layerMode, setLayerMode] = useMapLayerMode();
  const officeCenter = useMemo<[number, number]>(
    () => [office.latitude, office.longitude],
    [office.latitude, office.longitude],
  );
  const centerLat = lat ?? office.latitude;
  const centerLng = lng ?? office.longitude;
  const hasPin = lat !== null && lng !== null && isValidLatLng(lat, lng);

  return (
    <div className="relative h-56 w-full overflow-hidden rounded-md border border-outline sm:h-64">
      <MapContainer
        center={[centerLat, centerLng]}
        zoom={19}
        maxZoom={20}
        className="h-full w-full cursor-crosshair"
      >
        <BaseMapLayers mode={layerMode} />
        <MapResizeGuard />
        <MapSmoothCenter lat={centerLat} lng={centerLng} zoom={19} />
        <MapControlBridge
          mode={layerMode}
          onChangeMode={setLayerMode}
          officeCenter={officeCenter}
          fitZoom={18}
        />
        <MapClickHandler enabled onPick={onPick} />

        {/* Lingkaran batas kantor */}
        <Circle
          center={officeCenter}
          radius={office.geofenceRadiusMeters}
          pathOptions={{
            color: "#ffffff",
            fillColor: "#1E4B8F",
            fillOpacity: 0.08,
            weight: 1.5,
            dashArray: "5 4",
          }}
        />

        {/* Pin draggable & radius scan ruangan */}
        {hasPin && (
          <>
            <Circle
              center={[lat as number, lng as number]}
              radius={radiusMeters}
              pathOptions={{
                color: "#1E4B8F",
                fillColor: "#1E4B8F",
                fillOpacity: 0.2,
                weight: 2,
              }}
            />
            <DraggablePinMarker
              lat={lat as number}
              lng={lng as number}
              color="#1E4B8F"
              onMove={onPick}
            />
          </>
        )}
      </MapContainer>
    </div>
  );
}
