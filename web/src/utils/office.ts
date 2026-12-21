/**
 * Konstanta kantor & geofence — disinkronkan persis dengan Android:
 * app/src/main/java/com/example/data/OfficeConfig.kt & FirestoreModels.kt
 */
export const OFFICE_CONFIG = {
  siteId: "bps-bengkulu-tengah",
  siteName: "BPS Kabupaten Bengkulu Tengah",
  lat: -3.719684,
  lng: 102.317756,
  geofenceRadiusMeters: 50,
  defaultShiftCode: "Pagi",
  defaultShiftTimeRange: "07.00 - 15.00 WIB",
  defaultZoneName: "Area Kantor BPS",
  defaultSupervisorName: "Supervisor BPS",
} as const;

export function formatCoordinates(lat: number, lng: number): string {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return "-";
  return `${lat.toFixed(6)}, ${lng.toFixed(6)}`;
}

export function isValidLatLng(lat: unknown, lng: unknown): boolean {
  return (
    typeof lat === "number" &&
    typeof lng === "number" &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180 &&
    !(lat === 0 && lng === 0)
  );
}

/** Parse teks koordinat seperti "-3.719684, 102.317756" (hasil copy dari Google Maps). */
export function parseCoordPair(raw: string): { lat: number; lng: number } | null {
  const cleaned = raw.trim().replace(/\s+/g, " ");
  const match = cleaned.match(/^(-?\d+(?:\.\d+)?)\s*[,;\s]\s*(-?\d+(?:\.\d+)?)$/);
  if (!match) return null;
  const lat = Number(match[1]);
  const lng = Number(match[2]);
  if (!isValidLatLng(lat, lng)) return null;
  return { lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)) };
}

/** Jarak antar dua koordinat GPS dalam satuan meter (Haversine). */
export function haversineDistanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/** Tautan langsung ke koordinat di Google Maps. */
export function googleMapsUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps?q=${lat.toFixed(6)},${lng.toFixed(6)}`;
}
