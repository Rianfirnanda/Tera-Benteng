import { useEffect, useState } from "react";
import { getDownloadURL, ref } from "firebase/storage";
import { storage } from "../firebase";

export interface StorageUrlState {
  url: string | null;
  loading: boolean;
  error: string | null;
  /** True jika path masih berupa path file lokal perangkat Android (belum diunggah ke Firebase Storage). */
  isLocalDevicePath: boolean;
}

/** Deteksi path lokal Android seperti `/data/user/0/...`, `/storage/emulated/...`, `file://`, atau `content://`. */
export function isAndroidLocalPath(path: string): boolean {
  const p = path.trim();
  return (
    p.startsWith("/data/") ||
    p.startsWith("/storage/") ||
    p.startsWith("/sdcard/") ||
    p.startsWith("file://") ||
    p.startsWith("content://")
  );
}

/** URL yang sudah pernah diambil, supaya foto yang sama tidak diminta berulang. */
const known = new Map<string, string>();

/**
 * Ubah referensi foto dari Firestore menjadi URL siap tampil:
 * - URL `https://` / `http://` / `data:` → langsung dipakai.
 * - Path lokal Android (`/data/...`, `/storage/...`) → ditandai `isLocalDevicePath: true`.
 * - Path Firebase Storage (`attendance/...`, `gs://...`, dll.) → diambil via `getDownloadURL`.
 */
export function useStorageUrl(path?: string | null): StorageUrlState {
  const [state, setState] = useState<StorageUrlState>({
    url: null,
    loading: false,
    error: null,
    isLocalDevicePath: false,
  });

  useEffect(() => {
    const clean = path?.trim();
    if (!clean) {
      setState({ url: null, loading: false, error: null, isLocalDevicePath: false });
      return;
    }

    if (/^(https?:\/\/|data:image\/)/i.test(clean)) {
      setState({ url: clean, loading: false, error: null, isLocalDevicePath: false });
      return;
    }

    if (isAndroidLocalPath(clean)) {
      setState({
        url: null,
        loading: false,
        error:
          "Foto berasal dari versi aplikasi lama (hanya tersimpan lokal di HP petugas, belum diunggah ke cloud). Laporan dari APK terbaru otomatis tampil di sini.",
        isLocalDevicePath: true,
      });
      return;
    }

    const cached = known.get(clean);
    if (cached) {
      setState({ url: cached, loading: false, error: null, isLocalDevicePath: false });
      return;
    }

    let cancelled = false;
    setState({ url: null, loading: true, error: null, isLocalDevicePath: false });
    getDownloadURL(ref(storage, clean))
      .then((u) => {
        known.set(clean, u);
        if (!cancelled) {
          setState({ url: u, loading: false, error: null, isLocalDevicePath: false });
        }
      })
      .catch((e: Error) => {
        if (!cancelled) {
          setState({
            url: null,
            loading: false,
            error: e.message || "Gagal memuat foto dari Firebase Storage.",
            isLocalDevicePath: false,
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [path]);

  return state;
}
