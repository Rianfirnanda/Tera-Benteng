import { useState, type FormEvent } from "react";
import {
  addDoc,
  collection,
  deleteField,
  doc,
  serverTimestamp,
  updateDoc,
} from "firebase/firestore";
import { db } from "../lib/firebase";
import {
  COLLECTIONS,
  type CheckpointDoc,
  type Division,
  type Frequency,
  type ProofMode,
  type WithId,
} from "../lib/types";
import { formatCoordinates, googleMapsUrl, isValidLatLng, parseCoordPair } from "../utils/office";
import { buildAutoQrCode } from "../utils/qr";
import { QR_SOP_PRESETS, type QrSopPreset } from "../utils/sop";
import { MiniCoordPickerMap } from "./CheckpointMapCard";
import Icon from "./Icon";

export const FREQ_LABEL: Record<Frequency, string> = {
  HOURLY: "Per 1 jam",
  DAILY: "Harian",
  WEEKLY: "Mingguan",
  PATROL_2H: "Per 2 jam (Siang)",
};

export interface CheckpointFormInitial {
  editing: WithId<CheckpointDoc> | null;
  routeOrder: number;
  latitude?: number | null;
  longitude?: number | null;
  radiusMeters?: number | null;
}

interface OfficeTarget {
  siteName: string;
  latitude: number;
  longitude: number;
  geofenceRadiusMeters: number;
}

