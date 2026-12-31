import AppShell from "@/components/AppShell";
import { indukHarian } from "@/lib/kapasitas";
import { kerjaBulan } from "@/lib/kalenderKerja";
import { MoldingHeader } from "@/components/molding/ui";
import { Bar, GrafikHarian, GrafikKumulatif, ICO, Kpi, KpiAngka, Leg, toneAch, type Harian } from "@/components/press/PressDash";
import PerformaMesin from "@/components/press/PerformaMesin";
import { geserBulan, n0, nK, namaBulan, Panel, pct, Stepper } from "@/components/press/ui";
import { requirePageRole } from "@/lib/auth";
import { todayJakarta } from "@/lib/dates";
import { supaReady } from "@/lib/db/supa";
import { dashboard, stokMolding } from "@/lib/molding/data";
import { daysOfMonth } from "@/lib/press/logic";
import { daftarMasalah } from "@/lib/press/pdca";

export const metadata = { title: "Molding: Dashboard · PPCIMS" };
export const dynamic = "force-dynamic";

const nTgl = (d: string) => `${Number(d.slice(8))} ${namaBulan(d.slice(0, 7)).split(" ")[0]}`;
const jamSekarang = () => new Date().toLocaleTimeString("id-ID", { timeZone: "Asia/Jakarta", hour: "2-digit", minute: "2-digit" });

