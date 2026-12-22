import type { MonthlyReport, SectionReport } from "../monthly";
import { achTone, fmt, fmtPct, fmtShort, pecahTabel, PAL, type Cell, type Deck, type Point, type Slide, type Tone } from "./types";

// Presentasi bulanan QA. Hanya MEMBACA data Production Report yang sudah ada (buildMonthly);
// laporan QA sendiri tidak diubah.

const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const tglPanjang = (d: string) => `${Number(d.slice(8))} ${BULAN[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}`;
const pctNg = (r: number | null) => (r == null ? "–" : `${(r * 100).toLocaleString("id-ID", { maximumFractionDigits: 2, minimumFractionDigits: 2 })}%`);
const ngTone = (r: number | null): Tone | undefined => (r == null ? undefined : r <= 0.001 ? "good" : r <= 0.002 ? "warn" : "bad");
const STATUS: Record<string, [string, Tone]> = { ahead: ["Sesuai plan", "good"], near: ["Hampir", "warn"], behind: ["Tertinggal", "bad"], noplan: ["Belum ada plan", "muted"], nodata: ["Belum ada data", "muted"] };

export function deckQa(r: MonthlyReport): Deck {
  const secs = r.sections.filter((s) => s.progress && s.progress.status !== "nodata");
  const P = (s: SectionReport) => s.progress!;
  const act = secs.reduce((a, s) => a + P(s).result, 0);
  const withPlan = secs.filter((s) => P(s).planToDate != null);
  const planSd = withPlan.reduce((a, s) => a + (P(s).planToDate ?? 0), 0);
  const actPlan = withPlan.reduce((a, s) => a + P(s).result, 0);
  const ach = planSd ? actPlan / planSd : null;
  const qty = r.sections.reduce((a, s) => a + s.quality.qty, 0);
  const ng = r.sections.reduce((a, s) => a + s.quality.ng, 0);
  const rate = qty + ng ? ng / (qty + ng) : null;
  const behind = withPlan.filter((s) => P(s).status === "behind");
  const asOf = secs[0]?.progress?.asOf ?? r.asOf;
  const hariKe = secs[0] ? `${P(secs[0]).workDone} dari ${P(secs[0]).workTotal}` : "–";

  // Total harian semua section (plan & result) + kumulatif.
  const days = r.sections[0]?.daily ?? [];
  const harian = days.map((d, i) => ({
    d,
    plan: r.sections.reduce((a, s) => a + (s.daily[i]?.plan ?? 0), 0),
    act: d.date <= asOf ? r.sections.reduce((a, s) => a + (s.daily[i]?.total ?? 0), 0) : null,
  }));
  let cp = 0,
    ca = 0;
  const kum = harian.map((h) => {
    cp += h.plan;
    if (h.act != null) ca += h.act;
    return { p: cp, a: h.act != null ? ca : null };
  });
  const cats = days.map((d) => String(d.day));

  // NG per jenis (gabungan semua section).
  const ngBy = new Map<string, number>();
  for (const s of r.sections) for (const t of s.quality.top) ngBy.set(t.name, (ngBy.get(t.name) ?? 0) + t.qty);
  const topNg = [...ngBy.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8);

  const parts = r.sections
    .flatMap((s) => s.parts.map((p) => ({ s, p })))
    .sort((a, b) => b.p.qty - a.p.qty)
    .slice(0, 12);

  const points: Point[] = [
    { head: "Pencapaian", text: ach == null ? `Total result ${fmt(act)} pcs. Plan bulan ini belum diisi.` : `Result ${fmt(actPlan)} pcs dari plan s/d ${fmt(planSd)} pcs (${fmtPct(ach)}).`, tone: achTone(ach) ?? "muted" },
    { head: "Section", text: behind.length ? `${behind.length} section tertinggal dari plan: ${behind.map((s) => `${s.def.name} (${fmtPct(P(s).pctToDate)})`).join(", ")}.` : `Semua section yang punya plan sesuai atau hampir sesuai plan.`, tone: behind.length ? "bad" : "good" },
    { head: "Kualitas", text: `NG ${fmt(ng)} pcs dari ${fmt(qty + ng)} pcs diperiksa (NG rate ${pctNg(rate)}). NG terbanyak: ${topNg.slice(0, 3).map(([n]) => n).join(", ") || "-"}.`, tone: ngTone(rate) },
  ];

  const tabelSection: Extract<Slide, { kind: "table" }> = {
    kind: "table",
    title: "Pencapaian per section",
    sub: `Data s/d ${tglPanjang(asOf)} · dibandingkan dengan plan s/d tanggal yang sama`,
    cols: [
      { label: "Section", w: 2.4 },
      { label: "Plan s/d", w: 1.5, align: "r" },
      { label: "Result", w: 1.5, align: "r" },
      { label: "Capai", w: 1.0, align: "r" },
      { label: "Plan bulan", w: 1.5, align: "r" },
      { label: "Perkiraan akhir", w: 1.6, align: "r" },
      { label: "NG rate", w: 1.0, align: "r" },
      { label: "Status", w: 1.6 },
    ],
    rows: r.sections.map((s): Cell[] => {
      const p = s.progress;
      const st = STATUS[p?.status ?? "nodata"];
      return [
        { v: s.def.name, bold: true },
        p?.planToDate != null ? fmt(p.planToDate) : "–",
        fmt(p?.result ?? 0),
        { v: fmtPct(p?.pctToDate ?? null), tone: achTone(p?.pctToDate ?? null), bold: true },
        p?.planMonth != null ? fmt(p.planMonth) : "–",
        p?.forecast != null ? fmt(p.forecast) : "–",
        { v: pctNg(s.quality.rate), tone: ngTone(s.quality.rate) },
        { v: st[0], tone: st[1] },
      ];
    }),
    total: ["Total", planSd ? fmt(planSd) : "–", fmt(act), fmtPct(ach), "", "", pctNg(rate), ""],
  };

  const slides: Slide[] = [
    { kind: "cover", eyebrow: "Laporan produksi · Modul QA", title: "Produksi QA", period: r.label, info: [["Data s/d", tglPanjang(asOf)], ["Result", `${fmtShort(act)} pcs`], ["Achievement", fmtPct(ach)], ["NG rate", pctNg(rate)]] },
    {
      kind: "kpi",
      title: "Ringkasan bulan ini",
      sub: `Data s/d ${tglPanjang(asOf)} · hari kerja ke-${hariKe}`,
      kpis: [
        { label: "Result", value: fmt(act), sub: planSd ? `pcs · plan s/d ${fmt(planSd)}` : "pcs" },
        { label: "Achievement", value: fmtPct(ach), sub: "Result ÷ plan s/d", tone: achTone(ach) },
        { label: "NG rate", value: pctNg(rate), sub: `NG ${fmt(ng)} pcs`, tone: ngTone(rate) },
        { label: "Section tertinggal", value: `${behind.length} / ${withPlan.length}`, sub: "Section dengan plan", tone: behind.length ? "bad" : "good" },
      ],
      points,
    },
    {
      kind: "chart",
      title: "Result harian vs plan",
      sub: "Total semua section QA",
      charts: [
        { title: "Per hari (pcs)", cats, series: [{ name: "Result", values: harian.map((h) => h.act), color: PAL.red, kind: "bar" }, { name: "Plan", values: harian.map((h) => h.plan || null), color: PAL.navy, kind: "line" }] },
        { title: "Kumulatif (pcs)", cats, series: [{ name: "Plan", values: kum.map((k) => k.p), color: PAL.plan, kind: "line", dash: true }, { name: "Result", values: kum.map((k) => k.a), color: PAL.red, kind: "line" }] },
      ],
    },
    tabelSection,
    {
      kind: "chart",
      title: "Pencapaian dan kualitas per section",
      sub: "Achievement dibanding plan s/d, dan NG rate",
      charts: [
        { title: "Achievement (%)", cats: withPlan.map((s) => s.def.name), series: [{ name: "Achievement", values: withPlan.map((s) => P(s).pctToDate ?? 0), color: PAL.navy, kind: "bar" }], pct: true, horizontal: true },
        { title: "NG per jenis (pcs)", cats: topNg.map(([n]) => n), series: [{ name: "NG", values: topNg.map(([, v]) => v), color: PAL.red, kind: "bar" }], horizontal: true },
      ],
    },
    ...pecahTabel(
      {
        kind: "table",
        title: "Part dengan produksi terbanyak",
        sub: "12 part teratas bulan ini",
        cols: [
          { label: "Part", w: 2.2 },
          { label: "Kategori", w: 2.6 },
          { label: "Qty", w: 1.5, align: "r" },
          { label: "Lembur", w: 1.3, align: "r" },
          { label: "NG", w: 1.1, align: "r" },
          { label: "NG rate", w: 1.1, align: "r" },
          { label: "NG terbanyak", w: 2.3 },
        ],
        rows: parts.map(({ p }): Cell[] => [{ v: p.part, bold: true }, p.category, fmt(p.qty), p.qtyOt ? fmt(p.qtyOt) : "–", fmt(p.ng), { v: pctNg(p.rate), tone: ngTone(p.rate) }, p.topNg || "–"]),
      },
      12,
    ),
    {
      kind: "closing",
      title: "Kesimpulan dan tindak lanjut",
      points: [
        ...points,
        { head: "Tindak lanjut", text: behind.length ? `Cek kapasitas dan lembur untuk ${behind.map((s) => s.def.name).join(", ")} supaya plan bulan ini tercapai.` : "Pertahankan kecepatan produksi sampai akhir bulan.", tone: "brand" },
      ],
    },
  ];
  return { modul: "QA", judul: "Laporan Produksi QA", periode: r.label, file: `Presentasi-QA-${r.month}.pptx`, slides };
}
