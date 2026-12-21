import { useMemo } from "react";
import { Circle, CircleMarker, MapContainer, Popup } from "react-leaflet";
import { useStorageUrl } from "../lib/hooks/useStorageUrl";
import type { AttendanceLogDoc, WithId } from "../lib/types";
import {
  OFFICE_CONFIG,
  formatCoordinates,
  googleMapsUrl,
  isValidLatLng,
} from "../utils/office";
import {
  BaseMapLayers,
  MapControlBridge,
  MapResizeGuard,
  MapSmoothCenter,
  useMapLayerMode,
} from "./MapBase";

function SelfieThumb({ path, userName }: { path?: string; userName: string }) {
  const { url, loading, error, isLocalDevicePath } = useStorageUrl(path);
  if (!path) return null;

  return (
    <div className="mt-2 border-t border-outline pt-2">
      <div className="mb-1 text-[11px] font-semibold text-muted">Swafoto check-in</div>
      {loading && <div className="text-[11px] text-muted">Memuat swafoto...</div>}
      {isLocalDevicePath && (
        <div className="rounded bg-warning-container px-2 py-1 text-[11px] text-warning-text">
          Foto masih tersimpan lokal di perangkat petugas.
        </div>
      )}
      {!isLocalDevicePath && error && (
        <div className="rounded bg-danger-container px-2 py-1 text-[11px] text-danger-text">
          Gagal memuat swafoto.
        </div>
      )}
      {url && (
        <a
          href={url}
          target="_blank"
          rel="noreferrer"
          className="block overflow-hidden rounded border border-outline"
        >
          <img
            src={url}
            alt={`Swafoto ${userName}`}
            className="h-28 w-full bg-surface-2 object-cover"
          />
        </a>
      )}
    </div>
  );
}

export interface GeofenceOfficeTarget {
  siteName: string;
  latitude: number;
  longitude: number;
  geofenceRadiusMeters: number;
}

export default function GeofenceMap({
  logs,
  office,
}: {
  logs: WithId<AttendanceLogDoc>[];
  office?: GeofenceOfficeTarget;
}) {
  const [layerMode, setLayerMode] = useMapLayerMode();

  const officeLat = office?.latitude ?? OFFICE_CONFIG.lat;
  const officeLng = office?.longitude ?? OFFICE_CONFIG.lng;
  const officeCenter = useMemo<[number, number]>(
    () => [officeLat, officeLng],
    [officeLat, officeLng],
  );
  const officeName = office?.siteName || OFFICE_CONFIG.siteName;
  const officeRadius = office?.geofenceRadiusMeters ?? OFFICE_CONFIG.geofenceRadiusMeters;

  const validLogs = useMemo(
    () => logs.filter((l) => isValidLatLng(l.latitude, l.longitude)),
    [logs],
  );
  const fitPoints = useMemo<[number, number][]>(
    () => validLogs.map((l) => [l.latitude, l.longitude]),
    [validLogs],
  );

  return (
    <div className="relative h-72 w-full overflow-hidden rounded-md border border-outline sm:h-80 lg:h-96">
      <MapContainer
        center={officeCenter}
        zoom={17}
        maxZoom={20}
        className="h-full w-full"
      >
        <BaseMapLayers mode={layerMode} />
        <MapResizeGuard />
        <MapSmoothCenter lat={officeLat} lng={officeLng} zoom={17} />
        <MapControlBridge
          mode={layerMode}
          onChangeMode={setLayerMode}
          officeCenter={officeCenter}
          fitPoints={fitPoints}
          fitZoom={17}
        />

        {/* Titik pusat kantor BPS & radius geofence (tersinkron dengan Firestore app_config/office_geofence) */}
        <Circle
          center={officeCenter}
          radius={officeRadius}
          pathOptions={{
            color: "#1E4B8F",
            fillColor: "#1E4B8F",
            fillOpacity: 0.12,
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
              <div className="font-semibold text-ink">{officeName}</div>
              <div className="text-muted">Radius geofence ≤ {officeRadius} m</div>
              <div className="font-mono text-[11px] text-muted">
                {formatCoordinates(officeLat, officeLng)}
              </div>
              <a
                href={googleMapsUrl(officeLat, officeLng)}
                target="_blank"
                rel="noreferrer"
                className="inline-block pt-0.5 text-[11px] font-semibold text-primary hover:underline"
              >
                Buka di Google Maps ↗
              </a>
            </div>
          </Popup>
        </CircleMarker>

        {/* Pin lokasi check-in petugas hari ini */}
        {validLogs.map((l) => {
          const bad = l.mockDetected || !l.insideGeofence;
          const color = bad ? "#C2413B" : "#2E7D5B";
          const statusText = l.mockDetected
            ? "Mock location terdeteksi"
            : !l.insideGeofence
              ? "Di luar area kantor"
              : "Dalam area kantor";
          return (
            <CircleMarker
              key={l.id}
              center={[l.latitude, l.longitude]}
              radius={8}
              pathOptions={{ color: "#ffffff", fillColor: color, fillOpacity: 0.92, weight: 2 }}
            >
              <Popup maxWidth={260} minWidth={190}>
                <div className="text-xs leading-snug text-ink">
                  <div className="font-semibold">{l.userName}</div>
                  <div className="text-[11px] text-muted">
                    {l.division === "SECURITY" ? "Security" : "Cleaning"} · NIP {l.nip}
                  </div>
                  <div className="mt-1 tabular-nums">
                    Masuk: <b>{l.checkInTimeLabel}</b>
                    {l.checkOutTimeLabel ? ` · Keluar: ${l.checkOutTimeLabel}` : ""}
                  </div>
                  <div className="tabular-nums text-muted">
                    Jarak: {l.gpsDistanceMeters} m · {formatCoordinates(l.latitude, l.longitude)}
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                        bad
                          ? "bg-danger-container text-danger-text"
                          : "bg-success-container text-success-text"
                      }`}
                    >
                      {statusText}
                    </span>
                    <a
                      href={googleMapsUrl(l.latitude, l.longitude)}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[11px] font-semibold text-primary hover:underline"
                    >
                      Google Maps ↗
                    </a>
                  </div>
                  <SelfieThumb path={l.selfieRef} userName={l.userName} />
                </div>
              </Popup>
            </CircleMarker>
          );
        })}
      </MapContainer>
    </div>
  );
}
