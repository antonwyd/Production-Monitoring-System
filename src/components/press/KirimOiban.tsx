"use client";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { rentangOiban, teksRentang } from "@/lib/press/oibanParse";
import { n0 } from "./ui";

export type OibanStok = { id: number; tanggal: string; mesin_id: number; item: string; lot: string; oiban: number; qty: number; kirim_tanggal: string | null };
type Grup = { key: string; item: string; lot: string; list: OibanStok[] };

const kelompok = (rows: OibanStok[]): Grup[] => {
  const m = new Map<string, Grup>();
  for (const o of rows) {
    const key = `${o.item}|${o.lot}`;
    const g = m.get(key) ?? { key, item: o.item, lot: o.lot, list: [] };
    g.list.push(o);
    m.set(key, g);
  }
  return [...m.values()].sort((a, b) => a.item.localeCompare(b.item) || a.lot.localeCompare(b.lot));
};
const tglPendek = (d: string) => `${Number(d.slice(8))}/${Number(d.slice(5, 7))}`;

/** Kirim ke Barrel dari stok Press per item, lot dan oiban. */
export default function KirimOiban({ tanggal, stok, terkirim, kodeMc }: { tanggal: string; stok: OibanStok[]; terkirim: OibanStok[]; kodeMc: Record<number, string> }) {
  const router = useRouter();
  const [pilih, setPilih] = useState<Set<number>>(new Set());
  const [cari, setCari] = useState("");
  const [rentang, setRentang] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [pesan, setPesan] = useState<{ ok: boolean; t: string } | null>(null);

  const bisa = stok.filter((o) => o.tanggal <= tanggal);
  const grup = useMemo(() => kelompok(bisa).filter((g) => !cari || `${g.item} ${g.lot}`.toLowerCase().includes(cari.toLowerCase())), [bisa, cari]);
  const items = useMemo(() => {
    const m = new Map<string, { qty: number; n: number }>();
    for (const o of bisa) m.set(o.item, { qty: (m.get(o.item)?.qty ?? 0) + o.qty, n: (m.get(o.item)?.n ?? 0) + 1 });
    return [...m.entries()].sort((a, b) => b[1].qty - a[1].qty);
  }, [bisa]);
  const dipilih = bisa.filter((o) => pilih.has(o.id));
  const qtyPilih = dipilih.reduce((a, o) => a + o.qty, 0);
  const toggle = (ids: number[], on: boolean) =>
    setPilih((s) => {
      const n = new Set(s);
      for (const i of ids) (on ? n.add(i) : n.delete(i));
      return n;
    });

  function pakaiRentang(g: Grup) {
    try {
      const want = new Set(rentangOiban(rentang[g.key] ?? ""));
      const ids = g.list.filter((o) => want.has(o.oiban)).map((o) => o.id);
      const hilang = [...want].filter((w) => !g.list.some((o) => o.oiban === w));
      toggle(ids, true);
      setPesan(hilang.length ? { ok: false, t: `${g.item} lot ${g.lot}: oiban ${teksRentang(hilang)} tidak ada di stok.` } : null);
    } catch (e) {
      setPesan({ ok: false, t: (e as Error).message });
    }
  }

  async function kirim() {
    if (!dipilih.length) return;
    setBusy(true);
    setPesan(null);
    try {
      const r = await fetch("/api/press/oiban/kirim", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ tanggal, ids: dipilih.map((o) => o.id) }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error ?? "Gagal mengirim.");
      setPesan({ ok: true, t: `${j.n} oiban (${n0(j.qty)} pcs) dikirim ke Barrel.` });
      setPilih(new Set());
      router.refresh();
    } catch (e) {
      setPesan({ ok: false, t: (e as Error).message });
    } finally {
      setBusy(false);
    }
  }

  async function batal(ids: number[]) {
    setBusy(true);
    try {
      const r = await fetch("/api/press/oiban/kirim", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error ?? "Gagal membatalkan.");
      setPesan({ ok: true, t: `${j.batal} oiban kembali ke stok.` });
      router.refresh();
    } catch (e) {
      setPesan({ ok: false, t: (e as Error).message });
    } finally {
      setBusy(false);
    }
  }

  const kirimGrup = kelompok(terkirim);

  return (
    <section className="card overflow-hidden">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-slate-100 px-5 py-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Stok per lot & oiban</h2>
          <p className="text-sm text-slate-500">Klik oiban yang dikirim, atau ketik rentangnya. Oiban yang sudah dikirim keluar dari stok.</p>
        </div>
        <input className="input h-10 w-full max-w-xs" placeholder="Cari item atau lot" value={cari} onChange={(e) => setCari(e.target.value)} />
      </div>

      {items.length > 0 && (
        <div className="flex flex-wrap gap-2 border-b border-slate-100 bg-slate-50/60 px-5 py-3 text-xs">
          {items.map(([it, x]) => (
            <button key={it} type="button" onClick={() => setCari(cari === it ? "" : it)} className={`rounded-full px-3 py-1.5 font-medium ring-1 transition ${cari === it ? "bg-slate-900 text-white ring-slate-900" : "bg-white text-slate-700 ring-slate-200 hover:ring-slate-300"}`}>
              {it} · <span className="tabular-nums">{n0(x.qty)}</span> pcs · {x.n} oiban
            </button>
          ))}
        </div>
      )}

      {!bisa.length ? (
        <div className="px-5 py-10 text-center text-sm text-slate-500">Belum ada stok dengan oiban. Isi lot & oiban di Input Hasil per MC.</div>
      ) : (
        <div className="divide-y divide-slate-100">
          {grup.map((g) => {
            const semua = g.list.every((o) => pilih.has(o.id));
            const qty = g.list.reduce((a, o) => a + o.qty, 0);
            const mcs = [...new Set(g.list.map((o) => kodeMc[o.mesin_id] ?? "?"))].join(", ");
            return (
              <div key={g.key} className="px-5 py-4">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                  <label className="flex items-center gap-2">
                    <input type="checkbox" className="h-4 w-4 accent-brand-600" checked={semua} onChange={(e) => toggle(g.list.map((o) => o.id), e.target.checked)} />
                    <span className="font-semibold text-slate-900">{g.item}</span>
                  </label>
                  <span className="text-sm text-slate-500">lot {g.lot}</span>
                  <span className="text-sm text-slate-500">{mcs}</span>
                  <span className="text-sm tabular-nums text-slate-700">
                    {g.list.length} oiban · {n0(qty)} pcs
                  </span>
                  <div className="ml-auto flex items-center gap-2">
                    <input className="input h-9 w-36 text-sm" placeholder="mis. 325-330" value={rentang[g.key] ?? ""} onChange={(e) => setRentang({ ...rentang, [g.key]: e.target.value })} onKeyDown={(e) => e.key === "Enter" && pakaiRentang(g)} />
                    <button type="button" onClick={() => pakaiRentang(g)} className="btn-secondary h-9 px-3 text-sm">
                      Pilih
                    </button>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {g.list.map((o) => {
                    const on = pilih.has(o.id);
                    return (
                      <button key={o.id} type="button" title={`${kodeMc[o.mesin_id] ?? ""} · produksi ${tglPendek(o.tanggal)} · ${n0(o.qty)} pcs`} onClick={() => toggle([o.id], !on)} className={`min-w-[3.25rem] rounded-lg px-2 py-1.5 text-sm font-semibold tabular-nums ring-1 transition ${on ? "bg-brand-600 text-white ring-brand-600" : "bg-white text-slate-700 ring-slate-200 hover:ring-brand-300"}`}>
                        {o.oiban}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="sticky bottom-0 flex flex-wrap items-center gap-3 border-t border-slate-200 bg-white/95 px-5 py-3 backdrop-blur">
        <div className="text-sm">
          {dipilih.length ? (
            <>
              <b className="tabular-nums">{dipilih.length}</b> oiban dipilih · <b className="tabular-nums">{n0(qtyPilih)}</b> pcs
            </>
          ) : (
            <span className="text-slate-500">Belum ada oiban dipilih</span>
          )}
        </div>
        {dipilih.length > 0 && (
          <button type="button" onClick={() => setPilih(new Set())} className="text-sm font-medium text-slate-500 hover:underline">
            Kosongkan
          </button>
        )}
        {pesan && <span className={`text-sm font-medium ${pesan.ok ? "text-emerald-700" : "text-red-700"}`}>{pesan.t}</span>}
        <button type="button" disabled={busy || !dipilih.length} onClick={kirim} className="btn-primary ml-auto h-10 px-5 text-sm disabled:opacity-50">
          Kirim ke Barrel
        </button>
      </div>

      {kirimGrup.length > 0 && (
        <div className="border-t border-slate-100 bg-slate-50/60 px-5 py-4">
          <div className="mb-2 text-sm font-semibold text-slate-900">Sudah dikirim tanggal ini</div>
          <div className="space-y-2">
            {kirimGrup.map((g) => (
              <div key={g.key} className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl bg-white px-3 py-2 text-sm ring-1 ring-slate-200">
                <span className="font-semibold">{g.item}</span>
                <span className="text-slate-500">lot {g.lot}</span>
                <span className="tabular-nums">oiban {teksRentang(g.list.map((o) => o.oiban))}</span>
                <span className="tabular-nums text-slate-500">{n0(g.list.reduce((a, o) => a + o.qty, 0))} pcs</span>
                <button type="button" disabled={busy} onClick={() => batal(g.list.map((o) => o.id))} className="ml-auto text-xs font-semibold text-red-600 hover:underline">
                  Batalkan kiriman
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
