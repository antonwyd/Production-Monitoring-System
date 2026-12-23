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
export default function KirimOiban({ tanggal, stok, terkirim, kodeMc, tabAwal }: { tanggal: string; stok: OibanStok[]; terkirim: OibanStok[]; kodeMc: Record<number, string>; tabAwal?: "riwayat" | "pilih" }) {
  const router = useRouter();
  const [tab, setTab] = useState<"riwayat" | "pilih">(tabAwal ?? (terkirim.length ? "riwayat" : "pilih"));
  const [pilih, setPilih] = useState<Set<number>>(new Set());
  const [cari, setCari] = useState("");
  const [rentang, setRentang] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [pesan, setPesan] = useState<{ ok: boolean; t: string } | null>(null);

  const bisa = stok.filter((o) => o.tanggal <= tanggal);
  const cocok = (g: Grup) => !cari || `${g.item} ${g.lot} ${g.list.map((o) => kodeMc[o.mesin_id] ?? "").join(" ")}`.toLowerCase().includes(cari.toLowerCase());
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const grup = useMemo(() => kelompok(bisa).filter(cocok), [bisa, cari]);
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
      setTab("riwayat");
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

  const kirimGrup = kelompok(terkirim).filter(cocok);
  const nPilihGrup = kelompok(bisa).length;
  const TabBtn = ({ k, children }: { k: "riwayat" | "pilih"; children: React.ReactNode }) => (
    <button role="tab" aria-selected={tab === k} type="button" onClick={() => setTab(k)} className={`whitespace-nowrap rounded-md px-3 py-1.5 font-semibold transition ${tab === k ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800"}`}>
      {children}
    </button>
  );

  return (
    <section className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200/70">
      {/* Toolbar */}
      <div className="flex flex-col gap-4 border-b border-slate-100 p-5 xl:flex-row xl:items-center xl:justify-between">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Daftar pengiriman ke Barrel</h2>
          <p className="text-sm text-slate-500">Lihat oiban yang sudah dikirim, atau pilih oiban siap kirim dari stok Press.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="relative">
            <svg viewBox="0 0 24 24" className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" />
            </svg>
            <input value={cari} onChange={(e) => setCari(e.target.value)} type="search" placeholder="Cari mesin, item atau lot..." aria-label="Cari mesin, item atau lot" className="h-9 w-60 rounded-lg border-0 bg-slate-50 pl-8 pr-3 text-sm ring-1 ring-inset ring-slate-200 placeholder:text-slate-400 focus:bg-white focus:ring-2 focus:ring-brand-600" />
          </label>
          <div role="tablist" className="inline-flex rounded-lg bg-slate-100 p-1 text-sm">
            <TabBtn k="riwayat">Riwayat kirim ({kelompok(terkirim).length})</TabBtn>
            <TabBtn k="pilih">Pilih oiban siap kirim ({nPilihGrup})</TabBtn>
          </div>
        </div>
      </div>

      {tab === "riwayat" ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/70 px-5 py-2.5 text-xs text-slate-500">
            <span>Oiban yang dikirim tanggal ini. Kalau salah kirim, klik Batalkan dan oiban kembali ke stok.</span>
            <span className="tabular-nums">Menampilkan {kirimGrup.length} kiriman</span>
          </div>
          {kirimGrup.length === 0 ? (
            <div className="px-5 py-10 text-center text-sm text-slate-500">
              {terkirim.length ? "Tidak ada kiriman yang cocok." : "Belum ada oiban dikirim tanggal ini."}{" "}
              {bisa.length > 0 && (
                <button type="button" onClick={() => setTab("pilih")} className="font-semibold text-brand-700 hover:underline">
                  Pilih oiban siap kirim →
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-sm">
                <thead>
                  <tr className="border-b border-slate-100 text-left text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    <th className="py-2.5 pl-5 pr-2">Mesin &amp; item</th>
                    <th className="px-2">Lot &amp; oiban</th>
                    <th className="px-2 text-right">Total qty</th>
                    <th className="px-2">Dikirim oleh</th>
                    <th className="px-2">Status</th>
                    <th className="py-2.5 pl-2 pr-5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {kirimGrup.map((g) => {
                    const qty = g.list.reduce((a, o) => a + o.qty, 0);
                    const mcs = [...new Set(g.list.map((o) => kodeMc[o.mesin_id] ?? "?"))];
                    const oleh = [...new Set(g.list.map((o) => (o as OibanStok & { kirim_oleh?: string | null }).kirim_oleh).filter(Boolean))].join(", ");
                    return (
                      <tr key={g.key} className="hover:bg-slate-50">
                        <td className="whitespace-nowrap py-3 pl-5 pr-2">
                          <div className="flex items-center gap-2">
                            {mcs.map((m) => (
                              <span key={m} className="rounded-md bg-slate-900 px-1.5 py-0.5 font-mono text-xs font-semibold text-white">
                                {m}
                              </span>
                            ))}
                            <span className="font-semibold text-slate-900">{g.item}</span>
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-2 py-3">
                          <div className="font-mono text-xs text-slate-800">{g.lot}</div>
                          <div className="text-xs text-slate-500">
                            Oiban {teksRentang(g.list.map((o) => o.oiban))} ({g.list.length}×)
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-2 py-3 text-right tabular-nums">
                          <b className="text-slate-900">{n0(qty)}</b> <span className="text-xs text-slate-500">pcs</span>
                        </td>
                        <td className="whitespace-nowrap px-2 py-3 text-slate-600">{oleh || <span className="text-slate-400">-</span>}</td>
                        <td className="whitespace-nowrap px-2 py-3">
                          <span className="inline-flex items-center gap-1 rounded-full bg-violet-50 px-2 py-0.5 text-xs font-semibold text-violet-700 ring-1 ring-violet-200">✓ Terkirim</span>
                        </td>
                        <td className="whitespace-nowrap py-3 pl-2 pr-5 text-right">
                          <button type="button" disabled={busy} onClick={() => batal(g.list.map((o) => o.id))} className="inline-flex h-8 items-center rounded-lg px-2.5 text-xs font-semibold text-rose-600 ring-1 ring-rose-200 hover:bg-rose-50 disabled:opacity-50">
                            Batalkan
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          {pesan && <div className={`border-t border-slate-100 px-5 py-3 text-sm font-medium ${pesan.ok ? "text-emerald-700" : "text-red-700"}`}>{pesan.t}</div>}
        </>
      ) : (
        <>
          {items.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-100 bg-slate-50/70 px-5 py-2.5 text-xs">
              <button type="button" onClick={() => setCari("")} className={`rounded-full px-3 py-1 font-semibold transition ${!cari ? "bg-slate-900 text-white" : "bg-white text-slate-600 ring-1 ring-slate-200 hover:text-slate-900"}`}>
                Semua ({bisa.length} oiban)
              </button>
              {items.map(([it, x]) => (
                <button key={it} type="button" onClick={() => setCari(cari === it ? "" : it)} className={`rounded-full px-3 py-1 font-semibold transition ${cari === it ? "bg-slate-900 text-white" : "bg-white text-slate-600 ring-1 ring-slate-200 hover:text-slate-900"}`}>
                  {it} · <span className="tabular-nums">{n0(x.qty)}</span> pcs
                </button>
              ))}
            </div>
          )}
          {!bisa.length ? (
            <div className="px-5 py-10 text-center text-sm text-slate-500">Belum ada stok dengan oiban. Isi lot & oiban di Input Hasil per MC.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-sm">
                <thead>
                  <tr className="border-b border-slate-100 text-left text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    <th className="w-10 py-2.5 pl-5 pr-2">
                      <span className="sr-only">Pilih</span>
                    </th>
                    <th className="px-2">Mesin &amp; item</th>
                    <th className="px-2">Nomor lot</th>
                    <th className="px-2">Oiban (klik untuk pilih)</th>
                    <th className="py-2.5 pl-2 pr-5 text-right">Qty siap kirim</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {grup.map((g) => {
                    const semua = g.list.every((o) => pilih.has(o.id));
                    const sebagian = !semua && g.list.some((o) => pilih.has(o.id));
                    const qty = g.list.reduce((a, o) => a + o.qty, 0);
                    const mcs = [...new Set(g.list.map((o) => kodeMc[o.mesin_id] ?? "?"))];
                    return (
                      <tr key={g.key} className={`align-top ${semua || sebagian ? "bg-brand-50/40" : "hover:bg-slate-50"}`}>
                        <td className="py-3 pl-5 pr-2">
                          <input type="checkbox" aria-label={`Pilih semua oiban ${g.item} lot ${g.lot}`} className="mt-0.5 h-4 w-4 accent-brand-600" checked={semua} ref={(el) => { if (el) el.indeterminate = sebagian; }} onChange={(e) => toggle(g.list.map((o) => o.id), e.target.checked)} />
                        </td>
                        <td className="whitespace-nowrap px-2 py-3">
                          <div className="flex items-center gap-2">
                            {mcs.map((m) => (
                              <span key={m} className="rounded-md bg-slate-900 px-1.5 py-0.5 font-mono text-xs font-semibold text-white">
                                {m}
                              </span>
                            ))}
                            <span className="font-semibold text-slate-900">{g.item}</span>
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-2 py-3 font-mono text-xs text-slate-700">{g.lot}</td>
                        <td className="px-2 py-3">
                          <div className="flex flex-wrap gap-1.5">
                            {g.list.map((o) => {
                              const on = pilih.has(o.id);
                              return (
                                <button key={o.id} type="button" title={`${kodeMc[o.mesin_id] ?? ""} · produksi ${tglPendek(o.tanggal)} · ${n0(o.qty)} pcs`} onClick={() => toggle([o.id], !on)} className={`min-w-[2.75rem] rounded-md px-1.5 py-1 text-xs font-semibold tabular-nums ring-1 transition ${on ? "bg-brand-600 text-white ring-brand-600" : "bg-white text-slate-700 ring-slate-200 hover:ring-brand-300"}`}>
                                  {o.oiban}
                                </button>
                              );
                            })}
                          </div>
                          <div className="mt-2 flex items-center gap-1.5">
                            <input className="h-8 w-32 rounded-lg border-0 px-2 text-xs ring-1 ring-inset ring-slate-200 focus:ring-2 focus:ring-brand-600" placeholder="atau ketik 325-330" value={rentang[g.key] ?? ""} onChange={(e) => setRentang({ ...rentang, [g.key]: e.target.value })} onKeyDown={(e) => e.key === "Enter" && pakaiRentang(g)} />
                            <button type="button" onClick={() => pakaiRentang(g)} className="h-8 rounded-lg px-2.5 text-xs font-semibold text-slate-700 ring-1 ring-slate-200 hover:bg-white">
                              Pilih
                            </button>
                          </div>
                        </td>
                        <td className="whitespace-nowrap py-3 pl-2 pr-5 text-right tabular-nums">
                          <b className="text-slate-900">{n0(qty)}</b> <span className="text-xs text-slate-500">pcs</span>
                          <div className="text-xs text-slate-500">{g.list.length} oiban</div>
                        </td>
                      </tr>
                    );
                  })}
                  {!grup.length && (
                    <tr>
                      <td colSpan={5} className="px-5 py-8 text-center text-sm text-slate-500">
                        Tidak ada stok yang cocok.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
          <div className="sticky bottom-16 z-10 flex flex-wrap items-center gap-3 border-t border-slate-200 bg-slate-50/95 px-5 py-3 backdrop-blur lg:bottom-0">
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
        </>
      )}
    </section>
  );
}
