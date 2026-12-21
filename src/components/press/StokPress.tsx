"use client";
import { Fragment, useMemo, useState } from "react";
import type { StokMc } from "@/lib/press/stok";
import { fmtDigits, n0, parseId } from "./ui";

const HARI1 = ["M", "S", "S", "R", "K", "J", "S"];
const dow = (d: string) => new Date(`${d}T00:00:00Z`).getUTCDay();
const nK = (v: number) => (v === 0 ? "0" : Math.abs(v) >= 1000 ? `${(v / 1000).toLocaleString("id-ID", { maximumFractionDigits: 1 })}` : v.toLocaleString("id-ID"));

/**
 * Tabel harian seperti sheet INPUT DAILY Excel: tiap MC 3 baris (Result, Kirim ke Barrel, Running time),
 * kolom First Stock, Plan, Balance, Result, Out, Last Stock, lalu tanggal 1-31.
 */
export function StokHarianTable({ rows, asOf }: { rows: StokMc[]; asOf: string }) {
  const [buka, setBuka] = useState(true);
  const days = rows[0]?.hari.map((h) => h.tanggal) ?? [];
  const tot = (f: (r: StokMc) => number) => rows.reduce((a, r) => a + f(r), 0);
  const perHari = days.map((d, i) => ({
    d,
    plan: rows.reduce((a, r) => a + r.hari[i].plan, 0),
    result: rows.reduce((a, r) => a + (r.hari[i].result ?? 0), 0),
    kirim: rows.reduce((a, r) => a + r.hari[i].kirim, 0),
    jam: rows.reduce((a, r) => a + (r.hari[i].jam ?? 0), 0),
    ada: rows.some((r) => r.hari[i].result != null),
  }));
  const th = "px-1.5 py-2 text-right font-semibold";
  const stickyA = "sticky left-0 z-10 bg-inherit";
  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1 px-5 text-xs text-slate-500">
        <span>
          Angka harian dalam <b>ribu pcs</b> (24 = 24.000). Kolom ringkasan dalam pcs penuh.
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded bg-rose-100 ring-1 ring-rose-200" /> result di bawah plan hari itu
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded bg-violet-100 ring-1 ring-violet-200" /> kirim ke Barrel
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded bg-slate-100" /> Sabtu / Minggu
        </span>
        <button type="button" onClick={() => setBuka((b) => !b)} className="ml-auto font-medium text-brand-600 hover:underline">
          {buka ? "Ringkas (1 baris per MC)" : "Lengkap (3 baris per MC)"}
        </button>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[1500px] border-separate border-spacing-0 text-xs tabular-nums">
          <thead>
            <tr className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-500">
              <th className={`${stickyA} min-w-[150px] border-b border-slate-200 bg-slate-50 py-2 pl-5 pr-2 text-left font-semibold`}>MC · Type</th>
              <th className={`${th} border-b border-slate-200`}>First stock</th>
              <th className={`${th} border-b border-slate-200`}>Plan</th>
              <th className={`${th} border-b border-slate-200`}>Result</th>
              <th className={`${th} border-b border-slate-200`}>Balance</th>
              <th className={`${th} border-b border-slate-200 text-violet-700`}>Out to Barrel</th>
              <th className={`${th} border-b border-r border-slate-200 pr-3 text-slate-800`}>Last stock</th>
              <th className="border-b border-slate-200 px-1 py-2 text-left font-semibold normal-case">Baris</th>
              {days.map((d) => (
                <th key={d} className={`min-w-[38px] border-b border-slate-200 px-0.5 py-1 text-center font-semibold ${dow(d) % 6 === 0 ? "bg-slate-100" : ""} ${d === asOf ? "text-brand-700" : ""}`}>
                  <div className="text-[9px] font-medium text-slate-400">{HARI1[dow(d)]}</div>
                  {Number(d.slice(8))}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, ri) => {
              const sub: { k: string; label: string; cell: (i: number) => React.ReactNode }[] = [
                {
                  k: "res",
                  label: "Result",
                  cell: (i) => {
                    const h = r.hari[i];
                    if (h.result == null) return h.plan && h.tanggal > asOf ? <span className="text-slate-300">{nK(h.plan / 1000)}</span> : null;
                    const kurang = h.plan > 0 && h.result < h.plan;
                    return <span className={kurang ? "rounded bg-rose-100 px-1 font-semibold text-rose-700" : "text-slate-800"}>{nK(h.result / 1000)}</span>;
                  },
                },
                ...(buka
                  ? [
                      { k: "out", label: "Kirim Barrel", cell: (i: number) => (r.hari[i].kirim ? <span className="rounded bg-violet-100 px-1 font-semibold text-violet-800">{nK(r.hari[i].kirim / 1000)}</span> : null) },
                      { k: "jam", label: "Running time", cell: (i: number) => (r.hari[i].jam != null ? <span className="text-slate-400">{r.hari[i].jam!.toLocaleString("id-ID")}</span> : null) },
                    ]
                  : []),
              ];
              const zebra = ri % 2 ? "bg-slate-50/50" : "bg-white";
              return (
                <Fragment key={r.mesin.id}>
                  {sub.map((s, si) => (
                    <tr key={s.k} className={`${zebra} ${si === sub.length - 1 ? "[&>td]:border-b [&>td]:border-slate-200" : ""}`}>
                      {si === 0 && (
                        <>
                          <td rowSpan={sub.length} className={`${stickyA} ${zebra} py-1.5 pl-5 pr-2 align-top`}>
                            <div className="font-semibold text-slate-900">
                              {r.mesin.kode} <span className="text-[10px] font-normal text-slate-400">{r.mesin.jenis ?? ""}</span>
                            </div>
                            <div className="text-slate-500">{r.type}</div>
                          </td>
                          <td rowSpan={sub.length} className="px-1.5 text-right align-top text-slate-600">
                            <div className="pt-1.5">{n0(r.awal)}</div>
                            {r.sumber === "kosong" && <div className="text-[10px] text-amber-600">belum diisi</div>}
                          </td>
                          <td rowSpan={sub.length} className="px-1.5 pt-1.5 text-right align-top text-slate-600">{n0(r.plan)}</td>
                          <td rowSpan={sub.length} className="px-1.5 pt-1.5 text-right align-top font-semibold text-slate-900">{n0(r.result)}</td>
                          <td rowSpan={sub.length} className={`px-1.5 pt-1.5 text-right align-top ${r.balance < 0 ? "text-rose-600" : "text-emerald-700"}`}>
                            {r.balance > 0 ? "+" : ""}
                            {n0(r.balance)}
                          </td>
                          <td rowSpan={sub.length} className="px-1.5 pt-1.5 text-right align-top font-semibold text-violet-700">{r.kirim ? n0(r.kirim) : "-"}</td>
                          <td rowSpan={sub.length} className={`border-r border-slate-200 px-1.5 pr-3 pt-1.5 text-right align-top text-sm font-bold ${r.akhir < 0 ? "text-rose-600" : "text-slate-900"}`}>
                            {n0(r.akhir)}
                          </td>
                        </>
                      )}
                      <td className="whitespace-nowrap px-1 py-1 text-[10px] text-slate-400">{s.label}</td>
                      {days.map((d, i) => (
                        <td key={d} className={`px-0.5 py-1 text-center ${dow(d) % 6 === 0 ? "bg-slate-100/70" : ""}`}>
                          {s.cell(i)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </Fragment>
              );
            })}
            <tr className="bg-slate-900 text-white">
              <td className="sticky left-0 z-10 bg-slate-900 py-2 pl-5 pr-2 font-semibold">Total {rows.length} MC</td>
              <td className="px-1.5 text-right">{n0(tot((r) => r.awal))}</td>
              <td className="px-1.5 text-right">{n0(tot((r) => r.plan))}</td>
              <td className="px-1.5 text-right font-semibold">{n0(tot((r) => r.result))}</td>
              <td className="px-1.5 text-right">{n0(tot((r) => r.balance))}</td>
              <td className="px-1.5 text-right font-semibold text-violet-200">{n0(tot((r) => r.kirim))}</td>
              <td className="border-r border-slate-700 px-1.5 pr-3 text-right text-sm font-bold">{n0(tot((r) => r.akhir))}</td>
              <td className="px-1 text-[10px] text-slate-400">Result</td>
              {perHari.map((h) => (
                <td key={h.d} className="px-0.5 py-2 text-center">
                  {h.ada ? nK(h.result / 1000) : ""}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}

/** Form stok awal bulan (stock opname) untuk leader / admin. */
export function StokAwalForm({ bulan, rows }: { bulan: string; rows: StokMc[] }) {
  const init = useMemo(() => rows.map((r) => ({ id: r.mesin.id, kode: r.mesin.kode, type: r.type, qty: r.sumber === "opname" ? n0(r.awal) : "", saran: r.awal, sumber: r.sumber })), [rows]);
  const [buka, setBuka] = useState(false);
  const [v, setV] = useState(init);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const [busy, setBusy] = useState(false);
  async function simpan() {
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/press/stok", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bulan, rows: v.map((x) => ({ mesin_id: x.id, type: x.type || null, qty: x.qty.trim() ? Math.round(parseId(x.qty) ?? 0) : null })) }),
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error ?? "Gagal menyimpan.");
      setMsg({ ok: true, t: "Stok awal tersimpan. Memuat ulang..." });
      location.reload();
    } catch (e) {
      setMsg({ ok: false, t: e instanceof Error ? e.message : "Gagal menyimpan." });
    } finally {
      setBusy(false);
    }
  }
  if (!buka)
    return (
      <button type="button" onClick={() => setBuka(true)} className="rounded-lg bg-white px-3 py-1.5 text-sm font-medium text-slate-700 shadow-sm ring-1 ring-slate-200 hover:bg-slate-50">
        Ubah stok awal (stock opname)
      </button>
    );
  return (
    <div className="card w-full p-5">
      <div className="mb-3 flex flex-wrap items-baseline gap-2">
        <h3 className="text-base font-semibold text-slate-900">Stok awal bulan per MC</h3>
        <span className="text-sm text-slate-500">Kosongkan untuk memakai stok akhir bulan lalu (angka abu-abu). Isi kalau ada hasil stock opname.</span>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-5 xl:grid-cols-10">
        {v.map((x, i) => (
          <label key={x.id} className="text-xs text-slate-500">
            <span className="font-semibold text-slate-800">{x.kode}</span> {x.type}
            <input
              inputMode="numeric"
              className="mt-1 w-full rounded-lg border border-slate-200 px-2 py-1.5 text-right text-sm tabular-nums outline-none focus:border-brand-600 focus:ring-4 focus:ring-brand-100"
              placeholder={n0(x.saran)}
              value={x.qty}
              onChange={(e) => setV((a) => a.map((y, j) => (j === i ? { ...y, qty: fmtDigits(e.target.value) } : y)))}
            />
          </label>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button type="button" disabled={busy} onClick={simpan} className="btn-primary">
          {busy ? "Menyimpan..." : "Simpan stok awal"}
        </button>
        <button type="button" onClick={() => (setV(init), setBuka(false))} className="text-sm font-medium text-slate-500 hover:text-slate-800">
          Batal
        </button>
        {msg && <span className={`text-sm ${msg.ok ? "text-emerald-700" : "text-rose-600"}`}>{msg.t}</span>}
      </div>
    </div>
  );
}
