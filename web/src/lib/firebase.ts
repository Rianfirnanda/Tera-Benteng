import { initializeApp, getApps, getApp } from "firebase/app";
import { connectAuthEmulator, getAuth } from "firebase/auth";
import { connectFirestoreEmulator, getFirestore } from "firebase/firestore";
import { connectStorageEmulator, getStorage } from "firebase/storage";

const env = import.meta.env;

const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: env.VITE_FIREBASE_APP_ID,
};

export const isFirebaseConfigured = Boolean(firebaseConfig.apiKey && firebaseConfig.projectId);

const app = getApps().length
  ? getApp()
  : initializeApp(
      isFirebaseConfigured
        ? firebaseConfig
        : {
            apiKey: "AIzaSyUnconfiguredLocalPlaceholder0000",
            authDomain: "localhost",
            projectId: "demo-unconfigured",
          },
    );

export const auth = getAuth(app);

// Repo memakai database Firestore bernama (sesuai firebase.json & strings.xml Android).
export const DEFAULT_FIRESTORE_DATABASE_ID =
  "ai-studio-android-bpsmonit-5a9c6683-4488-4114-9aa1-bdb39c5afbc5";
export const FIRESTORE_DATABASE_ID: string =
  env.VITE_FIREBASE_FIRESTORE_DATABASE_ID?.trim() || DEFAULT_FIRESTORE_DATABASE_ID;
export const db = getFirestore(app, FIRESTORE_DATABASE_ID);

export const storage = getStorage(app);

// Uji lokal: VITE_USE_EMULATOR=1 npm run dev (lihat README).
if (import.meta.env.DEV && env.VITE_USE_EMULATOR) {
  connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
  connectFirestoreEmulator(db, "127.0.0.1", 8085);
  connectStorageEmulator(storage, "127.0.0.1", 9199);
}
