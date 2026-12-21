"use client";
import { useMemo, useState } from "react";
import type { Hasil, Mesin } from "@/lib/press/logic";
import { fmtDigits, n0, parseId } from "./ui";

type Stok = { mesin_id: number; sebelum: number; kirim: number };
type Row = { mesin: Mesin; type: string; stokAwal: number; hasil: number; kirim: string; asli: string };

/** Alur: hasil produksi → stok Press → kirim ke Barrel (mengurangi stok). */
export default function KirimBarrel({ tanggal, mesin, hasil, stok }: { tanggal: string; mesin: Mesin[]; hasil: Hasil[]; stok: Stok[] }) {
  const init = useMemo<Row[]>(
    () =>
      mesin.map((m) => {
        const h = hasil.find((x) => x.mesin_id === m.id);
        const s = stok.find((x) => x.mesin_id === m.id);
        const k = s?.kirim ? n0(s.kirim) : "";
        return { mesin: m, type: h?.type ?? m.type_utama ?? "", stokAwal: s?.sebelum ?? 0, hasil: h?.pcs_ok ?? 0, kirim: k, asli: k };
      }),
    [mesin, hasil, stok],
  );
  const [rows, setRows] = useState(init);
  const [cari, setCari] = useState("");
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{ ok: boolean; t: string } | null>(null);
  const set = (i: number, kirim: string) => setRows((rs) => rs.map((r, j) => (j === i ? { ...r, kirim } : r)));

  const view = rows.map((r, i) => {
    const tersedia = r.stokAwal + r.hasil;
    const k = parseId(r.kirim) ?? 0;
    return { r, i, tersedia, k, sisa: tersedia - k, ubah: r.kirim !== r.asli };
  });
  const tampil = view.filter((v) => (v.tersedia > 0 || v.k > 0) && (!cari || `${v.r.mesin.kode} ${v.r.type}`.toLowerCase().includes(cari.toLowerCase())));
  const ubah = view.filter((v) => v.ubah);
  const minus = view.filter((v) => v.sisa < 0);
  const tot = (f: (v: (typeof view)[number]) => number) => view.reduce((s, v) => s + f(v), 0);

  /** Ringkasan per type: stok tersedia, kirim, sisa. */
  const perType = useMemo(() => {
    const m = new Map<string, { tersedia: number; kirim: number }>();
    for (const v of view) {
      if (!v.tersedia && !v.k) continue;
      const key = v.r.type || "-";
      const x = m.get(key) ?? { tersedia: 0, kirim: 0 };
      x.tersedia += v.tersedia;
      x.kirim += v.k;
      m.set(key, x);
    }
    return [...m.entries()].sort((a, b) => b[1].tersedia - a[1].tersedia);
  }, [view]);

  async function simpan() {
    if (minus.length) return setToast({ ok: false, t: `Kirim melebihi stok: ${minus.map((v) => v.r.mesin.kode).join(", ")}.` });
    setBusy(true);
    try {
      const res = await fetch("/api/press/hasil", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tanggal, rows: [], kirim: ubah.map(({ r, k }) => ({ mesin_id: r.mesin.id, type: r.type || null, qty: Math.round(k) })) }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.error ?? "Gagal menyimpan.");
      setRows((rs) => rs.map((r) => ({ ...r, asli: r.kirim })));
      setToast({ ok: true, t: `Kiriman ${ubah.length} MC tersimpan.` });
    } catch (e) {
      setToast({ ok: false, t: e instanceof Error ? e.message : "Gagal menyimpan." });
    } finally {
      setBusy(false);
      setTimeout(() => setToast(null), 3500);
    }
  }

  return (
    <div>
      {/* Alur stok */}
      <div className="card mb-4 grid grid-cols-2 items-center gap-2 p-3 sm:grid-cols-[1fr_auto_1fr_auto_1fr_auto_1fr] sm:gap-3 md:p-5">
        <Kotak t="Stok kemarin" v={tot((v) => v.r.stokAwal)} />
        <Op>+</Op>
        <Kotak t="Hasil produksi hari ini" v={tot((v) => v.r.hasil)} c="text-emerald-700" />
        <Op>−</Op>
        <Kotak t="Kirim ke Barrel" v={tot((v) => v.k)} c="text-violet-700" />
        <Op>=</Op>
        <Kotak t="Stok akhir" v={tot((v) => v.sisa)} c="text-slate-900" besar />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="card overflow-hidden">
          <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 p-4">
            <h2 className="text-base font-semibold text-slate-900">Isi qty yang dikirim per MC</h2>
            <input className="input ml-auto w-48" placeholder="Cari MC / type" value={cari} onChange={(e) => setCari(e.target.value)} />
          </div>
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[720px] text-sm">
              <thead>
                <tr className="bg-slate-50/70 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-2.5 pl-5">MC · type</th>
                  <th className="px-3 text-right">Stok kemarin</th>
                  <th className="px-3 text-right">+ Hasil hari ini</th>
                  <th className="px-3 text-right">= Stok tersedia</th>
                  <th className="w-[200px] px-3">Kirim ke Barrel</th>
                  <th className="py-2.5 pl-3 pr-5 text-right">Sisa stok</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {tampil.map(({ r, i, tersedia, k, sisa, ubah }) => (
                  <tr key={r.mesin.id} className={ubah ? "bg-amber-50/50" : ""}>
                    <td className="py-2.5 pl-5">
                      <b className="text-slate-900">{r.mesin.kode}</b> <span className="text-xs text-slate-500">{r.type}</span>
                    </td>
                    <td className="px-3 text-right tabular-nums text-slate-500">{n0(r.stokAwal)}</td>
                    <td className="px-3 text-right tabular-nums text-emerald-700">{r.hasil ? `+${n0(r.hasil)}` : "-"}</td>
                    <td className="px-3 text-right font-semibold tabular-nums text-slate-900">{n0(tersedia)}</td>
                    <td className="px-3 py-2">
                      <div className="flex items-center gap-1.5">
                        <input inputMode="numeric" className={`input text-right tabular-nums ${k ? "border-violet-300 text-violet-800" : ""}`} placeholder="0" value={r.kirim} onChange={(e) => set(i, fmtDigits(e.target.value))} aria-label={`Kirim ${r.mesin.kode}`} />
                        {tersedia > 0 && k !== tersedia && (
                          <button type="button" onClick={() => set(i, n0(tersedia))} className="shrink-0 rounded-lg px-2 py-1 text-xs font-semibold text-violet-700 hover:bg-violet-50" title="Kirim semua stok">
                            Semua
                          </button>
                        )}
                      </div>
                    </td>
                    <td className={`py-2.5 pl-3 pr-5 text-right font-semibold tabular-nums ${sisa < 0 ? "text-rose-600" : "text-slate-900"}`}>{n0(sisa)}</td>
                  </tr>
                ))}
                {!tampil.length && (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-slate-400">
                      Belum ada stok. Isi hasil produksi dulu di Input Hasil.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <ul className="divide-y divide-slate-100 md:hidden">
            {tampil.map(({ r, i, tersedia, k, sisa, ubah }) => (
              <li key={r.mesin.id} className={`p-4 ${ubah ? "bg-amber-50/50" : ""}`}>
                <div className="flex items-baseline justify-between">
                  <span>
                    <b className="text-slate-900">{r.mesin.kode}</b> <span className="text-xs text-slate-500">{r.type}</span>
                  </span>
                  <span className="text-xs text-slate-500">
                    tersedia <b className="text-slate-900">{n0(tersedia)}</b>
                  </span>
                </div>
                <div className="mt-2 flex items-center gap-2">
                  <input inputMode="numeric" className={`input text-right tabular-nums ${k ? "border-violet-300 text-violet-800" : ""}`} placeholder="Qty kirim" value={r.kirim} onChange={(e) => set(i, fmtDigits(e.target.value))} aria-label={`Kirim ${r.mesin.kode}`} />
                  {tersedia > 0 && k !== tersedia && (
                    <button type="button" onClick={() => set(i, n0(tersedia))} className="shrink-0 rounded-lg px-3 py-2 text-sm font-semibold text-violet-700 ring-1 ring-violet-200">
                      Semua
                    </button>
                  )}
                </div>
                <div className={`mt-1 text-right text-xs tabular-nums ${sisa < 0 ? "font-semibold text-rose-600" : "text-slate-500"}`}>Sisa stok {n0(sisa)}</div>
              </li>
            ))}
          </ul>
          <div className="sticky bottom-16 flex flex-wrap items-center gap-3 border-t border-slate-200 bg-white/95 px-5 py-3 backdrop-blur lg:bottom-0">
            <span className="text-sm text-slate-500">
              {ubah.length ? <span className="font-semibold text-amber-700">{ubah.length} MC berubah, belum disimpan</span> : "Semua kiriman tersimpan"}
              {minus.length > 0 && <span className="ml-2 font-semibold text-rose-600">· melebihi stok: {minus.map((v) => v.r.mesin.kode).join(", ")}</span>}
            </span>
            {ubah.length > 0 && (
              <button type="button" onClick={() => setRows((rs) => rs.map((r) => ({ ...r, kirim: r.asli })))} className="ml-auto rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100">
                Batalkan
              </button>
            )}
            <button type="button" disabled={busy || !ubah.length} onClick={simpan} className={`${ubah.length ? "" : "ml-auto"} rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-violet-700 disabled:opacity-40`}>
              {busy ? "Menyimpan..." : ubah.length ? "Simpan kiriman" : "Tersimpan ✓"}
            </button>
          </div>
        </div>

        <aside className="card h-fit p-4">
          <h3 className="mb-3 text-sm font-semibold text-slate-900">Stok per type</h3>
          <ul className="space-y-3">
            {perType.map(([t, x]) => (
              <li key={t}>
                <div className="flex justify-between text-sm">
                  <b className="text-slate-800">{t}</b>
                  <span className="tabular-nums text-slate-500">
                    sisa <b className="text-slate-900">{n0(x.tersedia - x.kirim)}</b>
                  </span>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100">
                  <div className="h-full rounded-full bg-violet-500" style={{ width: `${x.tersedia ? Math.min(100, (x.kirim / x.tersedia) * 100) : 0}%` }} />
                </div>
                <div className="mt-0.5 text-[11px] tabular-nums text-slate-400">
                  kirim {n0(x.kirim)} dari {n0(x.tersedia)}
                </div>
              </li>
            ))}
          </ul>
        </aside>
      </div>

      {toast && (
        <div className="fixed inset-x-0 bottom-24 z-50 flex justify-center px-4 lg:bottom-8" role="status">
          <div className={`rounded-2xl px-5 py-3 text-sm font-semibold text-white shadow-2xl ${toast.ok ? "bg-emerald-600" : "bg-rose-600"}`}>{toast.t}</div>
        </div>
      )}
    </div>
  );
}

function Kotak({ t, v, c, besar }: { t: string; v: number; c?: string; besar?: boolean }) {
  return (
    <div className={`rounded-xl px-3 py-2.5 sm:px-4 sm:py-3 ${besar ? "bg-slate-900 text-white" : "bg-slate-50"}`}>
      <div className={`text-xs font-medium ${besar ? "text-white/60" : "text-slate-500"}`}>{t}</div>
      <div className={`text-lg font-semibold tabular-nums sm:text-2xl ${besar ? "text-white" : (c ?? "text-slate-900")}`}>{n0(v)}</div>
    </div>
  );
}
const Op = ({ children }: { children: React.ReactNode }) => <div className="hidden text-center text-2xl font-light text-slate-400 sm:block">{children}</div>;
