import type { Hari, RingkasMc } from "@/lib/press/logic";
import { n0, n1, nShort, pct } from "./ui";

const HARI1 = ["M", "S", "S", "R", "K", "J", "S"];
const dow = (d: string) => new Date(`${d}T00:00:00Z`).getUTCDay();
const tg = (d: string) => `${Number(d.slice(8))}/${Number(d.slice(5, 7))}`;
const rb = (v: number) => (v / 1000).toLocaleString("id-ID", { maximumFractionDigits: 1 });

/** Keterangan hari penting satu MC: mati, di bawah plan (dengan penyebab), lembur. */
function kejadian(hari: Hari[], sd: string) {
  return hari
    .filter((h) => h.tanggal <= sd && (h.mati || (h.actual != null && h.plan > 0 && h.actual < h.plan && h.penyebab)))
    .map((h) => ({ d: h.tanggal, mati: h.mati, teks: h.penyebab ?? (h.mati ? "MC mati" : ""), kurang: h.mati ? h.plan : h.plan - (h.actual ?? 0) }));
}

/** Grafik qty harian per MC (small multiples): plan vs actual per tanggal, tanda MC mati dan lembur, daftar keterangan. */
export function McDailyGrid({ rows, sd }: { rows: RingkasMc[]; sd: string }) {
  const data = rows.filter((r) => r.planBulan > 0 || r.actualSd > 0);
  if (!data.length) return <p className="py-6 text-center text-sm text-slate-400">Belum ada data.</p>;
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 2xl:grid-cols-3">
      {data.map((r) => (
        <McDaily key={r.mesin.id} r={r} sd={sd} />
      ))}
    </div>
  );
}

