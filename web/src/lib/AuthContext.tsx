import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from "firebase/auth";
import { doc, getDoc, serverTimestamp, setDoc } from "firebase/firestore";
import { auth, db } from "./firebase";
import { COLLECTIONS, DASHBOARD_ROLES, type DashboardRole, type UserProfileDoc } from "./types";
import { OFFICE_CONFIG } from "../utils/office";

class AccessError extends Error {}

/** Akun baru masuk daftar tunggu; Manajer menentukan perannya di halaman Petugas. */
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

interface AuthState {
  firebaseUser: User | null;
  profile: UserProfileDoc | null;
  role: DashboardRole | null;
  loading: boolean;
  error: string | null;
  signInWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfileDoc | null>(null);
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
        const data = snap.exists() ? (snap.data() as UserProfileDoc) : null;
        if (!data) {
          await registerPending(user);
          throw new AccessError(`Akun ${user.email} sudah didaftarkan. Minta Manajer menyetujuinya, lalu masuk lagi.`);
        }
        if (data.status === "PENDING") throw new AccessError("Akun Anda masih menunggu persetujuan Manajer.");
        if (data.status !== "ACTIVE") throw new AccessError("Akun Anda dinonaktifkan. Hubungi Manajer.");
        if (!DASHBOARD_ROLES.includes(data.role as DashboardRole)) {
          throw new AccessError("Halaman ini untuk Supervisor dan Manajer. Petugas memakai aplikasi di HP.");
        }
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

  const value = useMemo<AuthState>(
    () => ({
      firebaseUser,
      profile,
      role: profile ? (profile.role as DashboardRole) : null,
      loading,
      error,
      signInWithGoogle: async () => {
        setError(null);
        const provider = new GoogleAuthProvider();
        provider.setCustomParameters({ prompt: "select_account" });
        try {
          // Role guard dijalankan di onAuthStateChanged setelah popup berhasil.
          await signInWithPopup(auth, provider);
        } catch (e) {
          const code = (e as { code?: string }).code;
          if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") return;
          if (code === "auth/popup-blocked") {
            setError("Popup login diblokir browser. Izinkan popup untuk situs ini lalu coba lagi.");
          } else if (code === "auth/unauthorized-domain") {
            setError("Domain ini belum diizinkan di Firebase Auth (Authorized domains).");
          } else if (code === "auth/operation-not-allowed") {
            setError("Metode login Google belum diaktifkan di Firebase Console.");
          } else {
            setError("Gagal masuk dengan Google. Coba lagi.");
          }
        }
      },
      logout: async () => {
        await signOut(auth);
      },
    }),
    [firebaseUser, profile, loading, error],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth harus dipakai di dalam <AuthProvider>");
  return ctx;
}
