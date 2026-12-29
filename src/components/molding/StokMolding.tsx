"use client";
import { useMemo, useState } from "react";
import type { KirimQa, StokType } from "@/lib/molding/logic";
import { fmtDigits, n0, parseId } from "@/components/press/ui";
import { Kartu } from "./InputMolding";

const tglPendek = (d: string) => `${Number(d.slice(8))}/${Number(d.slice(5, 7))}`;

/** Stok Molding per type (First + Result - Kirim QA = Last) dan form kirim ke QA. */
export default function StokMolding({ bulan, tanggal, rows, kirimBulan, canInput }: { bulan: string; tanggal: string; rows: StokType[]; kirimBulan: KirimQa[]; canInput: boolean }) {
  const [tgl, setTgl] = useState(tanggal);
  const stokPada = (r: StokType, d: string) => {
    const h = r.hari.find((x) => x.tanggal === d);
    return h ? h.stok + h.kirim : r.akhir;
  };
  const kirimPada = (type: string, d: string) => kirimBulan.filter((k) => k.type === type && k.tanggal === d).reduce((s, k) => s + Number(k.qty), 0);
  const [qty, setQty] = useState<Record<string, string>>(() => Object.fromEntries(rows.map((r) => [r.type, kirimPada(r.type, tanggal) ? n0(kirimPada(r.type, tanggal)) : ""])));
  const [opname, setOpname] = useState<Record<string, string>>({});
  const [typeBaru, setTypeBaru] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const days = rows[0]?.hari.map((h) => h.tanggal).filter((d) => d <= tanggal) ?? [];
  const tot = useMemo(() => rows.reduce((a, r) => ({ awal: a.awal + r.awal, result: a.result + r.result, kirim: a.kirim + r.kirim, akhir: a.akhir + r.akhir }), { awal: 0, result: 0, kirim: 0, akhir: 0 }), [rows]);

  function gantiTgl(d: string) {
    setTgl(d);
    setQty(Object.fromEntries(rows.map((r) => [r.type, kirimPada(r.type, d) ? n0(kirimPada(r.type, d)) : ""])));
    setMsg(null);
  }

  async function post(url: string, body: unknown) {
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.error ?? "Gagal menyimpan.");
      setMsg({ ok: true, t: "Tersimpan." });
      setTimeout(() => location.reload(), 500);
    } catch (e) {
      setMsg({ ok: false, t: e instanceof Error ? e.message : "Gagal menyimpan." });
    } finally {
      setBusy(false);
    }
  }

  const simpanKirim = () => {
    const isi = rows.map((r) => ({ type: r.type, qty: parseId(qty[r.type] ?? "") ?? 0 })).filter((r) => r.qty > 0 || kirimPada(r.type, tgl) > 0);
    if (!isi.length) return setMsg({ ok: false, t: "Isi qty kirim dulu." });
    const lebih = isi.find((r) => r.qty > stokPada(rows.find((x) => x.type === r.type)!, tgl));
    if (lebih) return setMsg({ ok: false, t: `Kirim ${lebih.type} melebihi stok.` });
    post("/api/molding/kirim", { tanggal: tgl, rows: isi });
  };
  const simpanOpname = () => {
    const isi = Object.entries(opname)
      .filter(([, v]) => v.trim() !== "")
      .map(([type, v]) => ({ type, qty: parseId(v) ?? 0 }));
    if (typeBaru.trim() && opname.__baru) isi.push({ type: typeBaru.trim().toUpperCase(), qty: parseId(opname.__baru) ?? 0 });
    const bersih = isi.filter((r) => r.type !== "__baru");
    if (!bersih.length) return setMsg({ ok: false, t: "Isi stok awal dulu." });
    post("/api/molding/stok", { bulan, rows: bersih });
  };

  return (
    <div className="grid gap-5">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Kartu label="Stok awal bulan" v={n0(tot.awal)} sub={`${rows.length} type`} />
        <Kartu label="Hasil molding" v={n0(tot.result)} sub="pcs masuk stok" />
        <Kartu label="Kirim ke QA" v={n0(tot.kirim)} sub="pcs keluar stok" />
        <Kartu label="Stok akhir" v={n0(tot.akhir)} sub="stok awal + hasil − kirim" tone={tot.akhir < 0 ? "rose" : undefined} />
      </div>

      <section className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200/70">
        <header className="border-b border-slate-100 px-5 py-4">
          <h2 className="text-base font-semibold text-slate-900">Stok per type</h2>
          <p className="text-sm text-slate-500">Stok akhir = stok awal + hasil − kirim ke QA. Stok awal bulan = stok akhir bulan lalu, kecuali diisi stock opname.</p>
        </header>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-2.5">Type</th>
                <th className="px-3 py-2.5 text-right">Stok awal</th>
                <th className="px-3 py-2.5 text-right">Hasil</th>
                <th className="px-3 py-2.5 text-right">Kirim QA</th>
                <th className="px-3 py-2.5 text-right">Stok akhir</th>
                {canInput && <th className="px-5 py-2.5 text-right">Stock opname awal bulan</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r) => (
                <tr key={r.type}>
                  <td className="px-5 py-2.5 font-mono font-semibold text-slate-900">{r.type}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">
                    {n0(r.awal)}
                    <span className="block text-xs text-slate-400">{r.sumber === "opname" ? "opname" : r.sumber === "bawaan" ? "dari bulan lalu" : "kosong"}</span>
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{n0(r.result)}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{n0(r.kirim)}</td>
                  <td className={`px-3 py-2.5 text-right font-semibold tabular-nums ${r.akhir < 0 ? "text-rose-700" : "text-slate-900"}`}>{n0(r.akhir)}</td>
                  {canInput && (
                    <td className="px-5 py-2.5 text-right">
                      <input inputMode="numeric" value={opname[r.type] ?? ""} onChange={(e) => setOpname((o) => ({ ...o, [r.type]: fmtDigits(e.target.value) }))} placeholder="-" className="h-9 w-32 rounded-lg border border-slate-300 px-2 text-right text-sm tabular-nums" />
                    </td>
                  )}
                </tr>
              ))}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-5 py-6 text-center text-slate-500">
                    Belum ada stok. Stok muncul setelah ada hasil molding atau stock opname.
                  </td>
                </tr>
              )}
              {canInput && (
                <tr className="bg-slate-50/60">
                  <td className="px-5 py-2.5" colSpan={5}>
                    <input value={typeBaru} onChange={(e) => setTypeBaru(e.target.value.toUpperCase())} placeholder="Type lain untuk opname (opsional)" className="h-9 w-64 rounded-lg border border-slate-300 px-2 font-mono text-sm" />
                  </td>
                  <td className="px-5 py-2.5 text-right">
                    <input inputMode="numeric" value={opname.__baru ?? ""} onChange={(e) => setOpname((o) => ({ ...o, __baru: fmtDigits(e.target.value) }))} placeholder="-" className="h-9 w-32 rounded-lg border border-slate-300 px-2 text-right text-sm tabular-nums" />
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        {canInput && (
          <footer className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-100 px-5 py-3">
            <button type="button" disabled={busy} onClick={simpanOpname} className="h-9 rounded-lg bg-white px-4 text-sm font-medium text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50 disabled:opacity-50">
              Simpan stock opname
            </button>
          </footer>
        )}
      </section>

      {canInput && (
        <section className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200/70">
          <header className="flex flex-wrap items-end justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Kirim ke QA</h2>
              <p className="text-sm text-slate-500">Qty yang dikirim mengurangi stok type itu. Tidak bisa melebihi stok.</p>
            </div>
            <label className="grid gap-1 text-sm">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">Tanggal kirim</span>
              <input type="date" value={tgl} min={`${bulan}-01`} max={tanggal} onChange={(e) => gantiTgl(e.target.value)} className="h-10 rounded-lg border border-slate-300 px-3 text-sm" />
            </label>
          </header>
          <div className="mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {rows.map((r) => {
              const s = stokPada(r, tgl);
              const q = parseId(qty[r.type] ?? "") ?? 0;
              return (
                <div key={r.type} className={`flex items-center gap-3 rounded-xl p-3 ring-1 ${q > s ? "bg-rose-50 ring-rose-200" : "bg-slate-50 ring-slate-200"}`}>
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-mono text-sm font-semibold text-slate-900">{r.type}</div>
                    <div className="text-xs text-slate-500">stok {n0(s)} pcs</div>
                  </div>
                  <input inputMode="numeric" aria-label={`Kirim ${r.type}`} value={qty[r.type] ?? ""} onChange={(e) => setQty((o) => ({ ...o, [r.type]: fmtDigits(e.target.value) }))} placeholder="0" className="h-10 w-32 rounded-lg border border-slate-300 bg-white px-2 text-right text-sm font-semibold tabular-nums" />
                </div>
              );
            })}
          </div>
          <footer className="mt-4 flex flex-wrap items-center gap-3">
            <button type="button" disabled={busy || rows.length === 0} onClick={simpanKirim} className="h-10 rounded-lg bg-brand-600 px-5 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50">
              {busy ? "Menyimpan…" : "Simpan kirim ke QA"}
            </button>
            {msg && <span className={`text-sm ${msg.ok ? "text-emerald-700" : "text-rose-700"}`}>{msg.t}</span>}
          </footer>
        </section>
      )}

      {rows.length > 0 && days.length > 0 && (
        <section className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200/70">
          <header className="border-b border-slate-100 px-5 py-4">
            <h2 className="text-base font-semibold text-slate-900">Stok harian per type</h2>
            <p className="text-sm text-slate-500">Angka = stok akhir hari itu. Hijau = ada hasil masuk, biru = ada kirim ke QA.</p>
          </header>
          <div className="overflow-x-auto">
            <table className="text-xs">
              <thead className="bg-slate-50 text-slate-500">
                <tr>
                  <th className="sticky left-0 bg-slate-50 px-4 py-2 text-left font-semibold">Type</th>
                  {days.map((d) => (
                    <th key={d} className="px-2 py-2 text-right font-semibold">
                      {tglPendek(d)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((r) => (
                  <tr key={r.type}>
                    <td className="sticky left-0 bg-white px-4 py-2 font-mono font-semibold text-slate-900">{r.type}</td>
                    {r.hari
                      .filter((h) => h.tanggal <= tanggal)
                      .map((h) => (
                        <td key={h.tanggal} title={`Hasil ${n0(h.result)} · Kirim ${n0(h.kirim)}`} className={`px-2 py-2 text-right tabular-nums ${h.kirim ? "bg-sky-50 text-sky-900" : h.result ? "bg-emerald-50 text-emerald-900" : "text-slate-500"}`}>
                          {n0(h.stok)}
                        </td>
                      ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
