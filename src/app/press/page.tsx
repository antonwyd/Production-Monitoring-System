import AppShell from "@/components/AppShell";
import DownloadMenu from "@/components/report/DownloadMenu";
import { Bar, GrafikHarian, GrafikKumulatif, ICO, Kpi, KpiAngka, Leg, toneAch, type Harian } from "@/components/press/PressDash";
import PerformaMesin from "@/components/press/PerformaMesin";
import { PressHeader, geserBulan, n0, nK, namaBulan, Panel, pct, Stepper } from "@/components/press/ui";
import { daftarMasalah } from "@/lib/press/pdca";
import { requirePageRole } from "@/lib/auth";
import { addDays, todayJakarta } from "@/lib/dates";
import { supaReady } from "@/lib/db/supa";
import { dashboard, stokPress } from "@/lib/press/data";
import { daysOfMonth } from "@/lib/press/logic";

export const metadata = { title: "Press: Dashboard · PPCIMS" };
export const dynamic = "force-dynamic";

const nTgl = (d: string) => `${Number(d.slice(8))} ${namaBulan(d.slice(0, 7)).split(" ")[0]}`;

const jamSekarang = () => new Date().toLocaleTimeString("id-ID", { timeZone: "Asia/Jakarta", hour: "2-digit", minute: "2-digit" });

