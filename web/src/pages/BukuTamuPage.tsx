import HandoverPanel from "../components/HandoverPanel";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { addDoc, collection, limit, orderBy, query, serverTimestamp } from "firebase/firestore";
import { db } from "../lib/firebase";
import { useAuth } from "../lib/AuthContext";
import { useDemoMode } from "../lib/demoMode";
import { useCollection } from "../lib/hooks/useCollection";
import { getDemoData } from "../data/dummyData";
import { COLLECTIONS, type GuestLogDoc, type GuestStatus, type WithId } from "../lib/types";
import { errorText } from "../lib/errors";
import { downloadCsv } from "../utils/csv";
import { clock, formatDateKey, toDateKey } from "../utils/date";
import Icon, { type IconName } from "../components/Icon";
import { Empty, Modal, Notice, Photo, SkeletonRows } from "../components/ui";

const dayOf = (g: GuestLogDoc) => toDateKey(g.createdAt?.toDate?.() ?? new Date());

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
      <span className={`hidden @xl:grid h-12 w-12 shrink-0 place-items-center rounded-xl text-white shadow-sm ${iconBg}`}>
        <Icon name={icon} size={24} />
      </span>
      <div className="min-w-0">
        <div className="text-[13px] font-semibold text-ink/80">{label}</div>
        <div className="mt-0.5 font-head text-[23px] font-bold leading-7 tabular-nums text-shell">{value}</div>
        <div className="mt-0.5 truncate text-[13px] text-muted">{sub}</div>
      </div>
    </div>
  );
}

