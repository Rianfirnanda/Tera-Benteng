import { useEffect, useState, type FormEvent } from "react";
import { doc, serverTimestamp, setDoc } from "firebase/firestore";
import { useAuth } from "../lib/AuthContext";
import { useDemoMode } from "../lib/demoMode";
import { errorText } from "../lib/errors";
import { db } from "../lib/firebase";
import { useBranding } from "../lib/hooks/useBranding";
import { notify } from "../lib/toast";
import { COLLECTIONS } from "../lib/types";
import { Notice, SkeletonRows } from "./ui";

/** Dikecilkan sebelum disimpan, supaya laporan cepat terbuka. */
async function shrink(file: File): Promise<string> {
  const image = await createImageBitmap(file);
  const scale = Math.min(1, 480 / image.width, 240 / image.height);
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  const png = canvas.toDataURL("image/png");
  return png.length <= 200_000 ? png : canvas.toDataURL("image/webp", 0.85);
}

export default function BrandingPanel() {
  const { firebaseUser } = useAuth();
  const [demoMode] = useDemoMode();
  const saved = useBranding();
  const [f, setF] = useState({ customerName: "", address: "", logo: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!saved.loading) setF({ customerName: saved.customerName, address: saved.address, logo: saved.logo });
  }, [saved.loading, saved.customerName, saved.address, saved.logo]);

  async function pick(file?: File) {
    if (!file) return;
    setError(null);
    try {
      const logo = await shrink(file);
      if (logo.length > 200_000) return setError("Logo terlalu besar. Pilih gambar yang lebih sederhana.");
      setF((x) => ({ ...x, logo }));
    } catch {
      setError("Gambar ini tidak bisa dibuka. Pakai PNG atau JPG.");
    }
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!firebaseUser) return;
    if (demoMode) return setError("Mode Demo aktif. Matikan dulu untuk menyimpan data.");
    setBusy(true);
    setError(null);
    try {
      await setDoc(doc(db, COLLECTIONS.appConfig, "branding"), { customerName: f.customerName.trim(), address: f.address.trim(), logo: f.logo, updatedBy: firebaseUser.uid, updatedAt: serverTimestamp() });
      notify("Identitas laporan disimpan.");
    } catch (err) {
      setError(errorText(err));
    }
    setBusy(false);
  }

  return (
    <section className="panel p-4 @2xl:p-6">
      <h2 className="mb-4">Identitas di kepala laporan</h2>
      {/* Isian baru muncul setelah data lama terbaca, supaya ketikan tidak tertimpa. */}
      {saved.loading ? <SkeletonRows rows={3} /> : <form onSubmit={save} className="max-w-xl space-y-4">
        <div><label className="label" htmlFor="b-name">Nama pelanggan</label><input id="b-name" className="input" maxLength={120} value={f.customerName} onChange={(e) => setF({ ...f, customerName: e.target.value })} /></div>
        <div><label className="label" htmlFor="b-address">Alamat</label><input id="b-address" className="input" maxLength={200} value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} /></div>
        <div>
          <label className="label" htmlFor="b-logo">Logo pelanggan</label>
          {f.logo && <img src={f.logo} alt="Logo pelanggan" className="mb-2 h-20 max-w-[220px] rounded border border-outline-variant bg-white object-contain p-2" />}
          <input id="b-logo" type="file" accept="image/png,image/jpeg,image/webp" className="input py-2" onChange={(e) => void pick(e.target.files?.[0])} />
          {f.logo && <button type="button" className="min-h-[44px] cursor-pointer px-1 text-sm font-semibold text-danger-text" onClick={() => setF({ ...f, logo: "" })}>Hapus logo</button>}
        </div>
        {error && <Notice tone="danger">{error}</Notice>}
        <button className="btn-primary sm:!w-auto" disabled={busy || saved.loading}>{busy ? "Menyimpan..." : "Simpan identitas"}</button>
      </form>}
    </section>
  );
}
