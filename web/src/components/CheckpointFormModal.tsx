import { useState, type FormEvent } from "react";
import {
  addDoc,
  collection,
  deleteField,
  doc,
  serverTimestamp,
  updateDoc,
} from "firebase/firestore";
import { getDemoMode } from "../lib/demoMode";
import { db } from "../lib/firebase";
import {
  COLLECTIONS,
  type CheckpointDoc,
  type Division,
  type Frequency,
  type ProofMode,
  type WithId,
} from "../lib/types";
import { isValidLatLng, parseCoordPair } from "../utils/office";
import { buildAutoQrCode } from "../utils/qr";
import { QR_SOP_PRESETS, type QrSopPreset } from "../utils/sop";
import { MiniCoordPickerMap } from "./MiniCoordPickerMap";
import { errorText } from "../lib/errors";
import { Modal, FieldError, Notice } from "./ui";

export const FREQ_LABEL: Record<Frequency, string> = {
  HOURLY: "Setiap jam",
  DAILY: "Setiap hari",
  WEEKLY: "Setiap minggu",
  PATROL_2H: "Setiap 2 jam",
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

type FormFieldKey = "title" | "area" | "checklist" | "coords" | "qrCode" | "scheduleWindow";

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
  const [proofMode, setProofMode] = useState<ProofMode>(editing?.proofMode ?? "AFTER_ONLY");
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

  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<FormFieldKey, string>>>({});
  const [detailsOpen, setDetailsOpen] = useState(false);

  const clearFieldError = (key: FormFieldKey) => {
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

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
    clearFieldError("qrCode");
  }

  function applySopPreset(preset: QrSopPreset) {
    setDivision(preset.division);
    setFrequency(preset.frequency);
    setScheduleWindow(preset.scheduleWindow);
    setSlaMinutes(preset.slaMinutes);
    setProofMode(preset.proofMode);
    setChecklistText(preset.checklistItems.join("\n"));
    clearFieldError("checklist");
    clearFieldError("scheduleWindow");
    if (!qrTouched) {
      regenerateQr(title, preset.division, routeOrder);
    }
  }

  function handleLatInput(raw: string) {
    clearFieldError("coords");
    // Deteksi jika pengguna menempel pasangan "lat, lng" langsung dari Google Maps
    const pair = parseCoordPair(raw);
    if (pair) {
      setLatText(String(pair.lat));
      setLngText(String(pair.lng));
      return;
    }
    setLatText(raw);
  }

  function handleUseMyGps() {
    if (!navigator.geolocation) {
      setFieldErrors((prev) => ({ ...prev, coords: "Browser ini tidak mendukung pembacaan lokasi GPS" }));
      return;
    }
    setLocating(true);
    setFormError(null);
    clearFieldError("coords");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        setLatText(String(lat));
        setLngText(String(lng));
        setLocating(false);
      },
      () => {
        setFieldErrors((prev) => ({ ...prev, coords: "Lokasi tidak terbaca. Izinkan akses lokasi di browser, atau klik peta" }));
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 },
    );
  }

  function focusField(id: string) {
    requestAnimationFrame(() => document.getElementById(id)?.focus());
  }

  async function submitForm(e: FormEvent | null, printAfterSave: boolean) {
    if (e) e.preventDefault();
    if (saving) return;
    if (getDemoMode()) {
      setFormError("Mode Demo aktif. Matikan dulu untuk menyimpan data.");
      return;
    }

    const cleanTitle = title.trim();
    const cleanArea = area.trim();
    const cleanWindow = scheduleWindow.trim();
    const cleanQr =
      qrCode.trim().toUpperCase() || buildAutoQrCode(division, cleanTitle, routeOrder, otherCodes);
    const checklistItems = checklistText
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);

    const nextErrors: Partial<Record<FormFieldKey, string>> = {};
    let firstInvalidId: string | null = null;
    const mark = (key: FormFieldKey, id: string, msg: string) => {
      if (!nextErrors[key]) nextErrors[key] = msg;
      if (!firstInvalidId) firstInvalidId = id;
    };

    if (cleanTitle.length < 2) mark("title", "f-title", "Nama ruangan atau titik minimal 2 karakter");
    if (cleanArea.length < 2) mark("area", "f-area", "Lantai atau area minimal 2 karakter");
    if (checklistItems.length === 0) mark("checklist", "f-items", "Isi minimal satu pekerjaan di checklist");
    else if (checklistItems.length > 20) mark("checklist", "f-items", "Checklist maksimal 20 baris");

    const latFilled = latText.trim() !== "";
    const lngFilled = lngText.trim() !== "";
    if (latFilled !== lngFilled) {
      mark("coords", latFilled ? "f-lng" : "f-lat", "Isi lintang dan bujur, atau kosongkan keduanya");
    } else if (latFilled && lngFilled && !hasValidCoords) {
      mark("coords", "f-lat", "Koordinat tidak valid. Contoh: -3.719684, 102.317756");
    }

    if (cleanWindow.length < 2) {
      setDetailsOpen(true);
      mark("scheduleWindow", "f-window", "Jam pengerjaan minimal 2 karakter");
    }
    if (cleanQr.length < 2 || cleanQr.length > 60) {
      setDetailsOpen(true);
      mark("qrCode", "f-qr", "Kode QR harus 2 sampai 60 karakter");
    } else if (otherCodes.some((c) => c.trim().toUpperCase() === cleanQr)) {
      setDetailsOpen(true);
      mark("qrCode", "f-qr", `Kode QR ${cleanQr} sudah dipakai titik lain`);
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      setFormError(null);
      if (firstInvalidId) focusField(firstInvalidId);
      return;
    }

    const safeSla = Math.max(5, Math.min(480, Math.round(Number(slaMinutes) || 30)));
    const safeOrder = Math.max(0, Math.min(999, Math.round(Number(routeOrder) || 0)));

    setSaving(true);
    setFormError(null);
    setFieldErrors({});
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
      setFormError(errorText(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal wide title={editing ? "Ubah titik QR" : "Tambah titik QR"} onClose={onClose}>
      <form noValidate onSubmit={(e) => submitForm(e, false)} className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="f-title">Nama ruangan / titik</label>
            <input
              id="f-title" required minLength={2} maxLength={100} value={title} className="input"
              aria-invalid={Boolean(fieldErrors.title)}
              aria-describedby={fieldErrors.title ? "f-title-err" : undefined}
              onChange={(e) => {
                setTitle(e.target.value);
                clearFieldError("title");
                if (!qrTouched && e.target.value.trim().length >= 2) regenerateQr(e.target.value);
              }}
            />
            <FieldError id="f-title-err">{fieldErrors.title}</FieldError>
          </div>
          <div>
            <label className="label" htmlFor="f-area">Lantai / area</label>
            <input
              id="f-area" required minLength={2} maxLength={100} value={area} className="input"
              aria-invalid={Boolean(fieldErrors.area)}
              aria-describedby={fieldErrors.area ? "f-area-err" : undefined}
              onChange={(e) => { setArea(e.target.value); clearFieldError("area"); }}
            />
            <FieldError id="f-area-err">{fieldErrors.area}</FieldError>
          </div>
          <div>
            <label className="label" htmlFor="f-div">Unit</label>
            <select
              id="f-div" value={division} className="input"
              onChange={(e) => {
                const next = e.target.value as Division;
                setDivision(next);
                if (!qrTouched && title.trim().length >= 2) regenerateQr(title, next);
              }}
            >
              <option value="CLEANING">Cleaning</option>
              <option value="SECURITY">Security</option>
            </select>
          </div>
          <div>
            <label className="label" htmlFor="f-freq">Dikerjakan</label>
            <select id="f-freq" value={frequency} onChange={(e) => setFrequency(e.target.value as Frequency)} className="input">
              {(Object.keys(FREQ_LABEL) as Frequency[]).map((f) => <option key={f} value={f}>{FREQ_LABEL[f]}</option>)}
            </select>
          </div>
        </div>

        <div>
          <label className="label" htmlFor="f-items">Checklist, satu baris satu pekerjaan</label>
          <textarea
            id="f-items" required rows={4} value={checklistText}
            aria-invalid={Boolean(fieldErrors.checklist)}
            aria-describedby={fieldErrors.checklist ? "f-items-err" : undefined}
            onChange={(e) => { setChecklistText(e.target.value); clearFieldError("checklist"); }}
            placeholder={"Sapu dan pel lantai\nKosongkan tempat sampah"} className="input py-2"
          />
          <FieldError id="f-items-err">{fieldErrors.checklist}</FieldError>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
            <span className="text-muted">Pakai contoh:</span>
            {QR_SOP_PRESETS.filter((p) => p.division === division).map((p) => (
              <button key={p.id} type="button" onClick={() => applySopPreset(p)} className="tap text-primary">{p.label}</button>
            ))}
          </div>
        </div>

        <fieldset className="space-y-3 rounded-md border border-outline p-4">
          <legend className="px-1 text-sm font-semibold">Kunci lokasi (opsional)</legend>
          <p className="text-sm text-muted">Kalau diisi, QR hanya bisa dipindai di dekat titik ini. Klik peta untuk memilih.</p>
          <MiniCoordPickerMap
            lat={hasValidCoords ? parsedLat : null} lng={hasValidCoords ? parsedLng : null}
            radiusMeters={parsedRadius} office={office}
            onPick={(lat, lng) => { setLatText(String(lat)); setLngText(String(lng)); clearFieldError("coords"); }}
          />
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="label" htmlFor="f-lat">Lintang</label>
              <input
                id="f-lat" inputMode="decimal" value={latText} onChange={(e) => handleLatInput(e.target.value)}
                aria-invalid={Boolean(fieldErrors.coords)}
                aria-describedby={fieldErrors.coords ? "f-coords-err" : undefined}
                placeholder="-3.719684" className="input tabular-nums"
              />
            </div>
            <div>
              <label className="label" htmlFor="f-lng">Bujur</label>
              <input
                id="f-lng" inputMode="decimal" value={lngText}
                aria-invalid={Boolean(fieldErrors.coords)}
                aria-describedby={fieldErrors.coords ? "f-coords-err" : undefined}
                onChange={(e) => { setLngText(e.target.value); clearFieldError("coords"); }}
                placeholder="102.317756" className="input tabular-nums"
              />
            </div>
            <div>
              <label className="label" htmlFor="f-radius">Jarak maksimal (m)</label>
              <input id="f-radius" type="number" min={5} max={500} value={radiusText} onChange={(e) => setRadiusText(e.target.value)} className="input tabular-nums" />
            </div>
          </div>
          <FieldError id="f-coords-err">{fieldErrors.coords}</FieldError>
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={locating} onClick={handleUseMyGps} className="btn-secondary btn-sm">{locating ? "Mencari lokasi..." : "Pakai lokasi saya"}</button>
            {(latText || lngText) && <button type="button" onClick={() => { setLatText(""); setLngText(""); clearFieldError("coords"); }} className="btn-secondary btn-sm">Kosongkan</button>}
          </div>
        </fieldset>

        <details
          open={detailsOpen}
          onToggle={(e) => setDetailsOpen((e.currentTarget as HTMLDetailsElement).open)}
          className="rounded border border-outline-variant p-3"
        >
          <summary className="cursor-pointer select-none py-1 text-sm font-semibold text-primary">Pengaturan lain</summary>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="f-proof">Foto bukti</label>
              <select id="f-proof" value={proofMode} onChange={(e) => setProofMode(e.target.value as ProofMode)} className="input">
                <option value="AFTER_ONLY">Sesudah saja</option>
                <option value="BEFORE_AFTER">Sebelum dan sesudah</option>
              </select>
            </div>
            <div>
              <label className="label" htmlFor="f-window">Jam pengerjaan</label>
              <input
                id="f-window" required minLength={2} maxLength={60} value={scheduleWindow}
                aria-invalid={Boolean(fieldErrors.scheduleWindow)}
                aria-describedby={fieldErrors.scheduleWindow ? "f-window-err" : undefined}
                onChange={(e) => { setScheduleWindow(e.target.value); clearFieldError("scheduleWindow"); }}
                className="input"
              />
              <FieldError id="f-window-err">{fieldErrors.scheduleWindow}</FieldError>
            </div>
            <div>
              <label className="label" htmlFor="f-order">Urutan</label>
              <input id="f-order" type="number" min={0} max={999} required value={routeOrder} onChange={(e) => setRouteOrder(Number(e.target.value))} className="input tabular-nums" />
            </div>
            <div>
              <label className="label" htmlFor="f-qr">Kode QR</label>
              <input
                id="f-qr" required minLength={2} maxLength={60} value={qrCode}
                autoComplete="off" autoCapitalize="characters" spellCheck={false}
                aria-invalid={Boolean(fieldErrors.qrCode)}
                aria-describedby={fieldErrors.qrCode ? "f-qr-err" : undefined}
                onChange={(e) => { setQrTouched(true); setQrCode(e.target.value); clearFieldError("qrCode"); }}
                className="input"
              />
              <FieldError id="f-qr-err">{fieldErrors.qrCode}</FieldError>
            </div>
          </div>
        </details>

        {formError && <Notice tone="danger">{formError}</Notice>}
        <div className="grid gap-3 sm:grid-cols-2">
          <button type="button" disabled={saving} onClick={() => submitForm(null, true)} className="btn-secondary">Simpan dan cetak</button>
          <button disabled={saving} className="btn-primary">{saving ? "Menyimpan..." : "Simpan"}</button>
        </div>
      </form>
    </Modal>
  );
}
