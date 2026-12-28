import { doc, getDoc, serverTimestamp, setDoc } from "firebase/firestore";
import { useEffect, useState, type FormEvent } from "react";
import { db } from "../lib/firebase";
import { errorText } from "../lib/errors";
import { COLLECTIONS, type UserPrivateDoc } from "../lib/types";

/** Vendor dan masa kontrak petugas. Disimpan terpisah karena hanya Manajer dan pemiliknya yang boleh melihat. */
export default function ContractForm({ userId }: { userId: string }) {
  const [f, setF] = useState<UserPrivateDoc | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let alive = true;
    getDoc(doc(db, COLLECTIONS.userPrivate, userId))
      .then((d) => alive && setF((d.data() as UserPrivateDoc | undefined) ?? {}))
      .catch((e) => alive && setMessage(errorText(e)));
    return () => {
      alive = false;
    };
  }, [userId]);

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!f || saving) return;
    const { vendor = "", contractStart = "", contractEnd = "" } = f;
    if (contractStart && contractEnd && contractEnd < contractStart) {
      setMessage("Tanggal selesai harus setelah tanggal mulai.");
      return;
    }
    setSaving(true);
    try {
      await setDoc(doc(db, COLLECTIONS.userPrivate, userId), { vendor: vendor.trim(), contractStart, contractEnd, updatedAt: serverTimestamp() }, { merge: true });
      setMessage("Data kontrak tersimpan.");
    } catch (err) {
      setMessage(errorText(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={save} className="space-y-3 border-t border-outline pt-4">
      <h3 className="text-sm font-semibold">Kontrak</h3>
      <div>
        <label className="label" htmlFor="u-vendor">Vendor</label>
        <input id="u-vendor" className="input" maxLength={100} disabled={!f} value={f?.vendor ?? ""} onChange={(e) => setF({ ...f, vendor: e.target.value })} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label" htmlFor="u-start">Mulai</label>
          <input id="u-start" type="date" className="input" disabled={!f} value={f?.contractStart ?? ""} onChange={(e) => setF({ ...f, contractStart: e.target.value })} />
        </div>
        <div>
          <label className="label" htmlFor="u-end">Selesai</label>
          <input id="u-end" type="date" className="input" disabled={!f} value={f?.contractEnd ?? ""} onChange={(e) => setF({ ...f, contractEnd: e.target.value })} />
        </div>
      </div>
      <p role="status" className="text-sm text-muted">{message}</p>
      <button className="btn-secondary" disabled={!f || saving}>{saving ? "Menyimpan..." : "Simpan Kontrak"}</button>
    </form>
  );
}
