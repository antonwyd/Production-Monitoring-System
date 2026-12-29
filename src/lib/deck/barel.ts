import type { LaporanBarel } from "../barel/data";
import { sebabTxt } from "../barel/excel";
import { jamDariMc, LINE_LABEL, LINES, type Line } from "../barel/logic";
import type { MasalahLengkap } from "../press/pdca";
import { achTone, fmt, fmtPct, fmtShort, pecahTabel, PAL, type Deck, type Slide } from "./types";

const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const namaBulan = (b: string) => `${BULAN[Number(b.slice(5, 7)) - 1]} ${b.slice(0, 4)}`;
const tglPanjang = (d: string) => `${Number(d.slice(8))} ${BULAN[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}`;

/** Presentasi bulanan Barrel (data sama dengan laporan Excel/PDF Barrel). */
export function deckBarel(r: LaporanBarel, pdca: MasalahLengkap[]): Deck {
  const periode = namaBulan(r.bulan);
  const sum = (f: (L: Line) => number) => LINES.reduce((a, L) => a + f(L), 0);
  const act = sum((L) => r.lines[L].r.act);
  const planSd = sum((L) => r.lines[L].r.execSd);
  const ach = planSd ? act / planSd : null;
  const jamN = sum((L) => jamDariMc(r.lines[L].r.mcReg, r.lines[L].setting?.mc_per_jam) ?? 0);
  const jamOt = sum((L) => jamDariMc(r.lines[L].r.mcOt, r.lines[L].setting?.mc_per_jam) ?? 0);
  const tidak = LINES.flatMap((L) => r.lines[L].hari.filter((h) => h.tanggal <= r.sd && h.status === "tidak").map((h) => ({ L, h, s: sebabTxt(r, L, h) })));
  const nMasalah = tidak.filter((x) => x.s.sebab === "Masalah").length;
  const nOther = tidak.filter((x) => x.s.sebab === "Other job").length;
  const nBelum = tidak.filter((x) => x.s.sebab === "Belum diisi").length;
  const open = pdca.filter((m) => m.status === "open").length;
  const lineAch = (L: Line) => (r.lines[L].r.execSd ? r.lines[L].r.act / r.lines[L].r.execSd : null);

  const slides: Slide[] = [
    { kind: "cover", eyebrow: "Laporan produksi · Modul Barrel", title: "Produksi Barrel", period: periode, info: [["Data s/d", tglPanjang(r.sd)], ["Total produksi", `${fmtShort(act)} pcs`], ["Achievement", fmtPct(ach)], ["Hari kerja", `${r.lines.kakei.r.hariKerjaSd} dari ${r.lines.kakei.r.hariKerja}`]] },
    {
      kind: "kpi",
      title: "Ringkasan bulan ini",
      sub: `Kakeishiki dan Jiki · data s/d ${tglPanjang(r.sd)}`,
      kpis: [
        { label: "Total produksi", value: fmt(act), sub: `pcs · plan s/d ${fmt(planSd)}` },
        { label: "Achievement", value: fmtPct(ach), sub: "Actual ÷ plan s/d", tone: achTone(ach) },
        { label: "Jam kerja", value: fmt(jamN), sub: `jam normal · OT ${fmt(jamOt)} jam` },
        { label: "Hari tidak target", value: String(tidak.length), sub: `${nMasalah} masalah · ${nOther} other job`, tone: tidak.length ? "bad" : "good" },
      ],
      points: [
        ...LINES.map((L) => ({ head: LINE_LABEL[L], text: `${fmt(r.lines[L].r.act)} pcs dari plan ${fmt(r.lines[L].r.execSd)} (${fmtPct(lineAch(L))}). ${r.lines[L].r.hariTarget} hari target, ${r.lines[L].r.hariTidak} hari tidak.`, tone: achTone(lineAch(L)) })),
        { head: "Sebab tidak target", text: tidak.length ? `${nMasalah} karena masalah, ${nOther} karena other job${nBelum ? `, ${nBelum} belum diisi` : ""}.` : "Semua hari kerja tercapai.", tone: nBelum ? ("bad" as const) : ("warn" as const) },
        { head: "PDCA", text: `${open} masalah masih open, ${pdca.length - open} sudah close.`, tone: open ? ("warn" as const) : ("good" as const) },
      ],
    },
  ];

  for (const L of LINES) {
    const hari = r.lines[L].hari.filter((h) => h.kerja || h.mcReg + h.mcOt > 0);
    const cats = hari.map((h) => String(Number(h.tanggal.slice(8))));
    let cp = 0,
      ca = 0;
    const kum = hari.map((h) => {
      cp += h.execPcs;
      if (h.tanggal <= r.sd) ca += h.act;
      return { p: cp, a: h.tanggal <= r.sd ? ca : null };
    });
    slides.push({
      kind: "chart",
      title: `${LINE_LABEL[L]}: plan vs actual`,
      sub: `${fmt(r.lines[L].r.act)} pcs · ${fmtPct(lineAch(L))} dari plan s/d · plan ${fmt(r.lines[L].r.planBulan)} pcs/bulan`,
      charts: [
        { title: "Per hari (pcs)", cats, series: [{ name: "Actual", kind: "bar", color: L === "kakei" ? PAL.red : "2563EB", values: hari.map((h) => (h.tanggal <= r.sd ? Math.round(h.act) : null)) }, { name: "Plan", kind: "line", color: PAL.navy, values: hari.map((h) => Math.round(h.execPcs)) }] },
        { title: "Kumulatif (pcs)", cats, series: [{ name: "Plan kumulatif", kind: "line", color: PAL.plan, values: kum.map((k) => Math.round(k.p)) }, { name: "Actual kumulatif", kind: "line", color: L === "kakei" ? PAL.red : "2563EB", values: kum.map((k) => (k.a == null ? null : Math.round(k.a))) }] },
      ],
    });
  }

  if (tidak.length)
    slides.push(
      ...pecahTabel(
        {
          kind: "table",
          title: "Hari tidak target dan sebabnya",
          sub: `${tidak.length} hari · ${nMasalah} masalah · ${nOther} other job${nBelum ? ` · ${nBelum} belum diisi` : ""}`,
          cols: [{ label: "Tanggal", w: 1.4 }, { label: "Line", w: 1.2 }, { label: "Plan M/c", w: 0.9, align: "r" }, { label: "M/c normal", w: 1.0, align: "r" }, { label: "Loss pcs", w: 1.1, align: "r" }, { label: "Sebab", w: 1.1 }, { label: "Keterangan", w: 3.4 }, { label: "PDCA", w: 1.1 }],
          rows: [...tidak]
            .sort((a, b) => a.h.tanggal.localeCompare(b.h.tanggal))
            .map(({ L, h, s }) => [tglPanjang(h.tanggal), { v: LINE_LABEL[L], bold: true }, fmt(h.execMc), { v: fmt(h.mcReg), tone: "bad" as const, bold: true }, fmt(Math.max(0, h.execPcs - h.act)), { v: s.sebab, tone: s.sebab === "Masalah" ? ("bad" as const) : s.sebab === "Other job" ? ("warn" as const) : ("muted" as const), bold: true }, s.ket || "-", { v: s.pdca || "-", tone: s.pdca.includes("Open") || s.pdca.startsWith("Belum") ? ("bad" as const) : s.pdca.includes("Close") ? ("good" as const) : ("muted" as const) }]),
        },
        12,
      ),
    );

  const top = (k: "kakei" | "jiki") =>
    r.rekap
      .map((x) => ({ n: `${x.t.type} ${x.t.d}`.trim(), v: x.act[k] }))
      .filter((x) => x.v > 0)
      .sort((a, b) => b.v - a.v)
      .slice(0, 10);
  const pk = top("kakei");
  const pj = top("jiki");
  slides.push({
    kind: "chart",
    title: "Produksi per part",
    sub: "Part terbanyak per line bulan ini (pcs, normal + OT)",
    charts: [
      { title: "Kakeishiki", horizontal: true, cats: pk.map((p) => p.n), series: [{ name: "Kakeishiki", kind: "bar", color: PAL.red, values: pk.map((p) => Math.round(p.v)) }] },
      { title: "Jiki", horizontal: true, cats: pj.map((p) => p.n), series: [{ name: "Jiki", kind: "bar", color: "2563EB", values: pj.map((p) => Math.round(p.v)) }] },
    ],
  });

  const lemah = LINES.filter((L) => (lineAch(L) ?? 1) < 1).map((L) => LINE_LABEL[L]);
  slides.push({
    kind: "closing",
    title: "Kesimpulan dan tindak lanjut",
    points: [
      { head: ach != null && ach >= 1 ? "Plan tercapai" : `Achievement ${fmtPct(ach)}`, text: act < planSd ? `Kekurangan ${fmtShort(planSd - act)} pcs${lemah.length ? `, terutama di ${lemah.join(" dan ")}` : ""}.` : "Pertahankan ritme produksi sampai akhir bulan.", tone: achTone(ach) },
      { head: "Hari tidak target", text: tidak.length ? `${tidak.length} hari: ${nMasalah} masalah, ${nOther} other job. Masalah wajib punya PDCA sampai close.` : "Tidak ada hari tidak target.", tone: tidak.length ? "warn" : "good" },
      { head: "Kelengkapan data", text: nBelum ? `${nBelum} hari tidak target belum diisi sebabnya. Leader perlu melengkapi di Input Harian.` : "Semua hari tidak target sudah ada sebabnya.", tone: nBelum ? "bad" : "good" },
      { head: "PDCA", text: open ? `${open} masalah masih open. Pastikan Check efektif lalu Close.` : "Tidak ada PDCA yang masih open.", tone: open ? "warn" : "good" },
    ],
  });
  return { modul: "Modul Barrel", judul: "Laporan Barrel", periode, file: `Presentasi-Barrel-${r.bulan}.pptx`, slides };
}
