import { collection, limit, orderBy, query } from "firebase/firestore";
import { useDemoMode } from "../lib/demoMode";
import { db } from "../lib/firebase";
import { useCollection } from "../lib/hooks/useCollection";
import { COLLECTIONS, type HandoverDoc } from "../lib/types";
import { formatDateTime } from "../utils/date";
import { StatusChip } from "./ui";

/** Serah terima barang jaga antar-shift Security. */
export default function HandoverPanel() {
  const [demoMode] = useDemoMode();
  const { data } = useCollection<HandoverDoc>(() => (demoMode ? null : query(collection(db, COLLECTIONS.handovers), orderBy("createdAt", "desc"), limit(30))), [demoMode]);
  if (data.length === 0) return null;
  return (
    <section className="panel overflow-hidden rounded-lg">
      <h2 className="px-4 py-3">Serah terima barang jaga</h2>
      <div className="overflow-x-auto">
        <table className="table-flat !text-sm">
          <thead><tr><th scope="col">Waktu</th><th scope="col">Dari</th><th scope="col">Barang</th><th scope="col">Catatan</th><th scope="col">Penerima</th></tr></thead>
          <tbody>
            {data.map((h) => (
              <tr key={h.id}>
                <td className="whitespace-nowrap tabular-nums">{formatDateTime(h.createdAt)}</td>
                <th scope="row" className="!font-semibold">{h.fromName}</th>
                <td>{(h.items ?? []).join(", ")}</td>
                <td>{h.note || "-"}</td>
                <td>{h.toName ? <>{h.toName}<span className="block text-muted">{formatDateTime(h.receivedAt)}</span></> : <StatusChip label="Menunggu" icon="schedule" tone="warning" />}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
