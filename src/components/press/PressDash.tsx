import { CountUp } from "@/components/Motion";
import type { RingkasMc } from "@/lib/press/logic";
import type { StokMc } from "@/lib/press/stok";
import McGrafik from "./McGrafik";
import { n0, nK, pct } from "./ui";

/* ------------------------------------------------------------------ */
/* Dashboard Press: kartu KPI, grafik harian, tabel MC.                */
/* Satu bahasa warna: hijau = capai plan, merah = kurang, ungu = kirim  */
/* ke Barrel, abu-abu = plan / belum lewat.                             */
/* ------------------------------------------------------------------ */

export const ICO = {
  box: "M21 8l-9-5-9 5 9 5 9-5zM3 8v8l9 5 9-5V8M12 13v8",
  stock: "M3 7l9-4 9 4-9 4-9-4zM3 12l9 4 9-4M3 17l9 4 9-4",
  clock: "M12 7v5l3 2M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z",
  alert: "M12 9v4M12 17h.01M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z",
};

const achText = (v: number | null) => (v == null ? "text-slate-400" : v >= 1 ? "text-emerald-600" : v >= 0.9 ? "text-amber-600" : "text-rose-600");
const achBg = (v: number | null) => (v == null ? "bg-slate-300" : v >= 1 ? "bg-emerald-500" : v >= 0.9 ? "bg-amber-400" : "bg-rose-500");
const short = (v: number) =>
  Math.abs(v) >= 1e6 ? `${(v / 1e6).toLocaleString("id-ID", { maximumFractionDigits: 1 })} jt` : Math.abs(v) >= 1e3 ? `${(v / 1e3).toLocaleString("id-ID", { maximumFractionDigits: 0 })}K` : n0(v);
const dow = (d: string) => new Date(`${d}T00:00:00Z`).getUTCDay();

/** Kartu KPI: ikon dalam gelembung, judul kecil kapital, angka besar berjalan. */
export type BadgeTone = "ok" | "warn" | "bad" | "info" | "muted";
const BADGE: Record<BadgeTone, string> = { ok: "bg-emerald-50 text-emerald-700", warn: "bg-amber-50 text-amber-700", bad: "bg-rose-50 text-rose-700", info: "bg-sky-50 text-sky-700", muted: "bg-slate-100 text-slate-500" };
/** Warna badge pencapaian: hijau >= 100%, kuning 90–99%, merah < 90%, abu-abu tanpa data. */
export const toneAch = (v: number | null): BadgeTone => (v == null ? "muted" : v >= 1 ? "ok" : v >= 0.9 ? "warn" : "bad");

