import { n0 } from "@/components/press/ui";
import { Muncul } from "@/components/Motion";
import { dow, LINE_LABEL, type HariLine, type Line } from "@/lib/barel/logic";

const W = 520;
const H = 210;
const PL = 44;
const PR = 12;
const PT = 14;
const PB = 26;
const nice = (v: number) => {
  if (v <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(v));
  const m = v / p;
  return (
    ([1, 1.2, 1.6, 2, 2.4, 3, 4, 5, 6, 8, 10].find((x) => m <= x) ?? 10) * p
  );
};
const short = (v: number) =>
  v >= 1e6
    ? `${(v / 1e6).toLocaleString("id-ID", { maximumFractionDigits: 1 })} jt`
    : v >= 1e3
      ? `${(v / 1e3).toLocaleString("id-ID", { maximumFractionDigits: 0 })}K`
      : n0(v);

function Axis({ max, fmt }: { max: number; fmt: (v: number) => string }) {
  const ih = H - PT - PB;
  return (
    <>
      {[0, 0.25, 0.5, 0.75, 1].map((f) => {
        const y = PT + ih * (1 - f);
        return (
          <g key={f}>
            <line
              x1={PL}
              x2={W - PR}
              y1={y}
              y2={y}
              stroke="#e2e8f0"
              strokeDasharray={f ? "3 4" : undefined}
            />
            <text
              x={PL - 6}
              y={y + 3.5}
              textAnchor="end"
              fontSize="11"
              fill="#94a3b8"
            >
              {fmt(max * f)}
            </text>
          </g>
        );
      })}
    </>
  );
}

/** Grafik harian M/c: batang normal (hijau target / merah tidak) + OT (oranye), garis plan M/c. */
function Harian({ hari, sd }: { hari: HariLine[]; sd: string }) {
  const iw = W - PL - PR;
  const ih = H - PT - PB;
  const max = nice(
    Math.max(1, ...hari.map((h) => Math.max(h.execMc, h.mcReg + h.mcOt))) * 1.1,
  );
  const bw = iw / hari.length;
  const y = (v: number) => PT + ih * (1 - v / max);
  // Garis plan bertingkat per hari.
  // Garis plan per hari kerja (tidak digambar di hari libur supaya tidak turun-naik ke 0).
  const plan = hari
    .map((h, i) =>
      h.execMc > 0
        ? `M${PL + i * bw + 1},${y(h.execMc)} L${PL + (i + 1) * bw - 1},${y(h.execMc)}`
        : "",
    )
    .join(" ");
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="h-auto w-full"
      role="img"
      aria-label="Plan vs actual M/c per hari"
    >
      <Axis max={max} fmt={n0} />
      {hari.map((h, i) => {
        const x = PL + i * bw + bw * 0.18;
        const w = bw * 0.64;
        const lewat = h.tanggal <= sd;
        const warnaN =
          h.status === "tidak"
            ? "#7f1519"
            : h.status === "target"
              ? "#047857"
              : "#cbd5e1";
        return (
          <g key={h.tanggal}>
            <title>{`${Number(h.tanggal.slice(8))}/${Number(h.tanggal.slice(5, 7))}: plan ${n0(h.execMc)} M/c, normal ${n0(h.mcReg)}, OT ${n0(h.mcOt)}`}</title>
            {!h.kerja && (
              <rect
                x={PL + i * bw}
                y={PT}
                width={bw}
                height={ih}
                fill="#f8fafc"
              />
            )}
            {lewat && h.mcReg > 0 && (
              <rect
                className="anim-rise"
                style={{ animationDelay: `${i * 28}ms` }}
                x={x}
                y={y(h.mcReg)}
                width={w}
                height={y(0) - y(h.mcReg)}
                rx={2}
                fill={warnaN}
              />
            )}
            {lewat && h.mcOt > 0 && (
              <rect
                className="anim-rise"
                style={{ animationDelay: `${i * 28 + 220}ms` }}
                x={x}
                y={y(h.mcReg + h.mcOt)}
                width={w}
                height={y(h.mcReg) - y(h.mcReg + h.mcOt)}
                rx={2}
                fill="#ea580c"
              />
            )}
            {(i % 2 === 0 || hari.length <= 16) && (
              <text
                x={PL + i * bw + bw / 2}
                y={H - 9}
                textAnchor="middle"
                fontSize="11"
                fill={
                  dow(h.tanggal) === 0 || dow(h.tanggal) === 6
                    ? "#cbd5e1"
                    : "#64748b"
                }
              >
                {Number(h.tanggal.slice(8))}
              </text>
            )}
          </g>
        );
      })}
      <path
        className="anim-late"
        style={{ animationDelay: `${hari.length * 28 + 250}ms` }}
        d={plan}
        fill="none"
        stroke="#0f172a"
        strokeWidth={2.5}
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Grafik kumulatif pcs: plan (garis putus) vs actual normal + OT (area). */
function Kumulatif({ hari, sd }: { hari: HariLine[]; sd: string }) {
  const iw = W - PL - PR;
  const ih = H - PT - PB;
  let cp = 0;
  let ca = 0;
  const pts = hari.map((h) => {
    cp += h.execPcs;
    if (h.tanggal <= sd) ca += h.act;
    return { d: h.tanggal, p: cp, a: h.tanggal <= sd ? ca : null };
  });
  const max = nice(Math.max(1, cp, ca) * 1.05);
  const step = iw / hari.length;
  const x = (i: number) => PL + step * (i + 0.5);
  const y = (v: number) => PT + ih * (1 - v / max);
  const planD = pts
    .map((p, i) => `${i ? "L" : "M"}${x(i)},${y(p.p)}`)
    .join(" ");
  const act = pts.map((p, i) => ({ ...p, i })).filter((p) => p.a != null);
  const actD = act
    .map((p, j) => `${j ? "L" : "M"}${x(p.i)},${y(p.a!)}`)
    .join(" ");
  const last = act.at(-1);
  const planAtLast = last ? pts[last.i].p : 0;
  const ok = last ? last.a! >= planAtLast : true;
  const warna = ok ? "#047857" : "#7f1519";
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="h-auto w-full"
      role="img"
      aria-label="Kumulatif plan vs actual pcs"
    >
      <Axis max={max} fmt={short} />
      {act.length > 0 && (
        <path
          className="anim-late"
          style={{ animationDelay: "900ms", ["--o" as string]: 0.12 }}
          d={`${actD} L${x(last!.i)},${y(0)} L${x(act[0].i)},${y(0)} Z`}
          fill={warna}
          opacity={0.12}
        />
      )}
      <path
        className="anim-late"
        style={{ animationDelay: "150ms" }}
        d={planD}
        fill="none"
        stroke="#0f172a"
        strokeWidth={2}
        strokeDasharray="5 3"
      />
      {act.length > 0 && (
        <path
          className="anim-draw"
          style={{ animationDelay: "300ms" }}
          pathLength={1}
          d={actD}
          fill="none"
          stroke={warna}
          strokeWidth={2.5}
          strokeLinejoin="round"
        />
      )}
      {last && (
        <g className="anim-late" style={{ animationDelay: "1400ms" }}>
          <circle
            className="anim-ping"
            cx={x(last.i)}
            cy={y(last.a!)}
            r={4}
            fill={warna}
          />
          <circle
            cx={x(last.i)}
            cy={y(last.a!)}
            r={4}
            fill="white"
            stroke={warna}
            strokeWidth={2.5}
          />
          <text
            x={x(last.i)}
            y={ok ? y(last.a!) - 9 : y(last.a!) + 22}
            textAnchor={last.i > hari.length * 0.7 ? "end" : "middle"}
            fontSize="11"
            fontWeight="700"
            fill={warna}
            stroke="white"
            strokeWidth={4}
            paintOrder="stroke"
          >
            Actual {short(last.a!)}
          </text>
        </g>
      )}
      {pts.length > 0 && (
        <text
          className="anim-late"
          style={{ animationDelay: "600ms" }}
          x={x(pts.length - 1)}
          y={y(pts.at(-1)!.p) - 8}
          textAnchor="end"
          fontSize="11"
          fontWeight="700"
          fill="#0f172a"
          stroke="white"
          strokeWidth={4}
          paintOrder="stroke"
        >
          Plan {short(pts.at(-1)!.p)}
        </text>
      )}
      {pts.map((p, i) =>
        i % 2 === 0 || hari.length <= 16 ? (
          <text
            key={p.d}
            x={x(i)}
            y={H - 9}
            textAnchor="middle"
            fontSize="11"
            fill="#64748b"
          >
            {Number(p.d.slice(8))}
          </text>
        ) : null,
      )}
    </svg>
  );
}

