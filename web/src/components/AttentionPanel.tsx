import { useState, type FormEvent } from "react";
import { collection, doc, query, serverTimestamp, setDoc, where } from "firebase/firestore";
import { useAuth } from "../lib/AuthContext";
import { useDemoMode } from "../lib/demoMode";
import { errorText } from "../lib/errors";
import { db } from "../lib/firebase";
import { useCollection } from "../lib/hooks/useCollection";
import { useOfficeConfig } from "../lib/hooks/useOfficeConfig";
import { notify } from "../lib/toast";
import { COLLECTIONS, type AttendanceLogDoc, type SecurityEventDoc, type UserProfileDoc, type WithId } from "../lib/types";
import { formatDateKey, millis, toDateKey } from "../utils/date";
import Icon from "./Icon";
import { Modal, Notice, StatusChip } from "./ui";

const LABEL = { MOCK_GPS: "Lokasi palsu", CLOCK: "Jam HP salah", DEVICE: "HP lain" } as const;
const jam = (ms: number) => new Date(ms).toLocaleTimeString("en-GB", { timeZone: "Asia/Jakarta", hour: "2-digit", minute: "2-digit" }).replace(":", ".");

/** Absen yang ditolak HP hari ini, dan jalan keluarnya: pengawas mencatat hadir dengan alasan. */
export default function AttentionPanel() {
  const { can, isField } = useAuth();
  const [demoMode] = useDemoMode();
  const today = toDateKey();
  const live = !demoMode;
  const events = useCollection<SecurityEventDoc>(() => (live ? query(collection(db, COLLECTIONS.securityEvents), where("dateKey", "==", today)) : null), [today, live]);
  const attendance = useCollection<AttendanceLogDoc>(() => (live ? query(collection(db, COLLECTIONS.attendanceLogs), where("dateKey", "==", today)) : null), [today, live]);
  const users = useCollection<UserProfileDoc>(() => (live ? query(collection(db, COLLECTIONS.users), where("status", "==", "ACTIVE")) : null), [live]);
  const [adding, setAdding] = useState<string | null>(null);
  if (!live) return null;

  const present = new Set(attendance.data.map((a) => a.userId));
  const absent = users.data.filter((u) => isField(u) && !present.has(u.id)).sort((a, b) => a.nama.localeCompare(b.nama));
  const manual = attendance.data.filter((a) => a.manualByName);
  const list = [...events.data].sort((a, b) => millis(b.createdAt) - millis(a.createdAt));
  const mayAdd = can("reports");
  if (list.length + manual.length === 0 && !(mayAdd && absent.length > 0)) return null;

  return (
    <section className="panel no-print">
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
        <h2>Masalah absen hari ini</h2>
        {mayAdd && absent.length > 0 && <button type="button" className="btn-secondary btn-sm" onClick={() => setAdding("")}><Icon name="plus" size={16} />Catat hadir manual</button>}
      </div>
      {list.length + manual.length > 0 && (
        <ul className="divide-y divide-outline-variant border-t border-outline-variant text-sm">
          {list.map((e) => (
            <li key={e.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5">
              <StatusChip label={LABEL[e.kind] ?? "Periksa"} icon="error" tone="danger" />
              <span className="min-w-[160px] flex-1"><strong>{e.userName}</strong>, {jam(millis(e.createdAt))}<span className="block text-muted">{e.detail}</span></span>
              {mayAdd && !present.has(e.userId) && <button type="button" className="btn-secondary btn-sm" onClick={() => setAdding(e.userId)}>Catat hadir</button>}
            </li>
          ))}
          {manual.map((a) => (
            <li key={a.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5">
              <StatusChip label="Dicatat manual" icon="edit" tone="warning" />
              <span className="min-w-[160px] flex-1"><strong>{a.userName}</strong>, {a.checkInTimeLabel}<span className="block text-muted">{a.manualByName}: {a.manualReason}</span></span>
            </li>
          ))}
        </ul>
      )}
      {adding !== null && <ManualForm people={absent} first={adding} today={today} onClose={() => setAdding(null)} />}
    </section>
  );
}

function ManualForm({ people, first, today, onClose }: { people: WithId<UserProfileDoc>[]; first: string; today: string; onClose: () => void }) {
  const { firebaseUser, profile } = useAuth();
  const office = useOfficeConfig();
  const [id, setId] = useState(first);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function save(e: FormEvent) {
    e.preventDefault();
    const user = people.find((p) => p.id === id);
    if (!user) return setError("Pilih petugasnya dulu.");
    if (reason.trim().length < 5) return setError("Tulis alasannya, minimal 5 huruf.");
    if (!firebaseUser) return;
    setBusy(true);
    setError(null);
    try {
      await setDoc(doc(db, COLLECTIONS.attendanceLogs, `${user.id}_${today}`), {
        userId: user.id, userName: user.nama, nip: user.nip || "--", division: user.divisi, dateKey: today,
        dateLabel: formatDateKey(today, { weekday: undefined, year: "numeric" }), checkInTimeLabel: `${jam(Date.now())} WIB`,
        gpsDistanceMeters: 0, insideGeofence: false, mockDetected: false, latitude: office.latitude, longitude: office.longitude, status: "CHECKED_IN",
        manualBy: firebaseUser.uid, manualByName: (profile?.nama || "Pengawas").slice(0, 100), manualReason: reason.trim(),
        createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
      });
      notify(`${user.nama} dicatat hadir.`);
      onClose();
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  }

  return (
    <Modal title="Catat hadir manual" onClose={onClose}>
      <form onSubmit={save} noValidate className="space-y-4">
        <div><label className="label" htmlFor="m-user">Petugas</label>
          <select id="m-user" className="input" value={id} onChange={(e) => setId(e.target.value)}>
            <option value="">Pilih petugas</option>
            {people.map((p) => <option key={p.id} value={p.id}>{p.nama}</option>)}
          </select>
        </div>
        <div><label className="label" htmlFor="m-reason">Alasan</label>
          <textarea id="m-reason" className="input min-h-[80px]" maxLength={300} placeholder="Contoh: HP petugas rusak, hadir disaksikan langsung" value={reason} onChange={(e) => setReason(e.target.value)} />
        </div>
        {error && <Notice tone="danger">{error}</Notice>}
        <button className="btn-primary" disabled={busy}>{busy ? "Menyimpan..." : "Catat hadir"}</button>
      </form>
    </Modal>
  );
}
