@echo off
setlocal enabledelayedexpansion
cd /d "%~dp0"

echo ============================================
echo   Tera Benteng - Deploy Server dan Web
echo ============================================
echo.

where node >nul 2>nul
if errorlevel 1 (
    echo [ERROR] Node.js belum terinstal.
    echo Unduh dan instal Node.js LTS dari: https://nodejs.org
    pause
    exit /b 1
)

if not exist "web\.env.local" (
    echo Membuat file web\.env.local ...
    copy "web\.env.example" "web\.env.local" >nul
    echo.
    echo Isi VITE_FIREBASE_API_KEY dan VITE_FIREBASE_APP_ID (tanpa tanda kutip),
    echo lalu Save dan TUTUP Notepad agar proses dilanjutkan.
    echo.
    notepad "web\.env.local"
)

set "HAS_API_KEY="
set "HAS_APP_ID="
for /f "usebackq tokens=1,* delims==" %%A in ("web\.env.local") do (
    if "%%A"=="VITE_FIREBASE_API_KEY" if not "%%B"=="" set "HAS_API_KEY=1"
    if "%%A"=="VITE_FIREBASE_APP_ID" if not "%%B"=="" set "HAS_APP_ID=1"
)
if not defined HAS_API_KEY (
    echo [ERROR] VITE_FIREBASE_API_KEY di web\.env.local masih kosong.
    pause
    exit /b 1
)
if not defined HAS_APP_ID (
    echo [ERROR] VITE_FIREBASE_APP_ID di web\.env.local masih kosong.
    pause
    exit /b 1
)

where firebase >nul 2>nul
if errorlevel 1 (
    echo Menginstal firebase-tools ...
    call npm install -g firebase-tools
    if errorlevel 1 (
        echo [ERROR] Gagal menginstal firebase-tools.
        pause
        exit /b 1
    )
)

echo.
echo [1/4] Login Firebase (jika browser terbuka, pilih akun Editor Anda)...
call firebase login
if errorlevel 1 (
    echo [ERROR] Login Firebase gagal.
    pause
    exit /b 1
)

echo.
echo [2/4] Deploy server (aturan keamanan dan notifikasi push)...
pushd functions
call npm ci
if errorlevel 1 (
    popd
    echo [ERROR] Persiapan folder functions gagal.
    pause
    exit /b 1
)
popd
call firebase deploy --project tera-benteng --only "firestore:rules,firestore:indexes,storage,functions"
if errorlevel 1 (
    echo.
    echo [ERROR] Deploy server gagal. Baca pesan di atas.
    echo Kalau menyebut izin Eventarc, tunggu 5 menit lalu jalankan file ini lagi.
    echo Kalau menyebut Blaze, naikkan dulu paket proyek di Firebase Console.
    pause
    exit /b 1
)

echo.
echo [3/4] Build Dashboard Web...
pushd web
call npm install
if errorlevel 1 (
    popd
    echo [ERROR] npm install di folder web gagal.
    pause
    exit /b 1
)
call npm run build
if errorlevel 1 (
    popd
    echo [ERROR] Build Dashboard Web gagal.
    pause
    exit /b 1
)
popd

echo.
echo [4/4] Deploy Dashboard Web ke Firebase Hosting...
call firebase deploy --project tera-benteng --only hosting --config web/firebase.hosting.json
if errorlevel 1 (
    echo [ERROR] Deploy Hosting gagal.
    pause
    exit /b 1
)

echo.
echo ============================================
echo   SELESAI! Server dan web aktif di:
echo   https://tera-benteng.web.app
echo ============================================
pause
