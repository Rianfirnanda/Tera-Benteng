import { useState } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../lib/AuthContext";
import { isFirebaseConfigured } from "../lib/firebase";
import Icon from "../components/Icon";
import { BpsLogo, BrandMark } from "../components/ui";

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
    <div className="flex min-h-full flex-col items-center justify-between bg-canvas px-6 py-8">
      <div className="h-4" />
      <div className="w-full max-w-[440px]">
        <div className="flex flex-col items-center text-center">
          <div className="flex items-center gap-3">
            <BpsLogo size={52} />
            <BrandMark size={56} />
          </div>
          <h1 className="mt-4">Tera Benteng</h1>
          <p className="mt-1 text-sm text-muted">BPS Kabupaten Bengkulu Tengah</p>
          <p className="mt-1 text-xs text-muted">Terpadu, Evaluatif, Responsif, Akuntabel</p>
        </div>

        <div className="card card-pad-lg mt-8">
          <h2 className="text-lg tracking-title">Masuk</h2>
          <p className="mt-1 text-sm text-muted">
            Gunakan akun Google yang terdaftar sebagai Supervisor atau Manajer untuk melanjutkan.
          </p>

          {!isFirebaseConfigured && (
            <div className="mt-4 flex gap-2 rounded bg-warning-container p-3 text-xs text-warning-text">
              <Icon name="info" size={18} />
              <span>
                Firebase belum dikonfigurasi. Salin <code>.env.example</code> ke <code>.env.local</code>.
              </span>
            </div>
          )}

          {error && (
            <div role="alert" className="mt-4 flex items-start gap-2 rounded bg-danger-container p-3 text-xs text-danger-text">
              <Icon name="error" size={18} />
              <span>{error}</span>
            </div>
          )}

          <div className="mt-5">
            {busy ? (
              <div className="flex min-h-[48px] items-center justify-center gap-2.5 text-sm font-semibold text-muted">
                <span className="h-[18px] w-[18px] animate-spin rounded-full border-2 border-primary border-t-transparent" />
                Memverifikasi akun...
              </div>
            ) : (
              <button type="button" onClick={onGoogle} className="btn-primary" data-testid="google_sign_in_button">
                <GoogleG />
                Masuk dengan Google
              </button>
            )}
          </div>
        </div>
      </div>
      <p className="mt-6 text-center text-xs text-muted">Dikembangkan oleh tim Prakom Maganghub 2026</p>
    </div>
  );
}
