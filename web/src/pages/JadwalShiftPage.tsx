import { useMemo, useState, type FormEvent } from "react";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  query,
  serverTimestamp,
  where,
} from "firebase/firestore";
import { db } from "../lib/firebase";
import { useAuth } from "../lib/AuthContext";
import { useCollection } from "../lib/hooks/useCollection";
import {
  COLLECTIONS,
  type Division,
  type ShiftScheduleDoc,
  type UserProfileDoc,
  type WithId,
} from "../lib/types";
import { toDateKey } from "../utils/date";
import { getShiftSopSummary } from "../utils/sop";
import Icon from "../components/Icon";
import SopReferencePanel from "../components/SopReferencePanel";
import { DivisionChip, StatusChip } from "../components/ui";

const DAY_NAMES = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"] as const;

const SHIFT_PRESETS = [
  { name: "Shift Pagi", range: "07.00 - 15.00 WIB" },
  { name: "Shift Siang", range: "15.00 - 23.00 WIB" },
  { name: "Shift Malam", range: "23.00 - 07.00 WIB" },
  { name: "Libur", range: "Libur" },
] as const;

/** Kembalikan tanggal Senin pada minggu yang memuat `dateKey` (`YYYY-MM-DD`). */
function getMonday(dateKey: string): Date {
  const d = new Date(`${dateKey}T00:00:00`);
  const day = d.getDay(); // 0=Min, 1=Sen ... 6=Sab
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return d;
}

function addDays(base: Date, offset: number): Date {
  const d = new Date(base);
  d.setDate(d.getDate() + offset);
  return d;
}

const ID_MONTHS: Record<string, number> = {
  jan: 1,
  feb: 2,
  mar: 3,
  apr: 4,
  mei: 5,
  may: 5,
  jun: 6,
  jul: 7,
  agu: 8,
  agt: 8,
  aug: 8,
  sep: 9,
  okt: 10,
  oct: 10,
  nov: 11,
  des: 12,
  dec: 12,
};

/** Normalisasi `dateLabel` Android ("21 Des 2026") atau ISO ("2026-12-21") menjadi `YYYY-MM-DD`. */
function normalizeDateLabel(label: string): string | null {
  const s = label.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const m = s.match(/^(\d{1,2})\s+([A-Za-z]{3,})\s+(\d{4})$/);
  if (!m) return null;
  const month = ID_MONTHS[m[2].slice(0, 3).toLowerCase()];
  if (!month) return null;
  return `${m[3]}-${String(month).padStart(2, "0")}-${m[1].padStart(2, "0")}`;
}

function getDayNameFromKey(dateKey: string): string {
  const d = new Date(`${dateKey}T00:00:00`);
  const idx = d.getDay(); // 0=Min
  return idx === 0 ? "Minggu" : DAY_NAMES[idx - 1];
}