export default function BukuTamuPage() {
  const { firebaseUser, profile } = useAuth();
  const [demoMode] = useDemoMode();
  const today = toDateKey();
  const demo = useMemo(() => (demoMode ? getDemoData(today) : null), [demoMode, today]);

  const { data: liveData, loading: liveLoading, error } = useCollection<GuestLogDoc>(
    () => query(collection(db, COLLECTIONS.guestLogs), orderBy("createdAt", "desc"), limit(1000)),
    [],
  );
  const data = demo ? demo.guests : liveData;
  const loading = demo ? false : liveLoading;

  const [search, setSearch] = useState("");
  const [date, setDate] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | GuestStatus>("ALL");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [photo, setPhoto] = useState<WithId<GuestLogDoc> | null>(null);

  // Modal Catat Tamu Baru
  const [createOpen, setCreateOpen] = useState(false);
  const [visitorName, setVisitorName] = useState("");
  const [originAndPurpose, setOriginAndPurpose] = useState("");
  const [badgeNumber, setBadgeNumber] = useState("");
  const [vehicle, setVehicle] = useState("");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    setPage(1);
  }, [search, date, statusFilter, pageSize]);

  const list = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.filter((g) => {
      if (date && dayOf(g) !== date) return false;
      if (statusFilter !== "ALL" && g.status !== statusFilter) return false;
      if (q && !`${g.visitorName} ${g.originAndPurpose} ${g.badgeNumber} ${g.vehicle ?? ""}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [data, search, date, statusFilter]);

  // Ringkasan 4 kartu
  const scopedDateData = useMemo(() => (date ? data.filter((g) => dayOf(g) === date) : data), [data, date]);
  const totalCount = scopedDateData.length;
  const insideCount = scopedDateData.filter((g) => g.status === "INSIDE").length;
  const outCount = scopedDateData.filter((g) => g.status === "OUT").length;
  const todayCount = data.filter((g) => dayOf(g) === today).length;

  const totalItems = list.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * pageSize;
  const pagedList = list.slice(startIdx, startIdx + pageSize);
  const showFrom = totalItems === 0 ? 0 : startIdx + 1;
  const showTo = Math.min(startIdx + pageSize, totalItems);

  const pageNumbers = useMemo(() => {
    const maxButtons = 5;
    let start = Math.max(1, safePage - Math.floor(maxButtons / 2));
    const end = Math.min(totalPages, start + maxButtons - 1);
    start = Math.max(1, end - maxButtons + 1);
    return Array.from({ length: end - start + 1 }, (_, i) => start + i);
  }, [safePage, totalPages]);

  const hasFilter = search.trim() !== "" || date !== "" || statusFilter !== "ALL";

  async function handleCreateGuest(e: FormEvent) {
    e.preventDefault();
    if (!firebaseUser || saving) return;
    if (demoMode) {
      setFormError("Mode Demo aktif. Matikan dulu untuk menyimpan data.");
      return;
    }
    if (visitorName.trim().length < 2 || originAndPurpose.trim().length < 2) {
      setFormError("Nama tamu dan instansi/keperluan wajib diisi.");
      return;
    }
    setSaving(true);
    setFormError(null);
    setNotice(null);
    try {
      const nowWib = new Date().toLocaleTimeString("en-GB", {
        timeZone: "Asia/Jakarta",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      });
      await addDoc(collection(db, COLLECTIONS.guestLogs), {
        createdByUid: firebaseUser.uid,
        officerName: profile?.nama || firebaseUser.displayName || "Admin",
        visitorName: visitorName.trim(),
        originAndPurpose: originAndPurpose.trim(),
        badgeNumber: badgeNumber.trim() || "-",
        ...(vehicle.trim() ? { vehicle: vehicle.trim().toUpperCase() } : {}),
        checkInTime: `${nowWib} WIB`,
        status: "INSIDE",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setCreateOpen(false);
      setVisitorName("");
      setOriginAndPurpose("");
      setBadgeNumber("");
      setVehicle("");
      setNotice("Data kunjungan tamu berhasil dicatat.");
    } catch (err) {
      setFormError(errorText(err, "Gagal mencatat data tamu."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4 @2xl:space-y-5">
      {/* Bar Judul */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-shell text-white shadow-sm">
            <Icon name="book" size={24} />
          </span>
          <div className="min-w-0">
            <h1>Buku Tamu</h1>
          </div>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={list.length === 0}
            onClick={() =>
              downloadCsv(`buku-tamu-${date || toDateKey()}.csv`, [
                ["Tanggal", "Nama", "No. HP", "Instansi / keperluan", "No. kartu", "Kendaraan", "Masuk", "Keluar", "Status", "Dicatat oleh"],
                ...list.map((g) => [
                  dayOf(g),
                  g.visitorName,
                  g.visitorPhone ?? "",
                  g.originAndPurpose,
                  g.badgeNumber,
                  g.vehicle ?? "-",
                  g.checkInTime,
                  g.checkOutTime ?? "",
                  g.status === "INSIDE" ? "Masih di Dalam" : g.status === "REJECTED" ? "Ditolak" : "Sudah Keluar",
                  g.officerName,
                ]),
              ])
            }
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-lg bg-primary px-4 text-[14px] font-semibold text-white shadow-sm hover:bg-shell disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Icon name="download" size={18} />
            <span>Unduh Excel</span>
          </button>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-lg bg-success px-4 text-[14px] font-semibold text-white shadow-sm hover:bg-success-text"
          >
            <Icon name="plus" size={18} />
            <span>Catat Tamu</span>
          </button>
        </div>
      </div>

      {error && <Notice tone="warning">Data buku tamu gagal dimuat. Muat ulang halaman.</Notice>}
      {notice && <Notice tone="success">{notice}</Notice>}

      {/* 4 Kartu Ringkasan Gradien */}
      <div className="grid grid-cols-2 gap-3 @5xl:grid-cols-4 @5xl:gap-4">
        <SummaryCard
          label="Total Tamu"
          value={`${totalCount} orang`}
          sub={date ? `Tanggal ${formatDateKey(date, { weekday: undefined })}` : "Seluruh catatan tersimpan"}
          icon="people"
          iconBg="bg-[#1D63B8]"
          cardClass="border-[#C9DCF2] bg-gradient-to-br from-[#F3F8FE] to-[#E2EEFC]"
        />
        <SummaryCard
          label="Masih di Dalam"
          value={`${insideCount} orang`}
          sub="Belum check-out dari kantor"
          icon="schedule"
          iconBg="bg-warning"
          cardClass="border-[#F5DDA7] bg-gradient-to-br from-[#FFFDF5] to-[#FEF3D8]"
        />
        <SummaryCard
          label="Sudah Keluar"
          value={`${outCount} orang`}
          sub="Kunjungan telah selesai"
          icon="tick"
          iconBg="bg-success"
          cardClass="border-[#C3E8D8] bg-gradient-to-br from-[#F2FBF7] to-[#E1F5EC]"
        />
        <SummaryCard
          label="Tamu Hari Ini"
          value={`${todayCount} orang`}
          sub={formatDateKey(today, { year: "numeric" })}
          icon="calendar"
          iconBg="bg-[#7C3AED]"
          cardClass="border-[#DDD6FE] bg-gradient-to-br from-[#F9F7FF] to-[#EDE9FE]"
        />
      </div>

      {/* Bar Filter */}
      <div className="panel no-print flex flex-wrap items-end gap-2.5 rounded-lg p-3">
        <div className="relative min-w-[220px] flex-[1.5]">
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted">
            <Icon name="search" size={18} />
          </span>
          <input
            type="search"
            aria-label="Cari nama atau instansi tamu"
            placeholder="Cari nama atau instansi..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="input !min-h-[42px] pl-9 text-[14px]"
          />
        </div>

        <label className="min-w-[155px] flex-1 @4xl:flex-none">
          <span className="mb-0.5 block text-[13px] font-medium text-muted">Tanggal</span>
          <input
            type="date"
            aria-label="Filter tanggal kunjungan"
            value={date}
            max={today}
            onChange={(e) => setDate(e.target.value)}
            className="input !min-h-[42px] py-1.5 text-[14px] tabular-nums"
          />
        </label>

        <label className="min-w-[160px] flex-1 @4xl:flex-none">
          <span className="mb-0.5 block text-[13px] font-medium text-muted">Status</span>
          <select
            aria-label="Filter status tamu"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as "ALL" | GuestStatus)}
            className="input !min-h-[42px] py-1.5 text-[14px]"
          >
            <option value="ALL">Semua Status</option>
            <option value="INSIDE">Masih di Dalam</option>
            <option value="OUT">Sudah Keluar</option>
            <option value="REJECTED">Ditolak</option>
          </select>
        </label>

        {hasFilter && (
          <button
            type="button"
            onClick={() => {
              setSearch("");
              setDate("");
              setStatusFilter("ALL");
            }}
            className="inline-flex min-h-[42px] cursor-pointer items-center justify-center rounded border border-outline bg-surface px-3.5 text-[13.5px] font-semibold text-muted hover:bg-surface-2 hover:text-ink"
          >
            Reset
          </button>
        )}
      </div>

      {/* Tabel Buku Tamu */}
      <section className="panel overflow-hidden rounded-lg">
        {loading ? (
          <SkeletonRows rows={5} />
        ) : pagedList.length === 0 ? (
          <Empty>{hasFilter ? "Tidak ada data tamu yang cocok dengan filter." : "Belum ada catatan kunjungan tamu."}</Empty>
        ) : (
          <div className="overflow-x-auto">
            <table className="table-flat !text-[13.5px]">
              <caption className="sr-only">Daftar buku tamu kantor</caption>
              <thead>
                <tr className="bg-shell text-white [&>th]:!border-b-0 [&>th]:!py-3 [&>th]:!font-semibold [&>th]:!text-white">
                  <th scope="col" className="w-12 text-center">No</th>
                  <th scope="col">Tamu</th>
                  <th scope="col">Tanggal</th>
                  <th scope="col">Jam Masuk</th>
                  <th scope="col">Jam Keluar</th>
                  <th scope="col">No. Kartu</th>
                  <th scope="col">Status</th>
                  <th scope="col" className="text-center">KTP</th>
                </tr>
              </thead>
              <tbody>
                {pagedList.map((g, idx) => (
                  <tr key={g.id}>
                    <td className="text-center font-semibold tabular-nums">{startIdx + idx + 1}</td>
                    <th scope="row" className="!font-semibold">
                      <div className="text-ink">{g.visitorName}</div>
                      <div className="text-[13px] font-normal text-muted">{g.originAndPurpose}{g.visitorPhone ? `, ${g.visitorPhone}` : ""}</div>
                    </th>
                    <td className="whitespace-nowrap tabular-nums">{formatDateKey(dayOf(g), { year: "numeric" })}</td>
                    <td className="whitespace-nowrap font-medium tabular-nums">{clock(g.checkInTime)} WIB</td>
                    <td className="whitespace-nowrap tabular-nums text-muted">
                      {g.checkOutTime ? `${clock(g.checkOutTime)} WIB` : "-"}
                    </td>
                    <td className="whitespace-nowrap font-semibold tabular-nums text-shell">{g.badgeNumber || "-"}{g.vehicle && <span className="block font-normal text-muted">{g.vehicle}</span>}</td>
                    <td className="whitespace-nowrap">
                      {g.status === "INSIDE" ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-warning-container px-2.5 py-0.5 text-[13px] font-semibold text-warning-text">
                          <Icon name="schedule" size={13} />
                          Masih di Dalam
                        </span>
                      ) : g.status === "REJECTED" ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-danger-container px-2.5 py-0.5 text-[13px] font-semibold text-danger-text">
                          <Icon name="error" size={13} />
                          Ditolak
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-success-container px-2.5 py-0.5 text-[13px] font-semibold text-success-text">
                          <Icon name="check" size={13} />
                          Sudah Keluar
                        </span>
                      )}
                    </td>
                    <td className="whitespace-nowrap text-center">
                      {g.idCardPhotoRef ? (
                        <button
                          type="button"
                          onClick={() => setPhoto(g)}
                          className="inline-flex min-h-[40px] cursor-pointer items-center gap-1 rounded-md border border-outline bg-surface px-2.5 text-[13px] font-semibold text-[#1D63B8] hover:border-primary hover:bg-[#E3EFFC]"
                        >
                          <Icon name="eye" size={15} />
                          Lihat
                        </button>
                      ) : (
                        <span className="text-muted">–</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Footer Pagination */}
        <div className="no-print flex flex-wrap items-center justify-between gap-3 border-t border-outline-variant bg-surface-2/60 px-4 py-3 text-[13.5px]">
          <div className="tabular-nums text-muted">
            Menampilkan <span className="font-semibold text-ink">{showFrom} – {showTo}</span> dari{" "}
            <span className="font-semibold text-ink">{totalItems}</span> tamu
          </div>

          <nav aria-label="Navigasi halaman buku tamu" className="flex items-center gap-1">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage(1)}
              aria-label="Halaman pertama"
              className="grid h-10 w-10 cursor-pointer place-items-center rounded border border-outline bg-surface font-semibold disabled:opacity-45"
            >
              «
            </button>
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              aria-label="Halaman sebelumnya"
              className="grid h-10 w-10 cursor-pointer place-items-center rounded border border-outline bg-surface font-semibold disabled:opacity-45"
            >
              ‹
            </button>
            {pageNumbers.map((num) => (
              <button
                key={num}
                type="button"
                aria-current={num === safePage ? "page" : undefined}
                onClick={() => setPage(num)}
                className={`grid h-10 min-w-[40px] cursor-pointer place-items-center rounded border px-2 font-semibold tabular-nums ${
                  num === safePage ? "border-shell bg-shell text-white" : "border-outline bg-surface text-ink"
                }`}
              >
                {num}
              </button>
            ))}
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              aria-label="Halaman berikutnya"
              className="grid h-10 w-10 cursor-pointer place-items-center rounded border border-outline bg-surface font-semibold disabled:opacity-45"
            >
              ›
            </button>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage(totalPages)}
              aria-label="Halaman terakhir"
              className="grid h-10 w-10 cursor-pointer place-items-center rounded border border-outline bg-surface font-semibold disabled:opacity-45"
            >
              »
            </button>
          </nav>

          <label className="flex items-center gap-2 text-muted">
            <select
              aria-label="Jumlah data per halaman"
              value={pageSize}
              onChange={(e) => setPageSize(Number(e.target.value))}
              className="input !min-h-[34px] !w-auto py-0.5 text-[13px] font-semibold tabular-nums"
            >
              {[10, 25, 50].map((n) => (
                <option key={n} value={n}>
                  {n} / halaman
                </option>
              ))}
            </select>
          </label>
        </div>
      </section>
      <HandoverPanel />

      {/* Modal Pratinjau KTP */}
      {photo && (
        <Modal title={`Identitas KTP — ${photo.visitorName}`} onClose={() => setPhoto(null)}>
          <div className="space-y-2">
            <p className="text-sm text-muted">
              {photo.originAndPurpose} &bull; Kartu <strong className="tabular-nums text-ink">{photo.badgeNumber}</strong>
            </p>
            <Photo path={photo.idCardPhotoRef} alt={`KTP ${photo.visitorName}`} className="h-72" />
          </div>
        </Modal>
      )}

      {/* Modal Catat Tamu Baru */}
      {createOpen && (
        <Modal title="Catat Kunjungan Tamu" onClose={() => setCreateOpen(false)}>
          <form onSubmit={handleCreateGuest} className="space-y-3.5">
            <div>
              <label className="label" htmlFor="g-name">Nama Tamu</label>
              <input
                id="g-name"
                required
                minLength={2}
                value={visitorName}
                onChange={(e) => setVisitorName(e.target.value)}
                placeholder="Nama lengkap pengunjung"
                className="input"
              />
            </div>
            <div>
              <label className="label" htmlFor="g-origin">Instansi &amp; Keperluan</label>
              <input
                id="g-origin"
                required
                minLength={2}
                value={originAndPurpose}
                onChange={(e) => setOriginAndPurpose(e.target.value)}
                placeholder="Contoh: Dinas Kominfo — Koordinasi Data"
                className="input"
              />
            </div>
            <div>
              <label className="label" htmlFor="g-badge">Nomor Kartu Tamu</label>
              <input
                id="g-badge"
                value={badgeNumber}
                onChange={(e) => setBadgeNumber(e.target.value)}
                placeholder="Contoh: V-012"
                className="input tabular-nums"
              />
            </div>
            <div>
              <label className="label" htmlFor="g-vehicle">Kendaraan dan nomor polisi (boleh kosong)</label>
              <input id="g-vehicle" maxLength={40} value={vehicle} onChange={(e) => setVehicle(e.target.value)} className="input" />
            </div>
            {formError && <Notice tone="danger">{formError}</Notice>}
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" onClick={() => setCreateOpen(false)} className="btn-secondary btn-sm">Batal</button>
              <button type="submit" disabled={saving} className="btn-primary btn-sm">
                {saving ? "Menyimpan..." : "Simpan Kunjungan"}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
