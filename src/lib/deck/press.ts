import type { LaporanPress } from "../press/excel";
import { achTone, fmt, fmtPct, fmtShort, pecahTabel, PAL, type Deck, type Point, type Slide } from "./types";

const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const namaBulan = (b: string) => `${BULAN[Number(b.slice(5, 7)) - 1]} ${b.slice(0, 4)}`;
const tglPanjang = (d: string) => `${Number(d.slice(8))} ${BULAN[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}`;

/** Presentasi bulanan Press (data sama dengan laporan Excel). */
export function deckPress(r: LaporanPress): Deck {
  const periode = namaBulan(r.bulan);
  const planSd = r.rows.reduce((a, x) => a + x.planSd, 0);
  const act = r.rows.reduce((a, x) => a + x.actualSd, 0);
  const planBulan = r.rows.reduce((a, x) => a + x.planBulan, 0);
  const ach = planSd ? act / planSd : null;
  const jamN = r.rows.reduce((a, x) => a + x.jamNormal, 0);
  const jamOt = r.rows.reduce((a, x) => a + x.jamOt, 0);
  const S = r.stok.reduce((a, x) => ({ awal: a.awal + x.awal, kirim: a.kirim + x.kirim, akhir: a.akhir + x.akhir, result: a.result + x.result }), { awal: 0, kirim: 0, akhir: 0, result: 0 });
  const open = r.pdca.filter((m) => m.status === "open");
  const mcAch = r.rows.filter((x) => x.planSd > 0).map((x) => ({ x, a: x.actualSd / x.planSd }));
  const rendah = [...mcAch].sort((a, b) => a.a - b.a).slice(0, 3);
  const capai = mcAch.filter((m) => m.a >= 1).length;
  const mati = r.rows.flatMap((x) => x.hari.filter((h) => h.mati && h.tanggal <= r.sd).map((h) => ({ x, h })));
  const tanpaPenyebab = r.rows.reduce((a, x) => a + x.tanpaPenyebab, 0);

  // Harian semua MC
  const harian = r.days.map((d, i) => ({
    d,
    plan: r.rows.reduce((a, x) => a + x.hari[i].plan, 0),
    act: d <= r.sd && r.rows.some((x) => x.hari[i].actual != null) ? r.rows.reduce((a, x) => a + (x.hari[i].actual ?? 0), 0) : null,
  }));
  let cp = 0,
    ca = 0;
  const kum = harian.map((h) => {
    cp += h.plan;
    if (h.act != null) ca += h.act;
    return { p: cp, a: h.act != null ? ca : null };
  });
  const cats = r.days.map((d) => String(Number(d.slice(8))));

  const points: Point[] = [
    { head: "Pencapaian", text: `Result ${fmt(act)} pcs dari plan s/d ${fmt(planSd)} pcs (${fmtPct(ach)}). ${act < planSd ? `Kurang ${fmtShort(planSd - act)} pcs.` : `Lebih ${fmtShort(act - planSd)} pcs.`}`, tone: achTone(ach) },
    { head: "Mesin", text: `${capai} dari ${mcAch.length} MC capai plan. Paling jauh dari plan: ${rendah.map((m) => `${m.x.mesin.kode} (${fmtPct(m.a)})`).join(", ") || "-"}.`, tone: capai === mcAch.length ? "good" : "warn" },
    { head: "Stok & kirim", text: `Stok akhir ${fmt(S.akhir)} pcs. Kirim ke Barrel ${fmt(S.kirim)} pcs dalam ${r.kirim.length} kiriman.`, tone: "violet" },
    { head: "Kondisi MC", text: mati.length ? `${mati.length} hari MC mati di ${new Set(mati.map((m) => m.x.mesin.id)).size} mesin.` : "Tidak ada MC mati bulan ini.", tone: mati.length ? "bad" : "good" },
  ];

  const slides: Slide[] = [
    { kind: "cover", eyebrow: "Laporan produksi · Modul Press", title: "Produksi Press", period: periode, info: [["Data s/d", tglPanjang(r.sd)], ["Result", `${fmtShort(act)} pcs`], ["Achievement", fmtPct(ach)], ["Plan PPIC", r.revisi == null ? "Belum diisi" : r.revisi === 0 ? "Plan Awal" : `Eksekusi rev ${r.revisi}`]] },
    {
      kind: "kpi",
      title: "Ringkasan bulan ini",
      sub: `Data s/d ${tglPanjang(r.sd)} · plan bulan ${fmt(planBulan)} pcs`,
      kpis: [
        { label: "Result", value: fmt(act), sub: `pcs · plan s/d ${fmt(planSd)}` },
        { label: "Achievement", value: fmtPct(ach), sub: "Result ÷ plan s/d", tone: achTone(ach) },
        { label: "Stok Press akhir", value: fmt(S.akhir), sub: `Kirim ke Barrel ${fmtShort(S.kirim)} pcs`, tone: "violet" },
        { label: "Jam kerja MC", value: fmt(jamN + jamOt), sub: `Normal ${fmt(jamN)} · OT ${fmt(jamOt)} jam` },
      ],
      points,
    },
    {
      kind: "chart",
      title: "Result harian vs plan",
      sub: "Semua MC · batang = result, garis = plan",
      charts: [
        { title: "Per hari (pcs)", cats, series: [{ name: "Result", kind: "bar", color: PAL.red, values: harian.map((h) => h.act) }, { name: "Plan", kind: "line", color: PAL.navy, values: harian.map((h) => h.plan || null) }] },
        { title: "Kumulatif (pcs)", cats, series: [{ name: "Plan kumulatif", kind: "line", color: PAL.plan, values: kum.map((k) => k.p) }, { name: "Result kumulatif", kind: "line", color: PAL.red, values: kum.map((k) => k.a) }] },
      ],
    },
    {
      kind: "chart",
      title: "Pencapaian per mesin",
      sub: "Result ÷ plan s/d tanggal data, diurutkan dari tertinggi",
      charts: [{ title: "Achievement per MC", pct: true, horizontal: true, cats: [...mcAch].sort((a, b) => b.a - a.a).map((m) => `${m.x.mesin.kode} · ${m.x.type}`), series: [{ name: "Achievement", kind: "bar", color: PAL.red, values: [...mcAch].sort((a, b) => b.a - a.a).map((m) => Math.round(m.a * 1000) / 1000) }] }],
    },
    ...pecahTabel(
      {
        kind: "table",
        title: "Ringkasan per mesin",
        sub: `s/d ${tglPanjang(r.sd)}`,
        cols: [
          { label: "MC", w: 0.8 },
          { label: "Type", w: 1.1 },
          { label: "Operator", w: 1.6 },
          { label: "Plan s/d", w: 1.2, align: "r" },
          { label: "Result", w: 1.2, align: "r" },
          { label: "Ach.", w: 0.8, align: "r" },
          { label: "Jam N / OT", w: 1.1, align: "r" },
          { label: "Hari mati", w: 0.8, align: "c" },
          { label: "Kirim Barrel", w: 1.2, align: "r" },
          { label: "Stok akhir", w: 1.2, align: "r" },
        ],
        rows: r.rows.map((x) => {
          const st = r.stok.find((s) => s.mesin.id === x.mesin.id);
          const a = x.planSd ? x.actualSd / x.planSd : null;
          return [
            { v: x.mesin.kode, bold: true },
            x.type || "-",
            x.operator ?? "-",
            fmt(x.planSd),
            { v: fmt(x.actualSd), bold: true },
            { v: fmtPct(a), tone: achTone(a), bold: true },
            `${fmt(x.jamNormal)} / ${fmt(x.jamOt)}`,
            x.hariMati ? { v: String(x.hariMati), tone: "bad", bold: true } : "–",
            st?.kirim ? { v: fmt(st.kirim), tone: "violet" } : "–",
            st ? { v: fmt(st.akhir), tone: st.akhir < 0 ? "bad" : undefined } : "–",
          ];
        }),
        total: [{ v: "Total", bold: true }, "", "", fmt(planSd), fmt(act), { v: fmtPct(ach), tone: achTone(ach) }, `${fmt(jamN)} / ${fmt(jamOt)}`, String(r.rows.reduce((a, x) => a + x.hariMati, 0)), fmt(S.kirim), fmt(S.akhir)],
      },
      12,
    ),
  ];

  // Stok per type
  const tipe = new Map<string, { result: number; kirim: number; akhir: number }>();
  for (const x of r.stok) {
    const k = x.type || "-";
    const t = tipe.get(k) ?? { result: 0, kirim: 0, akhir: 0 };
    t.result += x.result;
    t.kirim += x.kirim;
    t.akhir += x.akhir;
    tipe.set(k, t);
  }
  const tl = [...tipe.entries()].sort((a, b) => b[1].akhir - a[1].akhir);
  slides.push({
    kind: "chart",
    title: "Stok Press dan kirim ke Barrel",
    sub: `Stok awal ${fmt(S.awal)} + result ${fmt(S.result)} − kirim ${fmt(S.kirim)} = stok akhir ${fmt(S.akhir)} pcs`,
    charts: [{ title: "Per type (pcs)", cats: tl.map(([k]) => k), series: [{ name: "Result", kind: "bar", color: PAL.red, values: tl.map(([, v]) => v.result) }, { name: "Kirim Barrel", kind: "bar", color: PAL.violet, values: tl.map(([, v]) => v.kirim) }, { name: "Stok akhir", kind: "bar", color: PAL.navy, values: tl.map(([, v]) => v.akhir) }] }],
  });

  if (mati.length || r.pdca.length) {
    const kode = new Map(r.rows.map((x) => [x.mesin.id, x.mesin.kode]));
    const rows = [
      ...mati.sort((a, b) => a.h.tanggal.localeCompare(b.h.tanggal)).map(({ x, h }) => [tglPanjang(h.tanggal), { v: x.mesin.kode, bold: true }, { v: "MC mati", tone: "bad" as const, bold: true }, h.penyebab ?? "Penyebab belum diisi", "–"]),
      ...[...r.pdca].sort((a, b) => (a.status === b.status ? b.id - a.id : a.status === "open" ? -1 : 1)).map((m) => [tglPanjang(m.tanggal_mulai), { v: m.mesin_id ? (kode.get(m.mesin_id) ?? "-") : "Umum", bold: true }, { v: `PDCA #${m.id}`, tone: "brand" as const, bold: true }, m.judul, { v: m.status === "close" ? "Close" : "Open", tone: m.status === "close" ? ("good" as const) : ("warn" as const), bold: true }]),
    ];
    slides.push(...pecahTabel({ kind: "table", title: "MC mati dan masalah", sub: `${mati.length} hari MC mati · ${open.length} PDCA open`, cols: [{ label: "Tanggal", w: 1.5 }, { label: "MC", w: 0.9 }, { label: "Jenis", w: 1.2 }, { label: "Masalah / penyebab", w: 5.5 }, { label: "Status", w: 0.9, align: "c" }], rows }, 12));
  }

  slides.push({
    kind: "closing",
    title: "Kesimpulan dan tindak lanjut",
    points: [
      { head: ach != null && ach >= 1 ? "Plan tercapai" : `Achievement ${fmtPct(ach)}`, text: act < planSd ? `Kekurangan ${fmtShort(planSd - act)} pcs perlu dikejar di sisa hari kerja bulan ini.` : "Pertahankan ritme produksi sampai akhir bulan.", tone: achTone(ach) },
      { head: "Fokus mesin", text: rendah.length ? `${rendah.map((m) => m.x.mesin.kode).join(", ")} paling jauh dari plan. Cek penyebab dan buat PDCA bila perlu.` : "Semua mesin sesuai plan.", tone: "warn" },
      { head: "Stok dan pengiriman", text: `Stok Press ${fmtShort(S.akhir)} pcs siap dikirim ke Barrel. Jaga stok sesuai kebutuhan Barrel.`, tone: "brand" },
      { head: "Kelengkapan data", text: tanpaPenyebab ? `${tanpaPenyebab} hari di bawah plan belum ada penyebabnya. Leader perlu melengkapi.` : `Semua hari di bawah plan sudah ada penyebabnya. PDCA open: ${open.length}.`, tone: tanpaPenyebab ? "bad" : "good" },
    ],
  });
  return { modul: "Modul Press", judul: "Laporan Press", periode, file: `Presentasi-Press-${r.bulan}.pptx`, slides };
}
