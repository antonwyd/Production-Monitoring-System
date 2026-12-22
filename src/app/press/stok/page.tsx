import AppShell from "@/components/AppShell";
import { StokAwalForm, StokHarianTable } from "@/components/press/StokPress";
import { geserBulan, n0, namaBulan, Panel, pct, Pill, PressHeader, Stepper } from "@/components/press/ui";
import { requirePageRole } from "@/lib/auth";
import { addDays, todayJakarta } from "@/lib/dates";
import { supaReady } from "@/lib/db/supa";
import { daftarMesin, stokPress } from "@/lib/press/data";
import { daysOfMonth } from "@/lib/press/logic";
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

  const kpi = [
    { t: "Stok awal", v: n0(T.awal), s: kosong ? `${kosong} MC belum diisi` : `1 ${namaBulan(bulan)}`, tone: "text-slate-900", bar: "bg-slate-400" },
    { t: "Result Press", v: n0(T.result), s: T.planSd ? `${pct(T.result / T.planSd)} dari plan s/d ${Number(inputSd.slice(8))}/${Number(inputSd.slice(5, 7))} (${n0(T.planSd)})` : "plan belum ada", tone: T.planSd && T.result < T.planSd ? "text-rose-600" : "text-emerald-700", bar: "bg-emerald-500" },
    { t: "Kirim ke Barrel", v: n0(T.kirim), s: `${kirimHari.size} hari kirim · ${kirimBulan.length} lot`, tone: "text-violet-700", bar: "bg-violet-500" },
    { t: "Stok akhir (sekarang)", v: n0(T.akhir), s: minus.length ? `Minus: ${minus.map((r) => r.mesin.kode).join(", ")}` : `awal + result − kirim`, tone: minus.length ? "text-rose-600" : "text-slate-900", bar: "bg-brand-600" },
    { t: "Running time", v: `${n0(T.jam)} jam`, s: jamPlan ? `${pct(T.jam / jamPlan)} dari plan ${n0(jamPlan)} jam` : "-", tone: "text-slate-900", bar: "bg-sky-500" },
  ];

  return (
    <AppShell session={session} active="press-stok">
      <div className="w-full px-4 pb-6 pt-6 lg:px-6">
        <PressHeader
          active="stok"
          canInput={canInput}
          title="Stok Press"
          sub="Stok akhir = stok awal + hasil produksi − kirim ke Barrel. Per MC dan per type, sama seperti Excel Control Daily Production."
          actions={
            <>
              <Stepper label={namaBulan(bulan)} prev={`/press/stok?bulan=${geserBulan(bulan, -1)}`} next={`/press/stok?bulan=${geserBulan(bulan, 1)}`} />
              {canInput && (
                <a href="/press/kirim" className="btn-primary h-10 px-4 text-sm">
                  Kirim ke Barrel
                </a>
              )}
            </>
          }
        >
          <Pill tone={revisi == null ? "amber" : "slate"}>{revisi == null ? "Plan belum diisi PPIC" : `Plan ${revisi === 0 ? "Original" : `revisi ${revisi}`}`}</Pill>
          <span className="text-xs text-slate-500">Stok s/d {Number(asOf.slice(8))} {namaBulan(bulan)} · input hasil terakhir {Number(inputSd.slice(8))}/{Number(inputSd.slice(5, 7))} · diperbarui {new Date().toLocaleTimeString("id-ID", { timeZone: "Asia/Jakarta", hour: "2-digit", minute: "2-digit" })} WIB</span>
        </PressHeader>

        <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
          {kpi.map((k) => (
            <div key={k.t} className="card p-4">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
                <span className={`h-2 w-2 rounded-full ${k.bar}`} />
                {k.t}
              </div>
              <div className={`mt-1 text-2xl font-semibold tabular-nums ${k.tone}`}>{k.v}</div>
              <div className="mt-0.5 text-xs text-slate-500">{k.s}</div>
            </div>
          ))}
        </div>

        {canInput && (
          <div className="mb-5">
            <StokAwalForm bulan={bulan} rows={rows} />
          </div>
        )}

        <div className="mb-5 grid grid-cols-1 gap-5 2xl:grid-cols-[1.1fr_1fr]">
          <Panel title="Stok per type" sub="Gabungan MC dengan type yang sama. Stok akhir = stok yang siap dikirim ke Barrel." pad={false}>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-sm tabular-nums">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/60 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="py-2.5 pl-5 pr-2 text-left">Type</th>
                    <th className="px-2">Stok awal</th>
                    <th className="px-2">Plan</th>
                    <th className="px-2">Result</th>
                    <th className="px-2">Balance</th>
                    <th className="px-2 text-violet-700">Kirim Barrel</th>
                    <th className="py-2.5 pl-2 pr-5 text-slate-800">Stok akhir</th>
                  </tr>
                </thead>
                <tbody>
                  {types.map((t) => (
                    <tr key={t.type} className="border-b border-slate-100 text-right last:border-0">
                      <td className="py-2.5 pl-5 pr-2 text-left">
                        <div className="font-semibold text-slate-900">{t.type}</div>
                        <div className="text-xs text-slate-400">{t.mc.join(", ")}</div>
                      </td>
                      <td className="px-2 text-slate-600">{n0(t.awal)}</td>
                      <td className="px-2 text-slate-600">{n0(t.plan)}</td>
                      <td className="px-2 font-semibold text-slate-900">{n0(t.result)}</td>
                      <td className={`px-2 ${t.balance < 0 ? "text-rose-600" : "text-emerald-700"}`}>
                        {t.balance > 0 ? "+" : ""}
                        {n0(t.balance)}
                      </td>
                      <td className="px-2 font-semibold text-violet-700">{t.kirim ? n0(t.kirim) : "-"}</td>
                      <td className={`py-2.5 pl-2 pr-5 text-base font-bold ${t.akhir < 0 ? "text-rose-600" : "text-slate-900"}`}>{n0(t.akhir)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>

          <Panel title="Kirim ke Barrel" sub={`${kirimBulan.length} pengiriman di ${namaBulan(bulan)}, terbaru di atas.`} pad={false}>
            {kirimTerbaru.length ? (
              <div className="max-h-[420px] overflow-y-auto">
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
              <p className="px-5 py-8 text-center text-sm text-slate-500">Belum ada kiriman ke Barrel bulan ini.</p>
            )}
          </Panel>
        </div>

        <Panel title="Control daily production per MC" sub="Format sama dengan sheet INPUT DAILY: Result, Out to Barrel, Running time per tanggal." pad={false}>
          <StokHarianTable rows={rows} asOf={asOf} />
        </Panel>
      </div>
    </AppShell>
  );
}
