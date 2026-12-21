import AppShell from "@/components/AppShell";
import { geserBulan, Meter, n0, n1, namaBulan, nShort, Panel, pct, Pill, PressHeader, STATUS_DOT, STATUS_TEXT, Stepper } from "@/components/press/ui";
import { McDailyGrid, McQtyHarian, TypeHarian } from "@/components/press/McHarian";
import { McBoard, McJamChart, McPlanActualChart } from "@/components/press/McViz";
import { daftarMasalah } from "@/lib/press/pdca";
import { requirePageRole } from "@/lib/auth";
import { addDays, formatDateTimeId, todayJakarta } from "@/lib/dates";
import { supaReady } from "@/lib/db/supa";
import { dashboard, stokPress } from "@/lib/press/data";
import { perType } from "@/lib/press/stok";
import { daysOfMonth, KATEGORI_4M, STATUS_LABEL, type RingkasMc } from "@/lib/press/logic";

export const metadata = { title: "Press: Plan vs Actual · PPCIMS" };
export const dynamic = "force-dynamic";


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
  const kemarin = addDays(todayJakarta(), -1);
  const bulan = q.bulan && /^\d{4}-\d{2}$/.test(q.bulan) ? q.bulan : kemarin.slice(0, 7);
  const days = daysOfMonth(bulan);
  const sd = q.sd && /^\d{4}-\d{2}-\d{2}$/.test(q.sd) && q.sd.startsWith(bulan) ? q.sd : kemarin < days[0] ? days[0] : kemarin > days.at(-1)! ? days.at(-1)! : kemarin;
  const [{ uploads, rows, hasil, proses }, masalah, stok] = await Promise.all([dashboard(bulan, sd), daftarMasalah(), stokPress(bulan, sd)]);
  const stokT = stok.rows.reduce((a, r) => ({ awal: a.awal + r.awal, result: a.result + r.result, kirim: a.kirim + r.kirim, akhir: a.akhir + r.akhir }), { awal: 0, result: 0, kirim: 0, akhir: 0 });
  const stokType = perType(stok.rows);
  const jamHari = Number(proses.jam_normal) || 8;
  const openPer = new Map<number, number>();
  for (const m of masalah) if (m.status === "open" && m.mesin_id) openPer.set(m.mesin_id, (openPer.get(m.mesin_id) ?? 0) + 1);
  const pdcaBulan = new Set(masalah.filter((m) => m.mesin_id && m.tanggal_mulai.startsWith(bulan)).map((m) => m.mesin_id));
  const nOpen = masalah.filter((m) => m.status === "open").length;
  const exec = uploads.at(-1);
  const bulanDepan = geserBulan(bulan, 1);

  // ---- Ringkasan ----
  const T = rows.reduce(
    (a, r) => ({
      planBulan: a.planBulan + r.planBulan,
      original: a.original + r.originalBulan,
      planSd: a.planSd + r.planSd,
      actualSd: a.actualSd + r.actualSd,
      cap: a.cap + r.hariCap,
      capMc: a.capMc + (r.hariCap ? 1 : 0),
      kosong: a.kosong + r.tanpaPenyebab,
      ng: a.ng + (r.ngKg ?? 0),
    }),
    { planBulan: 0, original: 0, planSd: 0, actualSd: 0, cap: 0, capMc: 0, kosong: 0, ng: 0 },
  );
  const ach = T.planSd ? T.actualSd / T.planSd : null;
  const gap = T.actualSd - T.planSd;
  const aktif = rows.filter((r) => r.planSd > 0);
  const mcCount = { on: aktif.filter((r) => r.status === "on").length, over: aktif.filter((r) => r.status === "over").length, loss: aktif.filter((r) => r.status === "loss").length };
  const hariCount = { on: 0, over: 0, loss: 0, belum: 0 };
  for (const r of rows) for (const h of r.hari) if (h.tanggal <= sd && h.status in hariCount) hariCount[h.status as keyof typeof hariCount]++;
  const hariTotal = hariCount.on + hariCount.over + hariCount.loss + hariCount.belum;
  const jamN = rows.reduce((a, r) => a + r.jamNormal, 0);
  const jamOt = rows.reduce((a, r) => a + r.jamOt, 0);
  const mcOt = rows.filter((r) => r.jamOt > 0).length;
  const hariMati = rows.reduce((a, r) => a + r.hariMati, 0);
  const matiSekarang = rows.filter((r) => r.terakhir?.mc === "mati");
  const runningSekarang = rows.filter((r) => r.terakhir?.mc === "running");

  // ---- Kumulatif harian ----
  const perHari = days.map((d) => ({
    d,
    plan: rows.reduce((a, r) => a + (r.hari.find((h) => h.tanggal === d)?.plan ?? 0), 0),
    act: d <= sd ? rows.reduce((a, r) => a + (r.hari.find((h) => h.tanggal === d)?.actual ?? 0), 0) : null,
  }));
  let cp = 0,
    ca = 0;
  const cum = perHari.map((x) => {
    cp += x.plan;
    if (x.act != null) ca += x.act;
    return { d: x.d, plan: cp, act: x.act != null ? ca : null };
  });

  // ---- Penyebab loss (4M) ----
  const planOf = new Map(rows.flatMap((r) => r.hari.map((h) => [`${r.mesin.id}|${h.tanggal}`, h.plan] as const)));
  const by4m = new Map<string, { pcs: number; n: number }>();
  const byCause = new Map<string, { pcs: number; n: number; k: string }>();
  for (const h of hasil) {
    if (h.tanggal > sd) continue;
    const p = planOf.get(`${h.mesin_id}|${h.tanggal}`) ?? 0;
    const lost = p - h.pcs_ok;
    if (lost <= 0) continue;
    const k = h.kategori_4m ?? "Belum diisi";
    const a = by4m.get(k) ?? { pcs: 0, n: 0 };
    by4m.set(k, { pcs: a.pcs + lost, n: a.n + 1 });
    const c = (h.penyebab ?? "Belum diisi").trim();
    const b = byCause.get(c) ?? { pcs: 0, n: 0, k };
    byCause.set(c, { pcs: b.pcs + lost, n: b.n + 1, k });
  }
  const m4 = [...KATEGORI_4M, "Belum diisi"].map((k) => ({ k, ...(by4m.get(k) ?? { pcs: 0, n: 0 }) })).filter((x) => x.n > 0).sort((a, b) => b.pcs - a.pcs);
  const m4Max = Math.max(1, ...m4.map((x) => x.pcs));
  const lostTotal = m4.reduce((a, x) => a + x.pcs, 0);
  const topCause = [...byCause.entries()].sort((a, b) => b[1].pcs - a[1].pcs).slice(0, 5);

  const sorted = [...rows].sort((a, b) => a.actualSd - a.planSd - (b.actualSd - b.planSd));

  return (
    <AppShell session={session} active="press">
      <div className="w-full px-4 pb-16 pt-6 lg:px-6">
        <PressHeader active="dash" canInput={canInput} title="Plan vs Actual" sub="Hasil produksi Press dibanding Execution Plan PPIC. On Target = tepat 100%.">
          <Stepper label={namaBulan(bulan)} prev={`/press?bulan=${geserBulan(bulan, -1)}`} next={bulanDepan <= todayJakarta().slice(0, 7) ? `/press?bulan=${bulanDepan}` : null} />
          <Pill>Data s/d {Number(sd.slice(8))} {namaBulan(bulan).split(" ")[0]}</Pill>
          {exec ? (
            <Pill tone="brand">
              Execution Plan: {exec.revisi === 0 ? "Original" : `revisi ${exec.revisi}`} · {exec.diunggah_oleh} · {formatDateTimeId(exec.diunggah_pada)}
            </Pill>
          ) : (
            <Pill tone="amber">Plan bulan ini belum diisi PPIC</Pill>
          )}
          {T.kosong > 0 && <Pill tone="amber">{T.kosong} hari penyebab belum diisi</Pill>}
          <a href="/press/pdca" className="hover:opacity-80">
            <Pill tone={nOpen ? "rose" : "emerald"}>{nOpen} masalah OPEN →</Pill>
          </a>
        </PressHeader>

        {!exec ? (
          <Panel>
            <div className="py-10 text-center">
              <div className="text-lg font-semibold text-slate-800">Belum ada plan untuk {namaBulan(bulan)}</div>
              <p className="mt-1 text-sm text-slate-500">PPIC mengisi plan di tab Plan PPIC. Setelah itu dashboard ini terisi otomatis.</p>
              <a href={`/press/plan?bulan=${bulan}`} className="btn-primary mt-4 inline-flex text-sm">
                Buka Plan PPIC
              </a>
            </div>
          </Panel>
        ) : (
          <div className="grid grid-cols-1 gap-5">
            {/* ---- Baris 1: angka utama ---- */}
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              <Panel className="lg:col-span-5">
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">Achievement s/d {Number(sd.slice(8))}</div>
                <div className="mt-2 flex items-end gap-3">
                  <div className={`text-5xl font-semibold tracking-tight ${ach == null ? "text-slate-400" : ach >= 1 ? "text-emerald-600" : ach >= 0.95 ? "text-amber-600" : "text-rose-600"}`}>{pct(ach)}</div>
                  <div className={`mb-1.5 rounded-md px-2 py-0.5 text-sm font-semibold ${gap >= 0 ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"}`}>
                    {gap >= 0 ? "+" : "−"}
                    {n0(Math.abs(gap))} pcs
                  </div>
                </div>
                <div className="mt-4">
                  <Meter ratio={ach} s={ach == null ? "libur" : ach >= 1 ? (ach === 1 ? "on" : "over") : "loss"} />
                </div>
                <dl className="mt-4 grid grid-cols-3 gap-3 text-sm">
                  <div>
                    <dt className="text-xs text-slate-500">Actual</dt>
                    <dd className="font-semibold tabular-nums text-slate-900">{n0(T.actualSd)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">Plan s/d</dt>
                    <dd className="font-semibold tabular-nums text-slate-900">{n0(T.planSd)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">Plan sebulan</dt>
                    <dd className="font-semibold tabular-nums text-slate-900">{n0(T.planBulan)}</dd>
                    {T.original !== T.planBulan && <dd className="text-xs text-slate-400">Original {n0(T.original)}</dd>}
                  </div>
                </dl>
              </Panel>

              <Panel className="lg:col-span-4">
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">Status {aktif.length} MC (kumulatif)</div>
                <div className="mt-3 grid grid-cols-3 gap-2">
                  {(["on", "over", "loss"] as const).map((s) => (
                    <div key={s} className="rounded-xl bg-slate-50 p-3">
                      <div className="flex items-center gap-1.5 text-xs text-slate-500">
                        <span className={`h-2 w-2 rounded-full ${STATUS_DOT[s]}`} />
                        {STATUS_LABEL[s].replace(" Target", "")}
                      </div>
                      <div className={`mt-1 text-2xl font-semibold ${STATUS_TEXT[s]}`}>{mcCount[s]}</div>
                    </div>
                  ))}
                </div>
                <div className="mt-4 text-xs text-slate-500">Hari-MC ({hariTotal})</div>
                <div className="mt-1.5 flex h-2.5 overflow-hidden rounded-full bg-slate-100">
                  {(["on", "over", "loss", "belum"] as const).map((s) =>
                    hariCount[s] ? <div key={s} className={STATUS_DOT[s]} style={{ width: `${(hariCount[s] / Math.max(1, hariTotal)) * 100}%` }} title={`${STATUS_LABEL[s]}: ${hariCount[s]}`} /> : null,
                  )}
                </div>
                <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
                  <span>On {hariCount.on}</span>
                  <span>Over {hariCount.over}</span>
                  <span>Loss {hariCount.loss}</span>
                  {hariCount.belum > 0 && <span className="text-amber-700">Belum diinput {hariCount.belum}</span>}
                </div>
              </Panel>

              <div className="grid grid-cols-1 gap-5 lg:col-span-3">
                <Panel>
                  <div className="flex items-center justify-between">
                    <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">Capacity Issue</div>
                    <span className="h-2 w-2 rounded-full bg-purple-500" />
                  </div>
                  <div className="mt-1 text-3xl font-semibold text-slate-900">
                    {T.cap}
                    <span className="ml-1 text-sm font-normal text-slate-500">hari</span>
                  </div>
                  <div className="text-xs text-slate-500">{T.capMc ? `${T.capMc} MC: plan melebihi std pcs/jam × 8 jam` : "Semua plan di bawah kapasitas"}</div>
                </Panel>
                <Panel>
                  <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">Jam kerja MC s/d</div>
                  <div className="mt-1 text-3xl font-semibold tabular-nums text-slate-900">
                    {n1(jamN)}
                    <span className="ml-1 text-sm font-normal text-slate-500">jam normal</span>
                  </div>
                  <div className="text-xs text-slate-500">
                    <b className={jamOt ? "text-amber-700" : ""}>OT {n1(jamOt)} jam</b>
                    {mcOt > 0 && ` · ${mcOt} MC lembur`}
                    {hariMati > 0 && <b className="text-rose-700"> · {hariMati} hari-MC mati</b>}
                  </div>
                </Panel>
              </div>
            </div>

            {/* ---- Stok & kirim ke Barrel (Excel Control Daily Production) ---- */}
            <Panel
              title="Stok & kirim ke Barrel"
              sub="Last stock = first stock + result − out to Barrel"
              right={
                <a href={`/press/stok?bulan=${bulan}`} className="text-sm font-medium text-brand-600 hover:underline">
                  Lihat detail per MC →
                </a>
              }
            >
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-[auto_1fr] lg:items-center">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-2 tabular-nums">
                  {[
                    { t: "Stok awal", v: stokT.awal, c: "text-slate-700" },
                    { op: "+" },
                    { t: "Result", v: stokT.result, c: "text-emerald-700" },
                    { op: "−" },
                    { t: "Kirim ke Barrel", v: stokT.kirim, c: "text-violet-700" },
                    { op: "=" },
                    { t: "Stok akhir", v: stokT.akhir, c: stokT.akhir < 0 ? "text-rose-600" : "text-slate-900", big: true },
                  ].map((x, i) =>
                    "op" in x ? (
                      <span key={i} className="text-xl font-light text-slate-300">
                        {x.op}
                      </span>
                    ) : (
                      <div key={i} className={x.big ? "rounded-xl bg-slate-900 px-4 py-2 text-white" : ""}>
                        <div className={`text-[11px] font-medium ${x.big ? "text-slate-300" : "text-slate-500"}`}>{x.t}</div>
                        <div className={`font-semibold ${x.big ? "text-2xl text-white" : `text-xl ${x.c}`}`}>{n0(x.v ?? 0)}</div>
                      </div>
                    ),
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  {stokType.map((t) => (
                    <div key={t.type} className="min-w-[120px] flex-1 rounded-xl bg-slate-50 px-3 py-2 ring-1 ring-slate-200/70">
                      <div className="text-xs font-semibold text-slate-700">{t.type}</div>
                      <div className={`text-base font-semibold tabular-nums ${t.akhir < 0 ? "text-rose-600" : "text-slate-900"}`}>{n0(t.akhir)}</div>
                      <div className="text-[11px] text-violet-700">{t.kirim ? `kirim ${nShort(t.kirim)}` : "belum kirim"}</div>
                    </div>
                  ))}
                </div>
              </div>
            </Panel>

            {/* ---- Kondisi MC (input terakhir) ---- */}
            <Panel
              title="Kondisi MC"
              sub={`Status di input terakhir s/d ${Number(sd.slice(8))} ${namaBulan(bulan).split(" ")[0]}. Tanggal oranye = belum diinput hari itu.`}
              right={
                <div className="flex flex-wrap gap-2 text-xs font-semibold">
                  <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-emerald-700 ring-1 ring-emerald-200">● {runningSekarang.length} running</span>
                  <span className={`rounded-full px-2.5 py-1 ring-1 ${matiSekarang.length ? "bg-rose-50 text-rose-700 ring-rose-200" : "bg-slate-50 text-slate-500 ring-slate-200"}`}>● {matiSekarang.length} mati</span>
                </div>
              }
            >
              <McBoard rows={rows} sd={sd} />
            </Panel>

            {/* ---- Qty harian per type ---- */}
            <Panel title="Produksi per type per hari" sub={`Qty actual (semua MC) per tanggal s/d ${Number(sd.slice(8))} ${namaBulan(bulan).split(" ")[0]}, dibanding plan.`} pad={false}>
              <div className="px-5 pb-4">
                <TypeHarian rows={rows} days={days} sd={sd} />
              </div>
            </Panel>

            {/* ---- Grafik harian per MC ---- */}
            <Panel
              title="Grafik qty harian per MC"
              sub="Batang abu-abu = plan, hijau = actual ≥ plan, merah = di bawah plan. Kolom merah muda + M = MC mati. Titik oranye = lembur. Arahkan kursor ke batang untuk detail."
            >
              <McDailyGrid rows={rows} sd={sd} />
            </Panel>

            {/* ---- Qty harian per MC ---- */}
            <Panel title="Produksi per MC per hari" sub="Qty actual per MC per tanggal." pad={false}>
              <div className="px-5 pb-4">
                <McQtyHarian rows={rows} days={days} sd={sd} />
              </div>
            </Panel>

            {/* ---- Grafik per MC ---- */}
            <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
              <Panel title="Plan vs actual per MC" sub={`Kumulatif s/d ${Number(sd.slice(8))} ${namaBulan(bulan).split(" ")[0]}`}>
                <McPlanActualChart rows={rows} />
              </Panel>
              <Panel title="Jam kerja per MC" sub="Jam normal + overtime dari input harian">
                <McJamChart rows={rows} jamHari={jamHari} />
              </Panel>
            </div>

            {/* ---- Baris 2: grafik + penyebab ---- */}
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              <Panel
                className="lg:col-span-8"
                title="Kumulatif plan vs actual"
                sub="Garis putus-putus = plan; area merah = actual"
                right={
                  <div className="flex gap-3 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-0.5 w-4 border-t-2 border-dashed border-slate-400" />
                      Plan
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2 w-4 rounded-sm bg-brand-600/80" />
                      Actual
                    </span>
                  </div>
                }
              >
                <CumChart cum={cum} perHari={perHari} />
              </Panel>
              <Panel className="lg:col-span-4" title="Penyebab loss (4M)" sub={lostTotal ? `${n0(lostTotal)} pcs hilang dari plan` : "Belum ada loss"}>
                <div className="grid grid-cols-1 gap-3">
                  {m4.map((x) => (
                    <div key={x.k}>
                      <div className="flex justify-between text-sm">
                        <span className={x.k === "Belum diisi" ? "text-amber-700" : "text-slate-700"}>{x.k}</span>
                        <span className="tabular-nums text-slate-500">
                          {nShort(x.pcs)} · {x.n}×
                        </span>
                      </div>
                      <div className="mt-1 h-2 rounded-full bg-slate-100">
                        <div className={`h-2 rounded-full ${x.k === "Belum diisi" ? "bg-amber-400" : "bg-brand-600/80"}`} style={{ width: `${(x.pcs / m4Max) * 100}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
                {topCause.length > 0 && (
                  <>
                    <div className="mb-2 mt-5 text-xs font-semibold uppercase tracking-wider text-slate-500">Penyebab terbesar</div>
                    <ol className="grid gap-1.5 text-sm">
                      {topCause.map(([c, v], i) => (
                        <li key={c} className="flex gap-2">
                          <span className="w-4 text-slate-400">{i + 1}</span>
                          <span className="min-w-0 flex-1 truncate text-slate-700" title={c}>
                            {c}
                          </span>
                          <span className="tabular-nums text-slate-500">{nShort(v.pcs)}</span>
                        </li>
                      ))}
                    </ol>
                  </>
                )}
              </Panel>
            </div>

            {/* ---- Baris 3: per MC ---- */}
            <Panel title="Per mesin" sub="Diurutkan dari kekurangan terbesar" pad={false}>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[1080px] text-sm">
                  <thead>
                    <tr className="border-y border-slate-100 bg-slate-50/60 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      <th className="py-2.5 pl-5 pr-2">Mesin</th>
                      <th className="px-2">Operator</th>
                      <th className="w-[22%] px-2">Actual vs plan s/d</th>
                      <th className="px-2 text-right">Actual</th>
                      <th className="px-2 text-right">Plan s/d</th>
                      <th className="px-2 text-right">Selisih</th>
                      <th className="px-2 text-center">Hari On / Over / Loss</th>
                      <th className="px-2 text-right">Kapasitas/hari</th>
                      <th className="py-2.5 pl-2 pr-5 text-right">Jam normal / OT</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sorted.map((r) => (
                      <McRow key={r.mesin.id} r={r} open={openPer.get(r.mesin.id) ?? 0} perluPdca={r.status === "loss" && !pdcaBulan.has(r.mesin.id)} bulan={bulan} />
                    ))}
                  </tbody>
                </table>
              </div>
            </Panel>

          </div>
        )}
      </div>
    </AppShell>
  );
}

function McRow({ r, open, perluPdca, bulan }: { r: RingkasMc; open: number; perluPdca: boolean; bulan: string }) {
  const gap = r.actualSd - r.planSd;
  const hariOn = r.hari.filter((h) => h.status === "on").length;
  if (r.planBulan === 0 && r.actualSd === 0)
    return (
      <tr className="border-b border-slate-100 text-slate-400">
        <td className="py-3 pl-5 pr-2">
          <span className="font-semibold">{r.mesin.kode}</span> <span className="text-xs">{r.mesin.jenis ?? ""}</span>
          <div className="text-xs">{r.type || "-"}</div>
        </td>
        <td className="px-2 text-xs" colSpan={8}>
          Tidak ada plan bulan ini
        </td>
      </tr>
    );
  return (
    <tr className="border-b border-slate-100 transition hover:bg-slate-50/70">
      <td className="py-3 pl-5 pr-2">
        <div className="flex items-center gap-2">
          <span className={`h-2 w-2 shrink-0 rounded-full ${STATUS_DOT[r.status]}`} title={STATUS_LABEL[r.status]} />
          <span className="font-semibold text-slate-900">{r.mesin.kode}</span>
          <span className="text-xs text-slate-400">{r.mesin.jenis ?? ""}</span>
          {r.planBulan !== r.originalBulan && <span className="rounded bg-slate-100 px-1.5 text-[10px] font-medium text-slate-500">direvisi</span>}
        </div>
        <div className="pl-4 text-xs text-slate-500">{r.type}</div>
        {(open > 0 || perluPdca) && (
          <div className="mt-1 flex gap-1.5 pl-4">
            {open > 0 && (
              <a href="/press/pdca" className="rounded bg-rose-50 px-1.5 py-0.5 text-[11px] font-semibold text-rose-700 ring-1 ring-rose-200 hover:bg-rose-100">
                {open} PDCA open
              </a>
            )}
            {perluPdca && (
              <a href={`/press/pdca/baru?mesin=${r.mesin.id}&bulan=${bulan}`} className="rounded bg-amber-50 px-1.5 py-0.5 text-[11px] font-semibold text-amber-800 ring-1 ring-amber-200 hover:bg-amber-100">
                Perlu PDCA
              </a>
            )}
          </div>
        )}
      </td>
      <td className="px-2">
        <div className="font-medium text-slate-800">{r.operator ?? <span className="text-slate-300">-</span>}</div>
        {r.terakhir && (
          <span className={`mt-0.5 inline-flex items-center gap-1 text-[11px] font-semibold ${r.terakhir.mc === "mati" ? "text-rose-700" : "text-emerald-700"}`}>
            <span className={`h-1.5 w-1.5 rounded-full ${r.terakhir.mc === "mati" ? "bg-rose-600" : "bg-emerald-500"}`} />
            {r.terakhir.mc === "mati" ? "Mati" : "Running"}
            {r.hariMati > 0 && <span className="font-normal text-slate-500">· {r.hariMati}× mati</span>}
          </span>
        )}
      </td>
      <td className="px-2">
        <div className="flex items-center gap-3">
          <div className="flex-1">
            <Meter ratio={r.ach} s={r.status} />
          </div>
          <span className={`w-14 text-right text-sm font-semibold tabular-nums ${STATUS_TEXT[r.status]}`}>{pct(r.ach)}</span>
        </div>
      </td>
      <td className="px-2 text-right font-semibold tabular-nums text-slate-900">{n0(r.actualSd)}</td>
      <td className="px-2 text-right tabular-nums text-slate-500">{n0(r.planSd)}</td>
      <td className={`px-2 text-right tabular-nums ${gap < 0 ? "text-rose-600" : gap > 0 ? "text-sky-700" : "text-emerald-700"}`}>
        {gap === 0 ? "0" : `${gap > 0 ? "+" : "−"}${n0(Math.abs(gap))}`}
      </td>
      <td className="px-2 text-center tabular-nums">
        <span className="text-emerald-700">{hariOn}</span>
        <span className="text-slate-300"> / </span>
        <span className="text-sky-700">{r.hariOver}</span>
        <span className="text-slate-300"> / </span>
        <span className="text-rose-600">{r.hariLoss}</span>
        {r.tanpaPenyebab > 0 && <div className="text-[11px] text-amber-700">{r.tanpaPenyebab} tanpa penyebab</div>}
      </td>
      <td className="px-2 text-right tabular-nums text-slate-600">
        {r.capacityHari == null ? <span className="text-xs text-amber-700">std belum diisi</span> : n0(r.capacityHari)}
        {r.hariCap > 0 && <div className="text-[11px] font-medium text-purple-700">{r.hariCap} hari lewat kapasitas</div>}
      </td>
      <td className="py-3 pl-2 pr-5 text-right tabular-nums text-slate-600">
        <b className="text-slate-900">{n1(r.jamNormal)}</b>
        <span className={r.jamOt ? "font-semibold text-amber-700" : "text-slate-300"}> / {n1(r.jamOt)}</span>
      </td>
    </tr>
  );
}

function CumChart({ cum, perHari }: { cum: { d: string; plan: number; act: number | null }[]; perHari: { d: string; plan: number; act: number | null }[] }) {
  const W = 760,
    H = 260,
    L = 54,
    R = 12,
    Tp = 12,
    B = 28;
  const max = Math.max(1, ...cum.map((c) => Math.max(c.plan, c.act ?? 0))) * 1.05;
  const n = cum.length;
  const x = (i: number) => L + ((W - L - R) * i) / Math.max(1, n - 1);
  const y = (v: number) => Tp + (H - Tp - B) * (1 - v / max);
  const planPath = cum.map((c, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(c.plan).toFixed(1)}`).join("");
  const actPts = cum.map((c, i) => (c.act == null ? null : ([x(i), y(c.act)] as const))).filter(Boolean) as (readonly [number, number])[];
  const actPath = actPts.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join("");
  const area = actPts.length ? `${actPath}L${actPts.at(-1)![0].toFixed(1)},${y(0)}L${actPts[0][0].toFixed(1)},${y(0)}Z` : "";
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => t * max);
  const barMax = Math.max(1, ...perHari.map((p) => Math.max(p.plan, p.act ?? 0)));
  const last = actPts.at(-1);
  const lastC = [...cum].reverse().find((c) => c.act != null);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Grafik kumulatif plan vs actual">
      <defs>
        <linearGradient id="pressArea" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#9b1b1f" stopOpacity="0.28" />
          <stop offset="1" stopColor="#9b1b1f" stopOpacity="0.02" />
        </linearGradient>
      </defs>
      {ticks.map((t) => (
        <g key={t}>
          <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke="#e2e8f0" strokeDasharray={t ? "0" : "0"} />
          <text x={L - 8} y={y(t) + 4} textAnchor="end" fontSize="11" fill="#94a3b8">
            {nShort(t)}
          </text>
        </g>
      ))}
      {/* batang harian kecil di dasar */}
      {perHari.map((p, i) =>
        p.act != null && p.plan > 0 ? (
          <rect key={p.d} x={x(i) - 3} width={6} y={H - B - (p.act / barMax) * 34} height={(p.act / barMax) * 34} rx={1.5} fill={p.act >= p.plan ? "#10b981" : "#f43f5e"} opacity={0.35} />
        ) : null,
      )}
      <path d={area} fill="url(#pressArea)" />
      <path d={planPath} fill="none" stroke="#94a3b8" strokeWidth="2" strokeDasharray="5 4" />
      <path d={actPath} fill="none" stroke="#9b1b1f" strokeWidth="2.5" strokeLinejoin="round" />
      {last && lastC && (
        <g>
          <circle cx={last[0]} cy={last[1]} r="4.5" fill="#fff" stroke="#9b1b1f" strokeWidth="2.5" />
          <text x={Math.min(last[0], W - R - 4)} y={last[1] - 10} textAnchor="end" fontSize="12" fontWeight="600" fill="#7f1519">
            {nShort(lastC.act!)}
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
