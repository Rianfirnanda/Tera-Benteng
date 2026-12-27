import { useMemo } from "react";
import { Circle, CircleMarker, MapContainer, Popup } from "react-leaflet";
import { useOfficeConfig } from "../lib/hooks/useOfficeConfig";
import type { AttendanceLogDoc, WithId } from "../lib/types";
import { clock } from "../utils/date";
import { isValidLatLng } from "../utils/office";
import { BaseMapLayers, MapControlBridge, MapResizeGuard, MapSmoothCenter, useMapLayerMode } from "./MapBase";
import { divisionLabel } from "./ui";

/** Tempat petugas absen hari ini terhadap lingkaran kantor. */
export default function StaffMap({ logs }: { logs: WithId<AttendanceLogDoc>[] }) {
  const office = useOfficeConfig();
  const [mode, setMode] = useMapLayerMode();
  const center = useMemo<[number, number]>(() => [office.latitude, office.longitude], [office.latitude, office.longitude]);
  const shown = logs.filter((l) => isValidLatLng(l.latitude, l.longitude));
  return (
    <div className="relative h-72 w-full overflow-hidden rounded border border-outline @3xl:h-80">
      <MapContainer center={center} zoom={17} maxZoom={20} className="h-full w-full">
        <BaseMapLayers mode={mode} />
        <MapResizeGuard />
        <MapSmoothCenter lat={center[0]} lng={center[1]} zoom={17} />
        <MapControlBridge mode={mode} onChangeMode={setMode} officeCenter={center} fitPoints={shown.map((l) => [l.latitude, l.longitude])} fitZoom={17} />
        <Circle center={center} radius={office.geofenceRadiusMeters} pathOptions={{ color: "#1E4B8F", fillColor: "#1E4B8F", fillOpacity: 0.12, weight: 2, dashArray: "6 4" }} />
        <CircleMarker center={center} radius={6} pathOptions={{ color: "#ffffff", fillColor: "#1E4B8F", fillOpacity: 1, weight: 2 }}>
          <Popup>{office.siteName}</Popup>
        </CircleMarker>
        {shown.map((l) => (
          <CircleMarker key={l.id} center={[l.latitude, l.longitude]} radius={8} pathOptions={{ color: "#ffffff", fillColor: l.mockDetected || !l.insideGeofence ? "#C2413B" : "#2E7D5B", fillOpacity: 0.95, weight: 2 }}>
            <Popup>
              <div className="text-sm text-ink">
                <div className="font-semibold">{l.userName}</div>
                <div className="text-muted">{divisionLabel(l.division)}, masuk {clock(l.checkInTimeLabel)}</div>
                <div className="text-muted">
                  {l.mockDetected ? "Lokasi palsu terdeteksi" : `${l.gpsDistanceMeters} m dari kantor`}
                </div>
              </div>
            </Popup>
          </CircleMarker>
        ))}
      </MapContainer>
    </div>
  );
}