export default function JadwalShiftPage() {
  const { role } = useAuth();
  const isManager = role === "MANAGER";

  const [anchorDate, setAnchorDate] = useState(() => toDateKey());
  const [divFilter, setDivFilter] = useState<"ALL" | Division>("ALL");

  const [modalOpen, setModalOpen] = useState(false);
  const [userId, setUserId] = useState("");
  const [dateKey, setDateKey] = useState(() => toDateKey());
  const [shiftName, setShiftName] = useState<string>(SHIFT_PRESETS[0].name);
  const [timeRange, setTimeRange] = useState<string>(SHIFT_PRESETS[0].range);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const schedules = useCollection<ShiftScheduleDoc>(
    () => query(collection(db, COLLECTIONS.shiftSchedules)),
    [],
  );
  const officers = useCollection<UserProfileDoc>(
    () =>
      query(
        collection(db, COLLECTIONS.users),
        where("role", "==", "OFFICER"),
        where("status", "==", "ACTIVE"),
      ),
    [],
  );

  const userMap = useMemo(() => {
    const map = new Map<string, WithId<UserProfileDoc>>();
    for (const u of officers.data) {
      map.set(u.userId || u.id, u);
      map.set(u.id, u);
    }
    return map;
  }, [officers.data]);

  const weekDays = useMemo(() => {
    const monday = getMonday(anchorDate);
    return DAY_NAMES.map((dayLabel, i) => {
      const d = addDays(monday, i);
      return {
        dayLabel,
        dateKey: toDateKey(d),
        shortDate: `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}`,
      };
    });
  }, [anchorDate]);

  const weekKeySet = useMemo(() => new Set(weekDays.map((d) => d.dateKey)), [weekDays]);

  const filteredSchedules = useMemo(
    () =>
      schedules.data.filter((s) =>
        divFilter === "ALL" ? true : s.division === divFilter,
      ),
    [schedules.data, divFilter],
  );

  const byDate = useMemo(() => {
    const map = new Map<string, WithId<ShiftScheduleDoc>[]>();
    for (const d of weekDays) map.set(d.dateKey, []);
    for (const s of filteredSchedules) {
      const normalized = normalizeDateLabel(s.dateLabel);
      const bucket = normalized ? map.get(normalized) : undefined;
      if (bucket) bucket.push(s);
    }
    return map;
  }, [weekDays, filteredSchedules]);

  // Jadwal yang dateLabel-nya tidak dapat dipetakan ke tanggal kalender (mis. teks bebas)
  const unmappedSchedules = useMemo(
    () => filteredSchedules.filter((s) => normalizeDateLabel(s.dateLabel) === null),
    [filteredSchedules],
  );

  function shiftWeek(deltaDays: number) {
    const monday = getMonday(anchorDate);
    setAnchorDate(toDateKey(addDays(monday, deltaDays)));
  }

  function openAssign(prefillDate?: string) {
    setDateKey(prefillDate ?? anchorDate);
    setUserId(officers.data[0]?.userId ?? officers.data[0]?.id ?? "");
    setShiftName(SHIFT_PRESETS[0].name);
    setTimeRange(SHIFT_PRESETS[0].range);
    setFormError(null);
    setModalOpen(true);
  }

  async function handleAssign(e: FormEvent) {
    e.preventDefault();
    if (!isManager || saving) return;

    const selectedOfficer = userMap.get(userId);
    if (!selectedOfficer) {
      setFormError("Pilih petugas aktif terlebih dahulu.");
      return;
    }
    const cleanShift = shiftName.trim();
    const cleanRange = timeRange.trim();
    if (cleanShift.length < 2 || cleanRange.length < 3) {
      setFormError("Nama shift minimal 2 karakter dan jam tugas minimal 3 karakter.");
      return;
    }

    // Validasi anti-double shift: 1 petugas tidak boleh punya >1 shift di tanggal yang sama.
    const uid = selectedOfficer.userId || selectedOfficer.id;
    const duplicate = schedules.data.find(
      (s) => s.userId === uid && (normalizeDateLabel(s.dateLabel) ?? s.dateLabel.trim()) === dateKey,
    );
    if (duplicate) {
      setFormError(
        `${selectedOfficer.nama} sudah terjadwal pada ${dateKey} (${duplicate.shiftName}). Hapus jadwal lama dulu jika ingin mengganti.`,
      );
      return;
    }

    setSaving(true);
    setFormError(null);
    try {
      await addDoc(collection(db, COLLECTIONS.shiftSchedules), {
        userId: uid,
        dayLabel: getDayNameFromKey(dateKey),
        dateLabel: dateKey,
        timeRange: cleanRange,
        shiftName: cleanShift,
        division: selectedOfficer.divisi,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setModalOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Gagal menyimpan jadwal shift.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(item: WithId<ShiftScheduleDoc>) {
    if (!isManager) return;
    const name = userMap.get(item.userId)?.nama ?? item.userId;
    if (!window.confirm(`Hapus jadwal ${name} (${item.shiftName} · ${item.dateLabel})?`)) return;
    try {
      await deleteDoc(doc(db, COLLECTIONS.shiftSchedules, item.id));
    } catch (err) {
      window.alert(err instanceof Error ? err.message : "Gagal menghapus jadwal.");
    }
  }

  const weekCount = useMemo(
    () =>
      filteredSchedules.filter((s) => {
        const key = normalizeDateLabel(s.dateLabel);
        return key ? weekKeySet.has(key) : false;
      }).length,
    [filteredSchedules, weekKeySet],
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1>Penugasan &amp; Jadwal Shift</h1>
          <p className="text-sm text-muted">
            Jadwal shift mingguan petugas Cleaning Service &amp; Security.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <StatusChip label={`${weekCount} penugasan minggu ini`} icon="calendar" tone="primary" />
          {isManager && (
            <button
              type="button"
              onClick={() => openAssign()}
              className="btn-primary btn-sm !min-h-[40px]"
            >
              <Icon name="plus" size={16} />
              Assign Shift
            </button>
          )}
        </div>
      </div>

      {(schedules.error || officers.error) && (
        <div className="flex gap-2 rounded-md bg-warning-container p-3 text-sm text-warning-text">
          <Icon name="info" size={18} />
          Gagal memuat data jadwal: {schedules.error ?? officers.error}
        </div>
      )}

      {/* Indikator Tahapan Shift sesuai SOP 5.1 & 5.2 */}
      <div className="grid gap-3 lg:grid-cols-2">
        <div className="card space-y-2 !p-3.5">
          <div className="flex items-center justify-between gap-2">
            <DivisionChip division="CLEANING" />
            <span className="text-[11px] font-semibold text-muted">Alur Tahapan Shift (SOP 5.1)</span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-ink">
            <span className="rounded bg-surface-2 px-2 py-1 font-medium">1. Apel &amp; Alat (T-15 mnt)</span>
            <span className="text-muted">→</span>
            <span className="rounded bg-surface-2 px-2 py-1 font-medium">2. Gen. Cleaning (06.30–08.30)</span>
            <span className="text-muted">→</span>
            <span className="rounded bg-surface-2 px-2 py-1 font-medium">3. Toilet Check (1 jam)</span>
            <span className="text-muted">→</span>
            <span className="rounded bg-surface-2 px-2 py-1 font-medium">4. Alat &amp; Check-Out (T-15 mnt)</span>
          </div>
        </div>
        <div className="card space-y-2 !p-3.5">
          <div className="flex items-center justify-between gap-2">
            <DivisionChip division="SECURITY" />
            <span className="text-[11px] font-semibold text-muted">Alur Tahapan Shift (SOP 5.2)</span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-ink">
            <span className="rounded bg-surface-2 px-2 py-1 font-medium">1. Serah Terima (T-15 mnt)</span>
            <span className="text-muted">→</span>
            <span className="rounded bg-surface-2 px-2 py-1 font-medium">2. Akses &amp; Tamu (Kontinu)</span>
            <span className="text-muted">→</span>
            <span className="rounded bg-surface-2 px-2 py-1 font-medium">3. Patroli (2j Siang / 1j Malam)</span>
            <span className="text-muted">→</span>
            <span className="rounded bg-surface-2 px-2 py-1 font-medium">4. Penguncian &amp; Check-Out</span>
          </div>
        </div>
      </div>

      {/* Panel Panduan SOP Shift (Tabel SOP 5.1 & 5.2) */}
      <SopReferencePanel
        title="Panduan SOP Shift (SOP 5.1 Cleaning & SOP 5.2 Security)"
        initialTab={divFilter === "SECURITY" ? "SECURITY" : "CLEANING"}
      />

      {/* Navigasi minggu & filter divisi */}
      <div className="card flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => shiftWeek(-7)}
            className="btn-secondary btn-sm !min-h-[38px]"
          >
            ← Minggu lalu
          </button>
          <button
            type="button"
            onClick={() => setAnchorDate(toDateKey())}
            className="btn-secondary btn-sm !min-h-[38px]"
          >
            Minggu ini
          </button>
          <button
            type="button"
            onClick={() => shiftWeek(7)}
            className="btn-secondary btn-sm !min-h-[38px]"
          >
            Minggu depan →
          </button>
          <span className="w-full text-xs font-semibold text-ink tabular-nums sm:ml-1 sm:w-auto">
            {weekDays[0].dateKey} s/d {weekDays[6].dateKey}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="shift-div" className="text-xs font-medium text-muted">
            Divisi
          </label>
          <select
            id="shift-div"
            value={divFilter}
            onChange={(e) => setDivFilter(e.target.value as "ALL" | Division)}
            className="input !min-h-[38px] !w-auto text-xs"
          >
            <option value="ALL">Semua divisi</option>
            <option value="CLEANING">Cleaning</option>
            <option value="SECURITY">Security</option>
          </select>
        </div>
      </div>

      {/* Grid kalender 7 hari */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 2xl:grid-cols-7">
        {weekDays.map((day) => {
          const items = byDate.get(day.dateKey) ?? [];
          const isToday = day.dateKey === toDateKey();
          return (
            <section
              key={day.dateKey}
              className={`card flex flex-col gap-2 !p-3 ${isToday ? "border-primary" : ""}`}
            >
              <div className="flex items-center justify-between border-b border-outline pb-2">
                <div>
                  <div className="text-xs font-semibold text-ink">{day.dayLabel}</div>
                  <div className="text-[11px] text-muted tabular-nums">{day.shortDate}</div>
                </div>
                {isManager && (
                  <button
                    type="button"
                    onClick={() => openAssign(day.dateKey)}
                    title={`Tambah shift ${day.dayLabel}`}
                    className="grid h-7 w-7 place-items-center rounded bg-primary-container text-primary hover:bg-primary hover:text-white"
                  >
                    <Icon name="plus" size={14} />
                  </button>
                )}
              </div>

              <div className="space-y-2">
                {schedules.loading && <div className="text-xs text-muted">Memuat...</div>}
                {!schedules.loading && items.length === 0 && (
                  <div className="py-4 text-center text-[11px] text-muted">Belum ada shift</div>
                )}
                {items.map((item) => {
                  const officer = userMap.get(item.userId);
                  const isOff = item.timeRange.toLowerCase() === "libur";
                  const sop = isOff
                    ? null
                    : getShiftSopSummary(item.division, item.shiftName, item.timeRange);
                  return (
                    <div
                      key={item.id}
                      className={`rounded border p-2 text-xs ${
                        isOff
                          ? "border-outline bg-surface-2 text-muted"
                          : "border-outline bg-canvas"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-1">
                        <div className="min-w-0 truncate font-semibold text-ink">
                          {officer?.nama ?? item.userId}
                        </div>
                        {isManager && (
                          <button
                            type="button"
                            onClick={() => handleDelete(item)}
                            title="Hapus jadwal"
                            aria-label="Hapus jadwal"
                            className="shrink-0 p-1 text-muted hover:text-danger-text"
                          >
                            <Icon name="trash" size={14} />
                          </button>
                        )}
                      </div>
                      <div className="mt-0.5 text-[11px] font-medium text-ink">{item.shiftName}</div>
                      <div className="text-[11px] text-muted tabular-nums">{item.timeRange}</div>
                      {sop && (
                        <div className="mt-1 rounded bg-surface-2 px-1.5 py-1 text-[10px] leading-snug text-muted">
                          <div className="font-semibold text-primary">{sop.apelLabel}</div>
                          <div>{sop.targetLabel}</div>
                        </div>
                      )}
                      <div className="mt-1.5">
                        <DivisionChip division={item.division} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>

      {/* Fallback untuk jadwal berformat tanggal non-ISO (mis. input manual lama di Android) */}
      {unmappedSchedules.length > 0 && (
        <section className="card">
          <h2 className="mb-2">Jadwal lainnya (format tanggal non-ISO)</h2>
          <div className="overflow-x-auto">
            <table className="table-flat min-w-[640px]">
              <thead>
                <tr>
                  <th>Hari &amp; Tanggal</th>
                  <th>Petugas</th>
                  <th>Divisi</th>
                  <th>Shift &amp; Jam</th>
                  {isManager && <th className="text-right">Aksi</th>}
                </tr>
              </thead>
              <tbody>
                {unmappedSchedules.map((s) => (
                  <tr key={s.id}>
                    <td className="font-medium">
                      {s.dayLabel} · {s.dateLabel}
                    </td>
                    <td>{userMap.get(s.userId)?.nama ?? s.userId}</td>
                    <td>
                      <DivisionChip division={s.division} />
                    </td>
                    <td className="text-xs">
                      {s.shiftName} ({s.timeRange})
                    </td>
                    {isManager && (
                      <td className="text-right">
                        <button
                          type="button"
                          onClick={() => handleDelete(s)}
                          className="btn-secondary btn-sm !text-danger-text"
                        >
                          <Icon name="trash" size={14} />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Modal Assign Shift (MANAGER) */}
      {modalOpen && isManager && (
        <div
          className="fixed inset-0 z-40 grid place-items-center overflow-y-auto bg-ink/50 p-4"
          onClick={() => setModalOpen(false)}
        >
          <form
            onSubmit={handleAssign}
            onClick={(e) => e.stopPropagation()}
            className="my-4 max-h-[92vh] w-full max-w-md space-y-4 overflow-y-auto rounded-lg border border-outline bg-surface p-4 sm:p-5"
          >
            <div className="flex items-center justify-between border-b border-outline pb-3">
              <h2>Assign Jadwal Shift</h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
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

            <div>
              <label htmlFor="s-user" className="label">
                Petugas (Aktif)
              </label>
              <select
                id="s-user"
                required
                value={userId}
                onChange={(e) => setUserId(e.target.value)}
                className="input !min-h-[42px]"
              >
                {officers.data.length === 0 && <option value="">Belum ada petugas aktif</option>}
                {officers.data.map((u) => (
                  <option key={u.id} value={u.userId || u.id}>
                    {u.nama} ({u.divisi}) — {u.nip}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="s-date" className="label">
                Tanggal ({getDayNameFromKey(dateKey)})
              </label>
              <input
                id="s-date"
                type="date"
                required
                value={dateKey}
                onChange={(e) => setDateKey(e.target.value)}
                className="input !min-h-[42px]"
              />
            </div>

            <div>
              <span className="label">Preset cepat</span>
              <div className="flex flex-wrap gap-1.5">
                {SHIFT_PRESETS.map((p) => (
                  <button
                    key={p.name}
                    type="button"
                    onClick={() => {
                      setShiftName(p.name);
                      setTimeRange(p.range);
                    }}
                    className={`rounded-full px-3 py-1 text-xs font-semibold ${
                      shiftName === p.name
                        ? "bg-primary-container text-primary"
                        : "bg-surface-2 text-muted hover:text-ink"
                    }`}
                  >
                    {p.name}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="s-name" className="label">
                  Nama Shift
                </label>
                <input
                  id="s-name"
                  required
                  minLength={2}
                  maxLength={60}
                  value={shiftName}
                  onChange={(e) => setShiftName(e.target.value)}
                  className="input !min-h-[42px]"
                />
              </div>
              <div>
                <label htmlFor="s-range" className="label">
                  Jam Tugas
                </label>
                <input
                  id="s-range"
                  required
                  minLength={3}
                  maxLength={40}
                  value={timeRange}
                  onChange={(e) => setTimeRange(e.target.value)}
                  className="input !min-h-[42px]"
                />
              </div>
            </div>

            {/* Pengingat SOP Otomatis sesuai divisi & jam shift */}
            {(() => {
              const officer = userMap.get(userId);
              if (!officer || timeRange.toLowerCase() === "libur") return null;
              const sop = getShiftSopSummary(officer.divisi, shiftName, timeRange);
              return (
                <div className="rounded-md border border-outline bg-primary-container/50 p-3 text-xs text-primary-onContainer">
                  <div className="font-semibold text-primary">
                    Pengingat SOP ({officer.divisi === "SECURITY" ? "Security" : "Cleaning Service"})
                  </div>
                  <div className="mt-1 font-medium">{sop.apelLabel}</div>
                  <div className="text-[11px] opacity-90">Target rutin: {sop.targetLabel}</div>
                </div>
              );
            })()}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="btn-secondary btn-sm !min-h-[42px] !px-4"
              >
                Batal
              </button>
              <button disabled={saving || officers.data.length === 0} className="btn-primary btn-sm !min-h-[42px] !px-5">
                {saving ? "Menyimpan..." : "Simpan Jadwal"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
