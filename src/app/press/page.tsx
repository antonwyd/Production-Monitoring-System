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
import { indukHarian } from "@/lib/kapasitas";
import { kerjaBulan } from "@/lib/kalenderKerja";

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
  let [{ rows, induk }, masalah, stok] = await Promise.all([dashboard(bulan, sd), daftarMasalah(), stokPress(bulan, sd)]);
  if (!sdPilih) {
    const terakhir = days.filter((d) => d <= sd && rows.some((r) => r.hari[days.indexOf(d)]?.actual != null)).at(-1);
    if (terakhir && terakhir < sd) {
      sd = terakhir;
      [{ rows, induk }, stok] = await Promise.all([dashboard(bulan, sd), stokPress(bulan, sd)]);
    }
  }
  const adaTarget = rows.some((r) => r.planBulan > 0);
  const bulanDepan = geserBulan(bulan, 1);

  // ---- Angka utama ----
  const planSd = rows.reduce((a, r) => a + r.planSd, 0);
  const actSd = rows.reduce((a, r) => a + r.actualSd, 0);
  const kapBulan = rows.reduce((a, r) => a + r.planBulan, 0);
  const iH = indukHarian(induk, days, await kerjaBulan(bulan));
  const indukSd = days.reduce((a, d, i) => a + (d <= sd ? iH[i] : 0), 0);
  const ach = planSd ? actSd / planSd : null;
  const achInduk = induk ? actSd / induk : null;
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
  // Kumulatif bulanan dibanding Monthly Production Plan PPIC (dibagi rata ke hari kerja).
  const harianInduk: Harian[] = harian.map((h, i) => ({ ...h, plan: iH[i] }));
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
          sub={<>Data s/d {nTgl(sd)}{!sdPilih && sd < batas ? " (input terakhir)" : ""} · diperbarui {jamSekarang()} WIB · Monthly Production Plan {induk ? `${nK(induk)} pcs` : <b className="text-amber-700">belum diisi PPIC</b>}</>}
          actions={
            <>
              <Stepper label={namaBulan(bulan)} prev={`/press?bulan=${geserBulan(bulan, -1)}`} next={bulanDepan <= today.slice(0, 7) ? `/press?bulan=${bulanDepan}` : null} />
              <DownloadMenu secondary links={[{ label: "Production Report (PDF / Excel / CSV)", hint: "Pratinjau laporan lengkap, cetak, unduh", href: `/press/laporan?bulan=${bulan}&sd=${sd}` }, { label: "Presentasi (PowerPoint)", hint: "Lihat pratinjau slide dulu, lalu unduh", href: `/press/presentasi?bulan=${bulan}&sd=${sd}` }, { label: "Laporan Excel", hint: `Ringkasan, harian + grafik, qty per MC, stok & kirim, hasil input, PDCA · s/d ${nTgl(sd)}`, href: `/api/press/laporan.xlsx?bulan=${bulan}&sd=${sd}` }]} />
              {canInput && (
                <a href="/press/input" className="btn-primary h-10 px-4 text-sm">
                  + Input hasil
                </a>
              )}
            </>
          }
        />

        {!adaTarget ? (
          <Panel>
            <div className="py-12 text-center">
              <div className="text-lg font-semibold text-slate-800">Kapasitas MC belum diisi</div>
              <p className="mt-1 text-sm text-slate-500">Target harian diambil dari kapasitas tiap MC. Upload master kapasitas Press di modul PPIC.</p>
            </div>
          </Panel>
        ) : (
          <div className="grid min-w-0 gap-6 [&>*]:min-w-0">
            {/* ---- KPI ---- */}
            <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <Kpi icon={ICO.box} title="Result vs Monthly Production Plan" help="Total pcs semua MC s/d tanggal data dibanding Monthly Production Plan PPIC bulan ini. Target harian per MC = kapasitas 100%." badge={{ t: pct(achInduk), tone: toneAch(induk ? actSd / Math.max(indukSd, 1) : null) }}>
                <KpiAngka value={actSd} unit="pcs" />
                <Bar v={achInduk} />
                <div className="mt-auto flex justify-between border-t border-slate-100 pt-2.5 text-[13px] text-slate-500">
                  <span title="Monthly Production Plan dibagi rata ke hari kerja s/d tanggal data">
                    Plan s/d <b className="font-semibold tabular-nums text-slate-700">{induk ? n0(indukSd) : "–"}</b>
                  </span>
                  <span>
                    Monthly Production Plan <b className="font-semibold tabular-nums text-slate-700">{induk ? nK(induk) : "belum ada"}</b>
                  </span>
                </div>
                <div className="flex justify-between text-[12px] text-slate-400">
                  <span>
                    vs kapasitas s/d <b className="tabular-nums text-slate-600">{pct(ach)}</b>
                  </span>
                  <span>
                    Kapasitas bulan <b className="tabular-nums text-slate-600">{nK(kapBulan)}</b>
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
              <Kpi icon={ICO.clock} title="Running time" tone="blue" help="Jam jalan semua MC (normal + OT) dibanding jam kerja per hari di master kapasitas × hari kerja." badge={{ t: pct(jamPlan ? jam / jamPlan : null), tone: toneAch(jamPlan ? jam / jamPlan : null) }}>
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
                    <span>MC di bawah kapasitas</span>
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
                sub={`${hariCapai} dari ${hariIsi.length} hari capai kapasitas`}
                right={
                  <div className="flex flex-wrap gap-3 text-xs text-slate-500">
                    <Leg c="#10b981" t="Capai kapasitas" />
                    <Leg c="#f43f5e" t="Di bawah kapasitas" />
                    <Leg c="#0f172a" t="Kapasitas" line />
                  </div>
                }
              >
                <GrafikHarian data={harian} />
              </Panel>
              <Panel
                title="Kumulatif bulan ini"
                sub={induk ? `Result ${n0(actSd)} vs Monthly Production Plan ${n0(indukSd)} s/d ${nTgl(sd)}` : "Monthly Production Plan belum diisi PPIC"}
                right={
                  <div className="flex flex-wrap gap-3 text-xs text-slate-500">
                    <Leg c={actSd >= indukSd ? "#10b981" : "#e11d48"} t="Result" line />
                    <Leg c="#334155" t="Monthly Production Plan" line dash />
                  </div>
                }
              >
                <GrafikKumulatif data={harianInduk} />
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
