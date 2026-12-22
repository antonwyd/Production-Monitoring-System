import type { CSSProperties, ReactNode } from "react";
import { H, PAL, toneBg, toneFg, W, type Cell, type Chart, type Deck, type Slide } from "@/lib/deck/types";

// Pratinjau presentasi di web. Posisi & ukuran memakai inci yang sama dengan file PowerPoint
// (src/lib/deck/pptx.ts), dikonversi ke satuan cqw supaya slide ikut lebar layar.

const IN = 100 / W; // 1 inci = 7,5cqw
const u = (inch: number) => `${inch * IN}cqw`;
const pt = (p: number) => u(p / 72);
const hex = (c: string) => `#${c}`;
const M = 0.6;

function Box({ x, y, w, h, children, style }: { x: number; y: number; w: number; h: number; children?: ReactNode; style?: CSSProperties }) {
  return <div style={{ position: "absolute", left: u(x), top: u(y), width: u(w), height: u(h), ...style }}>{children}</div>;
}

function Txt({ x, y, w, h, size, color, bold, children, spacing, align, valign }: { x: number; y: number; w: number; h: number; size: number; color: string; bold?: boolean; children: ReactNode; spacing?: number; align?: "left" | "right" | "center"; valign?: "top" | "middle" }) {
  return (
    <Box x={x} y={y} w={w} h={h} style={{ display: "flex", alignItems: valign === "middle" ? "center" : "flex-start", justifyContent: align === "right" ? "flex-end" : align === "center" ? "center" : "flex-start" }}>
      <span style={{ fontSize: pt(size), lineHeight: 1.2, color: hex(color), fontWeight: bold ? 700 : 400, letterSpacing: spacing ? pt(spacing / 4) : undefined, textAlign: align ?? "left" }}>{children}</span>
    </Box>
  );
}

const cellOf = (c: Cell) => (typeof c === "string" ? { v: c, tone: undefined, bold: false } : { v: c.v, tone: c.tone, bold: !!c.bold });

/** Sumbu rapi: langkah 1 / 2 / 2,5 / 5 × 10^n, sekitar 4 garis. */
function axis(vmax: number) {
  const raw = Math.max(vmax, 1e-9) / 4;
  const p = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((k) => k * p).find((x) => x >= raw) ?? 10 * p;
  const max = step * Math.max(1, Math.ceil((vmax * 1.02) / step));
  const ticks: number[] = [];
  for (let t = 0; t <= max + step / 2; t += step) ticks.push(t);
  return { max, ticks };
}
const short = (v: number, pct?: boolean) => (pct ? `${Math.round(v * 100)}%` : v >= 1e6 ? `${(v / 1e6).toLocaleString("id-ID", { maximumFractionDigits: 2 })} jt` : v >= 1e3 ? `${Math.round(v / 1e3).toLocaleString("id-ID")} rb` : String(Math.round(v)));

