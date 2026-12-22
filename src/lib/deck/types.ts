// Model presentasi bersama: satu "Deck" dibuat sekali per modul (Press, Barrel, QA),
// lalu dirender dua kali dengan tata letak yang sama: pratinjau HTML di web dan file PowerPoint.
// Semua posisi dalam inci pada kanvas 13,333 × 7,5 (16:9, LAYOUT_WIDE).

export type Tone = "good" | "warn" | "bad" | "brand" | "violet" | "muted";
export type Kpi = { label: string; value: string; sub?: string; tone?: Tone };
export type Series = { name: string; values: (number | null)[]; color: string; kind: "bar" | "line"; dash?: boolean };
export type Chart = { title: string; cats: string[]; series: Series[]; pct?: boolean; horizontal?: boolean };
export type Cell = string | { v: string; tone?: Tone; bold?: boolean };
export type Col = { label: string; w: number; align?: "l" | "r" | "c" };
export type Point = { head: string; text: string; tone?: Tone };

export type Slide =
  | { kind: "cover"; eyebrow: string; title: string; period: string; info: [string, string][] }
  | { kind: "kpi"; title: string; sub?: string; kpis: Kpi[]; points: Point[] }
  | { kind: "chart"; title: string; sub?: string; charts: Chart[] }
  | { kind: "table"; title: string; sub?: string; cols: Col[]; rows: Cell[][]; total?: Cell[] }
  | { kind: "closing"; title: string; points: Point[] };

export type Deck = { modul: string; judul: string; periode: string; file: string; slides: Slide[] };

export const W = 13.333;
export const H = 7.5;
export const PAL = {
  navy: "0F1729",
  navy2: "1E293B",
  navy3: "334155",
  red: "9B1B1F",
  redSoft: "F87171",
  ink: "111827",
  text: "334155",
  muted: "64748B",
  faint: "94A3B8",
  line: "E2E8F0",
  soft: "F8FAFC",
  white: "FFFFFF",
  good: "059669",
  goodBg: "ECFDF5",
  warn: "B45309",
  warnBg: "FFFBEB",
  bad: "DC2626",
  badBg: "FEF2F2",
  violet: "6D28D9",
  violetBg: "F5F3FF",
  plan: "94A3B8",
};
export const toneFg = (t?: Tone) => (t === "good" ? PAL.good : t === "warn" ? PAL.warn : t === "bad" ? PAL.bad : t === "brand" ? PAL.red : t === "violet" ? PAL.violet : t === "muted" ? PAL.muted : PAL.ink);
export const toneBg = (t?: Tone) => (t === "good" ? PAL.goodBg : t === "warn" ? PAL.warnBg : t === "bad" ? PAL.badBg : t === "violet" ? PAL.violetBg : PAL.soft);
export const achTone = (a: number | null): Tone | undefined => (a == null ? undefined : a >= 1 ? "good" : a >= 0.9 ? "warn" : "bad");

/** Bagi baris tabel jadi beberapa slide (maks. `per` baris). */
export function pecahTabel(s: Extract<Slide, { kind: "table" }>, per = 14): Slide[] {
  if (s.rows.length <= per) return [s];
  const out: Slide[] = [];
  for (let i = 0; i < s.rows.length; i += per) {
    const last = i + per >= s.rows.length;
    out.push({ ...s, title: i ? `${s.title} (lanjutan)` : s.title, rows: s.rows.slice(i, i + per), total: last ? s.total : undefined });
  }
  return out;
}

export const fmt = (v: number) => Math.round(v).toLocaleString("id-ID");
export const fmtPct = (v: number | null) => (v == null ? "–" : `${(v * 100).toLocaleString("id-ID", { maximumFractionDigits: 1, minimumFractionDigits: 1 })}%`);
export const fmtShort = (v: number) => {
  const a = Math.abs(v);
  if (a >= 1e6) return `${(v / 1e6).toLocaleString("id-ID", { maximumFractionDigits: 1 })} jt`;
  if (a >= 1e3) return `${(v / 1e3).toLocaleString("id-ID", { maximumFractionDigits: 0 })} rb`;
  return fmt(v);
};