export default function CheckpointFormModal({
  initial,
  existingCodes,
  office,
  uid,
  onClose,
  onSaved,
}: {
  initial: CheckpointFormInitial;
  existingCodes: string[];
  office: OfficeTarget;
  uid: string;
  onClose: () => void;
  onSaved: (saved: WithId<CheckpointDoc> | null, openPrint: boolean) => void;
}) {
  const editing = initial.editing;
  const initLat = editing?.latitude ?? initial.latitude ?? null;
  const initLng = editing?.longitude ?? initial.longitude ?? null;

  const [qrCode, setQrCode] = useState(editing?.qrCode ?? "");
  const [qrTouched, setQrTouched] = useState(Boolean(editing));
  const [title, setTitle] = useState(editing?.title ?? "");
  const [area, setArea] = useState(editing?.area ?? "");
  const [division, setDivision] = useState<Division>(editing?.division ?? "CLEANING");
  const [frequency, setFrequency] = useState<Frequency>(editing?.frequency ?? "DAILY");
  const [scheduleWindow, setScheduleWindow] = useState(
    editing?.scheduleWindow ?? "07.00 - 15.00 WIB",
  );
  const [slaMinutes, setSlaMinutes] = useState(editing?.slaMinutes ?? 30);
  const [proofMode, setProofMode] = useState<ProofMode>(editing?.proofMode ?? "BEFORE_AFTER");
  const [routeOrder, setRouteOrder] = useState(editing?.routeOrder ?? initial.routeOrder);
  const [checklistText, setChecklistText] = useState(
    editing ? editing.checklistItems.join("\n") : "",
  );

  const [latText, setLatText] = useState(
    initLat !== null && Number.isFinite(initLat) ? String(initLat) : "",
  );
  const [lngText, setLngText] = useState(
    initLng !== null && Number.isFinite(initLng) ? String(initLng) : "",
  );
  const [radiusText, setRadiusText] = useState(
    String(editing?.radiusMeters ?? initial.radiusMeters ?? 25),
  );
  const [locating, setLocating] = useState(false);
  const [gpsNote, setGpsNote] = useState<string | null>(
    !editing && initLat !== null && initLng !== null
      ? `Koordinat diisi otomatis: ${formatCoordinates(initLat, initLng)}`
      : null,
  );

  const [copiedCoords, setCopiedCoords] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const otherCodes = editing
    ? existingCodes.filter((c) => c.toUpperCase() !== editing.qrCode.toUpperCase())
    : existingCodes;

  const parsedLat = latText.trim() === "" ? null : Number(latText);
  const parsedLng = lngText.trim() === "" ? null : Number(lngText);
  const hasValidCoords =
    parsedLat !== null && parsedLng !== null && isValidLatLng(parsedLat, parsedLng);
  const parsedRadius = Math.max(5, Math.min(500, Math.round(Number(radiusText) || 25)));

  function regenerateQr(nextTitle = title, nextDiv = division, nextOrder = routeOrder) {
    setQrCode(buildAutoQrCode(nextDiv, nextTitle, nextOrder, otherCodes));
  }

  function applySopPreset(preset: QrSopPreset) {
    setDivision(preset.division);
    setFrequency(preset.frequency);
    setScheduleWindow(preset.scheduleWindow);
    setSlaMinutes(preset.slaMinutes);
    setProofMode(preset.proofMode);
    setChecklistText(preset.checklistItems.join("\n"));
    if (!qrTouched) {
      regenerateQr(title, preset.division, routeOrder);
    }
  }

  function handleLatInput(raw: string) {
    // Deteksi jika pengguna menempel pasangan "lat, lng" langsung dari Google Maps
    const pair = parseCoordPair(raw);
    if (pair) {
      setLatText(String(pair.lat));
      setLngText(String(pair.lng));
      setGpsNote(`Koordinat dipisahkan otomatis: ${formatCoordinates(pair.lat, pair.lng)}`);
      return;
    }
    setLatText(raw);
  }

  function handleUseMyGps() {
    if (!navigator.geolocation) {
      setFormError("Browser tidak mendukung pembacaan GPS perangkat.");
      return;
    }
    setLocating(true);
    setFormError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        setLatText(String(lat));
        setLngText(String(lng));
        setGpsNote(`GPS perangkat diambil (akurasi ±${Math.round(pos.coords.accuracy)} m).`);
        setLocating(false);
      },
      (err) => {
        setFormError(`Gagal membaca GPS: ${err.message}`);
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 },
    );
  }

  async function submitForm(e: FormEvent | null, printAfterSave: boolean) {
    if (e) e.preventDefault();
    if (saving) return;

    const cleanTitle = title.trim();
    const cleanArea = area.trim();
    const cleanWindow = scheduleWindow.trim();
    const cleanQr =
      qrCode.trim().toUpperCase() || buildAutoQrCode(division, cleanTitle, routeOrder, otherCodes);
    const checklistItems = checklistText
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);

    if (cleanQr.length < 2 || cleanQr.length > 60) {
      setFormError("Kode QR harus 2–60 karakter.");
      return;
    }
    if (cleanTitle.length < 2 || cleanArea.length < 2 || cleanWindow.length < 2) {
      setFormError("Nama ruangan, area, dan jadwal minimal 2 karakter.");
      return;
    }
    if (checklistItems.length > 20) {
      setFormError("Maksimal 20 item checklist per checkpoint.");
      return;
    }

    const latFilled = latText.trim() !== "";
    const lngFilled = lngText.trim() !== "";
    if (latFilled !== lngFilled) {
      setFormError("Isi Latitude dan Longitude keduanya, atau kosongkan keduanya.");
      return;
    }
    if (latFilled && lngFilled && !hasValidCoords) {
      setFormError("Koordinat Latitude/Longitude tidak valid (contoh: -3.719684, 102.317756).");
      return;
    }

    const safeSla = Math.max(5, Math.min(480, Math.round(Number(slaMinutes) || 30)));
    const safeOrder = Math.max(0, Math.min(999, Math.round(Number(routeOrder) || 0)));

    setSaving(true);
    setFormError(null);
    try {
      const baseFields = {
        qrCode: cleanQr,
        title: cleanTitle,
        area: cleanArea,
        division,
        frequency,
        scheduleWindow: cleanWindow,
        slaMinutes: safeSla,
        proofMode,
        routeOrder: safeOrder,
        checklistItems,
        updatedAt: serverTimestamp(),
      };

      const coordFields = hasValidCoords
        ? {
            latitude: Number((parsedLat as number).toFixed(6)),
            longitude: Number((parsedLng as number).toFixed(6)),
            radiusMeters: parsedRadius,
          }
        : {};

      if (editing) {
        await updateDoc(doc(db, COLLECTIONS.checkpoints, editing.id), {
          ...baseFields,
          ...(hasValidCoords
            ? coordFields
            : {
                latitude: deleteField(),
                longitude: deleteField(),
                radiusMeters: deleteField(),
              }),
        });
        onSaved(
          {
            ...editing,
            qrCode: cleanQr,
            title: cleanTitle,
            area: cleanArea,
            division,
            frequency,
            scheduleWindow: cleanWindow,
            slaMinutes: safeSla,
            proofMode,
            routeOrder: safeOrder,
            checklistItems,
            latitude: hasValidCoords ? (parsedLat as number) : undefined,
            longitude: hasValidCoords ? (parsedLng as number) : undefined,
            radiusMeters: hasValidCoords ? parsedRadius : undefined,
          },
          printAfterSave,
        );
      } else {
        const ref = await addDoc(collection(db, COLLECTIONS.checkpoints), {
          ...baseFields,
          ...coordFields,
          createdByUid: uid,
          createdAt: serverTimestamp(),
        });
        onSaved(
          {
            id: ref.id,
            qrCode: cleanQr,
            title: cleanTitle,
            area: cleanArea,
            division,
            frequency,
            scheduleWindow: cleanWindow,
            slaMinutes: safeSla,
            proofMode,
            routeOrder: safeOrder,
            checklistItems,
            latitude: hasValidCoords ? (parsedLat as number) : undefined,
            longitude: hasValidCoords ? (parsedLng as number) : undefined,
            radiusMeters: hasValidCoords ? parsedRadius : undefined,
            createdByUid: uid,
            createdAt: undefined as unknown as WithId<CheckpointDoc>["createdAt"],
            updatedAt: undefined as unknown as WithId<CheckpointDoc>["updatedAt"],
          },
          printAfterSave,
        );
      }
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Gagal menyimpan checkpoint.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-40 grid place-items-center overflow-y-auto bg-ink/50 p-4"
      onClick={onClose}
    >
      <form
        onSubmit={(e) => submitForm(e, false)}
        onClick={(e) => e.stopPropagation()}
        className="my-4 max-h-[92vh] w-full max-w-2xl space-y-4 overflow-y-auto rounded-lg border border-outline bg-surface p-4 sm:p-5"
      >
        <div className="flex items-center justify-between border-b border-outline pb-3">
          <div>
            <h2>{editing ? "Edit QR Checkpoint" : "Tambah QR Checkpoint Ruangan"}</h2>
            <p className="text-xs text-muted">
              Kode QR dibuat otomatis dari nama ruangan &amp; bisa langsung dicetak untuk ditempel.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="grid h-8 w-8 place-items-center rounded hover:bg-surface-2"
          >
            <Icon name="close" size={18} />
          </button>
        </div>

        {formError && (
          <div role="alert" className="flex gap-2 rounded bg-danger-container p-3 text-xs text-danger-text">
            <Icon name="error" size={16} />
            {formError}
          </div>
        )}

        {/* Preset Template SOP */}
        <div className="rounded-md border border-outline bg-canvas p-3">
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-ink">
              Preset Template SOP ({division === "SECURITY" ? "Security" : "Cleaning Service"})
            </span>
            <span className="text-[11px] text-muted">Isi otomatis frekuensi, SLA &amp; checklist</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {QR_SOP_PRESETS.filter((p) => p.division === division).map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => applySopPreset(preset)}
                title={preset.summary}
                className="rounded-full border border-outline bg-surface px-2.5 py-1 text-[11px] font-semibold text-primary transition-colors hover:border-primary hover:bg-primary-container"
              >
                + {preset.label}
              </button>
            ))}
          </div>
        </div>

        {/* Info utama */}
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="f-title">
              Nama Ruangan / Titik
            </label>
            <input
              id="f-title"
              required
              minLength={2}
              maxLength={100}
              value={title}
              onChange={(e) => {
                const next = e.target.value;
                setTitle(next);
                if (!qrTouched && next.trim().length >= 2) {
                  regenerateQr(next, division, routeOrder);
                }
              }}
              placeholder="Mis. Ruang Pelayanan Statistik"
              className="input !min-h-[42px]"
            />
          </div>
          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="text-xs font-medium text-muted" htmlFor="f-qr">
                Kode QR (unik)
              </label>
              <button
                type="button"
                onClick={() => {
                  setQrTouched(false);
                  regenerateQr(title, division, routeOrder);
                }}
                className="text-[11px] font-semibold text-primary hover:underline"
              >
                Buat otomatis
              </button>
            </div>
            <input
              id="f-qr"
              required
              minLength={2}
              maxLength={60}
              value={qrCode}
              onChange={(e) => {
                setQrTouched(true);
                setQrCode(e.target.value);
              }}
              placeholder="Otomatis: BPS-CLN-RUANG-01"
              className="input !min-h-[42px] font-mono"
            />
          </div>
          <div>
            <label className="label" htmlFor="f-area">
              Area / Lantai / Zona
            </label>
            <input
              id="f-area"
              required
              minLength={2}
              maxLength={100}
              value={area}
              onChange={(e) => setArea(e.target.value)}
              placeholder="Lantai 1 Gedung Utama"
              className="input !min-h-[42px]"
            />
          </div>
          <div>
            <label className="label" htmlFor="f-div">
              Divisi
            </label>
            <select
              id="f-div"
              value={division}
              onChange={(e) => {
                const nextDiv = e.target.value as Division;
                setDivision(nextDiv);
                if (!qrTouched && title.trim().length >= 2) {
                  regenerateQr(title, nextDiv, routeOrder);
                }
              }}
              className="input !min-h-[42px]"
            >
              <option value="CLEANING">Cleaning</option>
              <option value="SECURITY">Security</option>
            </select>
          </div>
        </div>

        {/* Koordinat GPS Ruangan */}
        <div className="space-y-3 rounded-md border border-outline bg-canvas p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-semibold text-ink">
                <Icon name="pin" size={14} className="text-primary" />
                Koordinat GPS Ruangan (Opsional)
              </div>
              <p className="text-[11px] text-muted">
                Input manual / tempel dari Google Maps (<code className="font-mono">lat, lng</code>), ambil GPS, klik peta satelit, atau geser pin.
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                disabled={locating}
                onClick={handleUseMyGps}
                className="btn-secondary btn-sm !min-h-[32px] !px-2.5 !text-[11px]"
              >
                <Icon name="gps" size={13} />
                {locating ? "Membaca..." : "Ambil GPS"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setLatText(String(office.latitude));
                  setLngText(String(office.longitude));
                  setGpsNote(`Memakai titik pusat ${office.siteName}.`);
                }}
                className="btn-secondary btn-sm !min-h-[32px] !px-2.5 !text-[11px]"
              >
                Pusat Kantor
              </button>
              {(latText || lngText) && (
                <button
                  type="button"
                  onClick={() => {
                    setLatText("");
                    setLngText("");
                    setGpsNote(null);
                  }}
                  className="btn-secondary btn-sm !min-h-[32px] !px-2.5 !text-[11px] !text-danger-text"
                >
                  Hapus
                </button>
              )}
            </div>
          </div>

          <div className="grid gap-2 sm:grid-cols-3">
            <div>
              <label className="label" htmlFor="f-lat">
                Latitude (atau paste lat, lng)
              </label>
              <input
                id="f-lat"
                type="text"
                inputMode="decimal"
                value={latText}
                onChange={(e) => handleLatInput(e.target.value)}
                placeholder="-3.719684"
                className="input !min-h-[38px] font-mono text-xs tabular-nums"
              />
            </div>
            <div>
              <label className="label" htmlFor="f-lng">
                Longitude
              </label>
              <input
                id="f-lng"
                type="text"
                inputMode="decimal"
                value={lngText}
                onChange={(e) => setLngText(e.target.value)}
                placeholder="102.317756"
                className="input !min-h-[38px] font-mono text-xs tabular-nums"
              />
            </div>
            <div>
              <label className="label" htmlFor="f-radius">
                Radius Scan (m, 5–500)
              </label>
              <input
                id="f-radius"
                type="number"
                min={5}
                max={500}
                value={radiusText}
                onChange={(e) => setRadiusText(e.target.value)}
                className="input !min-h-[38px] tabular-nums"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <span className="font-medium text-primary">{gpsNote ?? "Tip: geser pin biru di peta satelit untuk posisi pintu ruangan yang presisi."}</span>
            {hasValidCoords && (
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(
                        `${(parsedLat as number).toFixed(6)}, ${(parsedLng as number).toFixed(6)}`,
                      );
                      setCopiedCoords(true);
                      window.setTimeout(() => setCopiedCoords(false), 1600);
                    } catch {
                      // Abaikan jika clipboard diblokir browser
                    }
                  }}
                  className="font-semibold text-primary hover:underline"
                >
                  {copiedCoords ? "Tersalin ✓" : "Salin koordinat"}
                </button>
                <a
                  href={googleMapsUrl(parsedLat as number, parsedLng as number)}
                  target="_blank"
                  rel="noreferrer"
                  className="font-semibold text-primary hover:underline"
                >
                  Google Maps ↗
                </a>
              </div>
            )}
          </div>

          <MiniCoordPickerMap
            lat={hasValidCoords ? parsedLat : null}
            lng={hasValidCoords ? parsedLng : null}
            radiusMeters={parsedRadius}
            office={office}
            onPick={(lat, lng) => {
              setLatText(String(lat));
              setLngText(String(lng));
              setGpsNote(`Dipilih dari peta: ${formatCoordinates(lat, lng)}`);
            }}
          />
        </div>

        {/* Jadwal & Mode Bukti */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="label" htmlFor="f-freq">
              Frekuensi
            </label>
            <select
              id="f-freq"
              value={frequency}
              onChange={(e) => setFrequency(e.target.value as Frequency)}
              className="input !min-h-[40px]"
            >
              {(Object.keys(FREQ_LABEL) as Frequency[]).map((f) => (
                <option key={f} value={f}>
                  {FREQ_LABEL[f]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="f-window">
              Rentang Jadwal
            </label>
            <input
              id="f-window"
              required
              minLength={2}
              maxLength={60}
              value={scheduleWindow}
              onChange={(e) => setScheduleWindow(e.target.value)}
              placeholder="07.00 - 15.00 WIB"
              className="input !min-h-[40px]"
            />
          </div>
          <div>
            <label className="label" htmlFor="f-sla">
              SLA (menit)
            </label>
            <input
              id="f-sla"
              type="number"
              min={5}
              max={480}
              required
              value={slaMinutes}
              onChange={(e) => setSlaMinutes(Number(e.target.value))}
              className="input !min-h-[40px]"
            />
          </div>
          <div>
            <label className="label" htmlFor="f-order">
              Urutan Rute
            </label>
            <input
              id="f-order"
              type="number"
              min={0}
              max={999}
              required
              value={routeOrder}
              onChange={(e) => setRouteOrder(Number(e.target.value))}
              className="input !min-h-[40px]"
            />
          </div>
        </div>

        <div>
          <label className="label" htmlFor="f-proof">
            Mode Bukti Foto
          </label>
          <select
            id="f-proof"
            value={proofMode}
            onChange={(e) => setProofMode(e.target.value as ProofMode)}
            className="input !min-h-[40px]"
          >
            <option value="BEFORE_AFTER">Sebelum &amp; Sesudah (2 foto)</option>
            <option value="AFTER_ONLY">Sesudah saja (1 foto)</option>
          </select>
        </div>

        <div>
          <label className="label" htmlFor="f-items">
            Daftar Checklist (1 item per baris, maks. 20)
          </label>
          <textarea
            id="f-items"
            rows={3}
            value={checklistText}
            onChange={(e) => setChecklistText(e.target.value)}
            placeholder={"Sapu dan pel lantai\nLap meja layanan\nBuang sampah"}
            className="input min-h-[84px] py-2"
          />
        </div>

        <div className="flex flex-wrap justify-end gap-2 border-t border-outline pt-3">
          <button
            type="button"
            onClick={onClose}
            className="btn-secondary btn-sm !min-h-[42px] !px-4"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => submitForm(null, true)}
            className="btn-secondary btn-sm !min-h-[42px] !px-4"
          >
            <Icon name="print" size={15} />
            {saving ? "Menyimpan..." : "Simpan & Cetak Stiker"}
          </button>
          <button disabled={saving} className="btn-primary btn-sm !min-h-[42px] !px-5">
            {saving ? "Menyimpan..." : "Simpan"}
          </button>
        </div>
      </form>
    </div>
  );
}