export default async function MoldingPage({ searchParams }: { searchParams: Promise<{ bulan?: string; sd?: string }> }) {
  const session = await requirePageRole(["leader", "manager", "admin", "ppic"]);
  const canInput = session.role === "leader" || session.role === "admin";
  if (!supaReady())
    return (
      <AppShell session={session} active="molding">
        <div className="p-6">Database produksi belum disambungkan.</div>
      </AppShell>
    );
  const q = await searchParams;
  const today = todayJakarta();
  const bulan = q.bulan && /^\d{4}-\d{2}$/.test(q.bulan) ? q.bulan : today.slice(0, 7);
  const days = daysOfMonth(bulan);
  const sdPilih = q.sd && /^\d{4}-\d{2}-\d{2}$/.test(q.sd) && q.sd.startsWith(bulan) ? q.sd : null;
  const batas = today < days[0] ? days[0] : today > days.at(-1)! ? days.at(-1)! : today;
  let sd = sdPilih ?? batas;
  let [d, masalah, stok] = await Promise.all([dashboard(bulan, sd), daftarMasalah("molding"), stokMolding(bulan)]);
  if (!sdPilih) {
    // Default s/d tanggal input terakhir, supaya plan s/d tidak menghitung hari yang belum dilaporkan.
    const terakhir = d.hasil.map((h) => h.tanggal).filter((t) => t <= sd).sort().at(-1);
    if (terakhir && terakhir < sd) {
      sd = terakhir;
      d = await dashboard(bulan, sd);
    }
  }
  const { rows, types, induk } = d;
  const bulanDepan = geserBulan(bulan, 1);
  // Target harian = kapasitas 100% (type aktif x MC); target bulanan = Monthly Production Plan PPIC.
  const planSd = rows.reduce((a, r) => a + r.planSd, 0);
  const actSd = rows.reduce((a, r) => a + r.actualSd, 0);
  const kapBulan = rows.reduce((a, r) => a + r.planBulan, 0);
  const ach = planSd ? actSd / planSd : null;
  const iH = indukHarian(induk, days, await kerjaBulan(bulan));
  const indukSd = days.reduce((a, t, i) => a + (t <= sd ? iH[i] : 0), 0);
  const achInduk = induk ? actSd / induk : null;
  const jam = rows.reduce((a, r) => a + r.jamNormal + r.jamOt, 0);
  const jamPlan = rows.reduce((a, r) => a + r.hari.filter((h) => h.plan > 0 && h.tanggal <= sd).length * Number(r.mesin.jam_plan_hari ?? 8), 0);
  const S = stok.rows.reduce((a, r) => ({ awal: a.awal + r.awal, kirim: a.kirim + r.kirim, akhir: a.akhir + r.akhir }), { awal: 0, kirim: 0, akhir: 0 });
  const matiSekarang = rows.filter((r) => r.terakhir?.mc === "mati");
  const kurangMc = rows.filter((r) => r.planSd > 0 && r.actualSd < r.planSd);
  const tanpaPenyebab = rows.reduce((a, r) => a + r.tanpaPenyebab, 0);
  const nOpen = masalah.filter((m) => m.status === "open").length;
  const stokType = new Map(stok.rows.map((r) => [r.type, r]));

  const harian: Harian[] = days.map((t, i) => ({
    d: t,
    plan: rows.reduce((a, r) => a + r.hari[i].plan, 0),
    act: t <= sd && rows.some((r) => r.hari[i].actual != null) ? rows.reduce((a, r) => a + (r.hari[i].actual ?? 0), 0) : null,
  }));
  const harianInduk: Harian[] = harian.map((h, i) => ({ ...h, plan: iH[i] }));
  const hariIsi = harian.filter((x) => x.act != null);
  const hariCapai = hariIsi.filter((x) => x.act! >= x.plan).length;

  return (
    <AppShell session={session} active="molding">
      <div className="w-full px-4 pb-16 pt-6 lg:px-8">
        <MoldingHeader
          active="dash"
          canInput={canInput}
          title={`Produksi ${namaBulan(bulan)}`}
          sub={
            <>
              Data s/d {nTgl(sd)}
              {!sdPilih && sd < batas ? " (input terakhir)" : ""} · diperbarui {jamSekarang()} WIB · Monthly Production Plan {induk ? `${nK(induk)} pcs` : <b className="text-amber-700">belum diisi PPIC</b>}
            </>
          }
          actions={
            <>
              <Stepper label={namaBulan(bulan)} prev={`/molding?bulan=${geserBulan(bulan, -1)}`} next={bulanDepan <= today.slice(0, 7) ? `/molding?bulan=${bulanDepan}` : null} />
              {canInput && (
                <a href="/molding/input" className="btn-primary h-10 px-4 text-sm">
                  + Input hasil
                </a>
              )}
            </>
          }
        />

        {!induk && d.hasil.length === 0 ? (
          <Panel>
            <div className="py-12 text-center">
              <div className="text-lg font-semibold text-slate-800">Belum ada plan dan hasil untuk {namaBulan(bulan)}</div>
              <p className="mt-1 text-sm text-slate-500">PPIC mengisi Monthly Production Plan, leader mengisi type tiap MC dan hasil harian. Setelah itu dashboard ini terisi otomatis.</p>
              {canInput && (
                <a href="/molding/master" className="mt-4 inline-block text-sm font-medium text-brand-600 hover:underline">
                  Isi type per MC →
                </a>
              )}
            </div>
          </Panel>
        ) : (
          <div className="grid min-w-0 gap-6 [&>*]:min-w-0">
            <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <Kpi icon={ICO.box} title="Result vs Monthly Production Plan" help="Total pcs semua MC Molding s/d tanggal data dibanding Monthly Production Plan PPIC bulan ini. Target harian per MC = kapasitas 100% type yang jalan." badge={{ t: `${pct(achInduk)} bulan`, tone: toneAch(induk ? actSd / Math.max(indukSd, 1) : null) }}>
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
              <Kpi icon={ICO.stock} title="Stok Molding" tone="violet" help="Stok akhir semua type = stok awal bulan + hasil − kirim ke QA." badge={{ t: `${stok.rows.length} type`, tone: "muted" }}>
                <KpiAngka value={S.akhir} unit="pcs" cls={S.akhir < 0 ? "text-rose-600" : "text-slate-900"} />
                <div className="grid grid-cols-2 gap-2 text-[13px]">
                  <div className="rounded-lg bg-slate-50 px-2.5 py-1.5">
                    <div className="text-[11px] text-slate-400">Stok awal</div>
                    <div className="font-semibold tabular-nums text-slate-700">{n0(S.awal)}</div>
                  </div>
                  <div className="rounded-lg bg-violet-50 px-2.5 py-1.5">
                    <div className="text-[11px] text-violet-500">Kirim ke QA</div>
                    <div className="font-semibold tabular-nums text-violet-800">{n0(S.kirim)}</div>
                  </div>
                </div>
              </Kpi>
              <Kpi icon={ICO.clock} title="Running time" tone="blue" help="Jam jalan semua MC (normal + OT) dibanding hari yang ada target × jam kerja MC per hari (sama dengan dasar kapasitas, 24 jam kalau tidak diisi)." badge={{ t: pct(jamPlan ? jam / jamPlan : null), tone: toneAch(jamPlan ? jam / jamPlan : null) }}>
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
              <Kpi icon={ICO.alert} title="Perhatian" tone="rose" help="MC mati di input terakhir, MC di bawah kapasitas, dan masalah PDCA yang masih Open." badge={{ t: `${matiSekarang.length} MC mati`, tone: matiSekarang.length ? "bad" : "ok" }}>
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
                    <a href="/molding/pdca" className="hover:underline">
                      PDCA open →
                    </a>
                    <b className={nOpen ? "text-rose-600" : "text-slate-400"}>{nOpen} kasus</b>
                  </li>
                </ul>
              </Kpi>
            </section>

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
                <GrafikKumulatif data={harianInduk} uid="kum-molding" />
              </Panel>
            </section>

            <Panel title="Rekap per type" sub="Hasil dicatat per type, jadi hari ganti type tetap masuk ke type yang benar. Stok = stok akhir type itu.">
              <div className="-mx-5 overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <tr className="border-b border-slate-100">
                      <th className="px-5 py-2.5">Type</th>
                      <th className="px-3 py-2.5">MC</th>
                      <th className="px-3 py-2.5 text-right">Kapasitas s/d</th>
                      <th className="px-3 py-2.5 text-right">Result</th>
                      <th className="px-3 py-2.5 text-right">Pencapaian</th>
                      <th className="px-3 py-2.5 text-right">Kirim QA</th>
                      <th className="px-5 py-2.5 text-right">Stok</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {types.map((t) => {
                      const a = t.planSd ? t.actual / t.planSd : null;
                      const st = stokType.get(t.type);
                      return (
                        <tr key={t.type}>
                          <td className="px-5 py-2.5 font-mono font-semibold text-slate-900">{t.type}</td>
                          <td className="px-3 py-2.5 text-slate-600">{t.mc.join(", ") || "-"}</td>
                          <td className="px-3 py-2.5 text-right tabular-nums text-slate-500">{n0(t.planSd)}</td>
                          <td className="px-3 py-2.5 text-right font-semibold tabular-nums">{n0(t.actual)}</td>
                          <td className={`px-3 py-2.5 text-right font-semibold tabular-nums ${a == null ? "text-slate-400" : a >= 1 ? "text-emerald-700" : a >= 0.9 ? "text-amber-700" : "text-rose-700"}`}>{pct(a)}</td>
                          <td className="px-3 py-2.5 text-right tabular-nums text-violet-700">{st?.kirim ? n0(st.kirim) : "–"}</td>
                          <td className="px-5 py-2.5 text-right font-semibold tabular-nums">{st ? n0(st.akhir) : "–"}</td>
                        </tr>
                      );
                    })}
                    {types.length === 0 && (
                      <tr>
                        <td colSpan={7} className="px-5 py-6 text-center text-slate-500">
                          Belum ada data.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </Panel>

            <PerformaMesin rows={rows} stok={[]} days={days} sd={sd} />
          </div>
        )}
      </div>
    </AppShell>
  );
}
