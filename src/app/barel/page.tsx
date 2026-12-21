import AppShell from "@/components/AppShell";
import { BarelHeader } from "@/components/barel/ui";
import GrafikBarel from "@/components/barel/GrafikBarel";
import { geserBulan, n0, namaBulan, pct, Stepper } from "@/components/press/ui";
import { requirePageRole } from "@/lib/auth";
import { addDays, todayJakarta } from "@/lib/dates";
import { supaReady } from "@/lib/db/supa";
import { dashboard } from "@/lib/barel/data";
import { daysOfMonth, dow, LINE_LABEL, LINES, type HariLine, type Line, type RingkasLine } from "@/lib/barel/logic";

export const metadata = { title: "Barrel: Dashboard" };
export const dynamic = "force-dynamic";

const HARI = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
const tgl = (d: string) => `${Number(d.slice(8))}/${Number(d.slice(5, 7))}`;
const achText = (v: number | null) => (v == null ? "text-slate-400" : v >= 1 ? "text-emerald-600" : "text-rose-600");

/** Status satu hari: Target / Tidak / Belum input. */
function Status({ h }: { h: HariLine }) {
  if (h.status === "target") return <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">✓ Target</span>;
  if (h.status === "tidak") return <span className="inline-flex items-center gap-1 rounded-md bg-rose-50 px-2 py-0.5 text-xs font-semibold text-rose-700">✕ Tidak</span>;
  if (h.status === "belum") return <span className="inline-flex rounded-md bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-700">Belum input</span>;
  return <span className="text-xs text-slate-300">–</span>;
}

/** Kartu ringkas per line: plan per hari, plan vs actual s/d, jumlah hari target. */
function LineCard({ L, r, hari, sd }: { L: Line; r: RingkasLine; hari: HariLine[]; sd: string }) {
  const kerja = hari.find((h) => h.kerja);
  const ach = r.execSd > 0 ? r.act / r.execSd : null;
  const achMc = r.mcExecSd > 0 ? r.mcReg / r.mcExecSd : null;
  return (
    <section className="card p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="text-base font-bold text-slate-900">{LINE_LABEL[L]}</div>
        <div className="text-right text-xs text-slate-500">
          Plan / hari <b className="text-sm tabular-nums text-slate-900">{n0(kerja?.planMc ?? 0)} M/c</b> · <span className="tabular-nums">{n0(kerja?.planPcs ?? 0)} pcs</span>
        </div>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <div className="rounded-xl bg-slate-50 px-4 py-3">
          <div className="text-xs font-medium text-slate-500">Achievement M/c (jam normal)</div>
          <div className={`mt-0.5 text-3xl font-bold tabular-nums tracking-tight ${achText(achMc)}`}>{pct(achMc)}</div>
          <div className="text-xs tabular-nums text-slate-500">
            {n0(r.mcReg)} / {n0(r.mcExecSd)} M/c{r.mcOt > 0 && <span className="text-amber-700"> · OT +{n0(r.mcOt)}</span>}
          </div>
        </div>
        <div className="rounded-xl bg-slate-50 px-4 py-3">
          <div className="text-xs font-medium text-slate-500">Achievement pcs (normal + OT)</div>
          <div className={`mt-0.5 text-3xl font-bold tabular-nums tracking-tight ${achText(ach)}`}>{pct(ach)}</div>
          <div className="text-xs tabular-nums text-slate-500">
            {n0(r.act)} / {n0(r.execSd)} pcs
          </div>
        </div>
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 text-sm sm:grid-cols-4">
        <div>
          <dt className="text-xs text-slate-500">Plan s/d</dt>
          <dd className="font-semibold tabular-nums text-slate-900">{n0(r.execSd)}</dd>
        </div>
        <div>
          <dt className="text-xs text-slate-500">Actual s/d</dt>
          <dd className="font-semibold tabular-nums text-slate-900">{n0(r.act)}</dd>
        </div>
        <div>
          <dt className="text-xs text-slate-500">Pcs jam normal</dt>
          <dd className="font-semibold tabular-nums text-slate-900">{n0(r.actReg)}</dd>
        </div>
        <div>
          <dt className="text-xs text-slate-500">Pcs overtime</dt>
          <dd className={`font-semibold tabular-nums ${r.actOt ? "text-amber-700" : "text-slate-400"}`}>{n0(r.actOt)}</dd>
        </div>
      </dl>
      <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-3 text-xs">
        <span className="rounded-md bg-emerald-50 px-2 py-1 font-semibold text-emerald-700">{r.hariTarget} hari target</span>
        <span className={`rounded-md px-2 py-1 font-semibold ${r.hariTidak ? "bg-rose-50 text-rose-700" : "bg-slate-50 text-slate-400"}`}>{r.hariTidak} hari tidak target</span>
        {r.hariBelum > 0 && <span className="rounded-md bg-amber-50 px-2 py-1 font-semibold text-amber-700">{r.hariBelum} hari belum input</span>}
        <span className="ml-auto self-center text-slate-400">s/d {tgl(sd)}</span>
      </div>
    </section>
  );
}