/** Grafik SVG sederhana (kolom/batang + garis) dengan gaya yang sama seperti grafik PowerPoint. */
function SvgChart({ c, w, h }: { c: Chart; w: number; h: number }) {
  const VW = w * 100;
  const VH = h * 100;
  const fs = 10 * (100 / 72); // 10pt dalam satuan viewBox
  const bars = c.series.filter((s) => s.kind === "bar");
  const lines = c.series.filter((s) => s.kind === "line");
  const all = c.series.flatMap((s) => s.values.filter((v): v is number => v != null));
  const { max, ticks } = axis(Math.max(c.pct ? 0.01 : 1, ...all));
  const legendH = c.series.length > 1 ? fs * 2 : 0;
  if (c.horizontal) {
    const PL = Math.min(VW * 0.32, fs * 0.55 * Math.max(...c.cats.map((x) => x.length)) + 12);
    const PT = legendH + fs * 1.6;
    const PR = fs * 3.2;
    const ih = VH - PT - 6;
    const iw = VW - PL - PR;
    const band = ih / c.cats.length;
    const bh = (band * 0.7) / Math.max(1, bars.length);
    return (
      <svg viewBox={`0 0 ${VW} ${VH}`} width="100%" height="100%">
        <Legend c={c} VW={VW} fs={fs} />
        {ticks.map((v) => (
          <g key={v}>
            <line x1={PL + (iw * v) / max} x2={PL + (iw * v) / max} y1={PT} y2={PT + ih} stroke={hex(PAL.line)} strokeWidth={1} />
            <text x={PL + (iw * v) / max} y={PT - 6} fontSize={fs} fill={hex(PAL.muted)} textAnchor="middle">
              {short(v, c.pct)}
            </text>
          </g>
        ))}
        {c.cats.map((cat, i) => (
          <g key={cat + i}>
            <text x={PL - 8} y={PT + band * i + band / 2 + fs * 0.35} fontSize={fs} fill={hex(PAL.muted)} textAnchor="end">
              {cat}
            </text>
            {bars.map((b, j) => {
              const v = b.values[i] ?? 0;
              const y = PT + band * i + band * 0.15 + j * bh;
              return (
                <g key={b.name}>
                  <rect x={PL} y={y} width={(iw * v) / max} height={bh} fill={hex(b.color)} />
                  {bars.length === 1 && (
                    <text x={PL + (iw * v) / max + 5} y={y + bh / 2 + fs * 0.35} fontSize={fs * 0.9} fill={hex(PAL.text)}>
                      {short(v, c.pct)}
                    </text>
                  )}
                </g>
              );
            })}
          </g>
        ))}
      </svg>
    );
  }
  const PL = fs * 4.2;
  const PT = legendH + fs * 0.6;
  const PB = fs * 1.8;
  const ih = VH - PT - PB;
  const iw = VW - PL - 8;
  const band = iw / c.cats.length;
  const y = (v: number) => PT + ih * (1 - v / max);
  const bw = (band * 0.68) / Math.max(1, bars.length);
  const every = Math.ceil(c.cats.length / 16);
  return (
    <svg viewBox={`0 0 ${VW} ${VH}`} width="100%" height="100%">
      <Legend c={c} VW={VW} fs={fs} />
      {ticks.map((v) => (
        <g key={v}>
          <line x1={PL} x2={PL + iw} y1={y(v)} y2={y(v)} stroke={hex(PAL.line)} strokeWidth={1} />
          <text x={PL - 6} y={y(v) + fs * 0.35} fontSize={fs} fill={hex(PAL.muted)} textAnchor="end">
            {short(v, c.pct)}
          </text>
        </g>
      ))}
      {c.cats.map((cat, i) => (
        <g key={cat + i}>
          {bars.map((b, j) => {
            const v = b.values[i];
            if (v == null || v <= 0) return null;
            return <rect key={b.name} x={PL + band * i + band * 0.16 + j * bw} y={y(v)} width={bw} height={y(0) - y(v)} fill={hex(b.color)} />;
          })}
          {i % every === 0 && (
            <text x={PL + band * i + band / 2} y={VH - fs * 0.5} fontSize={fs} fill={hex(PAL.muted)} textAnchor="middle">
              {cat}
            </text>
          )}
        </g>
      ))}
      {lines.map((l) => {
        const segs: string[] = [];
        let open = false;
        l.values.forEach((v, i) => {
          if (v == null) {
            open = false;
            return;
          }
          segs.push(`${open ? "L" : "M"}${PL + band * i + band / 2},${y(v)}`);
          open = true;
        });
        return <path key={l.name} d={segs.join(" ")} fill="none" stroke={hex(l.color)} strokeWidth={3} strokeDasharray={l.dash ? "8 5" : undefined} strokeLinejoin="round" />;
      })}
    </svg>
  );
}

function Legend({ c, VW, fs }: { c: Chart; VW: number; fs: number }) {
  if (c.series.length < 2) return null;
  const items = c.series.map((s) => ({ s, w: fs * 0.55 * s.name.length + fs * 2.4 }));
  const total = items.reduce((a, x) => a + x.w, 0);
  let x = (VW - total) / 2;
  return (
    <g>
      {items.map(({ s, w }) => {
        const g = (
          <g key={s.name}>
            {s.kind === "bar" ? <rect x={x} y={fs * 0.2} width={fs * 1.2} height={fs * 0.8} fill={hex(s.color)} /> : <line x1={x} x2={x + fs * 1.4} y1={fs * 0.6} y2={fs * 0.6} stroke={hex(s.color)} strokeWidth={3} />}
            <text x={x + fs * 1.7} y={fs * 0.95} fontSize={fs} fill={hex(PAL.text)}>
              {s.name}
            </text>
          </g>
        );
        x += w;
        return g;
      })}
    </g>
  );
}