export function Kpi({ icon, title, help, tone = "brand", badge, children }: { icon: string; title: string; help: string; tone?: "brand" | "violet" | "blue" | "rose"; badge?: { t: string; tone: BadgeTone }; children: React.ReactNode }) {
  const bubble = { brand: "bg-brand-50 text-brand-600", violet: "bg-violet-50 text-violet-700", blue: "bg-blue-50 text-blue-700", rose: "bg-rose-50 text-rose-600" }[tone];
  return (
    <div className="card lift anim-in flex flex-col gap-2.5 p-5" title={help}>
      <div className="flex items-center gap-2.5">
        <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${bubble}`}>
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
            <path d={icon} />
          </svg>
        </span>
        <span className="whitespace-nowrap text-[12px] font-semibold uppercase tracking-[0.06em] text-slate-500">{title}</span>
        {badge && <span className={`ml-auto whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-bold tabular-nums ${BADGE[badge.tone]}`}>{badge.t}</span>}
      </div>
      {children}
    </div>
  );
}

export function Bar({ v }: { v: number | null }) {
  return (
    <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
      <div className={`anim-bar h-full rounded-full ${achBg(v)}`} style={{ width: `${Math.max(0, Math.min(1, v ?? 0)) * 100}%` }} />
    </div>
  );
}

export function KpiAngka({ value, unit, decimals = 0, cls = "text-slate-900" }: { value: number; unit?: string; decimals?: number; cls?: string }) {
  return (
    <div className={`text-[30px] font-bold leading-none tracking-tight tabular-nums ${cls}`}>
      <CountUp value={value} decimals={decimals} />
      {unit && <span className="ml-1 text-sm font-semibold text-slate-400">{unit}</span>}
    </div>
  );
}

/* --------------------------- Grafik harian --------------------------- */

const W = 1000;
const H = 300;
const PL = 48;
const PR = 14;
const PT = 16;
const PB = 28;
const nice = (v: number) => {
  if (v <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(v));
  const m = v / p;
  // Skala rapat supaya grafik tidak banyak ruang kosong (mis. plan 27 jt -> sumbu 30 jt, bukan 50 jt).
  return ([1, 1.2, 1.6, 2, 2.4, 3, 4, 5, 6, 8, 10].find((x) => m <= x) ?? 10) * p;
};

function Grid({ max }: { max: number }) {
  const ih = H - PT - PB;
  return (
    <>
      {[0, 0.25, 0.5, 0.75, 1].map((f) => {
        const y = PT + ih * (1 - f);
        return (
          <g key={f}>
            <line x1={PL} x2={W - PR} y1={y} y2={y} stroke="#e2e8f0" strokeDasharray={f ? "3 5" : undefined} />
            <text x={PL - 8} y={y + 3.5} textAnchor="end" fontSize="12.5" fill="#94a3b8">
              {short(max * f)}
            </text>
          </g>
        );
      })}
    </>
  );
}

export type Harian = { d: string; plan: number; act: number | null; mati?: boolean; ket?: string | null };

/** Result harian semua MC: batang hijau = capai plan, merah = kurang; garis hitam = plan hari itu. */
export function GrafikHarian({ data }: { data: Harian[] }) {
  const iw = W - PL - PR;
  const ih = H - PT - PB;
  const max = nice(Math.max(1, ...data.map((x) => Math.max(x.plan, x.act ?? 0))) * 1.08);
  const bw = iw / data.length;
  const y = (v: number) => PT + ih * (1 - v / max);
  const plan = data.map((x, i) => (x.plan > 0 ? `M${PL + i * bw + 2},${y(x.plan)} L${PL + (i + 1) * bw - 2},${y(x.plan)}` : "")).join(" ");
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Result harian vs plan">
      <Grid max={max} />
      {data.map((x, i) => {
        const libur = dow(x.d) === 0 || dow(x.d) === 6;
        const bx = PL + i * bw + bw * 0.16;
        const w = bw * 0.68;
        const ok = x.act != null && x.act >= x.plan;
        return (
          <g key={x.d}>
            <title>{`${Number(x.d.slice(8))}/${Number(x.d.slice(5, 7))} · plan ${n0(x.plan)} · result ${x.act == null ? "-" : n0(x.act)}${x.act != null && x.plan ? ` (${pct(x.act / x.plan)})` : ""}${x.mati ? " · MC MATI" : ""}${x.ket ? ` · ${x.ket}` : ""}`}</title>
            {libur && <rect x={PL + i * bw} y={PT} width={bw} height={ih} fill="#f8fafc" />}
            {x.mati && (
              <>
                <rect x={PL + i * bw} y={PT} width={bw} height={ih} fill="#fff1f2" />
                <text x={PL + i * bw + bw / 2} y={PT + 16} textAnchor="middle" fontSize="13" fontWeight="800" fill="#e11d48">
                  M
                </text>
              </>
            )}
            {x.act == null && x.plan > 0 && <rect x={bx} y={y(x.plan)} width={w} height={y(0) - y(x.plan)} rx={3} fill="#f1f5f9" />}
            {x.act != null && x.act > 0 && <rect x={bx} y={y(x.act)} width={w} height={y(0) - y(x.act)} rx={3} fill={ok ? "#10b981" : "#f43f5e"} />}
            <text x={PL + i * bw + bw / 2} y={H - 10} textAnchor="middle" fontSize="12.5" fill={libur ? "#cbd5e1" : "#64748b"}>
              {Number(x.d.slice(8))}
            </text>
          </g>
        );
      })}
      <path d={plan} fill="none" stroke="#0f172a" strokeWidth={2.5} strokeLinecap="round" />
    </svg>
  );
}

/** Kumulatif: plan (putus-putus) vs result (area), dengan angka di ujung. */
export function GrafikKumulatif({ data, uid = "kum-fill" }: { data: Harian[]; uid?: string }) {
  const iw = W - PL - PR;
  const ih = H - PT - PB;
  let cp = 0,
    ca = 0;
  const pts = data.map((x) => {
    cp += x.plan;
    if (x.act != null) ca += x.act;
    return { d: x.d, p: cp, a: x.act != null ? ca : null };
  });
  const max = nice(Math.max(1, cp, ca) * 1.05);
  const step = iw / data.length;
  const X = (i: number) => PL + step * (i + 0.5);
  const Y = (v: number) => PT + ih * (1 - v / max);
  const planD = pts.map((p, i) => `${i ? "L" : "M"}${X(i)},${Y(p.p)}`).join(" ");
  const act = pts.map((p, i) => ({ ...p, i })).filter((p) => p.a != null);
  const actD = act.map((p, j) => `${j ? "L" : "M"}${X(p.i)},${Y(p.a!)}`).join(" ");
  const last = act.at(-1);
  const ok = last ? last.a! >= pts[last.i].p : true;
  const c = ok ? "#10b981" : "#e11d48";
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Kumulatif plan vs result">
      <defs>
        <linearGradient id={uid} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor={c} stopOpacity="0.22" />
          <stop offset="1" stopColor={c} stopOpacity="0.02" />
        </linearGradient>
      </defs>
      <Grid max={max} />
      {act.length > 0 && <path d={`${actD} L${X(last!.i)},${Y(0)} L${X(act[0].i)},${Y(0)} Z`} fill={`url(#${uid})`} />}
      <path d={planD} fill="none" stroke="#334155" strokeWidth={2} strokeDasharray="6 4" />
      {act.length > 0 && <path d={actD} fill="none" stroke={c} strokeWidth={3} strokeLinejoin="round" />}
      {last && (
        <g>
          <circle cx={X(last.i)} cy={Y(last.a!)} r={5} fill="white" stroke={c} strokeWidth={3} />
          <rect x={X(last.i) - 40} y={Y(last.a!) - 30} width={80} height={20} rx={10} fill={c} />
          <text x={X(last.i)} y={Y(last.a!) - 16} textAnchor="middle" fontSize="12.5" fontWeight="700" fill="white">
            {short(last.a!)}
          </text>
          <text x={W - PR} y={Y(cp) - 6} textAnchor="end" fontSize="12.5" fill="#334155" fontWeight="600">
            Plan {short(cp)}
          </text>
        </g>
      )}
      {pts.map((p, i) =>
        i % 2 === 0 ? (
          <text key={p.d} x={X(i)} y={H - 10} textAnchor="middle" fontSize="12.5" fill="#64748b">
            {Number(p.d.slice(8))}
          </text>
        ) : null,
      )}
    </svg>
  );
}

export const Leg = ({ c, t, line, dash }: { c: string; t: string; line?: boolean; dash?: boolean }) => (
  <span className="inline-flex items-center gap-1.5">
    {line ? <span className={`w-5 border-t-[2.5px] ${dash ? "border-dashed" : ""}`} style={{ borderColor: c }} /> : <span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: c }} />}
    {t}
  </span>
);

