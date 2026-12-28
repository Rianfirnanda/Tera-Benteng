import { useEffect, useMemo, useRef, useState } from "react";
import L from "leaflet";
import { Marker, TileLayer, useMap } from "react-leaflet";
import { isValidLatLng } from "../utils/office";

export type MapLayerMode = "hybrid" | "satellite" | "street";

const LAYER_STORAGE_KEY = "tb_map_layer_mode";

export function useMapLayerMode(): [MapLayerMode, (next: MapLayerMode) => void] {
  const [mode, setModeState] = useState<MapLayerMode>(() => {
    try {
      const saved = window.localStorage.getItem(LAYER_STORAGE_KEY);
      if (saved === "satellite" || saved === "hybrid" || saved === "street") {
        return saved;
      }
    } catch {
      // Abaikan jika storage tidak tersedia
    }
    return "hybrid"; // Default satelit + label jalan agar akurat & mudah dikenali
  });

  function setMode(next: MapLayerMode) {
    setModeState(next);
    try {
      window.localStorage.setItem(LAYER_STORAGE_KEY, next);
    } catch {
      // Abaikan jika storage tidak tersedia
    }
  }

  return [mode, setMode];
}

/** Layer tile presisi: Satelit (Esri World Imagery), Hybrid (+ label), atau Jalan (OSM). */
export function BaseMapLayers({ mode }: { mode: MapLayerMode }) {
  if (mode === "street") {
    return (
      <TileLayer
        key="street"
        attribution="&copy; OpenStreetMap"
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        maxZoom={20}
        maxNativeZoom={19}
      />
    );
  }
  return (
    <>
      <TileLayer
        key="esri-imagery"
        attribution="Imagery &copy; Esri"
        url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
        maxZoom={20}
        maxNativeZoom={18}
      />
      {mode === "hybrid" && (
        <TileLayer
          key="esri-labels"
          attribution=""
          url="https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}"
          maxZoom={20}
          maxNativeZoom={18}
          pane="overlayPane"
          opacity={0.95}
        />
      )}
    </>
  );
}

/**
 * Pastikan Leaflet selalu menghitung ulang ukuran saat modal terbuka,
 * sidebar mobile bergeser, atau layar diputar (mencegah area peta abu-abu).
 */
export function MapResizeGuard() {
  const map = useMap();

  useEffect(() => {
    const container = map.getContainer();
    const timer = window.setTimeout(() => map.invalidateSize(), 180);
    const observer = new ResizeObserver(() => {
      map.invalidateSize();
    });
    observer.observe(container);
    return () => {
      window.clearTimeout(timer);
      observer.disconnect();
    };
  }, [map]);

  return null;
}

const prefersReducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/** Pindahkan pusat peta secara halus tanpa remount komponen (tidak berkedip & tidak reset layer). */
export function MapSmoothCenter({
  lat,
  lng,
  zoom,
}: {
  lat: number;
  lng: number;
  zoom?: number;
}) {
  const map = useMap();
  const prevRef = useRef<string>("");

  useEffect(() => {
    if (!isValidLatLng(lat, lng)) return;
    const key = `${lat.toFixed(6)},${lng.toFixed(6)}`;
    if (!prevRef.current) {
      prevRef.current = key;
      map.setView([lat, lng], zoom ?? map.getZoom(), { animate: false });
      return;
    }
    if (prevRef.current !== key) {
      prevRef.current = key;
      const targetZoom = Math.max(map.getZoom(), zoom ?? 18);
      if (prefersReducedMotion()) {
        map.setView([lat, lng], targetZoom, { animate: false });
      } else {
        map.flyTo([lat, lng], targetZoom, { duration: 0.45 });
      }
    }
  }, [lat, lng, zoom, map]);

  return null;
}

