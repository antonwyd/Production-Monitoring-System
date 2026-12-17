import AppShell from "@/components/AppShell";
import { CELL_CLS, n0, n1, pct, PressTabs, StatusChip } from "@/components/press/ui";
import { requirePageRole } from "@/lib/auth";
import { addDays, todayJakarta } from "@/lib/dates";
import { supaReady } from "@/lib/db/supa";
import { dashboard } from "@/lib/press/data";
import { daysOfMonth } from "@/lib/press/logic";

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
  const sd = q.sd && /^\d{4}-\d{2}-\d{2}$/.test(q.sd) ? q.sd : kemarin < days[0] ? days[0] : kemarin > days.at(-1)! ? days.at(-1)! : kemarin;
  const { uploads, rows } = await dashboard(bulan, sd);
  const tot = rows.reduce(
    (a, r) => ({ planBulan: a.planBulan + r.planBulan, original: a.original + r.originalBulan, planSd: a.planSd + r.planSd, actualSd: a.actualSd + r.actualSd, loss: a.loss + (r.status === "loss" ? 1 : 0), cap: a.cap + r.hariCap, kosong: a.kosong + r.tanpaPenyebab, ng: a.ng + (r.ngKg ?? 0) }),
    { planBulan: 0, original: 0, planSd: 0, actualSd: 0, loss: 0, cap: 0, kosong: 0, ng: 0 },
  );
  const exec = uploads.at(-1);
  const kpi = [
    { t: "Plan bulan (Execution)", v: n0(tot.planBulan), s: exec ? `Revisi ${exec.revisi} · Original ${n0(tot.original)}` : "Belum ada plan" },
    { t: `Plan s/d ${sd.slice(8)}`, v: n0(tot.planSd), s: `Actual ${n0(tot.actualSd)} pcs` },
    { t: "Achievement", v: pct(tot.planSd ? tot.actualSd / tot.planSd : null), s: "Actual ÷ Execution Plan (On Target = 100%)" },
    { t: "MC Loss Target", v: String(tot.loss), s: `${tot.kosong} hari penyebab belum diisi` },
    { t: "Capacity Issue", v: String(tot.cap), s: "hari plan melebihi kapasitas" },
    { t: "NG", v: `${n1(tot.ng)} kg`, s: "material masuk − pcs × berat" },
  ];
  return (
    <AppShell session={session} active="press">
      <div className="mx-auto max-w-[1400px] p-4 lg:p-6">
        <h1 className="mb-1 text-xl font-semibold">Press · Plan vs Actual</h1>
        <p className="mb-3 text-sm text-slate-500">PPCIMS tahap 1. Execution Plan = revisi plan terakhir dari PPIC.</p>
        <PressTabs active="dash" canInput={canInput} />
        <form className="mb-4 flex flex-wrap items-end gap-3 text-sm">
          <label className="flex flex-col gap-1">
            Bulan
            <input type="month" name="bulan" defaultValue={bulan} className="rounded-lg border px-2 py-1.5" />
          </label>
          <label className="flex flex-col gap-1">
            Sampai tanggal
            <input type="date" name="sd" defaultValue={sd} className="rounded-lg border px-2 py-1.5" />
          </label>
          <button className="rounded-lg bg-brand-600 px-3 py-2 font-semibold text-white">Tampilkan</button>
        </form>
        <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          {kpi.map((k) => (
            <div key={k.t} className="card p-3">
              <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">{k.t}</div>
              <div className="mt-1 text-2xl font-bold">{k.v}</div>
              <div className="text-xs text-slate-500">{k.s}</div>
            </div>
          ))}
        </div>
        {!exec ? (
          <div className="card p-6 text-slate-600">Plan bulan ini belum diupload PPIC. Buka tab Plan PPIC.</div>
        ) : (
          <>
            <div className="card mb-5 overflow-x-auto">
              <table className="w-full min-w-[900px] text-sm">
                <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
                  <tr>
                    <th className="p-2">MC</th>
                    <th className="p-2">Type</th>
                    <th className="p-2 text-right">Kapasitas/hari</th>
                    <th className="p-2 text-right">Plan bulan</th>
                    <th className="p-2 text-right">Plan s/d</th>
                    <th className="p-2 text-right">Actual s/d</th>
                    <th className="p-2 text-right">Ach.</th>
                    <th className="p-2">Status</th>
                    <th className="p-2 text-right">Hari Loss / Over</th>
                    <th className="p-2 text-right">Cap. Issue</th>
                    <th className="p-2 text-right">NG kg</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.mesin.id} className="border-t">
                      <td className="p-2 font-semibold">
                        {r.mesin.kode} <span className="text-xs font-normal text-slate-400">{r.mesin.jenis ?? ""}</span>
                      </td>
                      <td className="p-2">{r.type}</td>
                      <td className="p-2 text-right">{r.capacityHari == null ? <span className="text-xs text-amber-700">std belum diisi</span> : n0(r.capacityHari)}</td>
                      <td className="p-2 text-right">
                        {n0(r.planBulan)}
                        {r.planBulan !== r.originalBulan && <div className="text-xs text-slate-400">orig {n0(r.originalBulan)}</div>}
                      </td>
                      <td className="p-2 text-right">{n0(r.planSd)}</td>
                      <td className="p-2 text-right font-semibold">{n0(r.actualSd)}</td>
                      <td className="p-2 text-right">{pct(r.ach)}</td>
                      <td className="p-2">
                        <StatusChip s={r.status} />
                      </td>
                      <td className="p-2 text-right">
                        <span className="text-red-600">{r.hariLoss}</span> / <span className="text-blue-600">{r.hariOver}</span>
                        {r.tanpaPenyebab > 0 && <div className="text-xs text-amber-700">{r.tanpaPenyebab} tanpa penyebab</div>}
                      </td>
                      <td className="p-2 text-right">{r.hariCap || "-"}</td>
                      <td className="p-2 text-right">{n1(r.ngKg)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <h2 className="mb-2 font-semibold">Status harian per MC</h2>
            <div className="card overflow-x-auto p-2">
              <table className="text-[11px]">
                <thead>
                  <tr>
                    <th className="sticky left-0 bg-white p-1 text-left">MC</th>
                    {days.map((d) => (
                      <th key={d} className="w-7 p-0.5 text-center font-normal text-slate-500">
                        {Number(d.slice(8))}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.mesin.id}>
                      <td className="sticky left-0 bg-white p-1 font-semibold">{r.mesin.kode}</td>
                      {r.hari.map((h) => (
                        <td key={h.tanggal} className="p-0.5">
                          <div
                            title={`${r.mesin.kode} ${h.tanggal}: plan ${n0(h.plan)}, actual ${n0(h.actual)}${h.capIssue ? " · plan > kapasitas" : ""}`}
                            className={`grid h-6 w-7 place-items-center rounded ${CELL_CLS[h.status]} ${h.capIssue ? "ring-2 ring-fuchsia-500" : ""}`}
                          >
                            {h.plan > 0 && h.actual != null ? Math.round((h.actual / h.plan) * 100) : ""}
                          </div>
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-2 text-xs text-slate-500">Angka = % actual terhadap plan hari itu. Hijau On (tepat 100%), biru Over, merah Loss, kuning belum diinput, garis ungu = plan melebihi kapasitas.</p>
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}
