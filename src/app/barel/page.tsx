import AppShell from "@/components/AppShell";
import { achBar, achCls, BarelHeader, HARI_CLS, HARI_LABEL, PdcaChip } from "@/components/barel/ui";
import { geserBulan, n0, n1, namaBulan, nShort, Panel, pct, Pill, Stepper } from "@/components/press/ui";
import { requirePageRole } from "@/lib/auth";
import { addDays, todayJakarta } from "@/lib/dates";
import { supaReady } from "@/lib/db/supa";
import { dashboard } from "@/lib/barel/data";
import { daysOfMonth, dow, LINE_LABEL, LINES, pdcaStatus, type HariLine, type Line, type RingkasLine } from "@/lib/barel/logic";

export const metadata = { title: "Barrel: Dashboard" };
export const dynamic = "force-dynamic";

const HARI1 = ["M", "S", "S", "R", "K", "J", "S"];
const tgl = (d: string) => `${Number(d.slice(8))}/${Number(d.slice(5, 7))}`;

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
  // Data s/d: tanggal terakhir yang sudah diinput (seperti "Data s/d" di Excel), bisa dipilih manual.
  const first = await dashboard(bulan, days.at(-1)!);
  const terakhir = [...first.lines.kakei.hari, ...first.lines.jiki.hari].filter((h) => h.mcReg + h.mcOt > 0).map((h) => h.tanggal).sort().at(-1);
  const sd = q.sd && /^\d{4}-\d{2}-\d{2}$/.test(q.sd) && q.sd.startsWith(bulan) ? q.sd : clamp(terakhir ?? addDays(today, -1));
  const d = sd === days.at(-1) ? first : await dashboard(bulan, sd);
  const K = d.lines.kakei.r,
    J = d.lines.jiki.r;
  const tot = (f: (r: RingkasLine) => number) => f(K) + f(J);
  const T = { act: tot((r) => r.act), planSd: tot((r) => r.planSd), execSd: tot((r) => r.execSd), planBulan: tot((r) => r.planBulan), actOt: tot((r) => r.actOt), jamPlan: tot((r) => r.timeRequired), jamAct: tot((r) => r.jamActual + r.jamOt), jamOt: tot((r) => r.jamOt) };

  // kumulatif total barrel
  let cp = 0,
    ca = 0;
  const cum = days.map((dd, i) => {
    const k = d.lines.kakei.hari[i],
      j = d.lines.jiki.hari[i];
    cp += k.execPcs + j.execPcs;
    if (dd <= sd) ca += k.act + j.act;
    return { d: dd, plan: cp, act: dd <= sd ? ca : null };
  });

  // hari tidak target + PDCA
  const hm = new Map(d.harian.map((h) => [`${h.tanggal}|${h.line}`, h]));
  const tidak = LINES.flatMap((L) => d.lines[L].hari.filter((h) => h.status === "tidak").map((h) => ({ L, h, x: hm.get(`${h.tanggal}|${L}`) }))).sort((a, b) => b.h.tanggal.localeCompare(a.h.tanggal));
  const pdcaCnt = { belum: 0, open: 0, close: 0 };
  for (const t of tidak) pdcaCnt[pdcaStatus(t.x)]++;
  const m4 = new Map<string, number>();
  for (const t of tidak) if (t.x?.kategori_4m) m4.set(t.x.kategori_4m, (m4.get(t.x.kategori_4m) ?? 0) + 1);
  const kendala = tidak.filter((t) => t.x?.masalah).slice(0, 5);

  // rekap type
  const rekap = d.rekap
    .map((r) => ({ ...r, planT: r.plan.kakei + r.plan.jiki, actT: r.act.kakei + r.act.jiki }))
    .filter((r) => r.planT > 0 || r.actT > 0);
  const actAll = rekap.reduce((a, r) => a + r.actT, 0);
  const progress = (r: { planT: number; actT: number }) => (r.planT > 0 ? r.actT / r.planT : null);
  const fracBulan = K.hariKerja ? (K.hariKerjaSd || 0) / K.hariKerja : 0;
  // Diurutkan dari kekurangan pcs terbesar terhadap jalur plan (plan bulanan x porsi hari kerja berjalan).
  const bawah = rekap
    .map((r) => ({ ...r, kurang: r.planT * fracBulan - r.actT }))
    .filter((r) => r.planT > 0 && r.kurang > 0)
    .sort((a, b) => b.kurang - a.kurang);
  const belumInput = LINES.flatMap((L) => d.lines[L].hari.filter((h) => h.status === "belum").map((h) => ({ L, t: h.tanggal })));
  const lastDay = LINES.map((L) => ({ L, h: [...d.lines[L].hari].reverse().find((h) => h.tanggal <= sd && h.mcReg + h.mcOt > 0) }));

  const bulanDepan = geserBulan(bulan, 1);

  return (
    <AppShell session={session} active="barel">
      <div className="mx-auto max-w-[1440px] px-4 pb-10 pt-6 lg:px-8">
        <BarelHeader active="dash" canInput={canInput} canPlan={canPlan} title="Production Report Barrel" sub={`Data s/d ${tgl(sd)} · hari kerja ${K.hariKerjaSd} dari ${K.hariKerja}`}>
          <Stepper label={namaBulan(bulan)} prev={`/barel?bulan=${geserBulan(bulan, -1)}`} next={`/barel?bulan=${bulanDepan}`} />
          {!d.adaSetting && (
            <Pill tone="amber">
              Plan bulan ini belum diisi{canPlan ? " · " : ""}
              {canPlan && (
                <a className="underline" href={`/barel/plan?bulan=${bulan}`}>
                  isi plan
                </a>
              )}
            </Pill>
          )}
          {(K.hariBelum > 0 || J.hariBelum > 0) && <Pill tone="amber">Belum input: Kakei {K.hariBelum} hari · Jiki {J.hariBelum} hari</Pill>}
          {canInput && (
            <a href="/barel/input" className="btn-primary px-3 py-1.5 text-sm">
              Input hari ini
            </a>
          )}
        </BarelHeader>

        <div className="grid grid-cols-1 gap-5">
          {/* Ringkas: hari terakhir + yang perlu ditindaklanjuti */}
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 rounded-2xl bg-slate-900 px-5 py-4 text-white lg:col-span-8">
              <div className="text-xs font-semibold uppercase tracking-wider text-white/60">Hari terakhir</div>
              {lastDay.map(({ L, h }) => (
                <div key={L} className="min-w-0">
                  <div className="text-xs text-white/60">
                    {LINE_LABEL[L]} {h ? `· ${tgl(h.tanggal)}` : ""}
                  </div>
                  {h ? (
                    <div className="text-sm">
                      <b className="text-lg tabular-nums">{n0(h.mcReg)}</b>
                      <span className="text-white/60">/{n0(h.execMc)} M/c</span>
                      {h.mcOt > 0 && <span className="text-amber-300"> +{n0(h.mcOt)} OT</span>}
                      <span className={`ml-2 rounded-full px-2 py-0.5 text-xs font-semibold ${h.status === "target" ? "bg-emerald-400/20 text-emerald-200" : "bg-rose-400/20 text-rose-200"}`}>{h.status === "target" ? "Target" : `Kurang ${n0(h.execMc - h.mcReg)} M/c`}</span>
                    </div>
                  ) : (
                    <div className="text-sm text-white/60">Belum ada input</div>
                  )}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-3 lg:col-span-4">
              <a href={canInput && belumInput.length ? `/barel/input?tanggal=${belumInput[0].t}` : "#"} className={`rounded-2xl px-4 py-3 ring-1 ${belumInput.length ? "bg-amber-50 ring-amber-200" : "bg-white ring-slate-200"}`}>
                <div className="text-xs text-slate-500">Belum input</div>
                <div className={`text-2xl font-semibold ${belumInput.length ? "text-amber-700" : "text-emerald-700"}`}>{belumInput.length ? `${belumInput.length} hari` : "Lengkap"}</div>
                {belumInput.length > 0 && <div className="truncate text-xs text-amber-800">{belumInput.slice(0, 3).map((b) => `${tgl(b.t)} ${b.L === "kakei" ? "K" : "J"}`).join(", ")}</div>}
              </a>
              <a href="/barel/pdca" className={`rounded-2xl px-4 py-3 ring-1 ${pdcaCnt.belum ? "bg-rose-50 ring-rose-200" : "bg-white ring-slate-200"}`}>
                <div className="text-xs text-slate-500">PDCA belum diisi</div>
                <div className={`text-2xl font-semibold ${pdcaCnt.belum ? "text-rose-700" : "text-emerald-700"}`}>{pdcaCnt.belum ? `${pdcaCnt.belum} hari` : "Beres"}</div>
                <div className="text-xs text-slate-500">dari {tidak.length} hari tidak target</div>
              </a>
            </div>
          </div>

          {/* A. performance */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
            <KpiCard title="Total Barrel" act={T.act} plan={T.execSd} planBulan={T.planBulan} jam={`${n1(T.jamPlan)} / ${n1(T.jamAct)} jam`} ot={T.jamOt} otPcs={T.actOt} big />
            {LINES.map((L) => {
              const r = d.lines[L].r;
              return <KpiCard key={L} title={LINE_LABEL[L]} act={r.act} plan={r.execSd} planBulan={r.planBulan} jam={`${n1(r.timeRequired)} / ${n1(r.jamActual + r.jamOt)} jam`} ot={r.jamOt} otPcs={r.actOt} />;
            })}
          </div>

          {/* B. trend */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <Panel className="lg:col-span-7" title="Achievement harian vs plan" sub="Per hari kerja. Garis = 100%. Hijau ≥ 100%, kuning 90–99%, merah < 90%.">
              <DailyBars lines={d.lines} days={days} sd={sd} />
            </Panel>
            <Panel className="lg:col-span-5" title="Kumulatif Total Barrel" sub="Garis putus-putus = plan (Exec), area = actual">
              <CumChart cum={cum} />
            </Panel>
          </div>

          {/* C. PDCA + type di bawah plan */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <Panel
              className="lg:col-span-5"
              title="Hari tidak capai target"
              sub="M/c reguler di bawah Exec Plan M/c. Wajib PDCA."
              right={
                <a href="/barel/pdca" className="text-sm font-medium text-brand-600 hover:underline">
                  Buka PDCA ›
                </a>
              }
            >
              <div className="grid grid-cols-4 gap-2">
                <Stat label="Hari tidak target" v={tidak.length} cls="text-rose-700" />
                <Stat label="Belum diisi" v={pdcaCnt.belum} cls="text-amber-700" />
                <Stat label="Open" v={pdcaCnt.open} cls="text-sky-700" />
                <Stat label="Close" v={pdcaCnt.close} cls="text-emerald-700" />
              </div>
              {m4.size > 0 && (
                <div className="mt-4 flex flex-wrap gap-2 text-xs">
                  {[...m4].sort((a, b) => b[1] - a[1]).map(([k, v]) => (
                    <span key={k} className="rounded-full bg-slate-100 px-2.5 py-1 text-slate-700">
                      {k} <b>{v}</b>
                    </span>
                  ))}
                </div>
              )}
              <div className="mb-2 mt-5 text-xs font-semibold uppercase tracking-wider text-slate-500">Kendala terakhir</div>
              {kendala.length ? (
                <ul className="grid gap-2 text-sm">
                  {kendala.map((t) => (
                    <li key={`${t.h.tanggal}${t.L}`} className="flex gap-3">
                      <span className="w-20 shrink-0 text-slate-500">
                        {tgl(t.h.tanggal)} · {t.L === "kakei" ? "Kakei" : "Jiki"}
                      </span>
                      <span className="min-w-0 flex-1 text-slate-800">
                        {t.x?.masalah}
                        {t.x?.kategori_4m && <span className="text-slate-400"> · {t.x.kategori_4m}</span>}
                      </span>
                      <PdcaChip s={pdcaStatus(t.x)} />
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-slate-500">{tidak.length ? "Masalah belum ditulis di PDCA." : "Semua hari capai target."}</p>
              )}
            </Panel>
            <Panel className="lg:col-span-7" title="Type paling tertinggal" sub={`Kekurangan terhadap jalur plan: plan bulanan × ${pct(fracBulan)} hari kerja berjalan. Garis = posisi seharusnya.`}>
              {bawah.length ? (
                <div className="grid gap-2.5">
                  {bawah.slice(0, 8).map((r) => {
                    const p = progress(r);
                    return (
                      <div key={r.t.id} className="grid grid-cols-[100px_1fr_auto] items-center gap-3 text-sm">
                        <span className="truncate font-medium text-slate-800">
                          {r.t.type} <span className="text-slate-400">{r.t.d}</span>
                        </span>
                        <div className="relative h-2 rounded-full bg-slate-100">
                          <div className={`absolute inset-y-0 left-0 rounded-full ${achBar(p != null && fracBulan ? p / fracBulan : p)}`} style={{ width: `${Math.min(1, p ?? 0) * 100}%` }} />
                          <div className="absolute inset-y-[-3px] w-px bg-slate-500" style={{ left: `${fracBulan * 100}%` }} title="Seharusnya s/d hari ini" />
                        </div>
                        <span className="text-right tabular-nums text-slate-600">
                          <b className="text-rose-700">−{nShort(r.kurang)}</b>
                          <span className="hidden text-xs text-slate-400 sm:inline"> · {nShort(r.actT)}/{nShort(r.planT)}</span>
                        </span>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-sm text-slate-500">Semua type sesuai jalur plan.</p>
              )}
            </Panel>
          </div>

          {/* D. kapasitas & jam */}
          <Panel title="Kapasitas mesin & jam kerja · Plan & Result" sub="% = Result dibanding Plan s/d tanggal data (bukan sebulan penuh)" pad={false}>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] text-sm">
                <thead>
                  <tr className="border-y border-slate-100 bg-slate-50/60 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="py-2 pl-5 text-left">Keterangan</th>
                    {LINES.map((L) => (
                      <th key={L} colSpan={4} className="px-2 text-center">
                        {LINE_LABEL[L]}
                      </th>
                    ))}
                  </tr>
                  <tr className="border-b border-slate-100 text-[11px] text-slate-500">
                    <th />
                    {LINES.map((L) => (
                      <Sub3 key={L} />
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {(
                    [
                      ["Mesin · Plan (M/c)", (r: RingkasLine) => [r.mcPlanBulan, r.mcPlanSd, r.mcReg + r.mcOt]],
                      ["Mesin · Exec Plan (M/c)", (r: RingkasLine) => [r.mcExecBulan, r.mcExecSd, r.mcReg + r.mcOt]],
                      ["Produksi · Exec Plan (pcs)", (r: RingkasLine) => [r.execBulan, r.execSd, r.act]],
                      ["Plan diturunkan (pcs)", (r: RingkasLine) => [r.planDiturunkan, r.planSd - r.execSd, null]],
                      ["Time Normal (jam)", (r: RingkasLine) => [r.jamNormal, r.hariKerja ? (r.jamNormal * r.hariKerjaSd) / r.hariKerja : 0, Math.min(r.jamNormal, r.jamActual)]],
                      ["Time Required (jam)", (r: RingkasLine) => [r.timeRequired, r.timeRequired && r.mcPlanBulan ? (r.timeRequired * r.mcPlanSd) / r.mcPlanBulan : 0, r.jamActual + r.jamOt]],
                      ["Overtime (jam)", (r: RingkasLine) => [r.overtimePerlu, r.hariKerja ? (r.overtimePerlu * r.hariKerjaSd) / r.hariKerja : 0, r.jamOt]],
                    ] as [string, (r: RingkasLine) => [number, number, number | null]][]
                  ).map(([label, f]) => (
                    <tr key={label} className="border-b border-slate-50">
                      <td className="py-2 pl-5 text-slate-700">{label}</td>
                      {LINES.map((L) => {
                        const [p, sdv, a] = f(d.lines[L].r);
                        const dec = label.includes("jam");
                        return <Cells3 key={L} p={p} sd={sdv} a={a} dec={dec} />;
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>

          {/* E. normal vs lembur */}
          <Panel title="Jam normal vs lembur (OT)" pad={false}>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-sm">
                <thead>
                  <tr className="border-y border-slate-100 bg-slate-50/60 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="py-2 pl-5 text-left" />
                    {[...LINES.map((L) => LINE_LABEL[L]), "Total Barrel"].map((l) => (
                      <th key={l} colSpan={3} className="px-2 text-center">
                        {l}
                      </th>
                    ))}
                  </tr>
                  <tr className="border-b border-slate-100 text-[11px] text-slate-500">
                    <th />
                    {[0, 1, 2].map((i) => (
                      <SubNL key={i} />
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {(
                    [
                      ["Mesin (M/c)", (r: RingkasLine) => [r.mcReg, r.mcOt], false],
                      ["Jam kerja (H)", (r: RingkasLine) => [r.jamActual, r.jamOt], true],
                      ["Produksi (pcs)", (r: RingkasLine) => [r.actReg, r.actOt], false],
                    ] as [string, (r: RingkasLine) => [number, number], boolean][]
                  ).map(([label, f, dec]) => {
                    const k = f(K),
                      j = f(J);
                    return (
                      <tr key={label} className="border-b border-slate-50">
                        <td className="py-2 pl-5 text-slate-700">{label}</td>
                        {[k, j, [k[0] + j[0], k[1] + j[1]] as [number, number]].map((v, i) => (
                          <NL key={i} n={v[0]} l={v[1]} dec={dec} />
                        ))}
                      </tr>
                    );
                  })}
                  <tr>
                    <td className="py-2 pl-5 text-slate-700">Hari lembur</td>
                    {[K.hariLembur, J.hariLembur, null].map((v, i) => (
                      <td key={i} colSpan={3} className="px-2 text-center tabular-nums">
                        {v ?? "-"}
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </Panel>

          {/* F. rekap type */}
          <Panel title="Rekap part · actual per type" sub={`Actual s/d ${tgl(sd)} vs plan bulanan per type`} pad={false}>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[880px] text-sm">
                <thead>
                  <tr className="border-y border-slate-100 bg-slate-50/60 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="py-2 pl-5 text-left">Type</th>
                    <th className="px-2 text-right">Plan Kakei</th>
                    <th className="px-2 text-right">Actual Kakei</th>
                    <th className="px-2 text-right">Plan Jiki</th>
                    <th className="px-2 text-right">Actual Jiki</th>
                    <th className="px-2 text-right">Total actual</th>
                    <th className="px-2 text-right">Progress plan</th>
                    <th className="py-2 pl-2 pr-5 text-right">% kontribusi</th>
                  </tr>
                </thead>
                <tbody>
                  {rekap.map((r) => {
                    const p = progress(r);
                    return (
                      <tr key={r.t.id} className="border-b border-slate-50">
                        <td className="py-1.5 pl-5 font-medium text-slate-800">
                          {r.t.type} <span className="text-slate-400">{r.t.d}</span>
                        </td>
                        <td className="px-2 text-right tabular-nums text-slate-500">{r.plan.kakei ? n0(r.plan.kakei) : "-"}</td>
                        <td className="px-2 text-right tabular-nums">{r.act.kakei ? n0(r.act.kakei) : "-"}</td>
                        <td className="px-2 text-right tabular-nums text-slate-500">{r.plan.jiki ? n0(r.plan.jiki) : "-"}</td>
                        <td className="px-2 text-right tabular-nums">{r.act.jiki ? n0(r.act.jiki) : "-"}</td>
                        <td className="px-2 text-right font-semibold tabular-nums">{n0(r.actT)}</td>
                        <td className="px-2">
                          <div className="flex items-center justify-end gap-2">
                            <div className="relative h-1.5 w-20 rounded-full bg-slate-100">
                              <div className={`absolute inset-y-0 left-0 rounded-full ${achBar(p != null && fracBulan ? p / fracBulan : p)}`} style={{ width: `${Math.min(1, p ?? 0) * 100}%` }} />
                              <div className="absolute inset-y-[-2px] w-px bg-slate-500" style={{ left: `${fracBulan * 100}%` }} />
                            </div>
                            <span className={`w-12 text-right tabular-nums ${achCls(p != null && fracBulan ? p / fracBulan : p)}`}>{pct(p)}</span>
                          </div>
                        </td>
                        <td className="py-1.5 pl-2 pr-5 text-right tabular-nums text-slate-500">{actAll ? pct(r.actT / actAll) : "-"}</td>
                      </tr>
                    );
                  })}
                  <tr className="bg-slate-50/60 font-semibold">
                    <td className="py-2 pl-5">Total</td>
                    <td className="px-2 text-right tabular-nums">{n0(rekap.reduce((a, r) => a + r.plan.kakei, 0))}</td>
                    <td className="px-2 text-right tabular-nums">{n0(rekap.reduce((a, r) => a + r.act.kakei, 0))}</td>
                    <td className="px-2 text-right tabular-nums">{n0(rekap.reduce((a, r) => a + r.plan.jiki, 0))}</td>
                    <td className="px-2 text-right tabular-nums">{n0(rekap.reduce((a, r) => a + r.act.jiki, 0))}</td>
                    <td className="px-2 text-right tabular-nums">{n0(actAll)}</td>
                    <td colSpan={2} />
                  </tr>
                </tbody>
              </table>
            </div>
          </Panel>

          {/* G. grafik mesin harian */}
          <Panel title="Mesin harian · Plan vs Actual (M/c)" sub="Angka = M/c reguler (+ lembur). Arahkan kursor untuk detail.">
            <div className="overflow-x-auto">
              <table className="border-separate border-spacing-[3px] text-[11px]">
                <thead>
                  <tr>
                    <th className="sticky left-0 z-10 bg-white pr-2 text-left font-medium text-slate-500">Line</th>
                    {days.map((dd) => (
                      <th key={dd} className={`w-9 text-center font-normal ${dow(dd) === 0 ? "text-rose-400" : "text-slate-400"}`}>
                        <div className="text-[10px]">{HARI1[dow(dd)]}</div>
                        <div className="font-medium text-slate-600">{Number(dd.slice(8))}</div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {LINES.map((L) => (
                    <tr key={L}>
                      <td className="sticky left-0 z-10 bg-white pr-2 font-medium text-slate-700">{LINE_LABEL[L]}</td>
                      {d.lines[L].hari.map((h) => (
                        <td
                          key={h.tanggal}
                          title={`${tgl(h.tanggal)} · ${HARI_LABEL[h.status]} · plan ${n0(h.execMc)} M/c${h.diubah ? ` (asli ${n0(h.planMc)})` : ""} · actual ${n0(h.mcReg)}${h.mcOt ? ` + ${n0(h.mcOt)} OT` : ""} M/c · ${n0(h.act)} pcs`}
                          className={`h-9 rounded-md text-center tabular-nums ${HARI_CLS[h.status]} ${h.diubah ? "outline outline-1 outline-purple-400" : ""}`}
                        >
                          {h.mcReg + h.mcOt > 0 ? n0(h.mcReg) : h.status === "belum" ? "?" : ""}
                          {h.mcOt > 0 && <div className="text-[9px] leading-none text-amber-700">+{n0(h.mcOt)}</div>}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
        </div>
      </div>
    </AppShell>
  );
}

function KpiCard({ title, act, plan, planBulan, jam, ot, otPcs, big }: { title: string; act: number; plan: number; planBulan: number; jam: string; ot: number; otPcs: number; big?: boolean }) {
  const ach = plan > 0 ? act / plan : null;
  const bal = act - plan;
  return (
    <Panel className={big ? "ring-2 ring-brand-100" : ""}>
      <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">{title} · achievement</div>
      <div className={`mt-1 text-4xl font-semibold tabular-nums ${achCls(ach)}`}>{pct(ach)}</div>
      <div className={`text-sm ${bal >= 0 ? "text-emerald-700" : "text-rose-700"}`}>
        {bal >= 0 ? "▲ On target" : "▼ Di bawah target"} {bal ? `${bal > 0 ? "+" : ""}${n0(bal)} pcs` : ""}
      </div>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-100">
        <div className={`h-full rounded-full ${achBar(ach)}`} style={{ width: `${Math.min(1, ach ?? 0) * 100}%` }} />
      </div>
      <dl className="mt-4 grid grid-cols-3 gap-3 text-sm">
        <div>
          <dt className="text-xs text-slate-500">Actual</dt>
          <dd className="font-semibold tabular-nums">{n0(act)}</dd>
        </div>
        <div>
          <dt className="text-xs text-slate-500">Plan s/d</dt>
          <dd className="font-semibold tabular-nums">{n0(plan)}</dd>
        </div>
        <div>
          <dt className="text-xs text-slate-500">Plan sebulan</dt>
          <dd className="font-semibold tabular-nums">{n0(planBulan)}</dd>
          <dd className="text-xs text-slate-400">progress {pct(planBulan ? act / planBulan : null)}</dd>
        </div>
      </dl>
      <div className="mt-3 grid gap-1 border-t border-slate-100 pt-3 text-xs text-slate-600">
        <div className="flex justify-between">
          <span>Jam kerja (plan / actual)</span>
          <span className="tabular-nums">{jam}</span>
        </div>
        <div className="flex justify-between">
          <span>Lembur (OT)</span>
          <span className="tabular-nums">
            {n1(ot)} jam · {n0(otPcs)} pcs
          </span>
        </div>
      </div>
    </Panel>
  );
}

function Stat({ label, v, cls }: { label: string; v: number; cls: string }) {
  return (
    <div className="rounded-xl bg-slate-50 p-3">
      <div className="text-[11px] leading-tight text-slate-500">{label}</div>
      <div className={`mt-1 text-2xl font-semibold ${cls}`}>{v}</div>
    </div>
  );
}

function Sub3() {
  return (
    <>
      <th className="px-2 py-1 text-right font-medium">Plan bulan</th>
      <th className="px-2 py-1 text-right font-medium">Plan s/d</th>
      <th className="px-2 py-1 text-right font-medium">Result</th>
      <th className="px-2 py-1 text-right font-medium">%</th>
    </>
  );
}
function Cells3({ p, sd, a, dec }: { p: number; sd: number; a: number | null; dec: boolean }) {
  const f = dec ? n1 : n0;
  return (
    <>
      <td className="px-2 text-right tabular-nums text-slate-400">{f(p)}</td>
      <td className="px-2 text-right tabular-nums text-slate-600">{f(sd)}</td>
      <td className="px-2 text-right font-semibold tabular-nums">{a == null ? "" : f(a)}</td>
      <td className={`px-2 text-right tabular-nums ${a == null || !sd ? "" : achCls(a / sd)}`}>{a == null || !sd ? "" : pct(a / sd)}</td>
    </>
  );
}
function SubNL() {
  return (
    <>
      <th className="px-2 py-1 text-right font-medium">Normal</th>
      <th className="px-2 py-1 text-right font-medium">Lembur</th>
      <th className="px-2 py-1 text-right font-medium">Total</th>
    </>
  );
}
function NL({ n, l, dec }: { n: number; l: number; dec: boolean }) {
  const f = dec ? n1 : n0;
  return (
    <>
      <td className="px-2 text-right tabular-nums">{f(n)}</td>
      <td className="px-2 text-right tabular-nums text-amber-700">{f(l)}</td>
      <td className="px-2 text-right font-semibold tabular-nums">{f(n + l)}</td>
    </>
  );
}

function DailyBars({ lines, days, sd }: { lines: Record<Line, { hari: HariLine[] }>; days: string[]; sd: string }) {
  const W = 760,
    H = 230,
    L = 40,
    R = 8,
    Tp = 10,
    B = 26;
  const kerja = days.map((dd, i) => ({ dd, i, k: lines.kakei.hari[i], j: lines.jiki.hari[i] })).filter((x) => x.k.execPcs + x.j.execPcs > 0 || x.k.act + x.j.act > 0);
  const max = Math.max(1.2, ...kerja.flatMap((x) => [x.k.achExec ?? 0, x.j.achExec ?? 0])) * 1.05;
  const n = Math.max(1, kerja.length);
  const slot = (W - L - R) / n;
  const bw = Math.min(14, slot / 2.6);
  const y = (v: number) => Tp + (H - Tp - B) * (1 - v / max);
  const col = (v: number | null) => (v == null ? "#cbd5e1" : v >= 1 ? "#10b981" : v >= 0.9 ? "#f59e0b" : "#f43f5e");
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Achievement harian">
        {[0, 0.5, 1].map((t) => (
          <g key={t}>
            <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke={t === 1 ? "#64748b" : "#e2e8f0"} strokeDasharray={t === 1 ? "4 3" : "0"} />
            <text x={L - 6} y={y(t) + 4} textAnchor="end" fontSize="11" fill="#94a3b8">
              {t * 100}%
            </text>
          </g>
        ))}
        {kerja.map((x, idx) => {
          const cx = L + slot * idx + slot / 2;
          const fut = x.dd > sd;
          return (
            <g key={x.dd} opacity={fut ? 0.25 : 1}>
              {(["k", "j"] as const).map((key, m) => {
                const v = x[key].achExec;
                const h = fut || v == null ? 0 : y(0) - y(Math.min(v, max));
                return <rect key={key} x={cx - bw - 1 + m * (bw + 2)} y={y(0) - h} width={bw} height={Math.max(h, fut ? 0 : 1)} rx={2} fill={col(v)} opacity={key === "k" ? 1 : 0.6}><title>{`${x.dd.slice(8)} ${key === "k" ? "Kakeishiki" : "Jiki"}: ${pct(v)}`}</title></rect>;
              })}
              <text x={cx} y={H - 8} textAnchor="middle" fontSize="11" fill="#94a3b8">
                {Number(x.dd.slice(8))}
              </text>
            </g>
          );
        })}
      </svg>
      <div className="mt-1 flex gap-4 text-xs text-slate-500">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-slate-500" /> Kakeishiki (kiri, pekat)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-slate-500/60" /> Jiki (kanan, muda)
        </span>
      </div>
    </div>
  );
}

function CumChart({ cum }: { cum: { d: string; plan: number; act: number | null }[] }) {
  const W = 520,
    H = 230,
    L = 50,
    R = 10,
    Tp = 12,
    B = 26;
  const max = Math.max(1, ...cum.map((c) => Math.max(c.plan, c.act ?? 0))) * 1.05;
  const n = cum.length;
  const x = (i: number) => L + ((W - L - R) * i) / Math.max(1, n - 1);
  const y = (v: number) => Tp + (H - Tp - B) * (1 - v / max);
  const planPath = cum.map((c, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(c.plan).toFixed(1)}`).join("");
  const pts = cum.map((c, i) => (c.act == null ? null : ([x(i), y(c.act)] as const))).filter(Boolean) as (readonly [number, number])[];
  const actPath = pts.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join("");
  const area = pts.length ? `${actPath}L${pts.at(-1)![0].toFixed(1)},${y(0)}L${pts[0][0].toFixed(1)},${y(0)}Z` : "";
  const last = [...cum].reverse().find((c) => c.act != null);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Kumulatif plan vs actual">
      <defs>
        <linearGradient id="barelArea" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#9b1b1f" stopOpacity="0.28" />
          <stop offset="1" stopColor="#9b1b1f" stopOpacity="0.02" />
        </linearGradient>
      </defs>
      {[0, 0.5, 1].map((t) => (
        <g key={t}>
          <line x1={L} x2={W - R} y1={y(t * max)} y2={y(t * max)} stroke="#e2e8f0" />
          <text x={L - 6} y={y(t * max) + 4} textAnchor="end" fontSize="11" fill="#94a3b8">
            {nShort(t * max)}
          </text>
        </g>
      ))}
      <path d={area} fill="url(#barelArea)" />
      <path d={planPath} fill="none" stroke="#94a3b8" strokeWidth="2" strokeDasharray="5 4" />
      <path d={actPath} fill="none" stroke="#9b1b1f" strokeWidth="2.5" />
      {pts.length > 0 && last && (
        <g>
          <circle cx={pts.at(-1)![0]} cy={pts.at(-1)![1]} r="4" fill="#fff" stroke="#9b1b1f" strokeWidth="2.5" />
          <text x={pts.at(-1)![0] - 6} y={pts.at(-1)![1] - 9} textAnchor="end" fontSize="12" fontWeight="600" fill="#7f1519">
            {nShort(last.act!)}
          </text>
        </g>
      )}
      {cum.map((c, i) =>
        i % 5 === 0 || i === n - 1 ? (
          <text key={c.d} x={x(i)} y={H - 8} textAnchor="middle" fontSize="11" fill="#94a3b8">
            {Number(c.d.slice(8))}
          </text>
        ) : null,
      )}
    </svg>
  );
}