/** Tombol overlay untuk ganti mode Satelit / Hybrid / Jalan & tombol pusatkan ulang. */
export function MapOverlayControls({
  mode,
  onChangeMode,
  onRecenter,
  onFitAll,
  fitAllLabel = "Semua titik",
}: {
  mode: MapLayerMode;
  onChangeMode: (next: MapLayerMode) => void;
  onRecenter?: () => void;
  onFitAll?: () => void;
  fitAllLabel?: string;
}) {
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;
    L.DomEvent.disableClickPropagation(el);
    L.DomEvent.disableScrollPropagation(el);
  }, []);

  const options: { id: MapLayerMode; label: string }[] = [
    { id: "hybrid", label: "Satelit+" },
    { id: "satellite", label: "Satelit" },
    { id: "street", label: "Jalan" },
  ];

  return (
    <div
      ref={wrapperRef}
      className="pointer-events-auto flex max-w-[calc(100%-56px)] flex-col items-end gap-2"
      style={{
        position: "absolute",
        top: 8,
        right: 8,
        zIndex: 500,
      }}
    >
      <div
        role="group"
        aria-label="Mode peta"
        className="flex flex-wrap justify-end overflow-hidden rounded border border-outline bg-surface"
      >
        {options.map((opt) => (
          <button
            key={opt.id}
            type="button"
            aria-pressed={mode === opt.id}
            onClick={() => onChangeMode(opt.id)}
            className={`min-h-[40px] cursor-pointer whitespace-nowrap border-r border-outline-variant px-3 text-[13px] font-semibold transition-colors duration-150 last:border-r-0 ${
              mode === opt.id
                ? "bg-shell text-white"
                : "text-ink hover:bg-surface-2"
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {(onRecenter || onFitAll) && (
        <div className="flex flex-wrap justify-end gap-2">
          {onRecenter && (
            <button
              type="button"
              onClick={onRecenter}
              className="min-h-[40px] cursor-pointer whitespace-nowrap rounded border border-outline bg-surface px-3 text-[13px] font-semibold text-ink transition-colors duration-150 hover:bg-surface-2"
            >
              Pusat kantor
            </button>
          )}
          {onFitAll && (
            <button
              type="button"
              onClick={onFitAll}
              className="min-h-[40px] cursor-pointer whitespace-nowrap rounded border border-outline bg-surface px-3 text-[13px] font-semibold text-ink transition-colors duration-150 hover:bg-surface-2"
            >
              {fitAllLabel}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/** Wrapper aksi peta menggunakan `useMap()` untuk tombol Pusat Kantor & Fit All Points. */
export function MapControlBridge({
  mode,
  onChangeMode,
  officeCenter,
  fitPoints,
  fitZoom = 18,
}: {
  mode: MapLayerMode;
  onChangeMode: (next: MapLayerMode) => void;
  officeCenter: [number, number];
  fitPoints?: [number, number][];
  fitZoom?: number;
}) {
  const map = useMap();

  const handleRecenter = () => {
    if (prefersReducedMotion()) {
      map.setView(officeCenter, fitZoom, { animate: false });
    } else {
      map.flyTo(officeCenter, fitZoom, { duration: 0.45 });
    }
  };

  const handleFitAll =
    fitPoints && fitPoints.length > 0
      ? () => {
          const bounds = L.latLngBounds([officeCenter, ...fitPoints]);
          map.fitBounds(bounds, { padding: [36, 36], maxZoom: 19, animate: !prefersReducedMotion() });
        }
      : undefined;

  return (
    <MapOverlayControls
      mode={mode}
      onChangeMode={onChangeMode}
      onRecenter={handleRecenter}
      onFitAll={handleFitAll}
    />
  );
}

/**
 * Pin SVG presisi tinggi yang dapat digeser (drag) di atas citra satelit
 * tanpa bergantung pada file PNG marker default Leaflet yang sering 404 saat build Vite.
 */
export function DraggablePinMarker({
  lat,
  lng,
  color = "#005A9C",
  onMove,
}: {
  lat: number;
  lng: number;
  color?: string;
  onMove: (lat: number, lng: number) => void;
}) {
  const icon = useMemo(
    () =>
      L.divIcon({
        className: "tb-pin-icon",
        html: `<div style="position:relative;width:28px;height:36px;transform:translate(-50%,-100%);pointer-events:auto;">
          <svg viewBox="0 0 28 36" width="28" height="36" xmlns="http://www.w3.org/2000/svg">
            <path d="M14 1C6.82 1 1 6.82 1 14c0 9.75 13 21 13 21s13-11.25 13-21C27 6.82 21.18 1 14 1z" fill="${color}" stroke="#ffffff" stroke-width="2.2"/>
            <circle cx="14" cy="13.5" r="5" fill="#ffffff"/>
          </svg>
        </div>`,
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      }),
    [color],
  );

  return (
    <Marker
      position={[lat, lng]}
      icon={icon}
      draggable
      eventHandlers={{
        dragend(e) {
          const pos = (e.target as L.Marker).getLatLng();
          onMove(Number(pos.lat.toFixed(6)), Number(pos.lng.toFixed(6)));
        },
      }}
    />
  );
}
