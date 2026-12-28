import { useEffect, useState, type DependencyList } from "react";
import { onSnapshot, type Query, type DocumentData } from "firebase/firestore";
import { complete } from "../complete";
import type { WithId } from "../types";

/** Listener realtime generik. `build` dipanggil ulang saat `deps` berubah. */
export function useCollection<T = DocumentData>(build: () => Query | null, deps: DependencyList) {
  const [data, setData] = useState<WithId<T>[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const q = build();
    if (!q) {
      setData([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    return onSnapshot(
      q,
      (snap) => {
        setData(snap.docs.map((d) => ({ id: d.id, ...complete<T>(d.ref.parent.id, d.data()) })));
        setError(null);
        setLoading(false);
      },
      (err) => {
        setError(err.message);
        setLoading(false);
      },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return { data, loading, error };
}
