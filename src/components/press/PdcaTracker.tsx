"use client";
import { useMemo, useState } from "react";
import { Pdca, PrioBadge, StatusBadge } from "@/components/press/pdcaUi";
import type { Prioritas } from "@/lib/press/pdca-logic";

export type KasusRow = {
  id: number;
  mc: string;
  type: string;
  m4: string;
  judul: string;
  akar: string | null;
  loss: number | null;
  pic: string | null;
  target: string | null;
  over: boolean;
  closed: boolean;
  tahap: string;
  siklus: number;
  prio: Prioritas;
  l: { P: boolean; D: boolean; C: boolean; A: boolean };
};
/** href/aksi opsional: Barrel memakai baris per line per hari (bukan per MC). */
export type PerluRow = { id: number; mc: string; type: string; loss: number; down: number; frek: number; href?: string; aksi?: string };

const n0 = (v: number) => v.toLocaleString("id-ID");
const tgl = (s: string | null) => {
  if (!s) return "";
  const B = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
  return `${Number(s.slice(8, 10))} ${B[Number(s.slice(5, 7)) - 1]} ${s.slice(0, 4)}`;
};

type St = "all" | "open" | "overdue" | "closed";

export default function PdcaTracker({
  rows,
  perlu,
  bulan,
  bulanKey,
  canEdit,
  filterLain,
  filterAktif,
  base = "/press",
  label = { mesin: "Mesin", perlu: "MC loss", ket: "" },
}: {
  rows: KasusRow[];
  perlu: PerluRow[];
  bulan: string;
  bulanKey: string;
  canEdit: boolean;
  filterLain: React.ReactNode;
  filterAktif: number;
  /** Awalan URL modul: /press, /barel, /molding. */
  base?: string;
  label?: { mesin: string; perlu: string; ket: string };
}) {
  const [tab, setTab] = useState<"kasus" | "perlu">("kasus");
  const [st, setSt] = useState<St>("all");
  const [cari, setCari] = useState("");
  const q = cari.trim().toLowerCase();
  const cocok = (s: string) => !q || s.toLowerCase().includes(q);

  const count = { all: rows.length, open: rows.filter((r) => !r.closed).length, overdue: rows.filter((r) => r.over).length, closed: rows.filter((r) => r.closed).length };
  const list = useMemo(
    () =>
      rows
        .filter((r) => (st === "all" ? true : st === "open" ? !r.closed : st === "overdue" ? r.over : r.closed))
        .filter((r) => cocok(`#${r.id} ${r.mc} ${r.type} ${r.m4} ${r.judul} ${r.akar ?? ""} ${r.pic ?? ""}`)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [rows, st, q],
  );
  const listPerlu = perlu.filter((p) => cocok(`${p.mc} ${p.type}`));
  const CHIPS: { k: St; l: string }[] = [
    { k: "all", l: "Semua" },
    { k: "open", l: "Open" },
    { k: "overdue", l: "Overdue" },
    { k: "closed", l: "Closed" },
  ];

  return (
    <section className="mt-6 overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200/70">
      {/* Toolbar */}
      <div className="flex flex-col gap-4 border-b border-slate-100 p-5 xl:flex-row xl:items-center xl:justify-between">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Pelacakan Masalah &amp; PDCA</h2>
          <p className="text-sm text-slate-500">Klik baris untuk membuka siklus Plan–Do–Check–Act dan memperbarui statusnya.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="relative">
            <svg viewBox="0 0 24 24" className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" />
            </svg>
            <input value={cari} onChange={(e) => setCari(e.target.value)} type="search" placeholder="Cari mesin atau masalah..." aria-label="Cari mesin atau masalah" className="h-9 w-60 rounded-lg border-0 bg-slate-50 pl-8 pr-3 text-sm ring-1 ring-inset ring-slate-200 placeholder:text-slate-400 focus:bg-white focus:ring-2 focus:ring-brand-600" />
          </label>
          <div role="tablist" className="inline-flex rounded-lg bg-slate-100 p-1 text-sm">
            <button role="tab" aria-selected={tab === "kasus"} type="button" onClick={() => setTab("kasus")} className={`rounded-md px-3 py-1.5 font-semibold transition ${tab === "kasus" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800"}`}>
              Kasus PDCA ({rows.length})
            </button>
            <button role="tab" aria-selected={tab === "perlu"} type="button" onClick={() => setTab("perlu")} className={`rounded-md px-3 py-1.5 font-semibold transition ${tab === "perlu" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800"}`}>
              Belum ada PDCA{" "}
              <span className={perlu.length ? "text-orange-600" : ""}>({perlu.length})</span>
            </button>
          </div>
        </div>
      </div>

      {tab === "kasus" ? (
        <>
          {/* Filter strip */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/70 px-5 py-2.5">
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter status">
              {CHIPS.map((c) => (
                <button key={c.k} type="button" onClick={() => setSt(c.k)} className={`rounded-full px-3 py-1 text-xs font-semibold transition ${st === c.k ? "bg-slate-900 text-white" : "bg-white text-slate-600 ring-1 ring-slate-200 hover:text-slate-900"}`}>
                  {c.l} ({count[c.k]})
                </button>
              ))}
              <details className="group relative ml-1">
                <summary className="cursor-pointer list-none rounded-full px-3 py-1 text-xs font-semibold text-slate-600 ring-1 ring-slate-200 hover:bg-white">
                  Filter lain{filterAktif ? ` (${filterAktif})` : ""} ▾
                </summary>
                <div className="absolute left-0 z-20 mt-2 w-[min(90vw,760px)] rounded-xl bg-white p-4 shadow-lg ring-1 ring-slate-200">{filterLain}</div>
              </details>
            </div>
            <span className="text-xs tabular-nums text-slate-500">Menampilkan {list.length} kasus</span>
          </div>

          {list.length === 0 ? (
            <p className="px-5 py-10 text-center text-sm text-slate-500">{rows.length ? "Tidak ada kasus yang cocok." : "Belum ada kasus PDCA."}</p>
          ) : (
            <>
              <div className="hidden overflow-x-auto lg:block">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-100 bg-slate-50/70 text-left text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      <th className="py-2.5 pl-5 pr-2">ID &amp; mesin</th>
                      <th className="px-2">Masalah utama</th>
                      <th className="px-2 text-right">Dampak loss</th>
                      <th className="px-2">PIC</th>
                      <th className="px-2">Target</th>
                      <th className="px-2">Status</th>
                      <th className="py-2.5 pl-2 pr-5 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {list.map((r) => (
                      <tr key={r.id} onClick={() => (location.href = `${base}/pdca/${r.id}`)} className={`cursor-pointer align-middle transition hover:bg-slate-50 ${r.over ? "bg-rose-50/40" : ""}`}>
                        <td className="whitespace-nowrap py-3 pl-5 pr-2">
                          <div className="flex items-center gap-2.5">
                            <span className="rounded-md bg-slate-900 px-1.5 py-0.5 font-mono text-xs font-semibold text-white">{r.mc}</span>
                            <div className="leading-tight">
                              <div className="font-semibold text-slate-900">PDCA #{r.id}</div>
                              <div className="text-xs text-slate-500">{r.type || r.m4}</div>
                            </div>
                          </div>
                        </td>
                        <td className="max-w-[440px] px-2 py-3">
                          <div className="flex items-center gap-2">
                            <span className="line-clamp-1 font-medium text-slate-900">{r.judul}</span>
                            <PrioBadge p={r.prio} />
                          </div>
                          <div className="line-clamp-1 text-xs text-slate-500">
                            {r.m4} · {r.akar ? `Root cause: ${r.akar}` : <i>root cause belum ditemukan</i>}
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-2 py-3 text-right text-xs font-semibold tabular-nums text-rose-700">{r.loss != null ? `−${n0(r.loss)} pcs` : <span className="font-normal text-slate-400">-</span>}</td>
                        <td className="whitespace-nowrap px-2 py-3 text-slate-600">{r.pic || <span className="text-slate-400">-</span>}</td>
                        <td className={`whitespace-nowrap px-2 py-3 tabular-nums ${r.over ? "font-semibold text-rose-700" : "text-slate-600"}`}>{r.target ? tgl(r.target) : <span className="text-slate-400">-</span>}</td>
                        <td className="whitespace-nowrap px-2 py-3">
                          <div className="flex items-center gap-2">
                            <StatusBadge closed={r.closed} overdue={r.over} />
                            <Pdca l={r.l} />
                          </div>
                          {!r.closed && (
                            <div className="mt-0.5 text-[11px] text-slate-500">
                              Tahap {r.tahap}
                              {r.siklus > 1 ? ` · siklus ${r.siklus}` : ""}
                            </div>
                          )}
                        </td>
                        <td className="whitespace-nowrap py-3 pl-2 pr-5 text-right">
                          <a href={`${base}/pdca/${r.id}`} onClick={(e) => e.stopPropagation()} className="inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-xs font-semibold text-slate-700 ring-1 ring-slate-200 hover:bg-white hover:ring-slate-300">
                            Detail →
                          </a>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <ul className="grid gap-2 p-3 lg:hidden">
                {list.map((r) => (
                  <li key={r.id}>
                    <a href={`${base}/pdca/${r.id}`} className={`block rounded-xl p-3 ring-1 ${r.over ? "bg-rose-50/60 ring-rose-200" : "bg-white ring-slate-200"}`}>
                      <div className="flex items-center gap-2 text-xs">
                        <span className="rounded-md bg-slate-900 px-1.5 py-0.5 font-mono font-semibold text-white">{r.mc}</span>
                        <b className="text-slate-900">#{r.id}</b>
                        <PrioBadge p={r.prio} />
                        <span className="ml-auto">
                          <StatusBadge closed={r.closed} overdue={r.over} />
                        </span>
                      </div>
                      <div className="mt-1.5 font-medium text-slate-900">{r.judul}</div>
                      <div className="line-clamp-2 text-xs text-slate-500">{r.akar ? `Root cause: ${r.akar}` : "Root cause belum ditemukan"}</div>
                      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
                        <Pdca l={r.l} />
                        <span>PIC {r.pic || "-"}</span>
                        <span className={r.over ? "font-semibold text-rose-700" : ""}>Target {r.target ? tgl(r.target) : "-"}</span>
                        {r.loss != null && <span className="font-semibold text-rose-700">−{n0(r.loss)} pcs</span>}
                      </div>
                    </a>
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      ) : (
        <>
          <div className="border-b border-slate-100 bg-slate-50/70 px-5 py-2.5 text-xs text-slate-500">{label.ket || `MC yang di bawah plan pada ${bulan} dan belum punya PDCA. Setiap MC loss wajib dibuatkan PDCA.`}</div>
          {listPerlu.length === 0 ? (
            <p className="px-5 py-10 text-center text-sm text-emerald-700">{perlu.length ? "Tidak ada yang cocok." : `Semua ${label.perlu} sudah punya PDCA.`}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-sm">
                <thead>
                  <tr className="border-b border-slate-100 text-left text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    <th className="py-2.5 pl-5 pr-2">{label.mesin}</th>
                    <th className="px-2 text-right">Total loss</th>
                    <th className="px-2 text-right">Downtime</th>
                    <th className="px-2 text-right">Frekuensi</th>
                    <th className="py-2.5 pl-2 pr-5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {listPerlu.map((p) => (
                    <tr key={`${p.id}-${p.href ?? ""}`} className="hover:bg-slate-50">
                      <td className="whitespace-nowrap py-3 pl-5 pr-2">
                        <span className="rounded-md bg-slate-900 px-1.5 py-0.5 font-mono text-xs font-semibold text-white">{p.mc}</span> <span className="ml-1 text-xs text-slate-500">{p.type}</span>
                      </td>
                      <td className="px-2 text-right font-semibold tabular-nums text-rose-700">−{n0(p.loss)} pcs</td>
                      <td className="px-2 text-right tabular-nums text-slate-700">{p.down > 0 ? `${p.down.toLocaleString("id-ID", { maximumFractionDigits: 1 })} jam` : <span className="text-slate-400">-</span>}</td>
                      <td className="px-2 text-right tabular-nums text-slate-700">{p.frek} hari</td>
                      <td className="py-2 pl-2 pr-5 text-right">
                        {canEdit ? (
                          <a href={p.href ?? `${base}/pdca/baru?mesin=${p.id}&bulan=${bulanKey}`} className="inline-flex h-8 items-center rounded-lg bg-brand-600 px-3 text-xs font-semibold text-white hover:bg-brand-700">
                            {p.aksi ?? "Buat PDCA"}
                          </a>
                        ) : (
                          <span className="text-xs text-slate-400">Leader membuat PDCA</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </section>
  );
}
