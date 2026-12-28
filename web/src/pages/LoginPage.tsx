import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { useTheme } from "../lib/theme";
import { useAuth } from "../lib/AuthContext";
import { isFirebaseConfigured } from "../lib/firebase";
import { FortPlan } from "../components/Fort";
import { AppLogo, BpsLogo, CoBrandLogos, Notice, Tricolor } from "../components/ui";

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
  const [theme] = useTheme();
  const [launching, setLaunching] = useState(false);

  useEffect(() => {
    document.title = "Masuk — Tera Benteng";
  }, []);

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

  const actions = (
    <div className="space-y-4">
      {!isFirebaseConfigured && <Notice tone="warning">Konfigurasi Firebase belum diisi (.env.local)</Notice>}
      {error && <Notice tone="danger">{error}</Notice>}
      <button type="button" onClick={onGoogle} disabled={busy || !isFirebaseConfigured} className="btn-primary" data-testid="google_sign_in_button">
        {!busy && <GoogleG />}
        {busy ? "Memeriksa akun..." : "Masuk dengan Google"}
      </button>
    </div>
  );

  if (theme === "bps") {
    return (
      <div className="grid min-h-[100dvh] md:grid-cols-[minmax(0,5fr)_minmax(0,4fr)]">
        <div className="flex flex-col justify-between gap-10 bg-shell p-6 text-white md:p-12">
          <span className="grid h-16 w-16 place-items-center rounded bg-white"><BpsLogo size={40} /></span>
          <div>
            <h1 className="!text-[40px] !leading-[1.05] md:!text-[64px]">Tera Benteng</h1>
            <p className="mt-3 text-lg text-shell-muted md:text-xl">BPS Kabupaten Bengkulu Tengah</p>
            <Tricolor className="mt-8 max-w-[280px]" />
          </div>
        </div>
        <div className="flex items-start p-6 md:items-center md:p-12">
          <div className="w-full max-w-[380px]">{actions}</div>
        </div>
      </div>
    );
  }

  if (theme === "klasik") {
    return (
      <div className="grid min-h-[100dvh] place-items-center bg-canvas p-6">
        <div className="w-full max-w-[440px]">
          <div className="flex flex-col items-center text-center">
            <div className="flex items-center gap-3"><BpsLogo size={52} /><AppLogo size={56} /></div>
            <h1 className="mt-4">Tera Benteng</h1>
            <p className="mt-1 text-muted">BPS Kabupaten Bengkulu Tengah</p>
          </div>
          <div className="box mt-8">
            <h2 className="mb-1">Masuk</h2>
            <p className="mb-5 text-muted">Gunakan akun Google yang terdaftar sebagai Supervisor atau Manajer.</p>
            {actions}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="grid min-h-[100dvh] grid-rows-[minmax(200px,38vh)_1fr] bg-surface md:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] md:grid-rows-1">
      <div className="relative isolate overflow-hidden bg-shell md:order-2">
        <FortPlan className="absolute left-1/2 top-1/2 w-[max(560px,130%)] -translate-x-1/2 -translate-y-1/2 rotate-[14deg] text-shell-muted/55" />
      </div>
      <div className="flex flex-col justify-between gap-10 p-6 md:p-12 xl:p-16">
        <div className="flex items-center gap-3">
          <CoBrandLogos size={40} />
        </div>
        <div className="w-full max-w-[420px]">
          <h1 className="!text-[36px] !leading-[1.08] !tracking-[-0.025em] text-shell xl:!text-[48px]">TERA Benteng</h1>
          <p className="mt-2 text-sm font-semibold tracking-wide text-primary">
            Terpadu &bull; Evaluatif &bull; Responsif &bull; Akuntabel
          </p>
          <p className="mb-8 mt-2 text-base text-muted">BPS Kabupaten Bengkulu Tengah</p>
          {actions}
        </div>
        <span className="hidden md:block" />
      </div>
    </div>
  );
}
