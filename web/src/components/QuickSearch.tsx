import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { collection } from "firebase/firestore";
import { db } from "../lib/firebase";
import { useAuth } from "../lib/AuthContext";
import { useCollection } from "../lib/hooks/useCollection";
import { useDemoMode } from "../lib/demoMode";
import { getDemoData } from "../data/dummyData";
import { COLLECTIONS, type CheckpointDoc, type UserProfileDoc } from "../lib/types";
import type { NavItem } from "../nav";
import Icon, { type IconName } from "./Icon";
import { Avatar, Modal } from "./ui";

interface Hit { key: string; to: string; title: string; sub: string; icon?: IconName; photo?: string }

/** Cari menu, petugas, dan titik QR dari mana saja (Ctrl+K). */
export default function QuickSearch({ items, onClose }: { items: NavItem[]; onClose: () => void }) {
  const go = useNavigate();
  const { can, nameOfRole } = useAuth();
  const [demoMode] = useDemoMode();
  const [text, setText] = useState("");
  const [at, setAt] = useState(0);
  const liveUsers = useCollection<UserProfileDoc>(() => (can("people") ? collection(db, COLLECTIONS.users) : null), []);
  const livePoints = useCollection<CheckpointDoc>(() => (can("points") ? collection(db, COLLECTIONS.checkpoints) : null), []);
  const demo = useMemo(() => (demoMode ? getDemoData() : null), [demoMode]);

  const hits = useMemo<Hit[]>(() => {
    const q = text.trim().toLowerCase();
    const has = (...parts: (string | undefined)[]) => parts.join(" ").toLowerCase().includes(q);
    const menus = items.filter((i) => has(i.label, i.short)).map((i) => ({ key: i.path, to: i.path, title: i.label, sub: "Menu", icon: i.icon }));
    if (!q) return menus;
    const people = can("people") ? (demo?.users ?? liveUsers.data).filter((u) => has(u.nama, u.nip, u.email)).slice(0, 6) : [];
    const points = can("points") ? (demo?.checkpoints ?? livePoints.data).filter((c) => has(c.title, c.area, c.qrCode)).slice(0, 6) : [];
    return [
      ...menus,
      ...people.map((u) => ({ key: u.id, to: `/petugas?cari=${encodeURIComponent(u.nama)}`, title: u.nama, sub: `${nameOfRole(u.role, u.divisi)}, ${u.nip}`, photo: u.photoRef ?? "" })),
      ...points.map((c) => ({ key: c.id, to: `/titik-qr?cari=${encodeURIComponent(c.title)}`, title: c.title, sub: `Titik QR, ${c.area}`, icon: "qr" as IconName })),
    ];
  }, [text, items, demo, liveUsers.data, livePoints.data, can, nameOfRole]);
  const safe = Math.min(at, hits.length - 1);
  const open = (h?: Hit) => {
    if (!h) return;
    onClose();
    go(h.to);
  };

  return (
    <Modal title="Cari" onClose={onClose}>
      <input
        autoFocus type="search" className="input" placeholder="Menu, nama petugas, atau titik QR" aria-label="Kata yang dicari" value={text}
        onChange={(e) => { setText(e.target.value); setAt(0); }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            setAt((safe + (e.key === "ArrowDown" ? 1 : -1) + hits.length) % Math.max(hits.length, 1));
          }
          if (e.key === "Enter") { e.preventDefault(); open(hits[safe]); }
        }}
      />
      {hits.length === 0 ? <p className="py-6 text-center text-muted">Tidak ditemukan.</p> : (
        <ul className="-mx-2 max-h-[52dvh] overflow-y-auto">
          {hits.map((h, i) => (
            <li key={h.key}>
              <button type="button" onMouseMove={() => setAt(i)} onClick={() => open(h)} className={`flex min-h-[52px] w-full cursor-pointer items-center gap-3 rounded px-3 text-left ${i === safe ? "bg-primary-container" : ""}`}>
                {h.icon ? <span className="grid h-8 w-8 place-items-center text-primary"><Icon name={h.icon} size={20} /></span> : <Avatar name={h.title} photo={h.photo} />}
                <span className="min-w-0"><span className="block truncate font-semibold">{h.title}</span><span className="block truncate text-sm text-muted">{h.sub}</span></span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}
