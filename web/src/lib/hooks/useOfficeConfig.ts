import { useEffect, useState } from "react";
import { doc, onSnapshot } from "firebase/firestore";
import { db } from "../firebase";
import { COLLECTIONS, type OfficeGeofenceConfigDoc } from "../types";
import { OFFICE_CONFIG, isValidLatLng } from "../../utils/office";

export interface LiveOfficeConfig {
  siteId: string;
  siteName: string;
  latitude: number;
  longitude: number;
  geofenceRadiusMeters: number;
  isSyncedFromFirestore: boolean;
  loading: boolean;
  error: string | null;
}

const DEFAULT_LIVE_CONFIG: LiveOfficeConfig = {
  siteId: OFFICE_CONFIG.siteId,
  siteName: OFFICE_CONFIG.siteName,
  latitude: OFFICE_CONFIG.lat,
  longitude: OFFICE_CONFIG.lng,
  geofenceRadiusMeters: OFFICE_CONFIG.geofenceRadiusMeters,
  isSyncedFromFirestore: false,
  loading: true,
  error: null,
};

/**
 * Dengarkan konfigurasi titik pusat kantor & radius geofence secara real-time
 * dari `/app_config/office_geofence` (dibaca bersama oleh Web & Android Smart Shift Check-in).
 */
export function useOfficeConfig(): LiveOfficeConfig {
  const [config, setConfig] = useState<LiveOfficeConfig>(DEFAULT_LIVE_CONFIG);

  useEffect(() => {
    const ref = doc(db, COLLECTIONS.appConfig, "office_geofence");
    return onSnapshot(
      ref,
      (snap) => {
        if (!snap.exists()) {
          setConfig({ ...DEFAULT_LIVE_CONFIG, loading: false, isSyncedFromFirestore: false });
          return;
        }
        const d = snap.data() as Partial<OfficeGeofenceConfigDoc>;
        const lat = isValidLatLng(d.latitude, d.longitude) ? d.latitude! : OFFICE_CONFIG.lat;
        const lng = isValidLatLng(d.latitude, d.longitude) ? d.longitude! : OFFICE_CONFIG.lng;
        const radius =
          typeof d.geofenceRadiusMeters === "number" &&
          Number.isFinite(d.geofenceRadiusMeters) &&
          d.geofenceRadiusMeters >= 10 &&
          d.geofenceRadiusMeters <= 5000
            ? d.geofenceRadiusMeters
            : OFFICE_CONFIG.geofenceRadiusMeters;

        setConfig({
          siteId: d.siteId?.trim() || OFFICE_CONFIG.siteId,
          siteName: d.siteName?.trim() || OFFICE_CONFIG.siteName,
          latitude: lat,
          longitude: lng,
          geofenceRadiusMeters: radius,
          isSyncedFromFirestore: true,
          loading: false,
          error: null,
        });
      },
      (err) => {
        setConfig({
          ...DEFAULT_LIVE_CONFIG,
          loading: false,
          error: err.message,
        });
      },
    );
  }, []);

  return config;
}
