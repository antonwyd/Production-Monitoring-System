import AppShell from "@/components/AppShell";
import { StokAwalForm, StokHarianTable } from "@/components/press/StokPress";
import StokTracker, { type StokItem, type StokLot } from "@/components/press/StokTracker";
import { geserBulan, n0, namaBulan, pct, Pill, PressHeader, Stepper } from "@/components/press/ui";
import { requirePageRole } from "@/lib/auth";
import { addDays, todayJakarta } from "@/lib/dates";
import { supaReady } from "@/lib/db/supa";
import { daftarMesin, stokPress } from "@/lib/press/data";
import { daysOfMonth } from "@/lib/press/logic";
import { oibanStok } from "@/lib/press/oiban";
import { teksRentang } from "@/lib/press/oibanParse";
import { perType } from "@/lib/press/stok";

export const metadata = { title: "Press: Stok & Kirim ke Barrel · PPCIMS" };
export const dynamic = "force-dynamic";

export default async function PressStokPage({ searchParams }: { searchParams: Promise<{ bulan?: string }> }) {
  const session = await requirePageRole(["leader", "manager", "admin", "ppic"]);
  const canInput = session.role === "leader" || session.role === "admin";
  if (!supaReady())
    return (
      <AppShell session={session} active="press-stok">
        <div className="p-6">Database produksi belum disambungkan.</div>
      </AppShell>
    );
  const q = await searchParams;
  const today = todayJakarta();
  const bulan = q.bulan && /^\d{4}-\d{2}$/.test(q.bulan) ? q.bulan : today.slice(0, 7);
  const days = daysOfMonth(bulan);
  const asOf = today < days[0] ? addDays(days[0], -1) : today > days.at(-1)! ? days.at(-1)! : today;
  const [{ rows, kirimBulan, revisi }, mesin] = await Promise.all([stokPress(bulan, asOf), daftarMesin()]);
  const kode = new Map(mesin.map((m) => [m.id, m.kode]));
  const T = rows.reduce(
    (a, r) => ({ awal: a.awal + r.awal, plan: a.plan + r.plan, planSd: a.planSd + r.planSd, result: a.result + r.result, kirim: a.kirim + r.kirim, akhir: a.akhir + r.akhir, jam: a.jam + r.jam }),
    { awal: 0, plan: 0, planSd: 0, result: 0, kirim: 0, akhir: 0, jam: 0 },
  );
  // Pencapaian dihitung s/d tanggal input terakhir (hari ini yang belum diisi tidak ikut dihitung sebagai kurang).
  const inputSd = rows.flatMap((r) => r.hari.filter((h) => h.result != null && h.tanggal <= asOf).map((h) => h.tanggal)).sort().at(-1) ?? asOf;
  T.planSd = rows.reduce((a, r) => a + r.hari.filter((h) => h.tanggal <= inputSd).reduce((b, h) => b + h.plan, 0), 0);
  const jamPlan = rows.reduce((a, r) => a + r.hari.filter((h) => h.plan > 0 && h.tanggal <= inputSd).length * Number(r.mesin.jam_plan_hari ?? 8), 0);
  const types = perType(rows);
  const kosong = rows.filter((r) => r.sumber === "kosong").length;
  const minus = rows.filter((r) => r.akhir < 0);
  const kirimHari = new Map<string, number>();
  for (const k of kirimBulan) kirimHari.set(k.tanggal, (kirimHari.get(k.tanggal) ?? 0) + Number(k.qty));
  const kirimTerbaru = [...kirimBulan].sort((a, b) => (a.tanggal < b.tanggal ? 1 : a.tanggal > b.tanggal ? -1 : (kode.get(a.mesin_id) ?? "").localeCompare(kode.get(b.mesin_id) ?? "")));

  // Oiban yang masih di stok (belum dikirim) sampai tanggal stok.
  const oiban = (await oibanStok()).filter((o) => o.tanggal <= asOf);
  const hari = (d: string) => Math.round((Date.parse(asOf) - Date.parse(d)) / 864e5);
  const mcOf = new Map(rows.map((r) => [r.mesin.id, r]));
  const items: StokItem[] = types.map((t) => {
    const mcRows = rows.filter((r) => (r.type || "(tanpa type)") === t.type);
    const ids = new Set(mcRows.map((r) => r.mesin.id));
    const ob = oiban.filter((o) => ids.has(o.mesin_id));
    return {
      type: t.type,
      line: [...new Set(mcRows.map((r) => r.mesin.jenis ?? "").filter(Boolean))].sort(),
      mc: t.mc,
      awal: t.awal,
      result: t.result,
      kirim: t.kirim,
      akhir: t.akhir,
      oiban: ob.length,
      qtyOiban: ob.reduce((a, o) => a + o.qty, 0),
      umurMax: ob.length ? Math.max(...ob.map((o) => hari(o.tanggal))) : null,
    };
  });
  const lotMap = new Map<string, StokLot & { list: number[] }>();
  for (const o of oiban) {
    const key = `${o.item}|${o.lot}|${o.mesin_id}`;
    const x = lotMap.get(key) ?? { key, lot: o.lot, item: o.item, mc: kode.get(o.mesin_id) ?? "-", line: mcOf.get(o.mesin_id)?.mesin.jenis ?? "", oiban: "", n: 0, qty: 0, masuk: o.tanggal, umur: 0, list: [] };
    x.list.push(o.oiban);
    x.n += 1;
    x.qty += o.qty;
    if (o.tanggal < x.masuk) x.masuk = o.tanggal;
    lotMap.set(key, x);
  }
  const lots: StokLot[] = [...lotMap.values()]
    .map(({ list, ...l }) => ({ ...l, oiban: teksRentang(list), umur: hari(l.masuk) }))
    .sort((a, b) => a.masuk.localeCompare(b.masuk) || a.item.localeCompare(b.item) || a.lot.localeCompare(b.lot));
  const terbanyak = [...items].sort((a, b) => b.akhir - a.akhir)[0];
  const tua = lots.filter((l) => l.umur > 3);
  const stokPositif = items.reduce((a, i) => a + Math.max(0, i.akhir), 0);
  const unduh = `/api/press/laporan.xlsx?bulan=${bulan}`;

  return (
    <AppShell session={session} active="press-stok">
      <div className="w-full px-4 pb-6 pt-6 lg:px-6">
        <PressHeader
          active="stok"
          canInput={canInput}
          title="Stok Press"
          sub="Saldo stok Press per item, oiban yang tersedia, dan prioritas kirim FIFO ke Barrel. Stok akhir = stok awal + hasil produksi − kirim ke Barrel."
          actions={
            <>
              <Stepper label={namaBulan(bulan)} prev={`/press/stok?bulan=${geserBulan(bulan, -1)}`} next={`/press/stok?bulan=${geserBulan(bulan, 1)}`} />
              <a href={unduh} className="btn-secondary h-10 px-4 text-sm">
                Unduh Excel
              </a>
              {canInput && (
                <a href="/press/kirim?tab=pilih" className="btn-primary h-10 px-4 text-sm">
                  Kirim ke Barrel
                </a>
              )}
            </>
          }
        >
          <Pill tone={revisi == null ? "amber" : "slate"}>{revisi == null ? "Plan belum diisi PPIC" : `Plan ${revisi === 0 ? "Awal" : `eksekusi rev ${revisi}`}`}</Pill>
          <span className="text-xs text-slate-500">Stok s/d {Number(asOf.slice(8))} {namaBulan(bulan)} · input hasil terakhir {Number(inputSd.slice(8))}/{Number(inputSd.slice(5, 7))} · diperbarui {new Date().toLocaleTimeString("id-ID", { timeZone: "Asia/Jakarta", hour: "2-digit", minute: "2-digit" })} WIB</span>
        </PressHeader>

        <section aria-label="Ringkasan stok Press" className="mb-3 grid grid-cols-1 gap-4 md:grid-cols-3">
          <Kartu
            t="Total stok Press"
            v={n0(T.akhir)}
            unit="pcs"
            c={minus.length ? "text-rose-600" : "text-slate-900"}
            s={minus.length ? `Stok minus di ${minus.map((r) => r.mesin.kode).join(", ")}` : oiban.length ? `${n0(oiban.length)} oiban tercatat · ${n0(oiban.reduce((a, o) => a + o.qty, 0))} pcs` : "Belum ada oiban tercatat"}
          />
          <Kartu
            t="Item terbanyak"
            badge={terbanyak && terbanyak.akhir > 0 ? { l: terbanyak.type, c: "bg-sky-50 text-sky-700 ring-sky-200" } : undefined}
            v={terbanyak && terbanyak.akhir > 0 ? n0(terbanyak.akhir) : "-"}
            unit="pcs"
            c="text-slate-900"
            s={terbanyak && terbanyak.akhir > 0 && stokPositif ? `${((terbanyak.akhir / stokPositif) * 100).toLocaleString("id-ID", { maximumFractionDigits: 1 })}% dari total stok Press` : "Belum ada stok"}
          />
          <Kartu
            t="Umur stok > 3 hari"
            v={lots.length ? n0(tua.length) : "-"}
            unit="lot"
            c={tua.length ? "text-amber-700" : "text-emerald-700"}
            s={!lots.length ? "Umur dihitung dari oiban yang tercatat" : tua.length ? `${n0(tua.reduce((a, l) => a + l.qty, 0))} pcs perlu dikirim dulu (FIFO)` : "Semua oiban masih baru"}
          />
        </section>
        <p className="mb-5 text-xs tabular-nums text-slate-500">
          Stok awal <b className="font-semibold text-slate-700">{n0(T.awal)}</b>
          {kosong ? <span className="text-amber-700"> ({kosong} MC belum diisi)</span> : null} + Result <b className="font-semibold text-slate-700">{n0(T.result)}</b>
          {T.planSd ? ` (${pct(T.result / T.planSd)} dari plan s/d ${Number(inputSd.slice(8))}/${Number(inputSd.slice(5, 7))})` : ""} − Kirim Barrel <b className="font-semibold text-violet-700">{n0(T.kirim)}</b> = Stok akhir{" "}
          <b className="font-semibold text-slate-900">{n0(T.akhir)}</b> pcs · Running time {n0(T.jam)} jam{jamPlan ? ` (${pct(T.jam / jamPlan)} dari plan ${n0(jamPlan)} jam)` : ""}
        </p>

        <StokTracker items={items} lots={lots} harian={<StokHarianTable rows={rows} asOf={asOf} />} />

        <div className="mt-5 grid grid-cols-1 gap-5 2xl:grid-cols-2">
          {canInput && <StokAwalForm bulan={bulan} rows={rows} />}
          <details className="group rounded-2xl bg-white shadow-sm ring-1 ring-slate-200/70">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4">
              <span>
                <span className="block text-base font-semibold text-slate-900">Riwayat kirim ke Barrel</span>
                <span className="text-sm text-slate-500">
                  {kirimBulan.length} pengiriman di {namaBulan(bulan)} · {kirimHari.size} hari kirim · {n0(T.kirim)} pcs
                </span>
              </span>
              <span className="text-slate-400 transition-transform group-open:rotate-180">▾</span>
            </summary>
            {kirimTerbaru.length ? (
              <div className="max-h-[420px] overflow-y-auto border-t border-slate-100">
                <table className="w-full text-sm tabular-nums">
                  <thead className="sticky top-0 bg-white">
                    <tr className="border-b border-slate-100 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      <th className="py-2.5 pl-5 pr-2">Tanggal</th>
                      <th className="px-2">MC</th>
                      <th className="px-2">Type</th>
                      <th className="px-2 text-right">Qty</th>
                      <th className="py-2.5 pl-2 pr-5">Diinput</th>
                    </tr>
                  </thead>
                  <tbody>
                    {kirimTerbaru.map((k) => (
                      <tr key={`${k.tanggal}|${k.mesin_id}`} className="border-b border-slate-100 last:border-0">
                        <td className="py-2 pl-5 pr-2 text-slate-600">
                          {Number(k.tanggal.slice(8))}/{Number(k.tanggal.slice(5, 7))}
                        </td>
                        <td className="px-2 font-semibold text-slate-900">{kode.get(k.mesin_id)}</td>
                        <td className="px-2 text-slate-600">{k.type ?? "-"}</td>
                        <td className="px-2 text-right font-semibold text-violet-700">{n0(Number(k.qty))}</td>
                        <td className="py-2 pl-2 pr-5 text-xs text-slate-400">{k.diinput_oleh}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="border-t border-slate-100 px-5 py-8 text-center text-sm text-slate-500">Belum ada kiriman ke Barrel bulan ini.</p>
            )}
          </details>
        </div>
      </div>
    </AppShell>
  );
}

function Kartu({ t, v, unit, s, c, badge }: { t: string; v: string; unit: string; s: string; c: string; badge?: { l: string; c: string } }) {
  return (
    <article className="flex flex-col justify-between gap-2 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200/70">
      <header className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">{t}</span>
        {badge && <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ${badge.c}`}>{badge.l}</span>}
      </header>
      <div className="flex items-baseline gap-1.5">
        <span className={`text-3xl font-semibold tabular-nums ${c}`}>{v}</span>
        <span className="text-sm text-slate-500">{unit}</span>
      </div>
      <span className="line-clamp-1 text-sm text-slate-500">{s}</span>
    </article>
  );
}