function ChartCard({ c, x, y, w, h }: { c: Chart; x: number; y: number; w: number; h: number }) {
  return (
    <>
      <Box x={x} y={y} w={w} h={h} style={{ border: `1px solid ${hex(PAL.line)}`, borderRadius: u(0.08), background: "#fff" }} />
      <Txt x={x + 0.25} y={y + 0.18} w={w - 0.5} h={0.32} size={14} color={PAL.ink} bold>
        {c.title}
      </Txt>
      <Box x={x + 0.15} y={y + 0.6} w={w - 0.3} h={h - 0.75}>
        <SvgChart c={c} w={w - 0.3} h={h - 0.75} />
      </Box>
    </>
  );
}

function Rings() {
  const cx = 11.2,
    cy = 3.75;
  return (
    <>
      {[
        [3.4, PAL.navy2],
        [2.6, PAL.navy],
        [2.2, PAL.navy2],
        [1.3, PAL.navy],
      ].map(([r, c]) => (
        <Box key={String(r)} x={cx - Number(r)} y={cy - Number(r)} w={Number(r) * 2} h={Number(r) * 2} style={{ borderRadius: "50%", background: hex(String(c)), border: `1px solid ${hex(PAL.navy3)}` }} />
      ))}
      {Array.from({ length: 10 }, (_, i) => {
        const a = (i / 10) * Math.PI * 2;
        return <Box key={i} x={cx + Math.cos(a) * 2.4 - 0.3} y={cy + Math.sin(a) * 2.4 - 0.3} w={0.6} h={0.6} style={{ borderRadius: "50%", background: hex(PAL.navy3), border: "1px solid #475569" }} />;
      })}
    </>
  );
}

function Logo({ x, y, h }: { x: number; y: number; h: number }) {
  return (
    <Box x={x} y={y} w={h * (349 / 120)} h={h}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/logo-tki.png" alt="TKI" style={{ width: "100%", height: "100%" }} />
    </Box>
  );
}