const Leg = ({ c, t, dash }: { c: string; t: string; dash?: boolean }) => (
  <span className="inline-flex items-center gap-1.5">
    {dash ? (
      <span
        className="w-4 border-t-2 border-dashed"
        style={{ borderColor: c }}
      />
    ) : (
      <span className="h-2.5 w-2.5 rounded-sm" style={{ background: c }} />
    )}
    {t}
  </span>
);

export default function GrafikBarel({
  L,
  hari,
  sd,
}: {
  L: Line;
  hari: HariLine[];
  sd: string;
}) {
  return (
    <Muncul className="h-full">
    <section className="card lift anim-in h-full p-5">
      <div className="flex items-center gap-3">
        <span
          className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${L === "kakei" ? "bg-brand-50 text-brand-700" : "bg-teal-50 text-teal-700"}`}
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M3 3v18h18M7 16v-5M12 16V8M17 16v-8" />
          </svg>
        </span>
        <div>
          <h2 className="text-base font-bold text-slate-900">
            Grafik {LINE_LABEL[L]}
          </h2>
          <div className="text-xs text-slate-500">
            Plan vs actual per hari (M/c) & kumulatif (pcs)
          </div>
        </div>
      </div>
      <div className="mt-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-sm font-semibold text-slate-700">
            Plan vs actual per hari (M/c)
          </div>
          <div className="flex flex-wrap gap-3 text-[11px] text-slate-500">
            <Leg c="#0f172a" t="Plan" />
            <Leg c="#047857" t="Normal, target" />
            <Leg c="#7f1519" t="Normal, tidak" />
            <Leg c="#ea580c" t="OT" />
          </div>
        </div>
        <Harian hari={hari} sd={sd} />
      </div>
      <div className="mt-4 border-t border-slate-100 pt-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-sm font-semibold text-slate-700">
            Kumulatif plan vs actual (pcs)
          </div>
          <div className="flex flex-wrap gap-3 text-[11px] text-slate-500">
            <Leg c="#0f172a" t="Plan" dash />
            <Leg c="#047857" t="Actual ≥ plan" />
            <Leg c="#7f1519" t="Actual < plan" />
          </div>
        </div>
        <Kumulatif hari={hari} sd={sd} />
      </div>
    </section>
    </Muncul>
  );
}