/* ------------------------------ Tabel MC ------------------------------ */

/** Mini grafik 1 bulan per MC: batang per hari (hijau / merah), M = MC mati. */
function Spark({ r }: { r: RingkasMc }) {
  const max = Math.max(1, ...r.hari.map((h) => Math.max(h.plan, h.actual ?? 0)));
  const n = r.hari.length;
  const w = 5,
    g = 2,
    h = 28;
  return (
    <svg viewBox={`0 0 ${n * (w + g)} ${h}`} width={n * (w + g)} height={h} className="block" role="img" aria-label={`Harian ${r.mesin.kode}`}>
      {r.hari.map((d, i) => {
        const x = i * (w + g);
        const libur = dow(d.tanggal) === 0 || dow(d.tanggal) === 6;
        const tip = `${Number(d.tanggal.slice(8))}/${Number(d.tanggal.slice(5, 7))} · plan ${n0(d.plan)} · result ${d.actual == null ? "-" : n0(d.actual)}${d.mati ? " · MC MATI" : ""}${d.penyebab ? ` · ${d.penyebab}` : ""}`;
        if (d.mati)
          return (
            <g key={d.tanggal}>
              <title>{tip}</title>
              <rect x={x} y={0} width={w} height={h} rx={1} fill="#e11d48" />
            </g>
          );
        const ph = (d.plan / max) * (h - 2);
        const ah = ((d.actual ?? 0) / max) * (h - 2);
        return (
          <g key={d.tanggal}>
            <title>{tip}</title>
            {libur && d.plan === 0 && d.actual == null ? <rect x={x} y={h - 2} width={w} height={2} rx={1} fill="#e2e8f0" /> : null}
            {d.plan > 0 && <rect x={x} y={h - ph} width={w} height={ph} rx={1} fill="#e2e8f0" />}
            {d.actual != null && d.actual > 0 && <rect x={x} y={h - ah} width={w} height={ah} rx={1} fill={d.actual >= d.plan ? "#10b981" : "#f43f5e"} />}
          </g>
        );
      })}
    </svg>
  );
}

