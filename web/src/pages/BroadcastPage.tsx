import { useMemo, useState, type FormEvent } from "react";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  serverTimestamp,
} from "firebase/firestore";
import { db } from "../lib/firebase";
import { useAuth } from "../lib/AuthContext";
import { useCollection } from "../lib/hooks/useCollection";
import {
  COLLECTIONS,
  type BroadcastNotificationDoc,
  type BroadcastPriority,
  type BroadcastTarget,
  type WithId,
} from "../lib/types";
import Icon from "../components/Icon";
import { BrandMark, DivisionChip, SectionHeader, StatusChip } from "../components/ui";

interface TemplatePreset {
  label: string;
  title: string;
  body: string;
  target: BroadcastTarget;
  priority: BroadcastPriority;
}

const TEMPLATES: TemplatePreset[] = [
  {
    label: "Apel Pagi",
    title: "Pengingat Apel Pagi",
    body: "Seluruh petugas shift pagi dimohon berkumpul di halaman depan pukul 07.15 WIB untuk briefing operasional.",
    target: "ALL",
    priority: "NORMAL",
  },
  {
    label: "Pengingat Absen",
    title: "Segera Check-in Kehadiran",
    body: "Mohon segera melakukan Smart Shift Check-in GPS melalui aplikasi Tera Benteng sebelum jam tugas dimulai.",
    target: "ALL",
    priority: "NORMAL",
  },
  {
    label: "Inspeksi CS",
    title: "Inspeksi Kebersihan Area Layanan",
    body: "Akan ada kunjungan pimpinan hari ini. Pastikan area PST, lobby, dan toilet Lantai 1 sudah dibersihkan beserta foto bukti.",
    target: "CLEANING",
    priority: "URGENT",
  },
  {
    label: "Patroli Ketat",
    title: "Tingkatkan Patroli Malam",
    body: "Petugas Security dimohon melakukan pengecekan ulang pintu belakang, genset, dan area parkir pada ronde berikutnya.",
    target: "SECURITY",
    priority: "URGENT",
  },
];

