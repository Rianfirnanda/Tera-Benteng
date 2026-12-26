import { useState } from "react";
import { collection, limit, orderBy, query } from "firebase/firestore";
import { db } from "../lib/firebase";
import { useCollection } from "../lib/hooks/useCollection";
import { COLLECTIONS, type GuestLogDoc, type WithId } from "../lib/types";
import { downloadCsv } from "../utils/csv";
import { formatDateKey, toDateKey } from "../utils/date";
import { Empty, Modal, Notice, PageHeader, Photo, StatusChip } from "../components/ui";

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
        <input type="search" aria-label="Cari tamu" placeholder="Cari nama atau instansi" value={search} onChange={(e) => setSearch(e.target.value)} className="input !w-full sm:!w-72" />
        <input type="date" aria-label="Tanggal" value={date} onChange={(e) => setDate(e.target.value)} className="input !w-auto" />
        <span className="text-sm text-muted">{inside} tamu masih di dalam</span>
      </div>
      {error && <Notice tone="warning">Data gagal dimuat. Muat ulang halaman.</Notice>}
      <div className="card overflow-x-auto !p-0">
        <table className="table-flat min-w-[640px]">
          <thead><tr><th>Tamu</th><th>Tanggal</th><th>Masuk</th><th>Keluar</th><th>Kartu</th><th>KTP</th></tr></thead>
          <tbody>
            {list.map((g) => (
              <tr key={g.id}>
                <td><div className="font-semibold">{g.visitorName}</div><div className="text-xs text-muted">{g.originAndPurpose}</div></td>
                <td>{formatDateKey(dayOf(g))}</td>
                <td className="tabular-nums">{g.checkInTime}</td>
                <td className="tabular-nums">{g.checkOutTime ?? <StatusChip label="Di dalam" icon="schedule" tone="primary" />}</td>
                <td>{g.badgeNumber}</td>
                <td>{g.idCardPhotoRef ? <button type="button" className="font-semibold text-primary hover:underline" onClick={() => setPhoto(g)}>Lihat</button> : "–"}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {loading ? <Empty>Memuat...</Empty> : list.length === 0 && <Empty>Tidak ada tamu.</Empty>}
      </div>
      {photo && <Modal title={photo.visitorName} onClose={() => setPhoto(null)}><Photo path={photo.idCardPhotoRef} alt="KTP" className="h-72" /></Modal>}
    </div>
  );
}