function SlideView({ d, sl, no }: { d: Deck; sl: Slide; no: number }) {
  if (sl.kind === "cover")
    return (
      <>
        <Box x={0} y={0} w={W} h={H} style={{ background: hex(PAL.navy) }} />
        <Rings />
        <Box x={M} y={0.6} w={2.75} h={0.95} style={{ background: "#fff", borderRadius: u(0.1) }} />
        <Logo x={M + 0.2} y={0.72} h={0.71} />
        <Txt x={M} y={2.45} w={8} h={0.35} size={13} color={PAL.redSoft} bold spacing={4}>
          {sl.eyebrow.toUpperCase()}
        </Txt>
        <Txt x={M} y={2.85} w={8.2} h={1} size={44} color={PAL.white} bold>
          {sl.title}
        </Txt>
        <Txt x={M} y={3.85} w={8} h={0.55} size={24} color="CBD5E1">
          {sl.period}
        </Txt>
        {sl.info.map(([k, v], i) => (
          <div key={k}>
            <Txt x={M + i * 2.6} y={5.75} w={2.4} h={0.25} size={10} color={PAL.faint} bold spacing={2}>
              {k.toUpperCase()}
            </Txt>
            <Txt x={M + i * 2.6} y={6.02} w={2.4} h={0.4} size={16} color={PAL.white} bold>
              {v}
            </Txt>
          </div>
        ))}
      </>
    );
  if (sl.kind === "closing") {
    const n = sl.points.length;
    const cols = n > 4 ? 3 : 2;
    const gw = (W - 2 * M - (cols - 1) * 0.3) / cols;
    const rowsN = Math.ceil(n / cols);
    const gh = Math.min(2.2, (5.0 - (rowsN - 1) * 0.3) / rowsN);
    return (
      <>
        <Box x={0} y={0} w={W} h={H} style={{ background: hex(PAL.navy) }} />
        <Txt x={M} y={0.6} w={8} h={0.3} size={11} color={PAL.redSoft} bold spacing={3}>
          {d.modul.toUpperCase()}
        </Txt>
        <Txt x={M} y={0.9} w={W - 2 * M} h={0.7} size={32} color={PAL.white} bold>
          {sl.title}
        </Txt>
        {sl.points.map((p, i) => {
          const x = M + (i % cols) * (gw + 0.3);
          const y = 1.95 + Math.floor(i / cols) * (gh + 0.3);
          return (
            <div key={i}>
              <Box x={x} y={y} w={gw} h={gh} style={{ background: hex(PAL.navy2), border: `1px solid ${hex(PAL.navy3)}`, borderRadius: u(0.1) }} />
              <Box x={x + 0.3} y={y + 0.32} w={0.42} h={0.42} style={{ borderRadius: "50%", background: hex(p.tone === "good" ? PAL.good : p.tone === "bad" ? PAL.bad : p.tone === "warn" ? "D97706" : PAL.red) }} />
              <Txt x={x + 0.3} y={y + 0.32} w={0.42} h={0.42} size={14} color={PAL.white} bold align="center" valign="middle">
                {i + 1}
              </Txt>
              <Txt x={x + 0.9} y={y + 0.28} w={gw - 1.15} h={0.5} size={17} color={PAL.white} bold valign="middle">
                {p.head}
              </Txt>
              <Txt x={x + 0.9} y={y + 0.82} w={gw - 1.15} h={gh - 1} size={14} color="CBD5E1">
                {p.text}
              </Txt>
            </div>
          );
        })}
      </>
    );
  }
  const top = sl.sub ? 1.9 : 1.6;
  return (
    <>
      <Box x={0} y={0} w={W} h={H} style={{ background: "#fff" }} />
      <Txt x={M} y={0.42} w={8} h={0.3} size={11} color={PAL.red} bold spacing={3}>
        {d.modul.toUpperCase()}
      </Txt>
      <Txt x={M} y={0.72} w={W - 2 * M} h={0.62} size={28} color={PAL.ink} bold>
        {sl.title}
      </Txt>
      {sl.sub && (
        <Txt x={M} y={1.34} w={W - 2 * M} h={0.34} size={13} color={PAL.muted}>
          {sl.sub}
        </Txt>
      )}
      <Logo x={M} y={H - 0.52} h={0.26} />
      <Txt x={M + 1} y={H - 0.52} w={8} h={0.26} size={10} color={PAL.faint} valign="middle">
        {`${d.judul} · ${d.periode}`}
      </Txt>
      <Txt x={W - M - 1} y={H - 0.52} w={1} h={0.26} size={10} color={PAL.faint} align="right" valign="middle">
        {no}
      </Txt>
      {sl.kind === "kpi" && <KpiBody sl={sl} top={top} />}
      {sl.kind === "chart" &&
        (sl.charts.length === 1 ? (
          <ChartCard c={sl.charts[0]} x={M} y={top} w={W - 2 * M} h={H - 0.75 - top} />
        ) : (
          sl.charts.slice(0, 2).map((c, i) => {
            const cw = (W - 2 * M - 0.3) / 2;
            return <ChartCard key={i} c={c} x={M + i * (cw + 0.3)} y={top} w={cw} h={H - 0.75 - top} />;
          })
        ))}
      {sl.kind === "table" && <TableBody sl={sl} top={top} />}
    </>
  );
}

