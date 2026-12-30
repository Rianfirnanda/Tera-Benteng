import { useEffect, useState } from "react";
import { doc, onSnapshot } from "firebase/firestore";
import { db } from "../firebase";
import { COLLECTIONS, type BrandingDoc } from "../types";

const EMPTY: BrandingDoc = { customerName: "", address: "", logo: "" };

/** Identitas pelanggan untuk kepala laporan. */
export function useBranding(): BrandingDoc & { loading: boolean } {
  const [state, setState] = useState({ ...EMPTY, loading: true });
  useEffect(
    () => onSnapshot(doc(db, COLLECTIONS.appConfig, "branding"), (s) => setState({ ...EMPTY, ...(s.data() as Partial<BrandingDoc>), loading: false }), () => setState({ ...EMPTY, loading: false })),
    [],
  );
  return state;
}
