import { useMemo, useState, type FormEvent } from "react";
import { addDoc, collection, deleteDoc, doc, limit, orderBy, query, serverTimestamp } from "firebase/firestore";
import { db } from "../lib/firebase";
import { useAuth } from "../lib/AuthContext";
import { useDemoMode } from "../lib/demoMode";
import { useCollection } from "../lib/hooks/useCollection";
import { getDemoData } from "../data/dummyData";
import { COLLECTIONS, type BroadcastNotificationDoc, type BroadcastTarget } from "../lib/types";
import { errorText } from "../lib/errors";
import { formatDateTime, toDateKey } from "../utils/date";
import Icon, { type IconName } from "../components/Icon";
import { ConfirmDialog, Empty, FieldError, Notice, SkeletonRows, divisionLabel } from "../components/ui";

type HistoryFilter = "ALL" | "URGENT" | "CLEANING" | "SECURITY";

function SummaryCard({
  label,
  value,
  sub,
  icon,
  iconBg,
  cardClass,
}: {
  label: string;
  value: string;
  sub: string;
  icon: IconName;
  iconBg: string;
  cardClass: string;
}) {
  return (
    <div className={`flex items-center gap-3.5 rounded-xl border p-4 shadow-sm ${cardClass}`}>
      <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-xl text-white shadow-sm ${iconBg}`}>
        <Icon name={icon} size={24} />
      </span>
      <div className="min-w-0">
        <div className="text-[13px] font-semibold text-ink/80">{label}</div>
        <div className="mt-0.5 font-head text-[23px] font-bold leading-7 tabular-nums text-shell">{value}</div>
        <div className="mt-0.5 truncate text-[12px] text-muted">{sub}</div>
      </div>
    </div>
  );
}

export default function PengumumanPage() {
  const { firebaseUser, profile, role } = useAuth();
  const [demoMode] = useDemoMode();
  const today = toDateKey();
  const demo = useMemo(() => (demoMode ? getDemoData(today) : null), [demoMode, today]);
  const { data: liveData, loading: liveLoading, error } = useCollection<BroadcastNotificationDoc>(
    () => query(collection(db, COLLECTIONS.broadcastNotifications), orderBy("createdAt", "desc"), limit(50)),
    [],
  );
  const data = demo ? demo.broadcasts : liveData;
  const loading = demo ? false : liveLoading;

  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [target, setTarget] = useState<BroadcastTarget>("ALL");
  const [urgent, setUrgent] = useState(false);
  const [historyFilter, setHistoryFilter] = useState<HistoryFilter>("ALL");

  const [sending, setSending] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{ title?: string; body?: string }>({});
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);

  const totalCount = data.length;
  const urgentCount = data.filter((b) => b.priority === "URGENT").length;
  const todayCount = data.filter((b) => toDateKey(b.createdAt?.toDate?.() ?? new Date(0)) === today).length;

  const filteredHistory = useMemo(() => {
    return data.filter((b) => {
      if (historyFilter === "URGENT") return b.priority === "URGENT";
      if (historyFilter === "CLEANING") return b.targetDivision === "CLEANING";
      if (historyFilter === "SECURITY") return b.targetDivision === "SECURITY";
      return true;
    });
  }, [data, historyFilter]);

  async function send(e: FormEvent) {
    e.preventDefault();
    if (!firebaseUser || !role || sending) return;
    if (demoMode) {
      setResult({ ok: false, text: "Mode Demo aktif. Matikan dulu untuk mengirim pengumuman." });
      return;
    }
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
      setResult({ ok: true, text: "Pengumuman berhasil dikirim ke petugas." });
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
    <div className="space-y-4 @2xl:space-y-5">
      {/* Bar Judul */}
      <div className="flex items-center gap-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-shell text-white shadow-sm">
          <Icon name="bell" size={24} />
        </span>
        <div className="min-w-0">
          <h1>Pengumuman</h1>
          <p className="mt-0.5 text-sm text-muted">
            Kirim pemberitahuan dan instruksi penting kepada petugas Cleaning Service &amp; Security
          </p>
        </div>
      </div>

      {/* 3 Kartu Ringkasan Gradien */}
      <div className="grid grid-cols-1 gap-3 @xl:grid-cols-3 @5xl:gap-4">
        <SummaryCard
          label="Total Pengumuman"
          value={`${totalCount} pesan`}
          sub="Riwayat siaran tersimpan"
          icon="bell"
          iconBg="bg-[#1D63B8]"
          cardClass="border-[#C9DCF2] bg-gradient-to-br from-[#F3F8FE] to-[#E2EEFC]"
        />
        <SummaryCard
          label="Pengumuman Penting"
          value={`${urgentCount} pesan`}
          sub="Prioritas tinggi (tampil di atas HP)"
          icon="siren"
          iconBg="bg-danger"
          cardClass="border-[#F7C7C7] bg-gradient-to-br from-[#FFF5F5] to-[#FDE8E8]"
        />
        <SummaryCard
          label="Terkirim Hari Ini"
          value={`${todayCount} pesan`}
          sub="Siaran aktif hari ini"
          icon="send"
          iconBg="bg-success"
          cardClass="border-[#C3E8D8] bg-gradient-to-br from-[#F2FBF7] to-[#E1F5EC]"
        />
      </div>

      {/* Area Utama: Kiri Form | Kanan Riwayat Terkirim */}
      <div className="grid items-start gap-4 @5xl:grid-cols-[minmax(0,480px)_minmax(0,1fr)]">
        {/* Kiri: Form Kirim Pengumuman */}
        <form onSubmit={send} noValidate className="panel overflow-hidden rounded-xl shadow-sm">
          <div className="flex items-center gap-2 bg-gradient-to-r from-[#193F70] to-[#217B91] px-4 py-3 text-white">
            <Icon name="send" size={18} />
            <h2 className="!text-[15.5px] !text-white">Kirim Pengumuman Baru</h2>
          </div>

          <div className="space-y-4 p-4 sm:p-5">
            <div>
              <span className="label">Target Penerima</span>
              <div className="grid grid-cols-3 gap-1.5 rounded-lg border border-outline bg-surface-2 p-1" role="group" aria-label="Target penerima pengumuman">
                {(
                  [
                    { value: "ALL", label: "Semua petugas" },
                    { value: "CLEANING", label: "Cleaning" },
                    { value: "SECURITY", label: "Security" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={target === opt.value}
                    onClick={() => setTarget(opt.value)}
                    className={`min-h-[38px] cursor-pointer rounded-md px-2 text-[13px] font-semibold transition-colors ${
                      target === opt.value
                        ? "bg-shell text-white shadow-sm"
                        : "text-muted hover:bg-surface hover:text-ink"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="label" htmlFor="b-title">Judul Pengumuman</label>
              <input
                id="b-title"
                required
                minLength={2}
                maxLength={100}
                placeholder="Contoh: Apel Pagi & Pengecekan Ruang Rapat"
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
              <label className="label" htmlFor="b-body">Isi Pengumuman</label>
              <textarea
                id="b-body"
                required
                minLength={2}
                maxLength={500}
                rows={4}
                placeholder="Tulis instruksi atau informasi lengkap untuk petugas..."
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

            <label className="flex min-h-[44px] cursor-pointer select-none items-center justify-between gap-3 rounded-lg border border-outline-variant bg-surface-2/70 px-3.5 py-2">
              <span className="flex items-center gap-2 text-sm font-semibold text-shell">
                <Icon name="siren" size={17} className={urgent ? "text-danger" : "text-muted"} />
                Penting (muncul di atas layar HP)
              </span>
              <input
                type="checkbox"
                checked={urgent}
                onChange={(e) => setUrgent(e.target.checked)}
                className="h-5 w-5 cursor-pointer accent-danger"
              />
            </label>

            {result && <Notice tone={result.ok ? "success" : "danger"}>{result.text}</Notice>}

            <button
              type="submit"
              disabled={sending}
              className="inline-flex min-h-[46px] w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-[#193F70] to-[#217B91] px-4 text-[15px] font-semibold text-white shadow-sm transition-opacity hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-55"
            >
              <Icon name="send" size={18} />
              {sending ? "Mengirim..." : "Kirim Pengumuman"}
            </button>
          </div>
        </form>

        {/* Kanan: Riwayat Sudah Dikirim */}
        <section className="panel overflow-hidden rounded-xl shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 bg-shell px-4 py-3 text-white">
            <h2 className="flex items-center gap-2 !text-[15.5px] !text-white">
              <Icon name="note" size={18} />
              Riwayat Sudah Dikirim ({filteredHistory.length})
            </h2>
            <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Filter riwayat pengumuman">
              {(
                [
                  { id: "ALL", label: "Semua" },
                  { id: "URGENT", label: "Penting" },
                  { id: "CLEANING", label: "Cleaning" },
                  { id: "SECURITY", label: "Security" },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setHistoryFilter(f.id)}
                  className={`cursor-pointer rounded-md px-2.5 py-1 text-[12px] font-semibold transition-colors ${
                    historyFilter === f.id
                      ? "bg-gold text-shell"
                      : "bg-white/10 text-white/90 hover:bg-white/20"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {error && <div className="p-4"><Notice tone="warning">Data pengumuman gagal dimuat. Muat ulang halaman.</Notice></div>}

          {loading ? (
            <SkeletonRows rows={4} />
          ) : filteredHistory.length === 0 ? (
            <Empty>Belum ada pengumuman pada kategori ini.</Empty>
          ) : (
            <div className="space-y-3 p-4">
              {filteredHistory.map((b) => (
                <article
                  key={b.id}
                  className={`rounded-lg border p-3.5 transition-colors ${
                    b.priority === "URGENT"
                      ? "border-[#F7C7C7] bg-[#FFF9F9]"
                      : "border-outline-variant bg-surface"
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <h3 className="break-words text-[15px] font-bold text-shell">{b.title}</h3>
                    {b.priority === "URGENT" && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-danger px-2.5 py-0.5 text-[11.5px] font-semibold text-white">
                        <Icon name="siren" size={12} />
                        Penting
                      </span>
                    )}
                  </div>
                  <p className="mt-1.5 whitespace-pre-wrap break-words text-[13.5px] leading-relaxed text-ink">{b.body}</p>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-outline-variant/70 pt-2.5 text-[12px]">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="inline-flex items-center gap-1 rounded-md bg-primary-container px-2 py-0.5 font-semibold text-primary-onContainer">
                        <Icon name="people" size={13} />
                        {b.targetDivision === "ALL" ? "Semua Petugas" : divisionLabel(b.targetDivision)}
                      </span>
                      <span className="inline-flex items-center rounded-md bg-surface-2 px-2 py-0.5 font-medium text-muted">
                        {b.senderName}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-md bg-surface-2 px-2 py-0.5 tabular-nums text-muted">
                        <Icon name="schedule" size={12} />
                        {formatDateTime(b.createdAt)}
                      </span>
                    </div>

                    {role === "MANAGER" && !demo && (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(b.id)}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-md px-2 py-1 text-[12.5px] font-semibold text-danger hover:bg-danger-container"
                      >
                        <Icon name="trash" size={14} />
                        Hapus
                      </button>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>

      {confirmDeleteId && (
        <ConfirmDialog
          title="Hapus pengumuman?"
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
