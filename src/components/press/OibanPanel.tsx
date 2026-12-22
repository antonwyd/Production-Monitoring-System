"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { parseTempel, rentangOiban, teksRentang, type OibanBaris } from "@/lib/press/oibanParse";
import { fmtDigits, n0, parseId } from "./ui";

type Oiban = OibanBaris & { id: number; kirim_tanggal: string | null };

/**
 * Lot & oiban hasil satu MC. Setiap oiban langsung masuk stok Press.
 * Total qty oiban dikirim ke form lewat onTotal supaya hasil MC = jumlah oiban.
 */
export default function OibanPanel({ tanggal, mesinId, item, onTotal }: { tanggal: string; mesinId: number; item: string; onTotal: (qty: number, awal: boolean) => void }) {
  const [list, setList] = useState<Oiban[] | null>(null);
  const [cara, setCara] = useState<"ketik" | "tempel">("ketik");
  const [f, setF] = useState({ item, lot: "", oiban: "", qty: "12.000" });
  const [tempel, setTempel] = useState("");
  const [busy, setBusy] = useState(false);
  const [pesan, setPesan] = useState<{ ok: boolean; t: string } | null>(null);
  const [yakin, setYakin] = useState<string | null>(null);

  const muat = useCallback(async () => {
    const r = await fetch(`/api/press/oiban?tanggal=${tanggal}&mesin_id=${mesinId}`);
    const j = await r.json().catch(() => ({}));
    const rows: Oiban[] = r.ok ? (j.rows ?? []) : [];
    setList(rows);
    return rows;
  }, [tanggal, mesinId]);
  useEffect(() => {
    setList(null);
    setPesan(null);
    // Data yang sudah punya oiban: hasil MC ikut jumlah oiban. Tanpa oiban (data lama) tidak diubah.
    void muat().then((rows) => rows.length && onTotal(rows.reduce((a, o) => a + o.qty, 0), true));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [muat]);
  useEffect(() => setF((x) => ({ ...x, item: x.item || item })), [item]);

  const total = (list ?? []).reduce((a, o) => a + o.qty, 0);

  // Pratinjau input sebelum disimpan.
  const calon = useMemo((): { rows: OibanBaris[]; err: string | null } => {
    try {
      if (cara === "tempel") {
        if (!tempel.trim()) return { rows: [], err: null };
        const p = parseTempel(tempel);
        return { rows: p.rows, err: p.salah.length ? `${p.salah.length} baris tidak terbaca: ${p.salah[0]}` : null };
      }
      if (!f.oiban.trim()) return { rows: [], err: null };
      const qty = parseId(f.qty) ?? 0;
      if (!f.item.trim() || !f.lot.trim()) return { rows: [], err: "Isi item dan lot." };
      if (qty <= 0) return { rows: [], err: "Isi qty per oiban." };
      return { rows: rentangOiban(f.oiban).map((o) => ({ item: f.item.trim(), item_id: null, lot: f.lot.trim(), oiban: o, qty })), err: null };
    } catch (e) {
      return { rows: [], err: (e as Error).message };
    }
  }, [cara, tempel, f]);
  const calonQty = calon.rows.reduce((a, r) => a + r.qty, 0);

  async function tambah() {
    if (!calon.rows.length) return;
    setBusy(true);
    setPesan(null);
    try {
      const r = await fetch("/api/press/oiban", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ tanggal, mesin_id: mesinId, rows: calon.rows }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error ?? "Gagal menyimpan oiban.");
      const baru = total + calonQty;
      setPesan({ ok: true, t: `${calon.rows.length} oiban (${n0(calonQty)} pcs) masuk stok Press.` });
      setF((x) => ({ ...x, oiban: "" }));
      setTempel("");
      await muat();
      onTotal(baru, false);
    } catch (e) {
      setPesan({ ok: false, t: (e as Error).message });
    } finally {
      setBusy(false);
    }
  }

  async function hapus(ids: number[]) {
    setBusy(true);
    try {
      const r = await fetch("/api/press/oiban", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error ?? "Gagal menghapus.");
      const sisa = (list ?? []).filter((o) => !ids.includes(o.id)).reduce((a, o) => a + o.qty, 0);
      await muat();
      onTotal(sisa, false);
      setPesan({ ok: true, t: `${ids.length} oiban dihapus dari stok.` });
    } catch (e) {
      setPesan({ ok: false, t: (e as Error).message });
    } finally {
      setBusy(false);
    }
  }

  // Kelompok item + lot yang sudah tersimpan.
  const grup = useMemo(() => {
    const m = new Map<string, Oiban[]>();
    for (const o of list ?? []) m.set(`${o.item}|${o.lot}`, [...(m.get(`${o.item}|${o.lot}`) ?? []), o]);
    return [...m.values()];
  }, [list]);

  return (
    <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50/60 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-sm font-semibold text-slate-900">Lot & oiban (masuk stok Press)</div>
          <div className="text-xs text-slate-500">Setiap oiban jadi 1 baris stok. Hasil MC otomatis = jumlah oiban.</div>
        </div>
        <div className="flex rounded-lg bg-white p-0.5 text-xs font-semibold ring-1 ring-slate-200">
          {(["ketik", "tempel"] as const).map((c) => (
            <button key={c} type="button" onClick={() => setCara(c)} className={`rounded-md px-3 py-1.5 ${cara === c ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100"}`}>
              {c === "ketik" ? "Ketik rentang" : "Tempel dari sistem"}
            </button>
          ))}
        </div>
      </div>

      {cara === "ketik" ? (
        <div className="mt-3 grid gap-2 sm:grid-cols-[1.2fr_1.2fr_1.4fr_1fr]">
          <label className="text-xs font-medium text-slate-500">
            Item
            <input className="input mt-1" placeholder="629-J D1" value={f.item} onChange={(e) => setF({ ...f, item: e.target.value })} />
          </label>
          <label className="text-xs font-medium text-slate-500">
            Lot
            <input className="input mt-1" inputMode="numeric" placeholder="312609043" value={f.lot} onChange={(e) => setF({ ...f, lot: e.target.value.trim() })} />
          </label>
          <label className="text-xs font-medium text-slate-500">
            Oiban
            <input className="input mt-1" placeholder="325-333" value={f.oiban} onChange={(e) => setF({ ...f, oiban: e.target.value })} onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), tambah())} />
          </label>
          <label className="text-xs font-medium text-slate-500">
            Qty / oiban
            <input className="input mt-1 text-right tabular-nums" inputMode="numeric" value={f.qty} onChange={(e) => setF({ ...f, qty: fmtDigits(e.target.value) })} />
          </label>
        </div>
      ) : (
        <textarea
          className="input mt-3 h-28 font-mono text-xs"
          placeholder={"Copy baris dari sistem (ITEMID, ITEM NAME, QTY, UNIT, LOTNUMBER, OIBAN) lalu tempel di sini.\nSPCC-629-J*KD1\t629-J D1\t12000\tPCS\t312609043\t325"}
          value={tempel}
          onChange={(e) => setTempel(e.target.value)}
        />
      )}

      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button type="button" disabled={busy || !calon.rows.length} onClick={tambah} className="btn-primary h-10 px-4 text-sm disabled:opacity-50">
          {calon.rows.length ? `Tambah ${calon.rows.length} oiban · ${n0(calonQty)} pcs` : "Tambah ke stok"}
        </button>
        {calon.rows.length > 0 && cara === "tempel" && <span className="text-xs text-slate-500">{[...new Set(calon.rows.map((r) => `${r.item} lot ${r.lot}`))].join(" · ")}</span>}
        {calon.err && <span className="text-xs font-medium text-amber-700">{calon.err}</span>}
        {pesan && <span className={`text-xs font-medium ${pesan.ok ? "text-emerald-700" : "text-red-700"}`}>{pesan.t}</span>}
      </div>

      <div className="mt-4 border-t border-slate-200 pt-3">
        {list == null ? (
          <div className="text-xs text-slate-400">Memuat oiban…</div>
        ) : !list.length ? (
          <div className="text-xs text-slate-500">Belum ada oiban untuk MC ini hari ini.</div>
        ) : (
          <div className="space-y-2">
            {grup.map((g) => {
              const sisa = g.filter((o) => !o.kirim_tanggal);
              return (
                <div key={`${g[0].item}|${g[0].lot}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl bg-white px-3 py-2 text-sm ring-1 ring-slate-200">
                  <span className="font-semibold text-slate-900">{g[0].item}</span>
                  <span className="text-slate-500">lot {g[0].lot}</span>
                  <span className="tabular-nums text-slate-700">oiban {teksRentang(g.map((o) => o.oiban))}</span>
                  <span className="tabular-nums text-slate-500">
                    {g.length} × · {n0(g.reduce((a, o) => a + o.qty, 0))} pcs
                  </span>
                  {g.length > sisa.length && <span className="rounded-full bg-violet-50 px-2 py-0.5 text-xs font-medium text-violet-700">{g.length - sisa.length} sudah dikirim</span>}
                  {sisa.length > 0 &&
                    (yakin === `${g[0].item}|${g[0].lot}` ? (
                      <span className="ml-auto flex items-center gap-2 text-xs">
                        <span className="text-slate-600">Hapus {sisa.length} oiban dari stok?</span>
                        <button type="button" disabled={busy} onClick={() => (setYakin(null), hapus(sisa.map((o) => o.id)))} className="rounded-md bg-red-600 px-2 py-1 font-semibold text-white hover:bg-red-700">
                          Ya, hapus
                        </button>
                        <button type="button" onClick={() => setYakin(null)} className="font-semibold text-slate-500 hover:underline">
                          Batal
                        </button>
                      </span>
                    ) : (
                      <button type="button" disabled={busy} onClick={() => setYakin(`${g[0].item}|${g[0].lot}`)} className="ml-auto text-xs font-semibold text-red-600 hover:underline">
                        Hapus
                      </button>
                    ))}
                </div>
              );
            })}
            <div className="text-right text-sm font-semibold tabular-nums text-slate-900">Total oiban: {n0(total)} pcs</div>
          </div>
        )}
      </div>
    </div>
  );
}
