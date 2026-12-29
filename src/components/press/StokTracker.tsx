"use client";
import { type ReactNode, useMemo, useState } from "react";
import { n0 } from "./ui";

export type StokItem = {
  type: string;
  line: string[];
  mc: string[];
  awal: number;
  result: number;
  kirim: number;
  akhir: number;
  oiban: number;
  qtyOiban: number;
  /** Umur oiban tertua yang masih di stok (hari), null bila tidak ada oiban. */
  umurMax: number | null;
};
export type StokLot = { key: string; lot: string; item: string; mc: string; line: string; oiban: string; n: number; qty: number; masuk: string; umur: number };

const UMUR_PRIORITAS = 3;
const tgl = (d: string) => {
  const b = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"][Number(d.slice(5, 7)) - 1];
  return `${Number(d.slice(8))} ${b} ${d.slice(0, 4)}`;
};
const teksUmur = (u: number) => (u <= 0 ? "Hari ini" : `${u} hari`);

/** Saldo stok Press: per item (type) dan detail lot & oiban, dengan pencarian dan filter line. */
export default function StokTracker({ items, lots, harian }: { items: StokItem[]; lots: StokLot[]; harian: ReactNode }) {
  const [tab, setTab] = useState<"item" | "lot" | "harian">("item");
  const [line, setLine] = useState("semua");
  const [cari, setCari] = useState("");

  const lines = useMemo(() => [...new Set(items.flatMap((i) => i.line))].filter(Boolean).sort(), [items]);
  const total = items.reduce((a, i) => a + Math.max(0, i.akhir), 0);
  const q = cari.trim().toLowerCase();
  const fItems = items.filter((i) => (line === "semua" || i.line.includes(line)) && (!q || `${i.type} ${i.mc.join(" ")} ${i.line.join(" ")}`.toLowerCase().includes(q)));
  const fLots = lots.filter((l) => (line === "semua" || l.line === line) && (!q || `${l.lot} ${l.item} ${l.mc}`.toLowerCase().includes(q)));
  const maxPorsi = Math.max(0.0001, ...items.map((i) => Math.max(0, i.akhir) / (total || 1)));

  const tabBtn = (k: typeof tab, label: string) => (
    <button
      role="tab"
      aria-selected={tab === k}
      onClick={() => setTab(k)}
      className={`whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${tab === k ? "bg-white text-slate-900 shadow-sm ring-1 ring-slate-200" : "text-slate-500 hover:text-slate-800"}`}
    >
      {label}
    </button>
  );

  return (
    <section className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200/70">
      <div className="flex flex-col gap-4 border-b border-slate-100 p-5 xl:flex-row xl:items-center xl:justify-between">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Saldo stok per item &amp; lot</h2>
          <p className="text-sm text-slate-500">Terhubung langsung dengan Input Hasil dan Kirim ke Barrel.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {tab !== "harian" && (
            <div className="relative">
              <svg className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" viewBox="0 0 20 20" fill="currentColor" aria-hidden>
                <path fillRule="evenodd" d="M9 3.5a5.5 5.5 0 1 0 3.4 9.83l3.13 3.14a.75.75 0 1 0 1.06-1.06l-3.13-3.14A5.5 5.5 0 0 0 9 3.5ZM5 9a4 4 0 1 1 8 0 4 4 0 0 1-8 0Z" clipRule="evenodd" />
              </svg>
              <input
                type="search"
                value={cari}
                onChange={(e) => setCari(e.target.value)}
                placeholder="Cari item, mesin, atau lot..."
                aria-label="Cari item, mesin, atau lot"
                className="h-9 w-60 rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-3 text-sm placeholder:text-slate-400 focus:border-brand-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/20"
              />
            </div>
          )}
          <div role="tablist" aria-label="Tampilan stok press" className="inline-flex max-w-full gap-1 overflow-x-auto rounded-lg bg-slate-100 p-1">
            {tabBtn("item", `Per item (${items.length})`)}
            {tabBtn("lot", `Detail lot & oiban (${lots.length})`)}
            {tabBtn("harian", "Harian per MC")}
          </div>
        </div>
      </div>

      {tab !== "harian" && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/70 px-5 py-2.5">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter line">
            {["semua", ...lines].map((l) => (
              <button
                key={l}
                onClick={() => setLine(l)}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${line === l ? "bg-slate-900 text-white" : "bg-white text-slate-600 ring-1 ring-slate-200 hover:text-slate-900"}`}
              >
                {l === "semua" ? "Semua line" : `Line ${l}`}
              </button>
            ))}
          </div>
          <span className="text-xs tabular-nums text-slate-500">{tab === "item" ? `Menampilkan ${fItems.length} item` : `Menampilkan ${fLots.length} lot · ${n0(fLots.reduce((a, l) => a + l.qty, 0))} pcs`}</span>
        </div>
      )}

      {tab === "item" && (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[980px] text-sm tabular-nums">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/60 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-2.5 pl-5 pr-2 text-left">Item / type</th>
                <th className="px-2 text-left">Line</th>
                <th className="px-2 text-left">Mesin sumber</th>
                <th className="px-2">Stok awal</th>
                <th className="px-2">Result</th>
                <th className="px-2 text-violet-700">Kirim Barrel</th>
                <th className="px-2">Oiban</th>
                <th className="px-2 text-slate-800">Stok akhir</th>
                <th className="px-2 text-left">Porsi</th>
                <th className="py-2.5 pl-2 pr-5">Status FIFO</th>
              </tr>
            </thead>
            <tbody>
              {fItems.map((i) => {
                const porsi = total ? Math.max(0, i.akhir) / total : 0;
                const st =
                  i.akhir < 0
                    ? { l: "Stok minus", c: "bg-rose-50 text-rose-700 ring-rose-200" }
                    : i.umurMax != null && i.umurMax > UMUR_PRIORITAS
                      ? { l: "Prioritas FIFO", c: "bg-amber-50 text-amber-800 ring-amber-200" }
                      : i.akhir === 0
                        ? { l: "Kosong", c: "bg-slate-50 text-slate-500 ring-slate-200" }
                        : { l: "Normal", c: "bg-emerald-50 text-emerald-700 ring-emerald-200" };
                return (
                  <tr key={i.type} className="border-b border-slate-100 text-right last:border-0 hover:bg-slate-50/60">
                    <td className="py-3 pl-5 pr-2 text-left font-semibold text-slate-900">{i.type}</td>
                    <td className="px-2 text-left">
                      <div className="flex gap-1">
                        {i.line.map((l) => (
                          <span key={l} className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs text-slate-700">
                            {l}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="max-w-[200px] px-2 text-left text-xs text-slate-500">{i.mc.join(", ")}</td>
                    <td className="px-2 text-slate-500">{n0(i.awal)}</td>
                    <td className="px-2 text-slate-700">{n0(i.result)}</td>
                    <td className="px-2 font-medium text-violet-700">{i.kirim ? n0(i.kirim) : "-"}</td>
                    <td className="px-2 text-slate-700" title={i.oiban ? `${n0(i.qtyOiban)} pcs tercatat per oiban` : "Belum ada oiban di stok"}>
                      {i.oiban ? n0(i.oiban) : <span className="text-slate-300">-</span>}
                    </td>
                    <td className={`px-2 text-base font-bold ${i.akhir < 0 ? "text-rose-600" : "text-slate-900"}`}>
                      {n0(i.akhir)} <span className="text-xs font-normal text-slate-400">pcs</span>
                    </td>
                    <td className="px-2 text-left">
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 w-20 overflow-hidden rounded-full bg-slate-100">
                          <div className="h-full rounded-full bg-sky-600" style={{ width: `${(porsi / maxPorsi) * 100}%` }} />
                        </div>
                        <span className="w-11 text-xs text-slate-500">{(porsi * 100).toLocaleString("id-ID", { maximumFractionDigits: 1, minimumFractionDigits: 1 })}%</span>
                      </div>
                    </td>
                    <td className="py-3 pl-2 pr-5">
                      <span className={`inline-flex whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ${st.c}`} title={i.umurMax != null ? `Oiban tertua: ${teksUmur(i.umurMax)}` : undefined}>
                        {st.l}
                      </span>
                    </td>
                  </tr>
                );
              })}
              {!fItems.length && (
                <tr>
                  <td colSpan={10} className="px-5 py-10 text-center text-sm text-slate-500">
                    Tidak ada item yang cocok.
                  </td>
                </tr>
              )}
            </tbody>
            {fItems.length > 1 && (
              <tfoot>
                <tr className="border-t border-slate-200 bg-slate-50/60 text-right font-semibold">
                  <td className="py-2.5 pl-5 pr-2 text-left text-slate-700" colSpan={3}>
                    Total
                  </td>
                  <td className="px-2 text-slate-600">{n0(fItems.reduce((a, i) => a + i.awal, 0))}</td>
                  <td className="px-2 text-slate-800">{n0(fItems.reduce((a, i) => a + i.result, 0))}</td>
                  <td className="px-2 text-violet-700">{n0(fItems.reduce((a, i) => a + i.kirim, 0))}</td>
                  <td className="px-2 text-slate-800">{n0(fItems.reduce((a, i) => a + i.oiban, 0))}</td>
                  <td className="px-2 text-base text-slate-900">{n0(fItems.reduce((a, i) => a + i.akhir, 0))}</td>
                  <td colSpan={2} />
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      )}

      {tab === "lot" && (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-sm tabular-nums">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/60 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-2.5 pl-5 pr-2">Nomor lot</th>
                <th className="px-2">Item &amp; mesin</th>
                <th className="px-2">Rentang oiban</th>
                <th className="px-2 text-right">Qty</th>
                <th className="px-2">Tgl masuk</th>
                <th className="py-2.5 pl-2 pr-5 text-right">Umur</th>
              </tr>
            </thead>
            <tbody>
              {fLots.map((l) => (
                <tr key={l.key} className="border-b border-slate-100 last:border-0 hover:bg-slate-50/60">
                  <td className="py-3 pl-5 pr-2 font-mono text-[13px] text-slate-900">{l.lot}</td>
                  <td className="px-2">
                    <span className="font-semibold text-slate-900">{l.item}</span> <span className="text-xs text-slate-500">({l.mc})</span>
                  </td>
                  <td className="px-2 text-slate-600">
                    Oiban {l.oiban} <span className="text-xs text-slate-400">({l.n}x)</span>
                  </td>
                  <td className="px-2 text-right font-semibold text-slate-900">
                    {n0(l.qty)} <span className="text-xs font-normal text-slate-400">pcs</span>
                  </td>
                  <td className="px-2 text-slate-500">{tgl(l.masuk)}</td>
                  <td className="py-3 pl-2 pr-5 text-right">
                    <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ${l.umur > UMUR_PRIORITAS ? "bg-amber-50 text-amber-800 ring-amber-200" : "bg-slate-50 text-slate-600 ring-slate-200"}`}>{teksUmur(l.umur)}</span>
                  </td>
                </tr>
              ))}
              {!fLots.length && (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-sm text-slate-500">
                    {lots.length ? "Tidak ada lot yang cocok." : "Belum ada oiban di stok. Oiban masuk lewat Input Hasil (lot & oiban)."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {tab === "harian" && (
        <div>
          <p className="border-b border-slate-100 bg-slate-50/70 px-5 py-2.5 text-xs text-slate-500">Format sama dengan sheet INPUT DAILY: Result, Out to Barrel dan Running time per tanggal.</p>
          {harian}
        </div>
      )}
    </section>
  );
}
