"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { parseTempel, rentangOiban, teksRentang, type OibanBaris } from "@/lib/press/oibanParse";
import { fmtDigits, n0, parseId } from "./ui";
import { qtyStandar, type StdOiban } from "@/lib/oibanKunci";

type Oiban = OibanBaris & { id: number; kirim_tanggal: string | null };
export type OibanInfo = { qty: number; n: number; lot: number };
type Pesan = { tone: "ok" | "hapus" | "err"; t: string };
type F = { item: string; lot: string; dari: string; sampai: string; qty: string };

/**
 * Lot & oiban hasil satu MC. Setiap oiban langsung masuk stok Press.
 * Jumlah oiban dikirim ke form lewat onTotal: hasil MC = jumlah qty semua oiban.
 */
export default function OibanPanel({ tanggal, mesinId, item, std, onTotal }: { tanggal: string; mesinId: number; item: string; std?: StdOiban; onTotal: (info: OibanInfo, awal: boolean) => void }) {
  const [list, setList] = useState<Oiban[] | null>(null);
  const [tempelMode, setTempelMode] = useState(false);
  // Seperti form QA: beberapa baris (part · lot · oiban) sekali simpan. Qty per oiban dari standar packing.
  const [bs, setBs] = useState<F[]>(() => [{ item, lot: "", dari: "", sampai: "", qty: n0(qtyStandar(std, item) ?? 12000) }]);
  const ubahBaris = (i: number, p: Partial<F>) =>
    setBs((x) =>
      x.map((b, j) => {
        if (j !== i) return b;
        const nb = { ...b, ...p };
        // Item berganti -> qty per oiban ikut standar item baru.
        if (p.item !== undefined) {
          const sq = qtyStandar(std, nb.item);
          if (sq) nb.qty = n0(sq);
        }
        return nb;
      }),
    );
  const tambahBaris = () =>
    setBs((x) => {
      const last = x.at(-1);
      const it = last?.item || item;
      const akhir = Number(last?.sampai || last?.dari || 0);
      return [...x, { item: it, lot: last?.lot ?? "", dari: akhir ? String(akhir + 1) : "", sampai: "", qty: n0(qtyStandar(std, it) ?? (parseId(last?.qty ?? "") || 12000)) }];
    });
  const [tempel, setTempel] = useState("");
  const [busy, setBusy] = useState(false);
  const [pesan, setPesan] = useState<Pesan | null>(null);
  const [yakin, setYakin] = useState<string | null>(null);

  const info = (rows: Oiban[]): OibanInfo => ({ qty: rows.reduce((a, o) => a + o.qty, 0), n: rows.length, lot: new Set(rows.map((o) => `${o.item}|${o.lot}`)).size });

  const muat = useCallback(async () => {
    const r = await fetch(`/api/press/oiban?tanggal=${tanggal}&mesin_id=${mesinId}`);
    const j = await r.json().catch(() => ({}));
    const rows: Oiban[] = r.ok ? (j.rows ?? []) : [];
    setList(rows);
    return rows;
  }, [tanggal, mesinId]);

  // Isian pintar: item = type MC, lot = lot terakhir, oiban mulai = oiban terakhir + 1, qty = qty oiban terakhir.
  const isiPintar = useCallback(
    (rows: Oiban[]) => {
      const last = rows.at(-1);
      setBs((xs) => {
        const x = xs[0];
        const it = x.item || last?.item || item;
        return [{ item: it, lot: last?.lot ?? x.lot, dari: last ? String(Math.max(...rows.filter((o) => o.lot === last.lot).map((o) => o.oiban)) + 1) : "", sampai: "", qty: n0(qtyStandar(std, it) ?? last?.qty ?? (parseId(x.qty) || 12000)) }];
      });
    },
    [item, std],
  );

  useEffect(() => {
    setList(null);
    setPesan(null);
    void muat().then((rows) => {
      isiPintar(rows);
      // Data yang sudah punya oiban: hasil MC ikut jumlah oiban. Tanpa oiban (data lama) tidak diubah.
      if (rows.length) onTotal(info(rows), true);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [muat]);
  useEffect(() => setBs((xs) => xs.map((x) => ({ ...x, item: x.item || item }))), [item]);
  useEffect(() => {
    if (!pesan || pesan.tone === "err") return;
    const t = setTimeout(() => setPesan(null), 5000);
    return () => clearTimeout(t);
  }, [pesan]);

  const ada = useMemo(() => new Set((list ?? []).map((o) => `${o.item}|${o.lot}|${o.oiban}`)), [list]);

  // Pratinjau + validasi langsung sebelum disimpan.
  const calon = useMemo((): { rows: OibanBaris[]; err: string | null } => {
    try {
      let rows: OibanBaris[] = [];
      if (tempelMode) {
        if (!tempel.trim()) return { rows: [], err: null };
        const p = parseTempel(tempel);
        if (p.salah.length && !p.rows.length) return { rows: [], err: `Tidak ada baris yang terbaca. ${p.salah[0]}` };
        rows = p.rows;
        if (p.salah.length) return { rows, err: `${p.salah.length} baris dilewati (tidak lengkap).` };
      } else {
        for (const [i, f] of bs.entries()) {
          if (!f.dari.trim()) continue;
          const no = bs.length > 1 ? `Baris ${i + 1}: ` : "";
          if (!f.item.trim()) return { rows: [], err: `${no}isi item.` };
          if (!f.lot.trim()) return { rows: [], err: `${no}isi nomor lot.` };
          const qty = parseId(f.qty) ?? 0;
          if (qty <= 0) return { rows: [], err: `${no}isi qty per oiban.` };
          const teks = f.sampai.trim() ? `${f.dari.trim()}-${f.sampai.trim()}` : f.dari.trim();
          rows.push(...rentangOiban(teks).map((o) => ({ item: f.item.trim(), item_id: null, lot: f.lot.trim(), oiban: o, qty })));
        }
        const kunci = rows.map((r) => `${r.item}|${r.lot}|${r.oiban}`);
        const kembar = rows.filter((r, i) => kunci.indexOf(`${r.item}|${r.lot}|${r.oiban}`) !== i);
        if (kembar.length) return { rows: [], err: `Oiban ${teksRentang(kembar.map((d) => d.oiban))} diketik dua kali.` };
      }
      const dobel = rows.filter((r) => ada.has(`${r.item}|${r.lot}|${r.oiban}`));
      if (dobel.length) return { rows: [], err: `Oiban ${teksRentang(dobel.map((d) => d.oiban))} sudah ada di MC ini.` };
      return { rows, err: null };
    } catch (e) {
      return { rows: [], err: (e as Error).message };
    }
  }, [tempelMode, tempel, bs, ada]);
  const calonQty = calon.rows.reduce((a, r) => a + r.qty, 0);

  async function tambah() {
    if (!calon.rows.length || busy) return;
    setBusy(true);
    setPesan(null);
    try {
      const r = await fetch("/api/press/oiban", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ tanggal, mesin_id: mesinId, rows: calon.rows }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error ?? "Gagal menyimpan oiban.");
      setPesan({ tone: "ok", t: `${calon.rows.length} oiban · ${n0(calonQty)} pcs masuk stok Press.` });
      setTempel("");
      const rows = await muat();
      isiPintar(rows);
      onTotal(info(rows), false);
    } catch (e) {
      setPesan({ tone: "err", t: (e as Error).message });
    } finally {
      setBusy(false);
    }
  }

  async function hapus(target: Oiban[]) {
    setBusy(true);
    setYakin(null);
    try {
      const r = await fetch("/api/press/oiban", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids: target.map((o) => o.id) }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error ?? "Gagal menghapus.");
      const rows = await muat();
      onTotal(info(rows), false);
      setPesan({ tone: "hapus", t: `Dihapus dari stok Press: ${target[0].item} lot ${target[0].lot}, oiban ${teksRentang(target.map((o) => o.oiban))} (${n0(target.reduce((a, o) => a + o.qty, 0))} pcs).` });
    } catch (e) {
      setPesan({ tone: "err", t: (e as Error).message });
    } finally {
      setBusy(false);
    }
  }

  const grup = useMemo(() => {
    const m = new Map<string, Oiban[]>();
    for (const o of list ?? []) m.set(`${o.item}|${o.lot}`, [...(m.get(`${o.item}|${o.lot}`) ?? []), o]);
    return [...m.values()];
  }, [list]);
  const tot = info(list ?? []);

  return (
    <div>
      {/* Tambah oiban */}
      <div className="rounded-2xl bg-slate-50 p-4 ring-1 ring-slate-200/70">
        {!tempelMode ? (
          <div className="grid gap-3">
            {bs.map((f, i) => {
              const sq = qtyStandar(std, f.item);
              const nOb = f.dari ? (f.sampai && Number(f.sampai) >= Number(f.dari) ? Number(f.sampai) - Number(f.dari) + 1 : 1) : 0;
              return (
                <div key={i} className={`grid grid-cols-2 gap-3 md:grid-cols-[1.1fr_1.3fr_0.8fr_0.8fr_1fr_auto] ${i ? "border-t border-slate-200 pt-3" : ""}`}>
                  <Isian label={bs.length > 1 ? `Part ${i + 1}` : "Item"}>
                    <input className="input" placeholder="629-J D1" value={f.item} onChange={(e) => ubahBaris(i, { item: e.target.value })} />
                  </Isian>
                  <Isian label="Nomor lot">
                    <input className="input tabular-nums" inputMode="numeric" placeholder="312609043" value={f.lot} onChange={(e) => ubahBaris(i, { lot: e.target.value.trim() })} />
                  </Isian>
                  <Isian label="Oiban dari">
                    <input className="input text-center tabular-nums" inputMode="numeric" placeholder="325" value={f.dari} onChange={(e) => ubahBaris(i, { dari: e.target.value.replace(/[^\d]/g, "") })} />
                  </Isian>
                  <Isian label="sampai">
                    <input className="input text-center tabular-nums" inputMode="numeric" placeholder={f.dari || "333"} value={f.sampai} onChange={(e) => ubahBaris(i, { sampai: e.target.value.replace(/[^\d]/g, "") })} />
                  </Isian>
                  <Isian label="Qty / oiban">
                    <input className="input text-right tabular-nums" inputMode="numeric" value={f.qty} onChange={(e) => ubahBaris(i, { qty: fmtDigits(e.target.value) })} />
                    <span className={`mt-1 block text-[11px] ${sq ? (parseId(f.qty) === sq ? "text-emerald-700" : "text-amber-700") : "text-slate-400"}`}>
                      {nOb ? `${nOb} oiban = ${n0(nOb * (parseId(f.qty) ?? 0))} pcs` : sq ? (parseId(f.qty) === sq ? "Standar packing" : `Standar ${n0(sq)}`) : "Belum ada standar"}
                    </span>
                  </Isian>
                  <div className="flex items-start pt-6">
                    {bs.length > 1 && (
                      <button type="button" aria-label={`Hapus part ${i + 1}`} onClick={() => setBs((x) => x.filter((_, k) => k !== i))} className="h-10 rounded-lg px-2 text-sm font-semibold text-rose-600 hover:bg-rose-50">
                        ✕
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
            <button type="button" onClick={tambahBaris} className="justify-self-start rounded-lg px-2 py-1 text-sm font-semibold text-brand-600 hover:bg-brand-50">
              + Tambah part / lot
            </button>
          </div>
        ) : (
          <Isian label="Tempel baris dari sistem (ITEMID · ITEM NAME · QTY · UNIT · LOTNUMBER · OIBAN)">
            <textarea className="input h-28 font-mono text-xs" placeholder={"SPCC-629-J*KD1\t629-J D1\t12000\tPCS\t312609043\t325\nSPCC-629-J*KD1\t629-J D1\t12000\tPCS\t312609043\t326"} value={tempel} onChange={(e) => setTempel(e.target.value)} />
          </Isian>
        )}

        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button type="button" disabled={busy || !calon.rows.length} onClick={tambah} className="inline-flex h-11 items-center gap-2 rounded-xl bg-slate-900 px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-300">
            <span className="text-lg leading-none">+</span>
            {calon.rows.length ? `Simpan ${calon.rows.length} oiban · ${n0(calonQty)} pcs` : "Simpan oiban"}
          </button>
          <button type="button" onClick={() => (setTempelMode((t) => !t), setPesan(null))} className="inline-flex h-11 items-center gap-2 rounded-xl bg-white px-4 text-sm font-semibold text-slate-700 ring-1 ring-slate-200 transition hover:bg-slate-50">
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              {tempelMode ? <path d="M4 7h16M4 12h10M4 17h7" /> : <path d="M9 4h6v3H9zM7 5H5v15h14V5h-2" />}
            </svg>
            {tempelMode ? "Ketik rentang oiban" : "Tempel dari sistem"}
          </button>
          {calon.err && <span className="text-sm font-medium text-amber-700">⚠ {calon.err}</span>}
        </div>
      </div>

      {pesan && (
        <div role="status" className={`mt-3 flex items-start gap-2 rounded-xl px-4 py-3 text-sm font-medium ${pesan.tone === "ok" ? "bg-emerald-50 text-emerald-800" : pesan.tone === "hapus" ? "bg-amber-50 text-amber-900" : "bg-rose-50 text-rose-800"}`}>
          <span aria-hidden>{pesan.tone === "ok" ? "✓" : pesan.tone === "hapus" ? "🗑" : "!"}</span>
          <span className="flex-1">{pesan.t}</span>
          <button type="button" onClick={() => setPesan(null)} className="opacity-60 hover:opacity-100" aria-label="Tutup">
            ✕
          </button>
        </div>
      )}

      {/* Daftar oiban */}
      <div className="mt-4">
        {list == null ? (
          <div className="h-16 animate-pulse rounded-xl bg-slate-100" />
        ) : !list.length ? (
          <div className="rounded-xl border border-dashed border-slate-300 px-4 py-6 text-center text-sm text-slate-500">Belum ada oiban. Isi part, lot dan nomor oiban di atas (bisa beberapa baris), lalu klik Simpan oiban.</div>
        ) : (
          <div className="overflow-hidden rounded-xl ring-1 ring-slate-200">
            <div className="hidden grid-cols-[minmax(0,1.1fr)_minmax(0,2fr)_auto] gap-4 bg-slate-50 px-4 py-2.5 text-xs font-semibold uppercase tracking-wide text-slate-500 sm:grid">
              <span>Item · lot</span>
              <span>Oiban</span>
              <span className="text-right">Qty</span>
            </div>
            <ul className="divide-y divide-slate-100">
              {grup.map((g) => {
                const key = `${g[0].item}|${g[0].lot}`;
                const sisa = g.filter((o) => !o.kirim_tanggal);
                const terkirim = g.length - sisa.length;
                return (
                  <li key={key} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-2 px-4 py-3 sm:grid-cols-[minmax(0,1.1fr)_minmax(0,2fr)_auto]">
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-900">{g[0].item}</div>
                      <div className="text-xs tabular-nums text-slate-500">lot {g[0].lot}</div>
                    </div>
                    <div className="col-span-2 row-start-2 min-w-0 sm:col-span-1 sm:row-start-auto">
                      <div className="flex flex-wrap gap-1">
                        {g.map((o) => (
                          <span key={o.id} title={`${n0(o.qty)} pcs${o.kirim_tanggal ? ` · dikirim ${o.kirim_tanggal}` : ""}`} className={`rounded-md px-1.5 py-0.5 text-xs font-semibold tabular-nums ${o.kirim_tanggal ? "bg-violet-50 text-violet-700" : "bg-slate-100 text-slate-700"}`}>
                            {o.oiban}
                          </span>
                        ))}
                      </div>
                      <div className="mt-1 text-xs text-slate-500">
                        {g.length} oiban · {teksRentang(g.map((o) => o.oiban))}
                        {terkirim > 0 && <span className="text-violet-700"> · {terkirim} sudah dikirim ke Barrel</span>}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-semibold tabular-nums text-slate-900">{n0(g.reduce((a, o) => a + o.qty, 0))}</div>
                      {sisa.length > 0 &&
                        (yakin === key ? (
                          <span className="mt-1 flex items-center justify-end gap-2 text-xs">
                            <button type="button" disabled={busy} onClick={() => hapus(sisa)} className="rounded-lg bg-rose-600 px-2.5 py-1.5 font-semibold text-white hover:bg-rose-700">
                              Hapus {sisa.length} oiban
                            </button>
                            <button type="button" onClick={() => setYakin(null)} className="font-medium text-slate-500 hover:text-slate-800">
                              Batal
                            </button>
                          </span>
                        ) : (
                          <button type="button" disabled={busy} onClick={() => setYakin(key)} className="mt-1 rounded-lg px-2 py-1 text-xs font-semibold text-rose-600 hover:bg-rose-50">
                            Hapus
                          </button>
                        ))}
                    </div>
                  </li>
                );
              })}
            </ul>
            <div className="flex items-center justify-between bg-slate-50 px-4 py-2.5">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Total · <span className="normal-case tracking-normal">{tot.n} oiban · {tot.lot} lot</span>
              </span>
              <span className="font-bold tabular-nums text-slate-900">{n0(tot.qty)}</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function Isian({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block min-w-0">
      <span className="mb-1 block text-xs font-medium text-slate-500">{label}</span>
      {children}
    </label>
  );
}
