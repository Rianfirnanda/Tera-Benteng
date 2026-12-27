import { useState, type FormEvent } from "react";
import { addDoc, collection, deleteDoc, doc, limit, orderBy, query, serverTimestamp } from "firebase/firestore";
import { db } from "../lib/firebase";
import { useAuth } from "../lib/AuthContext";
import { useCollection } from "../lib/hooks/useCollection";
import { COLLECTIONS, type BroadcastNotificationDoc, type BroadcastTarget } from "../lib/types";
import { errorText } from "../lib/errors";
import { formatDateTime } from "../utils/date";
import { Empty, ConfirmDialog, FieldError, Notice, PageHeader, SkeletonRows, StatusChip, Tabs, divisionLabel } from "../components/ui";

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
  const [fieldErrors, setFieldErrors] = useState<{ title?: string; body?: string }>({});
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);

  async function send(e: FormEvent) {
    e.preventDefault();
    if (!firebaseUser || !role || sending) return;
    const cleanTitle = title.trim();
    const cleanBody = body.trim();
    const errs: { title?: string; body?: string } = {};
    if (cleanTitle.length < 2) errs.title = "Judul minimal 2 karakter";
    if (cleanBody.length < 2) errs.body = "Isi minimal 2 karakter";
    if (errs.title || errs.body) {
      setFieldErrors(errs);
      setResult(null);
      document.getElementById(errs.title ? "b-title" : "b-body")?.focus();
      return;
    }
    setFieldErrors({});
    setSending(true);
    setResult(null);
    try {
      const name = profile?.nama?.trim() ?? "";
      await addDoc(collection(db, COLLECTIONS.broadcastNotifications), {
        title: cleanTitle,
        body: cleanBody,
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
      setResult({ ok: true, text: "Pengumuman terkirim" });
    } catch (err) {
      setResult({ ok: false, text: errorText(err, "Pengumuman gagal dikirim. Coba lagi.") });
    } finally {
      setSending(false);
    }
  }

  async function confirmRemove() {
    if (!confirmDeleteId || deleting) return;
    setDeleting(true);
    try {
      await deleteDoc(doc(db, COLLECTIONS.broadcastNotifications, confirmDeleteId));
      setConfirmDeleteId(null);
    } catch (err) {
      setConfirmDeleteId(null);
      setResult({ ok: false, text: errorText(err, "Gagal menghapus.") });
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-4">
      <PageHeader title="Pengumuman" />
      <div className="grid items-start gap-5 @3xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] @5xl:grid-cols-[minmax(0,520px)_1fr]">
        <form onSubmit={send} noValidate className="box space-y-4">
          <div>
            <span className="label">Kirim ke</span>
            <Tabs value={target} onChange={setTarget} options={[{ value: "ALL", label: "Semua petugas" }, { value: "CLEANING", label: "Cleaning" }, { value: "SECURITY", label: "Security" }]} />
          </div>
          <div>
            <label className="label" htmlFor="b-title">Judul</label>
            <input
              id="b-title"
              required
              minLength={2}
              maxLength={100}
              value={title}
              aria-invalid={Boolean(fieldErrors.title)}
              aria-describedby={fieldErrors.title ? "b-title-err" : undefined}
              onChange={(e) => {
                setTitle(e.target.value);
                if (fieldErrors.title) setFieldErrors((prev) => ({ ...prev, title: undefined }));
              }}
              className="input"
            />
            <FieldError id="b-title-err">{fieldErrors.title}</FieldError>
          </div>
          <div>
            <label className="label" htmlFor="b-body">Isi</label>
            <textarea
              id="b-body"
              required
              minLength={2}
              maxLength={500}
              rows={4}
              value={body}
              aria-invalid={Boolean(fieldErrors.body)}
              aria-describedby={fieldErrors.body ? "b-body-err" : undefined}
              onChange={(e) => {
                setBody(e.target.value);
                if (fieldErrors.body) setFieldErrors((prev) => ({ ...prev, body: undefined }));
              }}
              className="input py-2"
            />
            <FieldError id="b-body-err">{fieldErrors.body}</FieldError>
          </div>
          <label className="flex min-h-[44px] cursor-pointer select-none items-center gap-3">
            <input type="checkbox" checked={urgent} onChange={(e) => setUrgent(e.target.checked)} className="h-5 w-5 cursor-pointer accent-primary" />
            Penting (muncul di atas layar HP)
          </label>
          {result && <Notice tone={result.ok ? "success" : "danger"}>{result.text}</Notice>}
          <button className="btn-primary" disabled={sending}>{sending ? "Mengirim..." : "Kirim"}</button>
        </form>

        <section className="panel">
          <h2 className="panel-title">Sudah dikirim</h2>
          {error && <Notice tone="warning">Data gagal dimuat. Muat ulang halaman.</Notice>}
          {loading ? (
            <SkeletonRows rows={3} />
          ) : data.length === 0 ? (
            <Empty>Belum ada pengumuman</Empty>
          ) : (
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
                    {role === "MANAGER" && <button type="button" onClick={() => setConfirmDeleteId(b.id)} className="tap text-danger-text">Hapus</button>}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
      {confirmDeleteId && (
        <ConfirmDialog
          title="Hapus pengumuman"
          description="Pengumuman yang dihapus tidak lagi tampil di aplikasi petugas."
          confirmLabel="Hapus"
          tone="danger"
          busy={deleting}
          onConfirm={confirmRemove}
          onCancel={() => setConfirmDeleteId(null)}
        />
      )}
    </div>
  );
}
