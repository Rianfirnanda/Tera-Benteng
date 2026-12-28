import { Link } from "react-router-dom";
import { collection, query, where } from "firebase/firestore";
import { db } from "../lib/firebase";
import { useCollection } from "../lib/hooks/useCollection";
import { COLLECTIONS, type CheckpointDoc, type ExecutionLogDoc } from "../lib/types";
import { clock, formatDateKey, millis, toDateKey } from "../utils/date";
import DayTimeline from "../components/DayTimeline";
import PointsTable from "../components/PointsTable";
import { Empty, Notice, PageHeader, SkeletonRows } from "../components/ui";

/** Monitoring Tugas: pantauan titik tugas hari ini (data live, memakai komponen yang sama dengan Beranda). */
export default function MonitoringTugasPage() {
  const today = toDateKey();
  const checkpoints = useCollection<CheckpointDoc>(() => collection(db, COLLECTIONS.checkpoints), []);
  const reports = useCollection<ExecutionLogDoc>(
    () => query(collection(db, COLLECTIONS.executionLogs), where("dateKey", "==", today)),
    [today],
  );
  const loading = checkpoints.loading || reports.loading;
  const served = new Set(reports.data.filter((r) => r.verificationStatus !== "REJECTED").map((r) => r.checkpointId));
  const servedCount = checkpoints.data.filter((c) => served.has(c.id)).length;
  const latest = [...reports.data].sort((a, b) => millis(b.createdAt) - millis(a.createdAt))[0];
  const empty = (
    <Empty>
      Belum ada titik. <Link to="/titik-qr" className="tap text-primary underline">Tambah titik QR</Link>
    </Empty>
  );

  return (
    <div className="space-y-4 @2xl:space-y-5">
      <PageHeader title="Monitoring Tugas">
        <span className="text-sm text-muted tabular-nums">{formatDateKey(today, { weekday: "long", month: "long", year: "numeric" })}</span>
      </PageHeader>
      {(checkpoints.error || reports.error) && <Notice tone="warning">Sebagian data gagal dimuat. Muat ulang halaman.</Notice>}

      <section className="panel">
        <div className="panel-title flex flex-wrap items-baseline justify-between gap-x-4">
          <h2>Kunjungan hari ini</h2>
          <p className="text-sm text-muted tabular-nums">
            {!loading && checkpoints.data.length > 0 && `${servedCount} dari ${checkpoints.data.length} titik sudah ada laporannya`}
            {latest && ` · Laporan terakhir masuk ${clock(latest.timeLabel)}`}
          </p>
        </div>
        {loading ? <SkeletonRows rows={6} /> : checkpoints.data.length === 0 ? empty : <DayTimeline points={checkpoints.data} reports={reports.data} />}
      </section>

      <section className="panel">
        <div className="panel-title">
          <h2>Titik yang dikerjakan hari ini</h2>
        </div>
        {loading ? <SkeletonRows rows={6} /> : checkpoints.data.length === 0 ? empty : <PointsTable points={checkpoints.data} reports={reports.data} />}
      </section>
    </div>
  );
}
