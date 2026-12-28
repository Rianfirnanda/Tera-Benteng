import { useRef, useState } from "react";
import { useAuth } from "../lib/AuthContext";
import { removeProfilePhoto, saveProfilePhoto } from "../lib/photo";
import { notify } from "../lib/toast";
import Icon from "./Icon";

/** Tombol ganti dan hapus foto profil milik sendiri. */
export default function ProfilePhoto() {
  const { firebaseUser, profile } = useAuth();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  if (!firebaseUser || !profile) return null;

  async function run(work: () => Promise<void>, done: string) {
    setBusy(true);
    try {
      await work();
      notify(done);
    } catch (e) {
      console.error(e);
      notify("Foto gagal disimpan. Pakai gambar JPG atau PNG, lalu coba lagi.", "danger");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-3 flex gap-2 text-sm">
      <input
        ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" aria-label="Pilih foto profil"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) void run(() => saveProfilePhoto(firebaseUser.uid, file, profile.photoRef), "Foto profil diganti.");
        }}
      />
      <button type="button" disabled={busy} onClick={() => input.current?.click()} className="btn-secondary !min-h-[44px] !px-3 !text-sm">
        <Icon name="photo" size={16} />{busy ? "Menyimpan..." : profile.photoRef ? "Ganti foto" : "Pasang foto"}
      </button>
      {profile.photoRef && (
        <button type="button" disabled={busy} aria-label="Hapus foto profil" title="Hapus foto" onClick={() => void run(() => removeProfilePhoto(firebaseUser.uid, profile.photoRef, true), "Foto profil dihapus.")} className="btn-secondary !min-h-[44px] !w-11 shrink-0 !px-0 !text-danger-text">
          <Icon name="trash" size={16} />
        </button>
      )}
    </div>
  );
}