export default async function PressPage({ searchParams }: { searchParams: Promise<{ bulan?: string; sd?: string }> }) {
  const session = await requirePageRole(["leader", "manager", "admin", "ppic"]);
  const canInput = session.role === "leader" || session.role === "admin";
  if (!supaReady())
    return (
      <AppShell session={session} active="press">
        <div className="p-6">Database produksi belum disambungkan.</div>
      </AppShell>
    );
  const q = await searchParams;
  const today = todayJakarta();
  const bulan = q.bulan && /^\d{4}-\d{2}$/.test(q.bulan) ? q.bulan : today.slice(0, 7);
  const days = daysOfMonth(bulan);
  // Default: s/d tanggal input terakhir (bukan hari ini yang belum diisi), supaya plan s/d tidak menghitung hari tanpa laporan.
  const sdPilih = q.sd && /^\d{4}-\d{2}-\d{2}$/.test(q.sd) && q.sd.startsWith(bulan) ? q.sd : null;
  const batas = today < days[0] ? days[0] : today > days.at(-1)! ? days.at(-1)! : today;
  let sd = sdPilih ?? batas;
  let [{ uploads, rows }, masalah, stok] = await Promise.all([dashboard(bulan, sd), daftarMasalah(), stokPress(bulan, sd)]);
  if (!sdPilih) {
    const terakhir = days.filter((d) => d <= sd && rows.some((r) => r.hari[days.indexOf(d)]?.actual != null)).at(-1);
    if (terakhir && terakhir < sd) {
      sd = terakhir;
      [{ uploads, rows }, stok] = await Promise.all([dashboard(bulan, sd), stokPress(bulan, sd)]);
    }
  }
  const exec = uploads.at(-1);
  const bulanDepan = geserBulan(bulan, 1);

  // ---- Angka utama ----
  const planSd = rows.reduce((a, r) => a + r.planSd, 0);
  const actSd = rows.reduce((a, r) => a + r.actualSd, 0);
  const planBulan = rows.reduce((a, r) => a + r.planBulan, 0);
  const awalBulan = rows.reduce((a, r) => a + r.originalBulan, 0);
  const ach = planSd ? actSd / planSd : null;
  const jam = rows.reduce((a, r) => a + r.jamNormal + r.jamOt, 0);
  const jamPlan = rows.reduce((a, r) => a + r.hari.filter((h) => h.plan > 0 && h.tanggal <= sd).length * Number(r.mesin.jam_plan_hari ?? 8), 0);
  const S = stok.rows.reduce((a, r) => ({ awal: a.awal + r.awal, kirim: a.kirim + r.kirim, akhir: a.akhir + r.akhir }), { awal: 0, kirim: 0, akhir: 0 });
  const nKirim = stok.kirimBulan.length;
  const matiSekarang = rows.filter((r) => r.terakhir?.mc === "mati");
  const kurangMc = rows.filter((r) => r.planSd > 0 && r.actualSd < r.planSd);
  const tanpaPenyebab = rows.reduce((a, r) => a + r.tanpaPenyebab, 0);
  const nOpen = masalah.filter((m) => m.status === "open").length;

  // ---- Harian semua MC ----
  const harian: Harian[] = days.map((d, i) => ({
    d,
    plan: rows.reduce((a, r) => a + r.hari[i].plan, 0),
    act: d <= sd && rows.some((r) => r.hari[i].actual != null) ? rows.reduce((a, r) => a + (r.hari[i].actual ?? 0), 0) : null,
  }));
  const hariIsi = harian.filter((x) => x.act != null);
  const hariCapai = hariIsi.filter((x) => x.act! >= x.plan).length;

  return (
    <AppShell session={session} active="press">
      <div className="w-full px-4 pb-16 pt-6 lg:px-8">
        {/* ---- Kepala ---- */}
        <PressHeader
          active="dash"
          canInput={canInput}
          title={`Produksi ${namaBulan(bulan)}`}
          sub={<>Data s/d {nTgl(sd)}{!sdPilih && sd < batas ? " (input terakhir)" : ""} · diperbarui {jamSekarang()} WIB · Plan {exec ? (exec.revisi === 0 ? "Awal" : `eksekusi rev ${exec.revisi}`) : <b className="text-amber-700">belum diisi PPIC</b>}</>}
          actions={
            <>
              <Stepper label={namaBulan(bulan)} prev={`/press?bulan=${geserBulan(bulan, -1)}`} next={bulanDepan <= today.slice(0, 7) ? `/press?bulan=${bulanDepan}` : null} />
              <DownloadMenu secondary links={[{ label: "Presentasi (PowerPoint)", hint: "Lihat pratinjau slide dulu, lalu unduh", href: `/press/presentasi?bulan=${bulan}&sd=${sd}` }, { label: "Laporan Excel", hint: `Ringkasan, harian + grafik, qty per MC, stok & kirim, hasil input, PDCA · s/d ${nTgl(sd)}`, href: `/api/press/laporan.xlsx?bulan=${bulan}&sd=${sd}` }]} />
              {canInput && (
                <a href="/press/input" className="btn-primary h-10 px-4 text-sm">
                  + Input hasil
                </a>
              )}
            </>
          }
        />

        {!exec ? (
          <Panel>
            <div className="py-12 text-center">
              <div className="text-lg font-semibold text-slate-800">Belum ada plan untuk {namaBulan(bulan)}</div>
              <p className="mt-1 text-sm text-slate-500">PPIC mengisi plan di modul PPIC. Setelah itu dashboard ini terisi otomatis.</p>
            </div>
          </Panel>
        ) : (
          <div className="grid min-w-0 gap-6 [&>*]:min-w-0">
            {/* ---- KPI ---- */}
            <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <Kpi icon={ICO.box} title="Result" help="Total pcs semua MC s/d tanggal data, dibanding Eksekusi Plan s/d tanggal yang sama. Plan Awal ditampilkan kalau berbeda." badge={{ t: pct(ach), tone: toneAch(ach) }}>
                <KpiAngka value={actSd} unit="pcs" />
                <Bar v={ach} />
                <div className="mt-auto flex justify-between border-t border-slate-100 pt-2.5 text-[13px] text-slate-500">
                  <span>
                    Plan s/d <b className="font-semibold tabular-nums text-slate-700">{n0(planSd)}</b>
                  </span>
                  <span title={`Eksekusi ${n0(planBulan)} pcs · Plan Awal ${n0(awalBulan)} pcs`}>
                    Bulan <b className="font-semibold tabular-nums text-slate-700">{nK(planBulan)}</b>
                    {awalBulan !== planBulan && <span className="ml-1 text-xs text-amber-700">(awal {nK(awalBulan)})</span>}
                  </span>
                </div>
              </Kpi>
              <Kpi icon={ICO.stock} title="Stok Press" tone="violet" help="Stok akhir = stok awal bulan + result − kirim ke Barrel (seperti Excel Control Daily Production)." badge={{ t: "Sekarang", tone: "muted" }}>
                <KpiAngka value={S.akhir} unit="pcs" cls={S.akhir < 0 ? "text-rose-600" : "text-slate-900"} />
                <div className="grid grid-cols-2 gap-2 text-[13px]">
                  <div className="rounded-lg bg-slate-50 px-2.5 py-1.5">
                    <div className="text-[11px] text-slate-400">Stok awal</div>
                    <div className="font-semibold tabular-nums text-slate-700">{n0(S.awal)}</div>
                  </div>
                  <div className="rounded-lg bg-violet-50 px-2.5 py-1.5">
                    <div className="text-[11px] text-violet-500">Kirim ke Barrel</div>
                    <div className="font-semibold tabular-nums text-violet-800">{n0(S.kirim)}</div>
                  </div>
                </div>
              </Kpi>
              <Kpi icon={ICO.clock} title="Running time" tone="blue" help="Jam jalan semua MC (normal + OT) dibanding plan: hari ada plan × running time standar MC." badge={{ t: pct(jamPlan ? jam / jamPlan : null), tone: toneAch(jamPlan ? jam / jamPlan : null) }}>
                <KpiAngka value={jam} unit="jam" />
                <Bar v={jamPlan ? jam / jamPlan : null} />
                <div className="mt-auto flex justify-between border-t border-slate-100 pt-2.5 text-[13px] text-slate-500">
                  <span>
                    Plan <b className="font-semibold tabular-nums text-slate-700">{n0(jamPlan)} jam</b>
                  </span>
                  <span>
                    <b className="font-semibold tabular-nums text-slate-700">{rows.length}</b> MC
                  </span>
                </div>
              </Kpi>
              <Kpi icon={ICO.alert} title="Perhatian" tone="rose" help="MC mati di input terakhir, MC yang result-nya di bawah plan, dan masalah PDCA yang masih Open." badge={{ t: `${matiSekarang.length} MC mati`, tone: matiSekarang.length ? "bad" : "ok" }}>
                <ul className="space-y-1 text-[13px] text-slate-600">
                  <li className="flex justify-between">
                    <span>MC di bawah plan</span>
                    <b className={kurangMc.length ? "text-rose-600" : "text-emerald-600"}>{kurangMc.length} MC</b>
                  </li>
                  <li className="flex justify-between">
                    <span>Penyebab belum diisi</span>
                    <b className={tanpaPenyebab ? "text-amber-600" : "text-slate-400"}>{tanpaPenyebab} hari</b>
                  </li>
                  <li className="flex justify-between">
                    <a href="/press/pdca" className="hover:underline">
                      PDCA open →
                    </a>
                    <b className={nOpen ? "text-rose-600" : "text-slate-400"}>{nOpen} kasus</b>
                  </li>
                </ul>
              </Kpi>
            </section>

            {/* ---- Grafik ---- */}
            <section className="grid grid-cols-1 gap-6 2xl:grid-cols-2 [&>*]:min-w-0">
              <Panel
                title="Result harian"
                sub={`${hariCapai} dari ${hariIsi.length} hari capai plan`}
                right={
                  <div className="flex flex-wrap gap-3 text-xs text-slate-500">
                    <Leg c="#10b981" t="Capai plan" />
                    <Leg c="#f43f5e" t="Di bawah plan" />
                    <Leg c="#0f172a" t="Plan" line />
                  </div>
                }
              >
                <GrafikHarian data={harian} />
              </Panel>
              <Panel
                title="Kumulatif bulan ini"
                sub={`Result ${n0(actSd)} vs plan ${n0(planSd)} s/d ${nTgl(sd)}`}
                right={
                  <div className="flex flex-wrap gap-3 text-xs text-slate-500">
                    <Leg c={actSd >= planSd ? "#10b981" : "#e11d48"} t="Result" line />
                    <Leg c="#334155" t="Plan" line dash />
                  </div>
                }
              >
                <GrafikKumulatif data={harian} />
              </Panel>
            </section>

            {/* ---- Performa mesin: per mesin / qty per hari ---- */}
            <PerformaMesin rows={rows} stok={stok.rows} days={days} sd={sd} />
          </div>
        )}
      </div>
    </AppShell>
  );
}