function formatSentAt(docItem: BroadcastNotificationDoc): string {
  const ts = docItem.createdAt;
  if (!ts || typeof ts.toDate !== "function") return "Baru saja";
  try {
    return ts.toDate().toLocaleString("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "-";
  }
}

function TargetChip({ target }: { target: BroadcastTarget }) {
  if (target === "ALL") {
    return <StatusChip label="Semua Unit" icon="people" tone="neutral" />;
  }
  return <DivisionChip division={target} />;
}

export default function BroadcastPage() {
  const { firebaseUser, profile, role } = useAuth();
  const isManager = role === "MANAGER";

  const { data: rawData, loading, error } = useCollection<BroadcastNotificationDoc>(
    () => collection(db, COLLECTIONS.broadcastNotifications),
    [],
  );

  const data = useMemo(() => {
    return [...rawData].sort((a, b) => {
      const am = a.createdAt && typeof a.createdAt.toMillis === "function" ? a.createdAt.toMillis() : Number.MAX_SAFE_INTEGER;
      const bm = b.createdAt && typeof b.createdAt.toMillis === "function" ? b.createdAt.toMillis() : Number.MAX_SAFE_INTEGER;
      return bm - am;
    });
  }, [rawData]);

  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [target, setTarget] = useState<BroadcastTarget>("ALL");
  const [priority, setPriority] = useState<BroadcastPriority>("NORMAL");

  const [sending, setSending] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [filterTarget, setFilterTarget] = useState<"ALL_FILTER" | BroadcastTarget>("ALL_FILTER");
  const [search, setSearch] = useState("");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.filter((item) => {
      if (filterTarget !== "ALL_FILTER" && item.targetDivision !== filterTarget) return false;
      if (q) {
        const hay = `${item.title} ${item.body} ${item.senderName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [data, filterTarget, search]);

  const urgentCount = useMemo(
    () => data.filter((d) => d.priority === "URGENT").length,
    [data],
  );

  function applyTemplate(t: TemplatePreset) {
    setTitle(t.title);
    setBody(t.body);
    setTarget(t.target);
    setPriority(t.priority);
    setFormError(null);
    setNotice(null);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!firebaseUser || !role || sending) return;

    const cleanTitle = title.trim();
    const cleanBody = body.trim();
    if (cleanTitle.length < 2 || cleanTitle.length > 100) {
      setFormError("Judul notifikasi wajib diisi (2–100 karakter).");
      return;
    }
    if (cleanBody.length < 2 || cleanBody.length > 500) {
      setFormError("Isi pesan broadcast wajib diisi (2–500 karakter).");
      return;
    }

    const rawSender = (profile?.nama || firebaseUser.displayName || "Admin BPS").trim();
    const safeSenderName = (rawSender.length >= 2 ? rawSender : "Admin BPS").slice(0, 100);

    setSending(true);
    setFormError(null);
    setNotice(null);
    try {
      await addDoc(collection(db, COLLECTIONS.broadcastNotifications), {
        title: cleanTitle,
        body: cleanBody,
        targetDivision: target,
        priority,
        senderUid: firebaseUser.uid,
        senderName: safeSenderName,
        senderRole: role,
        createdAt: serverTimestamp(),
      });
      setTitle("");
      setBody("");
      setPriority("NORMAL");
      setNotice(
        "Broadcast berhasil terkirim ke server! Notifikasi otomatis muncul di layar HP petugas dan menaikkan angka badge merah di ikon aplikasi.",
      );
    } catch (err) {
      const code = (err as { code?: string })?.code ?? "";
      if (code === "permission-denied") {
        setFormError(
          "Akses ditolak oleh aturan Firestore. Pastikan akun Anda berstatus ACTIVE dengan peran SUPERVISOR atau MANAGER di menu Petugas.",
        );
      } else {
        setFormError(
          err instanceof Error ? err.message : "Gagal mengirim broadcast notifikasi.",
        );
      }
    } finally {
      setSending(false);
    }
  }

  async function handleDelete(item: WithId<BroadcastNotificationDoc>) {
    if (!isManager || deletingId) return;
    if (!window.confirm(`Hapus riwayat broadcast "${item.title}"?`)) return;
    setDeletingId(item.id);
    setFormError(null);
    try {
      await deleteDoc(doc(db, COLLECTIONS.broadcastNotifications, item.id));
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Gagal menghapus riwayat broadcast.",
      );
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1>Broadcast Notifikasi Aplikasi</h1>
          <p className="text-sm text-muted">
            Kirim pengumuman atau instruksi cepat langsung ke notifikasi HP petugas Cleaning Service &amp; Security.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <StatusChip label={`${data.length} terkirim`} icon="bell" tone="primary" />
          {urgentCount > 0 && (
            <StatusChip label={`${urgentCount} penting`} icon="error" tone="danger" />
          )}
        </div>
      </div>

      <div className="flex items-start gap-2 rounded-md border border-primary/25 bg-primary-container p-3 text-xs text-primary">
        <Icon name="info" size={16} className="mt-0.5 shrink-0" />
        <p>
          Pesan dikirim secara real-time via Firestore dan otomatis muncul sebagai notifikasi sistem di HP petugas saat aplikasi terbuka atau aktif di latar belakang. (Untuk push saat aplikasi ditutup paksa/killed, diperlukan integrasi tambahan server FCM).
        </p>
      </div>

      {error && (
        <div role="alert" className="flex gap-2 rounded-md bg-warning-container p-3 text-xs text-warning-text">
          <Icon name="info" size={16} className="shrink-0" />
          <span>Gagal memuat riwayat broadcast: {error}</span>
        </div>
      )}

      {notice && (
        <div className="flex items-center gap-2 rounded-md bg-success-container p-3 text-xs font-medium text-success-text">
          <Icon name="check" size={16} className="shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {formError && (
        <div role="alert" className="flex items-center gap-2 rounded-md bg-danger-container p-3 text-xs text-danger-text">
          <Icon name="error" size={16} className="shrink-0" />
          <span>{formError}</span>
        </div>
      )}

      {/* Grid Form Kirim + Pratinjau Notifikasi HP */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <form onSubmit={handleSubmit} className="card card-pad-lg space-y-4 xl:col-span-7">
          <SectionHeader title="Buat Notifikasi Broadcast Baru" />

          <div className="space-y-1.5">
            <div className="text-xs font-medium text-muted">Template cepat</div>
            <div className="flex flex-wrap gap-2">
              {TEMPLATES.map((t) => (
                <button
                  key={t.label}
                  type="button"
                  onClick={() => applyTemplate(t)}
                  className="btn-secondary btn-sm !min-h-[34px] !rounded-full !px-3"
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between gap-2">
              <label htmlFor="bc-title" className="label !mb-0">
                Judul Notifikasi
              </label>
              <span className="text-[11px] text-muted tabular-nums">{title.length}/100</span>
            </div>
            <input
              id="bc-title"
              required
              maxLength={100}
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                setFormError(null);
              }}
              placeholder="Contoh: Pengingat Apel Pagi"
              className="input !min-h-[42px]"
            />
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between gap-2">
              <label htmlFor="bc-body" className="label !mb-0">
                Isi Pesan Broadcast
              </label>
              <span className="text-[11px] text-muted tabular-nums">{body.length}/500</span>
            </div>
            <textarea
              id="bc-body"
              required
              rows={4}
              maxLength={500}
              value={body}
              onChange={(e) => {
                setBody(e.target.value);
                setFormError(null);
              }}
              placeholder="Tulis instruksi atau pengumuman yang akan muncul di layar notifikasi HP petugas..."
              className="input min-h-[104px] py-2.5"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="bc-target" className="label">
                Target Unit Penerima
              </label>
              <select
                id="bc-target"
                value={target}
                onChange={(e) => setTarget(e.target.value as BroadcastTarget)}
                className="input !min-h-[42px]"
              >
                <option value="ALL">Semua Unit (Cleaning &amp; Security)</option>
                <option value="CLEANING">Khusus Cleaning Service</option>
                <option value="SECURITY">Khusus Security</option>
              </select>
            </div>

            <div>
              <label htmlFor="bc-priority" className="label">
                Prioritas Notifikasi
              </label>
              <select
                id="bc-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as BroadcastPriority)}
                className="input !min-h-[42px]"
              >
                <option value="NORMAL">Normal (Info standar)</option>
                <option value="URGENT">Penting / Mendesak (Heads-up &amp; getar)</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-outline pt-3">
            {(title || body) && (
              <button
                type="button"
                onClick={() => {
                  setTitle("");
                  setBody("");
                  setFormError(null);
                }}
                className="btn-secondary btn-sm !min-h-[42px] !px-4"
              >
                Bersihkan
              </button>
            )}
            <button
              type="submit"
              disabled={sending}
              className={
                priority === "URGENT"
                  ? "btn-danger btn-sm !min-h-[42px] !px-5"
                  : "btn-primary btn-sm !min-h-[42px] !px-5"
              }
            >
              <Icon name="bell" size={16} />
              {sending ? "Mengirim..." : "Kirim Broadcast"}
            </button>
          </div>
        </form>

        {/* Pratinjau Notifikasi di Layar HP */}
        <section className="card card-pad-lg flex flex-col justify-between space-y-4 xl:col-span-5">
          <div className="space-y-3">
            <SectionHeader title="Pratinjau di Notifikasi HP" />
            <div className="rounded-xl border border-outline bg-gradient-to-b from-slate-100 to-slate-200/70 p-4">
              <div className="mb-2 flex items-center justify-between text-[10px] font-semibold text-muted tabular-nums">
                <span>09:41 WIB</span>
                <span>5G · 92%</span>
              </div>
              <div
                className={`rounded-xl border bg-surface p-3.5 shadow-sm ${
                  priority === "URGENT" ? "border-danger/50" : "border-outline"
                }`}
              >
                <div className="flex items-start gap-2.5">
                  <BrandMark size={28} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted">
                      <span className="font-semibold text-ink">Tera Benteng</span>
                      <span>· sekarang</span>
                      {priority === "URGENT" && (
                        <span className="rounded-full bg-danger-container px-1.5 py-0.5 text-[9px] font-bold text-danger-text">
                          PENTING
                        </span>
                      )}
                    </div>
                    <div className="mt-1 break-words text-sm font-bold leading-snug text-ink">
                      {title.trim() || "Judul Notifikasi Broadcast"}
                    </div>
                    <p className="mt-0.5 break-words text-xs leading-relaxed text-muted">
                      {body.trim() ||
                        "Isi pesan akan tampil lengkap pada layar notifikasi HP petugas yang dituju."}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-2 rounded-md bg-surface-2 p-3 text-xs text-muted">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span>Target penerima</span>
              <TargetChip target={target} />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span>Pengirim</span>
              <span className="font-semibold text-ink">
                {profile?.nama || "Admin"} ({role === "MANAGER" ? "Manajer" : "Supervisor"})
              </span>
            </div>
          </div>
        </section>
      </div>

      {/* Riwayat Broadcast */}
      <section className="card space-y-3">
        <SectionHeader
          title={`Riwayat Broadcast (${filtered.length})`}
          right={
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Filter unit broadcast"
                value={filterTarget}
                onChange={(e) => setFilterTarget(e.target.value as "ALL_FILTER" | BroadcastTarget)}
                className="input !min-h-[36px] !w-auto text-xs"
              >
                <option value="ALL_FILTER">Semua target</option>
                <option value="ALL">Broadcast Semua Unit</option>
                <option value="CLEANING">Khusus Cleaning</option>
                <option value="SECURITY">Khusus Security</option>
              </select>
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari judul atau pesan..."
                className="input !min-h-[36px] !w-full text-xs sm:!w-56"
              />
            </div>
          }
        />

        {loading && <div className="py-8 text-center text-sm text-muted">Memuat riwayat...</div>}
        {!loading && filtered.length === 0 && (
          <div className="py-8 text-center text-sm text-muted">
            Belum ada broadcast notifikasi terkirim.
          </div>
        )}

        <div className="space-y-2.5">
          {filtered.map((item) => (
            <article
              key={item.id}
              className={`rounded-md border p-3.5 ${
                item.priority === "URGENT"
                  ? "border-danger/40 bg-danger-container/25"
                  : "border-outline bg-canvas"
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {item.priority === "URGENT" ? (
                      <StatusChip label="Penting" icon="error" tone="danger" />
                    ) : (
                      <StatusChip label="Normal" icon="bell" tone="primary" />
                    )}
                    <TargetChip target={item.targetDivision} />
                    <span className="text-[11px] text-muted tabular-nums">
                      {formatSentAt(item)}
                    </span>
                  </div>
                  <h3 className="break-words text-sm font-bold text-ink">{item.title}</h3>
                  <p className="whitespace-pre-line break-words text-xs leading-relaxed text-muted">
                    {item.body}
                  </p>
                  <div className="text-[11px] text-muted">
                    Dikirim oleh <span className="font-semibold text-ink">{item.senderName}</span> (
                    {item.senderRole === "MANAGER" ? "Manajer" : "Supervisor"})
                  </div>
                </div>
                {isManager && (
                  <button
                    type="button"
                    disabled={deletingId === item.id}
                    onClick={() => handleDelete(item)}
                    className="btn-secondary btn-sm !min-h-[34px] !text-danger-text"
                  >
                    <Icon name="trash" size={14} />
                    {deletingId === item.id ? "Menghapus..." : "Hapus"}
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