/** Satu baris per MC: hasil vs plan, tren harian, running time, kirim ke Barrel, stok. */
export function TabelMc({ rows, stok, sd }: { rows: RingkasMc[]; stok: StokMc[]; sd: string }) {
  const S = new Map(stok.map((s) => [s.mesin.id, s]));
  /** Molding memakai stok per type, jadi kolom Kirim/Stok per MC disembunyikan bila stok kosong. */
  const adaStok = stok.length > 0;
  const th = "px-3 py-3 text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500";
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[1060px] whitespace-nowrap text-sm tabular-nums">
        <thead>
          <tr className="border-b border-slate-200 bg-slate-50/70 text-left">
            <th className={`${th} pl-5`}>Mesin</th>
            <th className={`${th} text-right`}>Plan s/d</th>
            <th className={`${th} text-right`}>Result</th>
            <th className={`${th} w-[150px]`}>Pencapaian</th>
            <th className={th}>Harian 1–31</th>
            <th className={`${th} text-right`}>Jam jalan</th>
            {adaStok && <th className={`${th} text-right text-violet-700`}>Kirim</th>}
            {adaStok && <th className={`${th} text-right`}>Stok</th>}
            <th className={`${th} pr-5 text-right`}>Aksi</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const s = S.get(r.mesin.id);
            const ach = r.planSd ? r.actualSd / r.planSd : null;
            const mati = r.terakhir?.mc === "mati";
            const jamPlan = r.hari.filter((h) => h.plan > 0 && h.tanggal <= sd).length * Number(r.mesin.jam_plan_hari ?? 8);
            const jam = r.jamNormal + r.jamOt;
            return (
              <tr key={r.mesin.id} className="border-b border-slate-100 transition-colors last:border-0 hover:bg-slate-50/70">
                <td className="py-3 pl-5 pr-3">
                  <div className="flex items-center gap-2.5">
                    <span className={`relative grid h-9 w-11 shrink-0 place-items-center rounded-lg text-[13px] font-bold ${mati ? "bg-rose-600 text-white" : "bg-slate-900 text-white"}`}>
                      {r.mesin.kode.replace("MC", "")}
                      <span className={`absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-white ${mati ? "bg-rose-400" : r.terakhir ? "bg-emerald-500" : "bg-slate-300"}`} />
                    </span>
                    <div className="min-w-0 leading-tight">
                      <div className="font-semibold text-slate-900">{r.type || r.mesin.type_utama || "-"}</div>
                      <div className="truncate text-xs text-slate-400">
                        {r.mesin.jenis ?? ""}
                        {r.operator ? ` · ${r.operator}` : ""}
                        {mati && <b className="text-rose-600"> · MATI</b>}
                      </div>
                    </div>
                  </div>
                </td>
                <td className="px-3 text-right text-slate-500">{n0(r.planSd)}</td>
                <td className="px-3 text-right font-semibold text-slate-900">{n0(r.actualSd)}</td>
                <td className="px-3">
                  <div className="flex items-center gap-2">
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                      <div className={`anim-bar h-full rounded-full ${achBg(ach)}`} style={{ width: `${Math.min(1, ach ?? 0) * 100}%` }} />
                    </div>
                    <span className={`w-14 text-right text-[13px] font-bold ${achText(ach)}`}>{pct(ach)}</span>
                  </div>
                </td>
                <td className="px-3">
                  <Spark r={r} />
                </td>
                <td className="px-3 text-right">
                  <span className="font-medium text-slate-800">{n0(jam)}</span>
                  <span className="text-slate-400"> / {n0(jamPlan)} j</span>
                </td>

                {adaStok && <td className="px-3 text-right font-semibold text-violet-700">{s?.kirim ? n0(s.kirim) : <span className="font-normal text-slate-300">–</span>}</td>}
                {adaStok && <td title={s ? `${n0(s.akhir)} pcs` : undefined} className={`px-3 text-right font-semibold ${s && s.akhir < 0 ? "text-rose-600" : "text-slate-900"}`}>{s ? n0(s.akhir) : "-"}</td>}
                <td className="py-3 pl-3 pr-5 text-right">
                  <McGrafik kode={r.mesin.kode} type={r.type || r.mesin.type_utama || "-"} operator={r.operator} planSd={r.planSd} actualSd={r.actualSd} planBulan={r.planBulan} data={r.hari.map((h) => ({ d: h.tanggal, plan: h.plan, act: h.tanggal <= sd ? h.actual : null, mati: h.mati, ket: h.penyebab }))} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/* ---------------------- Qty per hari per mesin ---------------------- */

const HARI1 = ["M", "S", "S", "R", "K", "J", "S"];

/**
 * Qty harian per MC (ribu pcs). Hanya warna yang perlu: hijau muda = capai plan, merah muda = kurang,
 * merah penuh = MC mati. Hari yang belum lewat dikosongkan.
 */
export function QtyHarianMc({ rows, days, sd }: { rows: RingkasMc[]; days: string[]; sd: string }) {
  const tampil = days.filter((d) => d <= sd || rows.some((r) => r.hari.find((h) => h.tanggal === d)?.actual != null));
  const libur = (d: string) => dow(d) === 0 || dow(d) === 6;
  const tot = (i: number) => rows.reduce((a, r) => a + (r.hari[i].actual ?? 0), 0);
  const totPlan = (i: number) => rows.reduce((a, r) => a + r.hari[i].plan, 0);
  const idx = new Map(days.map((d, i) => [d, i]));
  const sumAct = rows.reduce((a, r) => a + r.actualSd, 0);
  const sumPlan = rows.reduce((a, r) => a + r.planSd, 0);
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-separate border-spacing-0 text-[12.5px] tabular-nums">
        <thead>
          <tr className="text-slate-500">
            <th className="sticky left-0 z-10 min-w-[150px] border-b border-slate-200 bg-white py-2 pl-5 pr-3 text-left text-[11px] font-semibold uppercase tracking-[0.06em]">Mesin</th>
            {tampil.map((d) => (
              <th key={d} className={`min-w-[44px] border-b border-slate-200 px-0.5 py-1.5 text-center font-semibold ${libur(d) ? "bg-slate-50 text-slate-300" : ""}`}>
                <div className="text-[10px] font-medium">{HARI1[dow(d)]}</div>
                <div className="text-[13px] text-slate-700">{Number(d.slice(8))}</div>
              </th>
            ))}
            <th className="border-b border-l border-slate-200 px-3 text-right text-[11px] font-semibold uppercase tracking-[0.06em]">Result</th>
            <th className="border-b border-slate-200 px-3 text-right text-[11px] font-semibold uppercase tracking-[0.06em]">Plan s/d</th>
            <th className="min-w-[120px] border-b border-slate-200 py-2 pl-3 pr-5 text-right text-[11px] font-semibold uppercase tracking-[0.06em]">Capai</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const ach = r.planSd ? r.actualSd / r.planSd : null;
            return (
              <tr key={r.mesin.id} className="group">
                <td className="sticky left-0 z-10 border-b border-slate-100 bg-white py-2 pl-5 pr-3 group-hover:bg-slate-50">
                  <span className="font-bold text-slate-900">{r.mesin.kode}</span> <span className="text-slate-400">{r.type}</span>
                </td>
                {tampil.map((d) => {
                  const h = r.hari[idx.get(d)!];
                  const tip = `${r.mesin.kode} · ${Number(d.slice(8))}/${Number(d.slice(5, 7))} · plan ${n0(h.plan)} pcs · result ${h.actual == null ? "belum diinput" : `${n0(h.actual)} pcs`}${h.mati ? " · MC MATI" : ""}${h.penyebab ? ` · ${h.penyebab}` : ""}`;
                  let cls = "text-slate-700";
                  let isi: React.ReactNode = h.actual == null ? "" : h.actual === 0 ? "0" : nK(h.actual);
                  if (h.mati) {
                    cls = "bg-rose-600 font-bold text-white";
                    isi = "M";
                  } else if (h.actual != null && h.plan > 0) cls = h.actual >= h.plan ? "bg-emerald-50 text-emerald-800" : "bg-rose-50 font-semibold text-rose-700";
                  else if (h.actual != null && h.actual > 0) cls = "bg-sky-50 text-sky-800";
                  else if (h.actual == null && h.plan > 0 && d <= sd) {
                    cls = "text-amber-500";
                    isi = "·";
                  }
                  return (
                    <td key={d} title={tip} className={`border-b border-slate-100 px-0.5 py-2 text-center ${libur(d) && !h.actual ? "bg-slate-50" : ""}`}>
                      <span className={`inline-block min-w-[38px] rounded-md px-1 py-0.5 ${cls}`}>{isi}</span>
                    </td>
                  );
                })}
                <td className="border-b border-l border-slate-100 px-3 text-right font-semibold text-slate-900">{n0(r.actualSd)}</td>
                <td className="border-b border-slate-100 px-3 text-right text-slate-400">{n0(r.planSd)}</td>
                <td className="border-b border-slate-100 py-2 pl-3 pr-5">
                  <div className="flex items-center justify-end gap-2">
                    <div className="h-1.5 w-14 overflow-hidden rounded-full bg-slate-100">
                      <div className={`h-full rounded-full ${achBg(ach)}`} style={{ width: `${Math.min(1, ach ?? 0) * 100}%` }} />
                    </div>
                    <b className={`w-12 text-right ${achText(ach)}`}>{pct(ach)}</b>
                  </div>
                </td>
              </tr>
            );
          })}
          <tr className="font-semibold">
            <td className="sticky left-0 z-10 bg-slate-900 py-2.5 pl-5 pr-3 text-white">Total</td>
            {tampil.map((d) => {
              const i = idx.get(d)!;
              const a = tot(i);
              const p = totPlan(i);
              const ada = rows.some((r) => r.hari[i].actual != null);
              return (
                <td key={d} title={`Total ${n0(a)} pcs · plan ${n0(p)} pcs`} className={`bg-slate-900 px-0.5 py-2.5 text-center ${ada ? (a >= p ? "text-emerald-300" : "text-rose-300") : "text-slate-500"}`}>
                  {ada ? nK(a) : ""}
                </td>
              );
            })}
            <td className="bg-slate-900 px-3 text-right text-white">{n0(sumAct)}</td>
            <td className="bg-slate-900 px-3 text-right text-slate-400">{n0(sumPlan)}</td>
            <td className={`bg-slate-900 py-2.5 pl-3 pr-5 text-right ${sumPlan && sumAct >= sumPlan ? "text-emerald-300" : "text-rose-300"}`}>{pct(sumPlan ? sumAct / sumPlan : null)}</td>
          </tr>
        </tbody>
      </table>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1 px-5 py-3 text-xs text-slate-500">
        <span><b className="text-slate-700">K</b> = ribu pcs (24K = 24.000 pcs) · arahkan kursor untuk angka penuh, plan dan penyebab</span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-5 rounded bg-emerald-50 ring-1 ring-emerald-200" /> capai plan
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-5 rounded bg-rose-50 ring-1 ring-rose-200" /> di bawah plan
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-5 rounded bg-sky-50 ring-1 ring-sky-200" /> produksi tanpa plan (mis. hari libur)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="grid h-3.5 w-5 place-items-center rounded bg-rose-600 text-[9px] font-bold text-white">M</span> MC mati
        </span>
        <span className="inline-flex items-center gap-1.5">
          <b className="text-amber-500">·</b> belum diinput
        </span>
      </div>
    </div>
  );
}