/** Tabel harian satu line: plan vs actual (normal & overtime), status. */
function TabelHarian({ L, hari, sd }: { L: Line; hari: HariLine[]; sd: string }) {
  const rows = hari.filter((h) => h.tanggal <= sd && (h.kerja || h.mcReg + h.mcOt > 0));
  return (
    <section className="card overflow-hidden">
      <div className="flex items-center justify-between px-5 pb-3 pt-4">
        <h2 className="text-base font-bold text-slate-900">{LINE_LABEL[L]} per hari</h2>
        <span className="text-xs text-slate-500">M/c = mesin</span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[560px] text-sm">
          <thead>
            <tr className="border-t border-slate-200 bg-slate-50 text-xs text-slate-500">
              <th className="px-3 pb-1 pt-2.5 text-left font-medium" rowSpan={2}>
                Tanggal
              </th>
              <th className="border-l border-slate-200 px-3 pb-1 pt-2.5 text-center font-medium" colSpan={2}>
                Plan
              </th>
              <th className="border-l border-slate-200 px-3 pb-1 pt-2.5 text-center font-medium" colSpan={3}>
                Actual
              </th>
              <th className="border-l border-slate-200 px-3 pb-1 pt-2.5 text-center font-medium" rowSpan={2}>
                Status
              </th>
            </tr>
            <tr className="border-b border-slate-200 bg-slate-50 text-[11px] text-slate-500">
              <th className="border-l border-slate-200 px-3 pb-2 text-right font-medium">M/c</th>
              <th className="px-3 pb-2 text-right font-medium">pcs</th>
              <th className="border-l border-slate-200 px-3 pb-2 text-right font-medium">M/c normal</th>
              <th className="px-3 pb-2 text-right font-medium">M/c OT</th>
              <th className="px-3 pb-2 text-right font-medium">pcs</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((h) => (
              <tr key={h.tanggal} className={h.status === "tidak" ? "bg-rose-50/40" : ""}>
                <td className="whitespace-nowrap px-3 py-2">
                  <span className="font-semibold tabular-nums text-slate-900">{tgl(h.tanggal)}</span> <span className="text-xs text-slate-400">{HARI[dow(h.tanggal)]}</span>
                  {!h.kerja && <span className="ml-1 text-[10px] font-semibold uppercase text-amber-700">libur</span>}
                </td>
                <td className="border-l border-slate-100 px-3 py-2 text-right tabular-nums text-slate-700">
                  {h.execMc ? n0(h.execMc) : "–"}
                  {h.diubah && (
                    <span className="ml-0.5 text-[10px] text-amber-600" title={`Plan diubah dari ${n0(h.planMc)} M/c`}>
                      *
                    </span>
                  )}
                </td>
                <td className="px-3 py-2 text-right tabular-nums text-slate-500">{h.execPcs ? n0(h.execPcs) : "–"}</td>
                <td className={`border-l border-slate-100 px-3 py-2 text-right font-semibold tabular-nums ${h.status === "tidak" ? "text-rose-700" : "text-slate-900"}`}>{h.mcReg ? n0(h.mcReg) : "–"}</td>
                <td className={`px-3 py-2 text-right tabular-nums ${h.mcOt ? "font-semibold text-amber-700" : "text-slate-300"}`}>{h.mcOt ? n0(h.mcOt) : "–"}</td>
                <td className="px-3 py-2 text-right tabular-nums text-slate-700">{h.act ? n0(h.act) : "–"}</td>
                <td className="border-l border-slate-100 px-3 py-2 text-center">
                  <Status h={h} />
                </td>
              </tr>
            ))}
            {!rows.length && (
              <tr>
                <td colSpan={7} className="px-3 py-8 text-center text-slate-400">
                  Belum ada hari kerja.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <p className="border-t border-slate-100 px-5 py-2.5 text-xs text-slate-500">Target bila M/c jam normal ≥ plan M/c. Pcs = normal + OT. * = plan hari itu diubah.</p>
    </section>
  );
}

export default async function BarelPage({ searchParams }: { searchParams: Promise<{ bulan?: string; sd?: string }> }) {
  const session = await requirePageRole(["leader", "manager", "admin", "ppic"]);
  const canInput = session.role === "leader" || session.role === "admin";
  const canPlan = canInput || session.role === "ppic";
  if (!supaReady())
    return (
      <AppShell session={session} active="barel">
        <div className="p-6">Database produksi belum disambungkan.</div>
      </AppShell>
    );
  const q = await searchParams;
  const today = todayJakarta();
  const bulan = q.bulan && /^\d{4}-\d{2}$/.test(q.bulan) ? q.bulan : addDays(today, -1).slice(0, 7);
  const days = daysOfMonth(bulan);
  const clamp = (d: string) => (d < days[0] ? days[0] : d > days.at(-1)! ? days.at(-1)! : d);
  // Data s/d: tanggal terakhir yang sudah diinput.
  const first = await dashboard(bulan, days.at(-1)!);
  const terakhir = [...first.lines.kakei.hari, ...first.lines.jiki.hari].filter((h) => h.mcReg + h.mcOt > 0).map((h) => h.tanggal).sort().at(-1);
  const sd = q.sd && /^\d{4}-\d{2}-\d{2}$/.test(q.sd) && q.sd.startsWith(bulan) ? q.sd : clamp(terakhir ?? addDays(today, -1));
  const d = sd === days.at(-1) ? first : await dashboard(bulan, sd);
  const K = d.lines.kakei.r;

  // Rekap per part: actual saja (normal + OT), tanpa plan.
  const rekap = d.rekap
    .map((r) => ({ ...r, total: r.act.kakei + r.act.jiki }))
    .filter((r) => r.total > 0)
    .sort((a, b) => b.total - a.total);
  const sumR = (f: (r: (typeof rekap)[number]) => number) => rekap.reduce((a, r) => a + f(r), 0);
  const dash = (v: number, cls = "") => (v ? <span className={cls}>{n0(v)}</span> : <span className="text-slate-300">–</span>);

  return (
    <AppShell session={session} active="barel">
      <div className="w-full px-4 pb-12 pt-6 lg:px-6">
        <BarelHeader active="dash" canInput={canInput} canPlan={canPlan} title="Dashboard Barrel" sub={`Data s/d ${tgl(sd)} · hari kerja ${K.hariKerjaSd} dari ${K.hariKerja}`}>
          <Stepper label={namaBulan(bulan)} prev={`/barel?bulan=${geserBulan(bulan, -1)}`} next={`/barel?bulan=${geserBulan(bulan, 1)}`} />
          {!d.adaSetting && (
            <span className="rounded-lg bg-amber-50 px-3 py-1.5 text-sm font-medium text-amber-800 ring-1 ring-amber-200">
              Plan bulan ini belum diisi
              {canPlan && (
                <a className="ml-1 underline" href={`/barel/plan?bulan=${bulan}`}>
                  isi plan
                </a>
              )}
            </span>
          )}
          {canInput && (
            <a href="/barel/input" className="btn-primary ml-auto px-4 py-2 text-sm">
              + Input hari ini
            </a>
          )}
        </BarelHeader>

        <div className="grid grid-cols-1 gap-5">
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {LINES.map((L) => (
              <LineCard key={L} L={L} r={d.lines[L].r} hari={d.lines[L].hari} sd={sd} />
            ))}
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {LINES.map((L) => (
              <GrafikBarel key={L} L={L} hari={d.lines[L].hari} sd={sd} />
            ))}
          </div>

          <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
            {LINES.map((L) => (
              <TabelHarian key={L} L={L} hari={d.lines[L].hari} sd={sd} />
            ))}
          </div>

          <section className="card overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 px-5 pb-3 pt-4">
              <h2 className="text-base font-bold text-slate-900">Rekap per part</h2>
              <span className="text-xs text-slate-500">Actual pcs s/d {tgl(sd)}</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-sm">
                <thead>
                  <tr className="border-t border-slate-200 bg-slate-50 text-xs text-slate-500">
                    <th className="px-4 pb-1 pt-2.5 text-left font-medium" rowSpan={2}>
                      Part
                    </th>
                    {LINES.map((L) => (
                      <th key={L} colSpan={2} className="border-l border-slate-200 px-3 pb-1 pt-2.5 text-center font-medium">
                        {LINE_LABEL[L]}
                      </th>
                    ))}
                    <th className="border-l border-slate-200 px-4 pb-1 pt-2.5 text-right font-medium" rowSpan={2}>
                      Total pcs
                    </th>
                  </tr>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] text-slate-500">
                    {LINES.map((L) => [
                      <th key={`${L}n`} className="border-l border-slate-200 px-3 pb-2 text-right font-medium">
                        Normal
                      </th>,
                      <th key={`${L}o`} className="px-3 pb-2 text-right font-medium">
                        OT
                      </th>,
                    ])}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rekap.map((r) => (
                    <tr key={r.t.id} className="hover:bg-slate-50">
                      <td className="whitespace-nowrap px-4 py-2 font-medium text-slate-900">
                        {r.t.type} <span className="text-xs font-normal text-slate-400">{r.t.d}</span>
                      </td>
                      {LINES.map((L) => [
                        <td key={`${L}n`} className="border-l border-slate-100 px-3 py-2 text-right tabular-nums text-slate-700">
                          {dash(r.reg[L])}
                        </td>,
                        <td key={`${L}o`} className="px-3 py-2 text-right tabular-nums">
                          {dash(r.ot[L], "text-amber-700")}
                        </td>,
                      ])}
                      <td className="border-l border-slate-100 px-4 py-2 text-right font-semibold tabular-nums text-slate-900">{n0(r.total)}</td>
                    </tr>
                  ))}
                  {!rekap.length && (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                        Belum ada hasil bulan ini.
                      </td>
                    </tr>
                  )}
                </tbody>
                {rekap.length > 0 && (
                  <tfoot>
                    <tr className="border-t-2 border-slate-200 bg-slate-50 font-semibold text-slate-900">
                      <td className="px-4 py-2.5">Total</td>
                      {LINES.map((L) => [
                        <td key={`${L}n`} className="border-l border-slate-200 px-3 py-2.5 text-right tabular-nums">
                          {dash(sumR((r) => r.reg[L]))}
                        </td>,
                        <td key={`${L}o`} className="px-3 py-2.5 text-right tabular-nums">
                          {dash(sumR((r) => r.ot[L]), "text-amber-700")}
                        </td>,
                      ])}
                      <td className="border-l border-slate-200 px-4 py-2.5 text-right tabular-nums">{n0(sumR((r) => r.total))}</td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </section>
        </div>
      </div>
    </AppShell>
  );
}
