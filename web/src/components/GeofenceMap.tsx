import { Circle, CircleMarker, MapContainer, Popup, TileLayer } from "react-leaflet";
import { useStorageUrl } from "../lib/hooks/useStorageUrl";
import type { AttendanceLogDoc, WithId } from "../lib/types";
import { OFFICE_CONFIG, formatCoordinates, isValidLatLng } from "../utils/office";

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
        <a href={url} target="_blank" rel="noreferrer" className="block overflow-hidden rounded border border-outline">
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
  const officeCenter: [number, number] = [
    office?.latitude ?? OFFICE_CONFIG.lat,
    office?.longitude ?? OFFICE_CONFIG.lng,
  ];
  const officeName = office?.siteName || OFFICE_CONFIG.siteName;
  const officeRadius = office?.geofenceRadiusMeters ?? OFFICE_CONFIG.geofenceRadiusMeters;

  const validLogs = logs.filter((l) => isValidLatLng(l.latitude, l.longitude));
  const center: [number, number] = validLogs.length
    ? [validLogs[0].latitude, validLogs[0].longitude]
    : officeCenter;

  return (
    <MapContainer
      center={center}
      zoom={17}
      className="h-72 w-full rounded-md border border-outline sm:h-80"
      key={`${center.join(",")}-${officeCenter.join(",")}-${officeRadius}`}
    >
      <TileLayer
        attribution="&copy; OpenStreetMap"
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />

      {/* Titik pusat kantor BPS & radius geofence (tersinkron dengan Firestore app_config/office_geofence) */}
      <Circle
        center={officeCenter}
        radius={officeRadius}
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
        pathOptions={{ color: "#1E4B8F", fillColor: "#1E4B8F", fillOpacity: 0.9 }}
      >
        <Popup>
          <div className="text-xs">
            <div className="font-semibold text-ink">{officeName}</div>
            <div className="text-muted">Radius geofence ≤ {officeRadius} m</div>
            <div className="mt-0.5 font-mono text-[11px] text-muted">
              {formatCoordinates(officeCenter[0], officeCenter[1])}
            </div>
          </div>
        </Popup>
      </CircleMarker>

      {/* Pin lokasi check-in petugas hari ini */}
      {validLogs.map((l) => {
        const bad = l.mockDetected || !l.insideGeofence;
        const color = bad ? "#C2413B" : "#2E7D5B"; // danger / success dari tema Android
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
            pathOptions={{ color, fillColor: color, fillOpacity: 0.78, weight: 2 }}
          >
            <Popup maxWidth={260} minWidth={200}>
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
                <div
                  className={`mt-1.5 inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                    bad
                      ? "bg-danger-container text-danger-text"
                      : "bg-success-container text-success-text"
                  }`}
                >
                  {statusText}
                </div>
                <SelfieThumb path={l.selfieRef} userName={l.userName} />
              </div>
            </Popup>
          </CircleMarker>
        );
      })}
    </MapContainer>
  );
}
