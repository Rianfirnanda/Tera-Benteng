import { useState } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../lib/AuthContext";
import { isFirebaseConfigured } from "../lib/firebase";
import { BpsLogo, Notice } from "../components/ui";

function GoogleG() {
  return (
    <span className="grid h-[22px] w-[22px] place-items-center rounded-full bg-white">
      <svg width="14" height="14" viewBox="0 0 48 48" aria-hidden="true">
        <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5Z" />
        <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.6 5.9c4.4-4.1 7-10.1 7-17.6Z" />
        <path fill="#FBBC05" d="M10.5 28.7a14.5 14.5 0 0 1 0-9.4l-7.9-6.1a24 24 0 0 0 0 21.6l7.9-6.1Z" />
        <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.6-5.9c-2.1 1.4-4.9 2.3-8.3 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48Z" />
      </svg>
    </span>
  );
}

export default function LoginPage() {
  const { firebaseUser, role, signInWithGoogle, error, loading } = useAuth();
  const [launching, setLaunching] = useState(false);

  if (!loading && firebaseUser && role) return <Navigate to="/beranda" replace />;

  async function onGoogle() {
    setLaunching(true);
    try {
      await signInWithGoogle();
    } finally {
      setLaunching(false);
    }
  }

  const busy = loading || launching;

  return (
    <div className="grid min-h-full place-items-center px-6 py-10">
      <div className="w-full max-w-[380px]">
        <div className="flex flex-col items-center text-center">
          <BpsLogo size={56} />
          <h1 className="mt-4">Tera Benteng</h1>
          <p className="text-muted">BPS Kabupaten Bengkulu Tengah</p>
        </div>
        <div className="mt-8 space-y-4">
          {!isFirebaseConfigured && <Notice tone="warning">Konfigurasi Firebase belum diisi (.env.local).</Notice>}
          {error && <Notice tone="danger">{error}</Notice>}
          <button type="button" onClick={onGoogle} disabled={busy} className="btn-primary" data-testid="google_sign_in_button">
            {!busy && <GoogleG />}
            {busy ? "Memeriksa akun..." : "Masuk dengan Google"}
          </button>
        </div>
      </div>
    </div>
  );
}
