import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut, type User } from "firebase/auth";
import { complete } from "./complete";
import { collection, doc, getDoc, getDocs, onSnapshot, serverTimestamp, setDoc } from "firebase/firestore";
import { auth, db } from "./firebase";
import { isField, permissionsOf, roleName, type Permission, type Roles } from "./access";
import { COLLECTIONS, type Division, type RoleDoc, type UserProfileDoc } from "./types";
import { OFFICE_CONFIG } from "../utils/office";

class AccessError extends Error {}

/** Akun baru masuk daftar tunggu; Admin menentukan perannya di halaman Petugas. */
function registerPending(user: User) {
  return setDoc(doc(db, COLLECTIONS.users, user.uid), {
    userId: user.uid,
    nip: "Belum diisi",
    nama: (user.displayName ?? "").trim().slice(0, 100) || (user.email ?? "Tanpa nama"),
    email: user.email ?? "",
    divisi: "CLEANING",
    role: "OFFICER",
    jabatan: "Petugas Cleaning Service",
    siteId: OFFICE_CONFIG.siteId,
    siteName: OFFICE_CONFIG.siteName,
    shiftCode: OFFICE_CONFIG.defaultShiftCode,
    shiftTimeRange: OFFICE_CONFIG.defaultShiftTimeRange,
    zoneName: OFFICE_CONFIG.defaultZoneName,
    supervisorName: OFFICE_CONFIG.defaultSupervisorName,
    deviceId: "",
    status: "PENDING",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

function checkAccess(p: UserProfileDoc, roles: Roles) {
  if (p.status === "PENDING") throw new AccessError("Akun Anda masih menunggu persetujuan Admin.");
  if (p.status !== "ACTIVE") throw new AccessError("Akun Anda dinonaktifkan. Hubungi Admin.");
  const mine = permissionsOf(p.role, roles);
  if (!mine.includes("monitor") && !mine.includes("client") && !isField(p, roles)) {
    throw new AccessError("Akun Anda belum punya akses ke halaman ini. Hubungi Admin.");
  }
}

interface AuthState {
  firebaseUser: User | null;
  profile: UserProfileDoc | null;
  role: string | null;
  roles: Roles;
  can: (p: Permission) => boolean;
  isAdmin: boolean;
  nameOfRole: (role: string, divisi?: Division) => string;
  isField: (u: Pick<UserProfileDoc, "role">) => boolean;
  loading: boolean;
  error: string | null;
  signInWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfileDoc | null>(null);
  const [roles, setRoles] = useState<Roles>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    return onAuthStateChanged(auth, async (user) => {
      if (!user) {
        setFirebaseUser(null);
        setProfile(null);
        setLoading(false);
        return;
      }
      setLoading(true);
      try {
        const snap = await getDoc(doc(db, COLLECTIONS.users, user.uid));
        const data = snap.exists() ? complete<UserProfileDoc>(COLLECTIONS.users, snap.data()) : null;
        if (!data) {
          await registerPending(user);
          throw new AccessError(`Akun ${user.email} sudah didaftarkan. Minta Admin menyetujuinya, lalu masuk lagi.`);
        }
        const found: Roles = data.status === "ACTIVE"
          ? Object.fromEntries((await getDocs(collection(db, COLLECTIONS.roles))).docs.map((d) => [d.id, d.data() as RoleDoc]))
          : {};
        checkAccess(data, found);
        setRoles(found);
        setFirebaseUser(user);
        setProfile(data);
        setError(null);
      } catch (e) {
        console.error(e);
        setError(e instanceof AccessError ? e.message : "Data akun gagal dimuat. Periksa internet lalu coba lagi.");
        setFirebaseUser(null);
        setProfile(null);
        await signOut(auth);
      } finally {
        setLoading(false);
      }
    });
  }, []);

  // Perubahan peran, hak akses, atau foto berlaku saat itu juga, tanpa masuk ulang.
  const uid = firebaseUser?.uid;
  useEffect(() => {
    if (!uid) return;
    const quiet = () => {};
    const offs = [
      onSnapshot(doc(db, COLLECTIONS.users, uid), (s) => s.exists() && setProfile(complete<UserProfileDoc>(COLLECTIONS.users, s.data())), quiet),
      onSnapshot(collection(db, COLLECTIONS.roles), (s) => setRoles(Object.fromEntries(s.docs.map((d) => [d.id, d.data() as RoleDoc]))), quiet),
    ];
    return () => offs.forEach((off) => off());
  }, [uid]);
  useEffect(() => {
    if (!uid || !profile) return;
    try {
      checkAccess(profile, roles);
    } catch (e) {
      setError((e as Error).message);
      void signOut(auth);
    }
  }, [uid, profile, roles]);

  const value = useMemo<AuthState>(() => {
    const mine = profile ? permissionsOf(profile.role, roles) : [];
    return {
      firebaseUser,
      profile,
      role: profile?.role ?? null,
      roles,
      can: (p) => mine.includes(p),
      isAdmin: profile?.role === "MANAGER",
      nameOfRole: (role, divisi) => roleName(role, roles, divisi),
      isField: (u) => isField(u, roles),
      loading,
      error,
      signInWithGoogle: async () => {
        setError(null);
        const provider = new GoogleAuthProvider();
        provider.setCustomParameters({ prompt: "select_account" });
        try {
          // Hak akses diperiksa di onAuthStateChanged setelah popup berhasil.
          await signInWithPopup(auth, provider);
        } catch (e) {
          const code = (e as { code?: string }).code;
          if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") return;
          if (code === "auth/popup-blocked") {
            setError("Jendela masuk diblokir browser. Izinkan popup untuk situs ini lalu coba lagi.");
          } else if (code === "auth/unauthorized-domain") {
            setError("Alamat web ini belum diizinkan untuk masuk. Hubungi Admin.");
          } else if (code === "auth/operation-not-allowed") {
            setError("Masuk dengan Google belum diaktifkan. Hubungi Admin.");
          } else {
            setError("Gagal masuk dengan Google. Coba lagi.");
          }
        }
      },
      logout: () => signOut(auth),
    };
  }, [firebaseUser, profile, roles, loading, error]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth harus dipakai di dalam <AuthProvider>");
  return ctx;
}
