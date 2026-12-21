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