function KpiBody({ sl, top }: { sl: Extract<Slide, { kind: "kpi" }>; top: number }) {
  const n = sl.kpis.length;
  const kw = (W - 2 * M - (n - 1) * 0.3) / n;
  const py = top + 2.15;
  const rh = Math.min(0.78, (H - 0.75 - (py + 0.5)) / Math.max(1, sl.points.length));
  return (
    <>
      {sl.kpis.map((k, i) => {
        const x = M + i * (kw + 0.3);
        return (
          <div key={k.label}>
            <Box x={x} y={top} w={kw} h={1.75} style={{ background: hex(toneBg(k.tone)), border: `1px solid ${hex(PAL.line)}`, borderRadius: u(0.1) }} />
            <Txt x={x + 0.25} y={top + 0.2} w={kw - 0.5} h={0.28} size={10} color={PAL.muted} bold spacing={1}>
              {k.label.toUpperCase()}
            </Txt>
            <Txt x={x + 0.25} y={top + 0.5} w={kw - 0.5} h={0.7} size={n > 4 ? 26 : 30} color={toneFg(k.tone)} bold valign="middle">
              {k.value}
            </Txt>
            {k.sub && (
              <Txt x={x + 0.25} y={top + 1.2} w={kw - 0.5} h={0.42} size={11} color={PAL.muted}>
                {k.sub}
              </Txt>
            )}
          </div>
        );
      })}
      <Txt x={M} y={py} w={6} h={0.36} size={16} color={PAL.ink} bold>
        Poin penting
      </Txt>
      {sl.points.map((p, i) => {
        const y = py + 0.55 + i * rh;
        return (
          <div key={i}>
            <Box x={M} y={y + 0.04} w={0.34} h={0.34} style={{ borderRadius: "50%", background: hex(toneFg(p.tone ?? "brand")) }} />
            <Txt x={M} y={y + 0.04} w={0.34} h={0.34} size={11} color={PAL.white} bold align="center" valign="middle">
              {i + 1}
            </Txt>
            <Txt x={M + 0.55} y={y} w={W - 2 * M - 0.55} h={rh - 0.08} size={14} color={PAL.text}>
              <b style={{ color: hex(PAL.ink) }}>{p.head}</b>
              {"  "}
              {p.text}
            </Txt>
          </div>
        );
      })}
    </>
  );
}

function TableBody({ sl, top }: { sl: Extract<Slide, { kind: "table" }>; top: number }) {
  const sum = sl.cols.reduce((a, c) => a + c.w, 0);
  const n = sl.rows.length + 1 + (sl.total ? 1 : 0);
  const rh = Math.min(0.36, (H - 0.8 - top) / n);
  const al = (a?: string) => (a === "r" ? "right" : a === "c" ? "center" : "left");
  const td: CSSProperties = { height: u(rh), padding: `0 ${u(0.08)}`, fontSize: pt(11), borderBottom: `1px solid ${hex(PAL.line)}`, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" };
  return (
    <Box x={M} y={top} w={W - 2 * M} h={rh * n}>
      <table style={{ width: "100%", borderCollapse: "collapse", tableLayout: "fixed", fontVariantNumeric: "tabular-nums" }}>
        <colgroup>
          {sl.cols.map((c) => (
            <col key={c.label} style={{ width: `${(c.w / sum) * 100}%` }} />
          ))}
        </colgroup>
        <thead>
          <tr>
            {sl.cols.map((c) => (
              <th key={c.label} style={{ ...td, background: hex(PAL.navy), color: "#fff", fontWeight: 700, textAlign: al(c.align) }}>
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sl.rows.map((r, ri) => (
            <tr key={ri} style={{ background: ri % 2 ? hex(PAL.soft) : "#fff" }}>
              {r.map((c, ci) => {
                const x = cellOf(c);
                return (
                  <td key={ci} style={{ ...td, color: hex(toneFg(x.tone)), fontWeight: x.bold ? 700 : 400, textAlign: al(sl.cols[ci]?.align) }}>
                    {x.v}
                  </td>
                );
              })}
            </tr>
          ))}
          {sl.total && (
            <tr style={{ background: "#F1F5F9" }}>
              {sl.total.map((c, ci) => (
                <td key={ci} style={{ ...td, fontWeight: 700, color: hex(PAL.ink), textAlign: al(sl.cols[ci]?.align) }}>
                  {cellOf(c).v}
                </td>
              ))}
            </tr>
          )}
        </tbody>
      </table>
    </Box>
  );
}

/** Semua slide, satu di bawah yang lain, dengan nomor slide. */
export default function DeckPreview({ d }: { d: Deck }) {
  return (
    <div className="grid gap-8">
      {d.slides.map((sl, i) => (
        <section key={i} aria-label={`Slide ${i + 1}`}>
          <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
            Slide {i + 1} dari {d.slides.length}
          </div>
          <div className="relative w-full overflow-hidden rounded-xl bg-white shadow-[0_8px_30px_rgba(15,23,41,0.12)] ring-1 ring-slate-200" style={{ aspectRatio: `${W} / ${H}`, containerType: "inline-size", fontFamily: "Calibri, Carlito, 'Segoe UI', Arial, sans-serif" }}>
            <SlideView d={d} sl={sl} no={i + 1} />
          </div>
        </section>
      ))}
    </div>
  );
}