function McDaily({ r, sd }: { r: RingkasMc; sd: string }) {
  const W = 340,
    H = 128,
    L = 30,
    R = 4,
    T = 14,
    B = 18;
  const n = r.hari.length;
  const max = Math.max(1, ...r.hari.map((h) => Math.max(h.plan, h.actual ?? 0))) * 1.08;
  const bw = (W - L - R) / n;
  const x = (i: number) => L + i * bw;
  const y = (v: number) => T + (H - T - B) * (1 - v / max);
  const ev = kejadian(r.hari, sd);
  const nMati = ev.filter((e) => e.mati).length;
  const types = [...new Set(r.hari.filter((h) => h.tanggal <= sd && h.actual != null).map((h) => h.type).filter(Boolean))];
  const nOt = r.hari.filter((h) => h.tanggal <= sd && (h.ot ?? 0) > 0).length;
  return (
    <section className={`rounded-xl p-4 ring-1 ${nMati ? "bg-rose-50/30 ring-rose-200" : "bg-white ring-slate-200"}`}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-base font-bold text-slate-900">{r.mesin.kode}</span>
            <span className="truncate text-xs text-slate-500">{types.length ? types.join(", ") : r.type}</span>
          </div>
          <div className="text-xs text-slate-500">{r.operator ?? "operator -"}</div>
        </div>
        <div className="text-right">
          <div className={`text-lg font-bold tabular-nums ${r.ach == null ? "text-slate-500" : r.ach >= 1 ? "text-emerald-700" : "text-rose-600"}`}>{pct(r.ach)}</div>
          <div className="text-[11px] tabular-nums text-slate-500">
            {n0(r.actualSd)} / {n0(r.planSd)}
          </div>
        </div>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="mt-2 h-auto w-full" role="img" aria-label={`Qty harian ${r.mesin.kode}`}>
        {[0, 0.5, 1].map((t) => (
          <g key={t}>
            <line x1={L} x2={W - R} y1={y(t * max)} y2={y(t * max)} stroke="#eef2f6" />
            <text x={L - 4} y={y(t * max) + 3} textAnchor="end" fontSize="8" fill="#94a3b8">
              {nShort(t * max)}
            </text>
          </g>
        ))}
        {r.hari.map((h, i) => {
          const lewat = h.tanggal <= sd;
          const a = h.actual ?? 0;
          const ok = a >= h.plan;
          const tip = `${tg(h.tanggal)} · ${h.type ?? ""}\nPlan ${n0(h.plan)} · Actual ${h.actual == null ? "-" : n0(a)}${h.mati ? `\nMC MATI: ${h.penyebab ?? ""}` : h.penyebab ? `\nPenyebab: ${h.penyebab}` : ""}${h.operator ? `\nOperator ${h.operator}` : ""}${h.jam != null ? `\nJam ${n1(h.jam)}${h.ot ? ` + OT ${n1(h.ot)}` : ""}` : ""}`;
          return (
            <g key={h.tanggal}>
              <title>{tip}</title>
              {h.mati && <rect x={x(i)} y={T} width={bw} height={H - T - B} fill="#fecdd3" opacity={0.7} />}
              {h.plan > 0 && <rect x={x(i) + 1} y={y(h.plan)} width={bw - 2} height={y(0) - y(h.plan)} rx={1} fill="#e2e8f0" />}
              {lewat && a > 0 && <rect x={x(i) + bw * 0.22} y={y(a)} width={bw * 0.56} height={y(0) - y(a)} rx={1} fill={h.plan <= 0 ? "#64748b" : ok ? "#10b981" : "#f43f5e"} />}
              {h.mati && (
                <text x={x(i) + bw / 2} y={y(0) - 3} textAnchor="middle" fontSize="8" fontWeight="700" fill="#be123c">
                  M
                </text>
              )}
              {lewat && (h.ot ?? 0) > 0 && <circle cx={x(i) + bw / 2} cy={T - 6} r={2.2} fill="#f59e0b" />}
              {(i % 5 === 0 || i === n - 1) && (
                <text x={x(i) + bw / 2} y={H - 5} textAnchor="middle" fontSize="8" fill={dow(h.tanggal) === 0 ? "#fb7185" : "#94a3b8"}>
                  {Number(h.tanggal.slice(8))}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-slate-500">
        <span>
          Jam <b className="text-slate-700">{n1(r.jamNormal)}</b>
          {r.jamOt > 0 && <b className="text-amber-700"> +{n1(r.jamOt)} OT</b>}
        </span>
        {nOt > 0 && <span className="text-amber-700">● {nOt} hari lembur</span>}
        {nMati > 0 && <span className="font-semibold text-rose-700">{nMati} hari mati</span>}
      </div>
      {ev.length > 0 && (
        <ul className="mt-2 grid gap-1 border-t border-slate-100 pt-2 text-[11px] leading-snug">
          {ev.slice(0, 4).map((e) => (
            <li key={e.d} className="flex gap-2">
              <span className={`w-9 shrink-0 font-semibold tabular-nums ${e.mati ? "text-rose-700" : "text-slate-600"}`}>{tg(e.d)}</span>
              {e.mati && <span className="shrink-0 rounded bg-rose-600 px-1 text-[9px] font-bold uppercase leading-4 text-white">Mati</span>}
              <span className="min-w-0 flex-1 truncate text-slate-600" title={e.teks}>
                {e.teks}
              </span>
              <span className="shrink-0 tabular-nums text-rose-600">−{nShort(e.kurang)}</span>
            </li>
          ))}
          {ev.length > 4 && <li className="text-slate-400">+{ev.length - 4} hari lain (arahkan kursor ke batang untuk detail)</li>}
        </ul>
      )}
    </section>
  );
}

/** Tabel qty actual per type per tanggal (dijumlah semua MC), dengan plan dan %. */
export function TypeHarian({ rows, days, sd }: { rows: RingkasMc[]; days: string[]; sd: string }) {
  const map = new Map<string, { act: Map<string, number>; plan: Map<string, number>; mc: Set<string>; mati: Set<string> }>();
  for (const r of rows)
    for (const h of r.hari) {
      const t = h.type ?? r.type ?? "-";
      if (!h.plan && !h.actual) continue;
      const m = map.get(t) ?? { act: new Map(), plan: new Map(), mc: new Set(), mati: new Set() };
      m.plan.set(h.tanggal, (m.plan.get(h.tanggal) ?? 0) + h.plan);
      if (h.tanggal <= sd && h.actual != null) m.act.set(h.tanggal, (m.act.get(h.tanggal) ?? 0) + h.actual);
      if (h.mati) m.mati.add(h.tanggal);
      m.mc.add(r.mesin.kode);
      map.set(t, m);
    }
  const list = [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  const sum = (m: Map<string, number>, f = (d: string) => d <= sd) => [...m.entries()].filter(([d]) => f(d)).reduce((a, [, v]) => a + v, 0);
  const totAct = (d: string) => list.reduce((a, [, m]) => a + (m.act.get(d) ?? 0), 0);
  const totPlan = (d: string) => list.reduce((a, [, m]) => a + (m.plan.get(d) ?? 0), 0);
  return (
    <TabelQty
      head="Type"
      days={days}
      sd={sd}
      rows={list.map(([t, m]) => ({
        key: t,
        label: t,
        sub: [...m.mc].sort().join(", "),
        cell: (d) => ({ act: m.act.get(d), plan: m.plan.get(d) ?? 0, mati: m.mati.has(d) }),
        act: sum(m.act),
        plan: sum(m.plan),
      }))}
      total={{ act: (d) => totAct(d), plan: (d) => totPlan(d) }}
    />
  );
}

/** Tabel qty actual per MC per tanggal. Sel merah = di bawah plan, M = MC mati. */
export function McQtyHarian({ rows, days, sd }: { rows: RingkasMc[]; days: string[]; sd: string }) {
  const data = rows.filter((r) => r.planBulan > 0 || r.actualSd > 0);
  const H = new Map(data.map((r) => [r.mesin.id, new Map(r.hari.map((h) => [h.tanggal, h]))]));
  return (
    <TabelQty
      head="MC"
      days={days}
      sd={sd}
      rows={data.map((r) => ({
        key: String(r.mesin.id),
        label: r.mesin.kode,
        sub: r.type,
        cell: (d) => {
          const h = H.get(r.mesin.id)!.get(d);
          return { act: h?.actual ?? undefined, plan: h?.plan ?? 0, mati: !!h?.mati, ot: h?.ot ?? 0, why: h?.penyebab ?? null };
        },
        act: r.actualSd,
        plan: r.planSd,
      }))}
      total={{
        act: (d) => data.reduce((a, r) => a + (H.get(r.mesin.id)!.get(d)?.actual ?? 0), 0),
        plan: (d) => data.reduce((a, r) => a + (H.get(r.mesin.id)!.get(d)?.plan ?? 0), 0),
      }}
    />
  );
}

type Cell = { act: number | undefined; plan: number; mati: boolean; ot?: number; why?: string | null };
function TabelQty({
  head,
  days,
  sd,
  rows,
  total,
}: {
  head: string;
  days: string[];
  sd: string;
  rows: { key: string; label: string; sub?: string; cell: (d: string) => Cell; act: number; plan: number }[];
  total: { act: (d: string) => number; plan: (d: string) => number };
}) {
  const tA = rows.reduce((a, r) => a + r.act, 0);
  const tP = rows.reduce((a, r) => a + r.plan, 0);
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-[11px] tabular-nums">
        <thead>
          <tr className="border-b border-slate-200 text-slate-500">
            <th className="sticky left-0 z-10 bg-white py-2 pl-1 pr-3 text-left font-semibold">{head}</th>
            {days.map((d) => (
              <th key={d} className={`min-w-[38px] px-0.5 text-center font-normal ${dow(d) === 0 ? "text-rose-400" : ""}`}>
                <div className="text-[9px]">{HARI1[dow(d)]}</div>
                <div className="font-semibold text-slate-600">{Number(d.slice(8))}</div>
              </th>
            ))}
            <th className="px-2 text-right font-semibold">Actual</th>
            <th className="px-2 text-right font-semibold">Plan s/d</th>
            <th className="pl-2 pr-1 text-right font-semibold">%</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key} className="border-b border-slate-100 hover:bg-slate-50/70">
              <td className="sticky left-0 z-10 bg-white py-1.5 pl-1 pr-3">
                <div className="whitespace-nowrap font-semibold text-slate-800">{r.label}</div>
                {r.sub && <div className="max-w-[120px] truncate text-[10px] text-slate-400">{r.sub}</div>}
              </td>
              {days.map((d) => {
                const c = r.cell(d);
                const lewat = d <= sd;
                const kurang = lewat && c.act != null && c.plan > 0 && c.act < c.plan;
                return (
                  <td
                    key={d}
                    title={`${r.label} · ${tg(d)}\nPlan ${n0(c.plan)} · Actual ${c.act == null ? "-" : n0(c.act)}${c.mati ? "\nMC MATI" : ""}${c.why ? `\n${c.why}` : ""}${c.ot ? `\nOT ${n1(c.ot)} jam` : ""}`}
                    className={`px-0.5 py-1.5 text-center ${c.mati ? "bg-rose-600 font-bold text-white" : kurang ? "bg-rose-50 font-semibold text-rose-700" : c.act ? "text-slate-800" : "text-slate-300"}`}
                  >
                    {c.mati && !c.act ? "M" : c.act != null && lewat ? (c.act ? rb(c.act) : "0") : c.plan ? <span className="text-slate-300">{rb(c.plan)}</span> : ""}
                    {!!c.ot && <span className="ml-px align-super text-[7px] text-amber-600">●</span>}
                  </td>
                );
              })}
              <td className="px-2 text-right font-semibold text-slate-900">{n0(r.act)}</td>
              <td className="px-2 text-right text-slate-500">{n0(r.plan)}</td>
              <td className={`pl-2 pr-1 text-right font-semibold ${r.plan && r.act < r.plan ? "text-rose-600" : "text-emerald-700"}`}>{r.plan ? pct(r.act / r.plan) : "-"}</td>
            </tr>
          ))}
          <tr className="border-t-2 border-slate-300 bg-slate-50 font-semibold">
            <td className="sticky left-0 z-10 bg-slate-50 py-1.5 pl-1 pr-3 text-slate-800">Total</td>
            {days.map((d) => {
              const a = total.act(d);
              const p = total.plan(d);
              return (
                <td key={d} className={`px-0.5 py-1.5 text-center ${d <= sd && p > 0 && a < p ? "text-rose-700" : "text-slate-800"}`}>
                  {d <= sd ? (a ? rb(a) : p ? "0" : "") : ""}
                </td>
              );
            })}
            <td className="px-2 text-right text-slate-900">{n0(tA)}</td>
            <td className="px-2 text-right text-slate-500">{n0(tP)}</td>
            <td className={`pl-2 pr-1 text-right ${tA < tP ? "text-rose-600" : "text-emerald-700"}`}>{tP ? pct(tA / tP) : "-"}</td>
          </tr>
          <tr className="bg-slate-50 text-slate-500">
            <td className="sticky left-0 z-10 bg-slate-50 py-1 pl-1 pr-3">Plan</td>
            {days.map((d) => (
              <td key={d} className="px-0.5 py-1 text-center">
                {total.plan(d) ? rb(total.plan(d)) : ""}
              </td>
            ))}
            <td colSpan={3} />
          </tr>
        </tbody>
      </table>
      <div className="mt-2 flex flex-wrap gap-4 text-[11px] text-slate-500">
        <span>Angka dalam ribu pcs (86,4 = 86.400). Arahkan kursor ke sel untuk angka penuh dan penyebab.</span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-4 rounded-sm bg-rose-50 ring-1 ring-rose-200" /> di bawah plan
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="grid h-3 w-4 place-items-center rounded-sm bg-rose-600 text-[8px] font-bold text-white">M</span> MC mati
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="text-amber-600">●</span> lembur (OT)
        </span>
        <span className="text-slate-400">abu-abu = plan hari yang belum lewat</span>
      </div>
    </div>
  );
}
