import { useState } from "react";
import { collection, limit, orderBy, query } from "firebase/firestore";
import { db } from "../lib/firebase";
import { useCollection } from "../lib/hooks/useCollection";
import { COLLECTIONS, type GuestLogDoc, type WithId } from "../lib/types";
import { downloadCsv } from "../utils/csv";
import { clock, formatDateKey, toDateKey } from "../utils/date";
import { ColNumbers, Empty, Modal, Notice, PageHeader, Photo, SkeletonRows, Source, StatusChip } from "../components/ui";

const dayOf = (g: GuestLogDoc) => toDateKey(g.createdAt?.toDate?.() ?? new Date());

export default function BukuTamuPage() {
  const { data, loading, error } = useCollection<GuestLogDoc>(
    () => query(collection(db, COLLECTIONS.guestLogs), orderBy("createdAt", "desc"), limit(1000)),
    [],
  );
  const [search, setSearch] = useState("");
  const [date, setDate] = useState("");
  const [photo, setPhoto] = useState<WithId<GuestLogDoc> | null>(null);
  const q = search.trim().toLowerCase();
  const list = data.filter(
    (g) => (!date || dayOf(g) === date) && `${g.visitorName} ${g.originAndPurpose} ${g.badgeNumber}`.toLowerCase().includes(q),
  );
  const inside = data.filter((g) => g.status === "INSIDE").length;

  return (
    <div className="space-y-4">
      <PageHeader title="Buku tamu">
        <button
          type="button" className="btn-secondary btn-sm" disabled={list.length === 0}
          onClick={() =>
            downloadCsv(`buku-tamu-${date || toDateKey()}.csv`, [
              ["Tanggal", "Nama", "Instansi / keperluan", "No. kartu", "Masuk", "Keluar", "Dicatat oleh"],
              ...list.map((g) => [dayOf(g), g.visitorName, g.originAndPurpose, g.badgeNumber, g.checkInTime, g.checkOutTime ?? "", g.officerName]),
            ])
          }
        >
          Unduh Excel
        </button>
      </PageHeader>
      <div className="flex flex-wrap items-center gap-3">
        <input type="search" aria-label="Cari tamu" placeholder="Cari nama atau instansi" value={search} onChange={(e) => setSearch(e.target.value)} className="input sm:!w-72" />
        <input type="date" aria-label="Tanggal" value={date} onChange={(e) => setDate(e.target.value)} className="input !w-auto" />
        {date && (
          <button type="button" onClick={() => setDate("")} className="btn-secondary btn-sm">
            Reset tanggal
          </button>
        )}
        <span className="text-sm text-muted tabular-nums">{inside} tamu masih di dalam</span>
      </div>
      {error && <Notice tone="warning">Data gagal dimuat. Muat ulang halaman.</Notice>}
      <div tabIndex={0} role="region" aria-label="Tabel buku tamu" className="panel overflow-x-auto">
        {loading ? (
          <SkeletonRows rows={5} />
        ) : (
          <>
            <table className="table-flat hidden @2xl:table">
              <caption className="sr-only">Daftar buku tamu</caption>
              <thead><tr><th scope="col">Tamu</th><th scope="col">Tanggal</th><th scope="col">Masuk</th><th scope="col">Keluar</th><th scope="col">Kartu</th><th scope="col">KTP</th></tr><ColNumbers n={6} /></thead>
              <tbody>
                {list.map((g) => (
                  <tr key={g.id}>
                    <th scope="row"><div className="font-semibold">{g.visitorName}</div><div className="text-xs text-muted">{g.originAndPurpose}</div></th>
                    <td>{formatDateKey(dayOf(g))}</td>
                    <td className="tabular-nums">{clock(g.checkInTime)}</td>
                    <td className="tabular-nums">{g.checkOutTime ? clock(g.checkOutTime) : <StatusChip label="Di dalam" icon="schedule" tone="primary" />}</td>
                    <td className="tabular-nums">{g.badgeNumber}</td>
                    <td>{g.idCardPhotoRef ? <button type="button" className="tap text-primary" onClick={() => setPhoto(g)}>Lihat</button> : "–"}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot><tr><th scope="row" colSpan={6} className="tabular-nums">Jumlah: {list.length} tamu</th></tr></tfoot>
            </table>
            <ul className="divide-y divide-outline-variant @2xl:hidden">
              {list.map((g) => (
                <li key={g.id} className="row flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-semibold">{g.visitorName}</div>
                    <div className="text-sm">{g.originAndPurpose}</div>
                    <div className="text-sm text-muted tabular-nums">{formatDateKey(dayOf(g))}, masuk {clock(g.checkInTime)}{g.checkOutTime && `, keluar ${clock(g.checkOutTime)}`}, kartu {g.badgeNumber}</div>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-2">
                    {!g.checkOutTime && <StatusChip label="Di dalam" icon="schedule" tone="primary" />}
                    {g.idCardPhotoRef && <button type="button" className="tap text-primary" onClick={() => setPhoto(g)}>Lihat KTP</button>}
                  </div>
                </li>
              ))}
            </ul>
            {list.length === 0 && <Empty>Tidak ada tamu</Empty>}
          </>
        )}
        <Source>catatan petugas di pos</Source>
      </div>
      {photo && <Modal title={photo.visitorName} onClose={() => setPhoto(null)}><Photo path={photo.idCardPhotoRef} alt="KTP" className="h-72" /></Modal>}
    </div>
  );
}
