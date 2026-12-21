import { CircleMarker, MapContainer, Popup, TileLayer } from "react-leaflet";
import type { AttendanceLogDoc, WithId } from "../lib/types";

// Fallback: sekitar Bengkulu Tengah (Karang Tinggi). Ganti dengan koordinat kantor di Pengaturan.
const DEFAULT_CENTER: [number, number] = [-3.7, 102.3];

export default function GeofenceMap({ logs }: { logs: WithId<AttendanceLogDoc>[] }) {
  const center: [number, number] = logs.length
    ? [logs[0].latitude, logs[0].longitude]
    : DEFAULT_CENTER;

  return (
    <MapContainer center={center} zoom={15} className="h-72 w-full rounded-md border border-outline sm:h-80" key={center.join(",")}>
      <TileLayer
        attribution='&copy; OpenStreetMap'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      {logs.map((l) => {
        const bad = l.mockDetected || !l.insideGeofence;
        const color = bad ? "#C2413B" : "#2E7D5B"; // danger / success dari tema Android
        return (
          <CircleMarker
            key={l.id}
            center={[l.latitude, l.longitude]}
            radius={8}
            pathOptions={{ color, fillColor: color, fillOpacity: 0.7 }}
          >
            <Popup>
              <b>{l.userName}</b>
              <br />
              {l.checkInTimeLabel} · {l.gpsDistanceMeters} m
              {l.mockDetected && <div style={{ color: "#A32F2A" }}>Mock location terdeteksi</div>}
              {!l.insideGeofence && <div style={{ color: "#A32F2A" }}>Di luar geofence</div>}
            </Popup>
          </CircleMarker>
        );
      })}
    </MapContainer>
  );
}
