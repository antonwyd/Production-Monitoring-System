"use client";
import { useMemo, useState } from "react";
import type { RingkasMc } from "@/lib/press/logic";
import type { StokMc } from "@/lib/press/stok";
import { QtyHarianMc, TabelMc } from "./PressDash";

type Filter = "semua" | "capai" | "dekat" | "bawah";
const ach = (r: RingkasMc) => (r.planSd ? r.actualSd / r.planSd : null);
const kelas = (r: RingkasMc): Filter | null => {
  const a = ach(r);
  return a == null ? null : a >= 1 ? "capai" : a >= 0.9 ? "dekat" : "bawah";
};

/** Satu panel untuk performa mesin: cari MC, filter status, dan pilih tampilan Per mesin / Qty per hari. */
export default function PerformaMesin({ rows, stok, days, sd }: { rows: RingkasMc[]; stok: StokMc[]; days: string[]; sd: string }) {
  const [view, setView] = useState<"mesin" | "qty">("mesin");
  const [f, setF] = useState<Filter>("semua");
  const [q, setQ] = useState("");
  const n = useMemo(() => {
    const c = { semua: rows.length, capai: 0, dekat: 0, bawah: 0 };
    for (const r of rows) {
      const k = kelas(r);
      if (k) c[k]++;
    }
    return c;
  }, [rows]);
  const tampil = useMemo(() => {
    const s = q.trim().toLowerCase();
    return rows.filter((r) => (f === "semua" || kelas(r) === f) && (!s || `${r.mesin.kode} ${r.type} ${r.mesin.operator ?? ""}`.toLowerCase().includes(s)));
  }, [rows, f, q]);

  const chips: { k: Filter; t: string; dot?: string }[] = [
    { k: "semua", t: "Semua" },
    { k: "capai", t: "Capai kapasitas", dot: "bg-emerald-500" },
    { k: "dekat", t: "Mendekati (90–99%)", dot: "bg-amber-500" },
    { k: "bawah", t: "Di bawah 90%", dot: "bg-rose-500" },
  ];

  return (
    <section className="card overflow-hidden">
      <div className="flex flex-wrap items-start justify-between gap-4 px-5 pb-4 pt-5">
        <div>
          <h2 className="text-[17px] font-semibold text-slate-900">Performa mesin</h2>
          <p className="mt-0.5 text-[13px] text-slate-500">
            {rows.length} MC, target = kapasitas, s/d {Number(sd.slice(8))}/{Number(sd.slice(5, 7))} · {view === "mesin" ? "batang kecil = result tiap hari (hijau capai, merah kurang)" : "K = ribu pcs, arahkan kursor untuk angka penuh"}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="relative">
            <svg viewBox="0 0 24 24" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" fill="none" stroke="currentColor" strokeWidth={2}>
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" />
            </svg>
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari MC, type, operator…" className="h-10 w-56 rounded-xl border-0 bg-slate-100 pl-9 pr-3 text-sm text-slate-800 placeholder:text-slate-400 focus:bg-white focus:ring-2 focus:ring-slate-300" />
          </label>
          <div className="flex rounded-xl bg-slate-100 p-1" role="tablist">
            {(
              [
                ["mesin", "Per mesin"],
                ["qty", "Qty per hari"],
              ] as const
            ).map(([k, t]) => (
              <button key={k} role="tab" aria-selected={view === k} onClick={() => setView(k)} className={`h-8 rounded-lg px-3.5 text-sm font-semibold transition ${view === k ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800"}`}>
                {t}
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-y border-slate-100 bg-slate-50/70 px-5 py-3">
        <div className="flex flex-wrap gap-2">
          {chips.map((c) => (
            <button
              key={c.k}
              onClick={() => setF(c.k)}
              className={`inline-flex h-8 items-center gap-2 rounded-full px-3.5 text-[13px] font-semibold transition ${f === c.k ? "bg-slate-900 text-white" : "bg-white text-slate-600 ring-1 ring-slate-200 hover:ring-slate-300"}`}
            >
              {c.dot && <span className={`h-2 w-2 rounded-full ${c.dot}`} />}
              {c.t} <span className={f === c.k ? "text-white/70" : "text-slate-400"}>{n[c.k]}</span>
            </button>
          ))}
        </div>
        <span className="text-xs text-slate-500">
          Menampilkan {tampil.length} dari {rows.length} MC
        </span>
      </div>
      {tampil.length === 0 ? (
        <div className="px-5 py-12 text-center text-sm text-slate-500">Tidak ada MC yang cocok dengan filter.</div>
      ) : view === "mesin" ? (
        <TabelMc rows={tampil} stok={stok} sd={sd} />
      ) : (
        <QtyHarianMc rows={tampil} days={days} sd={sd} />
      )}
    </section>
  );
}
