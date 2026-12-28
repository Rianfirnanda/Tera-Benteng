import { doc, serverTimestamp, updateDoc } from "firebase/firestore";
import { deleteObject, ref, uploadBytes } from "firebase/storage";
import { db, storage } from "./firebase";
import { COLLECTIONS } from "./types";

const SIZE = 512;

/** Dipotong persegi di tengah dan diperkecil, supaya ringan dan pas di lingkaran. */
async function square(file: File): Promise<Blob> {
  const image = await createImageBitmap(file, { imageOrientation: "from-image" });
  const side = Math.min(image.width, image.height);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIZE;
  canvas.getContext("2d")!.drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, SIZE, SIZE);
  image.close();
  return new Promise((ok, fail) => canvas.toBlob((b) => (b ? ok(b) : fail(new Error("kosong"))), "image/jpeg", 0.86));
}

const setRef = (uid: string, photoRef: string) => updateDoc(doc(db, COLLECTIONS.users, uid), { photoRef, updatedAt: serverTimestamp() });
const drop = (path?: string) => (path ? deleteObject(ref(storage, path)).catch(() => {}) : undefined);

export async function saveProfilePhoto(uid: string, file: File, old?: string) {
  const path = `profiles/${uid}/${Date.now()}.jpg`;
  await uploadBytes(ref(storage, path), await square(file), { contentType: "image/jpeg" });
  await setRef(uid, path);
  await drop(old);
}

/** [own] = pemilik foto; Admin hanya melepas fotonya dari profil. */
export async function removeProfilePhoto(uid: string, old: string | undefined, own: boolean) {
  await setRef(uid, "");
  if (own) await drop(old);
}
