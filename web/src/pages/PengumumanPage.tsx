import { useState, type FormEvent } from "react";
import { addDoc, collection, deleteDoc, doc, limit, orderBy, query, serverTimestamp } from "firebase/firestore";
import { db } from "../lib/firebase";
import { useAuth } from "../lib/AuthContext";
import { useCollection } from "../lib/hooks/useCollection";
import { COLLECTIONS, type BroadcastNotificationDoc, type BroadcastTarget } from "../lib/types";
import { errorText } from "../lib/errors";
import { formatDateTime } from "../utils/date";
import { Empty, Notice, PageHeader, StatusChip, Tabs, divisionLabel } from "../components/ui";

export default function PengumumanPage() {
  const { firebaseUser, profile, role } = useAuth();
  const { data, loading, error } = useCollection<BroadcastNotificationDoc>(
    () => query(collection(db, COLLECTIONS.broadcastNotifications), orderBy("createdAt", "desc"), limit(50)),
    [],
  );
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [target, setTarget] = useState<BroadcastTarget>("ALL");
  const [urgent, setUrgent] = useState(false);
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);

  async function send(e: FormEvent) {
    e.preventDefault();
    if (!firebaseUser || !role || sending) return;
    setSending(true);
    setResult(null);
    try {
      const name = profile?.nama?.trim() ?? "";
      await addDoc(collection(db, COLLECTIONS.broadcastNotifications), {
        title: title.trim(),
        body: body.trim(),
        targetDivision: target,
        priority: urgent ? "URGENT" : "NORMAL",
        senderUid: firebaseUser.uid,
        senderName: (name.length >= 2 ? name : "Admin BPS").slice(0, 100),
        senderRole: role,
        createdAt: serverTimestamp(),
      });
      setTitle("");
      setBody("");
      setUrgent(false);
      setResult({ ok: true, text: "Pengumuman terkirim." });
    } catch (err) {
      setResult({ ok: false, text: errorText(err, "Pengumuman gagal dikirim. Coba lagi.") });
    } finally {
      setSending(false);
    }
  }

  async function remove(id: string) {
    if (!window.confirm("Hapus pengumuman ini?")) return;
    try {
      await deleteDoc(doc(db, COLLECTIONS.broadcastNotifications, id));
    } catch (err) {
      setResult({ ok: false, text: errorText(err, "Gagal menghapus.") });
    }
  }

  return (
    <div className="space-y-4">
      <PageHeader title="Pengumuman" />
      <div className="grid items-start gap-5 @3xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] @5xl:grid-cols-[minmax(0,520px)_1fr]">
        <form onSubmit={send} className="box space-y-4">
          <div>
            <span className="label">Kirim ke</span>
            <Tabs value={target} onChange={setTarget} options={[{ value: "ALL", label: "Semua petugas" }, { value: "CLEANING", label: "Cleaning" }, { value: "SECURITY", label: "Security" }]} />
          </div>
          <div>
            <label className="label" htmlFor="b-title">Judul</label>
            <input id="b-title" required minLength={2} maxLength={100} value={title} onChange={(e) => setTitle(e.target.value)} className="input" />
          </div>
          <div>
            <label className="label" htmlFor="b-body">Isi</label>
            <textarea id="b-body" required minLength={2} maxLength={500} rows={4} value={body} onChange={(e) => setBody(e.target.value)} className="input py-2" />
          </div>
          <label className="flex min-h-[44px] items-center gap-3">
            <input type="checkbox" checked={urgent} onChange={(e) => setUrgent(e.target.checked)} className="h-5 w-5 accent-primary" />
            Penting (muncul di atas layar HP)
          </label>
          {result && <Notice tone={result.ok ? "success" : "danger"}>{result.text}</Notice>}
          <button className="btn-primary" disabled={sending || title.trim().length < 2 || body.trim().length < 2}>{sending ? "Mengirim..." : "Kirim"}</button>
        </form>

        <section className="panel">
          <h2 className="panel-title">Sudah dikirim</h2>
          {error && <Notice tone="warning">Data gagal dimuat. Muat ulang halaman.</Notice>}
          <ul className="divide-y divide-outline-variant border-t border-outline-variant">
            {data.map((b) => (
              <li key={b.id} className="row space-y-1">
                <div className="flex items-start justify-between gap-2">
                  <span className="break-words font-semibold">{b.title}</span>
                  {b.priority === "URGENT" && <StatusChip label="Penting" icon="error" tone="danger" />}
                </div>
                <p className="break-words text-sm">{b.body}</p>
                <div className="flex justify-between gap-3 text-sm text-muted">
                  <span>{b.targetDivision === "ALL" ? "Semua" : divisionLabel(b.targetDivision)}, {b.senderName}, {formatDateTime(b.createdAt)}</span>
                  {role === "MANAGER" && <button type="button" onClick={() => remove(b.id)} className="tap text-danger-text">Hapus</button>}
                </div>
              </li>
            ))}
          </ul>
          {loading ? <Empty>Memuat...</Empty> : data.length === 0 && <Empty>Belum ada pengumuman.</Empty>}
        </section>
      </div>
    </div>
  );
}
