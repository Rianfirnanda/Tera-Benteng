import { useMemo } from "react";
import { Circle, MapContainer, useMapEvents } from "react-leaflet";
import { useTheme } from "../lib/theme";
import { isValidLatLng } from "../utils/office";
import {
  BaseMapLayers,
  DraggablePinMarker,
  MapControlBridge,
  MapResizeGuard,
  MapSmoothCenter,
  useMapLayerMode,
} from "./MapBase";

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
  const [theme] = useTheme();
  const accent = theme === "tera" ? "#0D4F45" : "#0B5C9E";
  const [layerMode, setLayerMode] = useMapLayerMode();
  const officeCenter = useMemo<[number, number]>(
    () => [office.latitude, office.longitude],
    [office.latitude, office.longitude],
  );
  const centerLat = lat ?? office.latitude;
  const centerLng = lng ?? office.longitude;
  const hasPin = lat !== null && lng !== null && isValidLatLng(lat, lng);

  return (
    <div
      role="region"
      aria-label="Peta pilih lokasi titik QR"
      className="relative h-56 w-full overflow-hidden rounded-md border border-outline sm:h-64"
    >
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
            fillColor: accent,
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
                color: accent,
                fillColor: accent,
                fillOpacity: 0.2,
                weight: 2,
              }}
            />
            <DraggablePinMarker
              lat={lat as number}
              lng={lng as number}
              color={accent}
              onMove={onPick}
            />
          </>
        )}
      </MapContainer>
    </div>
  );
}
