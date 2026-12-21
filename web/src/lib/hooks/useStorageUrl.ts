import { useEffect, useState } from "react";
import { getDownloadURL, ref } from "firebase/storage";
import { storage } from "../firebase";

/** Ubah path Firebase Storage (mis. `attendance/<uid>/<ts>.jpg`) menjadi URL ber-token. */
export function useStorageUrl(path?: string) {
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setUrl(null);
    setError(null);
    if (!path) return;
    getDownloadURL(ref(storage, path))
      .then((u) => !cancelled && setUrl(u))
      .catch((e: Error) => !cancelled && setError(e.message));
    return () => {
      cancelled = true;
    };
  }, [path]);

  return { url, error };
}
