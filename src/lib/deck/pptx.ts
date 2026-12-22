import "server-only";
import JSZip from "jszip";
import PptxGenJS from "pptxgenjs";
import { LOGO_PNG_BASE64, LOGO_RATIO } from "../logo";
import { H, PAL, toneBg, toneFg, W, type Cell, type Chart, type Deck, type Slide } from "./types";

// Render Deck ke PowerPoint (grafik PowerPoint asli, bisa diedit). Tata letak = DeckPreview.tsx.

const FONT = "Calibri";
const LOGO = `image/png;base64,${LOGO_PNG_BASE64}`;
const M = 0.6; // margin kiri/kanan

function cellOf(c: Cell) {
  return typeof c === "string" ? { v: c, tone: undefined, bold: false } : { v: c.v, tone: c.tone, bold: !!c.bold };
}

/** Cincin bearing sebagai motif (cover & penutup). */
function rings(pres: PptxGenJS, s: PptxGenJS.Slide) {
  const cx = 11.2,
    cy = 3.75;
  for (const [r, c, t] of [
    [3.4, PAL.navy2, 0],
    [2.6, PAL.navy, 0],
    [2.2, PAL.navy2, 0],
    [1.3, PAL.navy, 0],
  ] as const)
    s.addShape(pres.ShapeType.ellipse, { x: cx - r, y: cy - r, w: r * 2, h: r * 2, fill: { color: c, transparency: t }, line: { color: PAL.navy3, width: 0.75 } });
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const r = 2.4;
    s.addShape(pres.ShapeType.ellipse, { x: cx + Math.cos(a) * r - 0.3, y: cy + Math.sin(a) * r - 0.3, w: 0.6, h: 0.6, fill: { color: PAL.navy3 }, line: { color: "475569", width: 0.5 } });
  }
}

function frame(pres: PptxGenJS, d: Deck, title: string, sub: string | undefined, no: number) {
  const s = pres.addSlide();
  s.background = { color: PAL.white };
  s.addText(d.modul.toUpperCase(), { x: M, y: 0.42, w: 8, h: 0.3, fontFace: FONT, fontSize: 11, bold: true, color: PAL.red, charSpacing: 3, margin: 0, isTextBox: true });
  s.addText(title, { x: M, y: 0.72, w: W - 2 * M, h: 0.62, fontFace: FONT, fontSize: 28, bold: true, color: PAL.ink, margin: 0, isTextBox: true });
  if (sub) s.addText(sub, { x: M, y: 1.34, w: W - 2 * M, h: 0.34, fontFace: FONT, fontSize: 13, color: PAL.muted, margin: 0, isTextBox: true });
  s.addImage({ data: LOGO, x: M, y: H - 0.52, w: 0.26 * LOGO_RATIO, h: 0.26 });
  s.addText(`${d.judul} · ${d.periode}`, { x: M + 1.0, y: H - 0.52, w: 8, h: 0.26, fontFace: FONT, fontSize: 10, color: PAL.faint, margin: 0, valign: "middle", isTextBox: true });
  s.addText(String(no), { x: W - M - 1, y: H - 0.52, w: 1, h: 0.26, fontFace: FONT, fontSize: 10, color: PAL.faint, align: "right", margin: 0, valign: "middle", isTextBox: true });
  return s;
}

function addChart(pres: PptxGenJS, s: PptxGenJS.Slide, c: Chart, x: number, y: number, w: number, h: number) {
  s.addShape(pres.ShapeType.roundRect, { x, y, w, h, fill: { color: PAL.white }, line: { color: PAL.line, width: 0.75 }, rectRadius: 0.08 });
  s.addText(c.title, { x: x + 0.25, y: y + 0.18, w: w - 0.5, h: 0.32, fontFace: FONT, fontSize: 14, bold: true, color: PAL.ink, margin: 0, isTextBox: true });
  const base = {
    x: x + 0.1,
    y: y + 0.55,
    w: w - 0.2,
    h: h - 0.65,
    catAxisLabelColor: PAL.muted,
    valAxisLabelColor: PAL.muted,
    catAxisLabelFontSize: 10,
    valAxisLabelFontSize: 10,
    catAxisLabelFontFace: FONT,
    valAxisLabelFontFace: FONT,
    valGridLine: { color: PAL.line, size: 0.5 },
    catGridLine: { style: "none" as const },
    catAxisLineShow: true,
    catAxisLineColor: PAL.line,
    valAxisLineShow: false,
    valAxisMinVal: 0,
    valAxisLabelFormatCode: c.pct ? "0%" : "#,##0",
    showLegend: c.series.length > 1,
    legendPos: "t" as const,
    legendFontSize: 10,
    legendFontFace: FONT,
    legendColor: PAL.text,
  };
  const data = (ser: Chart["series"]) => ser.map((x) => ({ name: x.name, labels: c.cats, values: x.values.map((v) => (v == null ? null : v)) as number[] }));
  const bars = c.series.filter((x) => x.kind === "bar");
  const lines = c.series.filter((x) => x.kind === "line");
  if (bars.length && lines.length) {
    s.addChart(
      [
        { type: pres.ChartType.bar, data: data(bars), options: { barDir: "col", barGapWidthPct: 45, chartColors: bars.map((b) => b.color) } },
        { type: pres.ChartType.line, data: data(lines), options: { chartColors: lines.map((l) => l.color), lineSize: 2.25, lineDataSymbol: "none", lineDash: lines[0].dash ? "dash" : "solid" } },
      ] as never,
      base as never,
    );
  } else if (bars.length) {
    s.addChart(pres.ChartType.bar, data(bars), { ...base, barDir: c.horizontal ? "bar" : "col", barGapWidthPct: 45, chartColors: bars.map((b) => b.color), showValue: c.horizontal, dataLabelFormatCode: c.pct ? "0%" : "#,##0", dataLabelFontSize: 9, dataLabelColor: PAL.text, dataLabelPosition: "outEnd", catAxisOrientation: c.horizontal ? "maxMin" : "minMax" } as never);
  } else {
    s.addChart(pres.ChartType.line, data(lines), { ...base, chartColors: lines.map((l) => l.color), lineSize: 2.5, lineDataSymbol: "none" } as never);
  }
}

function slideOf(pres: PptxGenJS, d: Deck, sl: Slide, no: number) {
  if (sl.kind === "cover") {
    const s = pres.addSlide();
    s.background = { color: PAL.navy };
    rings(pres, s);
    s.addShape(pres.ShapeType.roundRect, { x: M, y: 0.6, w: 2.75, h: 0.95, fill: { color: PAL.white }, line: { color: PAL.white, width: 0 }, rectRadius: 0.1 });
    s.addImage({ data: LOGO, x: M + 0.2, y: 0.72, w: 0.71 * LOGO_RATIO, h: 0.71 });
    s.addText(sl.eyebrow.toUpperCase(), { x: M, y: 2.45, w: 8, h: 0.35, fontFace: FONT, fontSize: 13, bold: true, color: PAL.redSoft, charSpacing: 4, margin: 0, isTextBox: true });
    s.addText(sl.title, { x: M, y: 2.85, w: 8.2, h: 1.0, fontFace: FONT, fontSize: 44, bold: true, color: PAL.white, margin: 0, isTextBox: true });
    s.addText(sl.period, { x: M, y: 3.85, w: 8, h: 0.55, fontFace: FONT, fontSize: 24, color: "CBD5E1", margin: 0, isTextBox: true });
    sl.info.forEach(([k, v], i) => {
      const x = M + i * 2.6;
      s.addText(k.toUpperCase(), { x, y: 5.75, w: 2.4, h: 0.25, fontFace: FONT, fontSize: 10, bold: true, color: PAL.faint, charSpacing: 2, margin: 0, isTextBox: true });
      s.addText(v, { x, y: 6.02, w: 2.4, h: 0.4, fontFace: FONT, fontSize: 16, bold: true, color: PAL.white, margin: 0, isTextBox: true });
    });
    return;
  }
  if (sl.kind === "closing") {
    const s = pres.addSlide();
    s.background = { color: PAL.navy };
    s.addText(d.modul.toUpperCase(), { x: M, y: 0.6, w: 8, h: 0.3, fontFace: FONT, fontSize: 11, bold: true, color: PAL.redSoft, charSpacing: 3, margin: 0, isTextBox: true });
    s.addText(sl.title, { x: M, y: 0.9, w: W - 2 * M, h: 0.7, fontFace: FONT, fontSize: 32, bold: true, color: PAL.white, margin: 0, isTextBox: true });
    const n = sl.points.length;
    const cols = n > 4 ? 3 : 2;
    const gw = (W - 2 * M - (cols - 1) * 0.3) / cols;
    const rowsN = Math.ceil(n / cols);
    const gh = Math.min(2.2, (5.0 - (rowsN - 1) * 0.3) / rowsN);
    sl.points.forEach((p, i) => {
      const x = M + (i % cols) * (gw + 0.3);
      const y = 1.95 + Math.floor(i / cols) * (gh + 0.3);
      s.addShape(pres.ShapeType.roundRect, { x, y, w: gw, h: gh, fill: { color: PAL.navy2 }, line: { color: PAL.navy3, width: 0.75 }, rectRadius: 0.1 });
      s.addShape(pres.ShapeType.ellipse, { x: x + 0.3, y: y + 0.32, w: 0.42, h: 0.42, fill: { color: p.tone === "good" ? PAL.good : p.tone === "bad" ? PAL.bad : p.tone === "warn" ? "D97706" : PAL.red }, line: { color: PAL.navy2, width: 0 } });
      s.addText(String(i + 1), { x: x + 0.3, y: y + 0.32, w: 0.42, h: 0.42, fontFace: FONT, fontSize: 14, bold: true, color: PAL.white, align: "center", valign: "middle", margin: 0, isTextBox: true });
      s.addText(p.head, { x: x + 0.9, y: y + 0.28, w: gw - 1.15, h: 0.5, fontFace: FONT, fontSize: 17, bold: true, color: PAL.white, valign: "middle", margin: 0, isTextBox: true });
      s.addText(p.text, { x: x + 0.9, y: y + 0.82, w: gw - 1.15, h: gh - 1.0, fontFace: FONT, fontSize: 14, color: "CBD5E1", valign: "top", margin: 0, isTextBox: true });
    });
    s.addImage({ data: LOGO, x: W - M - 0.3 * LOGO_RATIO - 0.2, y: H - 0.75, w: 0.3 * LOGO_RATIO, h: 0.3, transparency: 0 });
    return;
  }
  const s = frame(pres, d, sl.title, sl.sub, no);
  const top = sl.sub ? 1.9 : 1.6;
  if (sl.kind === "kpi") {
    const n = sl.kpis.length;
    const gap = 0.3;
    const kw = (W - 2 * M - (n - 1) * gap) / n;
    sl.kpis.forEach((k, i) => {
      const x = M + i * (kw + gap);
      s.addShape(pres.ShapeType.roundRect, { x, y: top, w: kw, h: 1.75, fill: { color: toneBg(k.tone) }, line: { color: PAL.line, width: 0.75 }, rectRadius: 0.1 });
      s.addText(k.label.toUpperCase(), { x: x + 0.25, y: top + 0.2, w: kw - 0.5, h: 0.28, fontFace: FONT, fontSize: 10, bold: true, color: PAL.muted, charSpacing: 1, margin: 0, isTextBox: true });
      s.addText(k.value, { x: x + 0.25, y: top + 0.5, w: kw - 0.5, h: 0.7, fontFace: FONT, fontSize: n > 4 ? 26 : 30, bold: true, color: toneFg(k.tone), margin: 0, valign: "middle", fit: "shrink", isTextBox: true });
      if (k.sub) s.addText(k.sub, { x: x + 0.25, y: top + 1.2, w: kw - 0.5, h: 0.42, fontFace: FONT, fontSize: 11, color: PAL.muted, margin: 0, valign: "top", isTextBox: true });
    });
    const py = top + 2.15;
    s.addText("Poin penting", { x: M, y: py, w: 6, h: 0.36, fontFace: FONT, fontSize: 16, bold: true, color: PAL.ink, margin: 0, isTextBox: true });
    const n2 = sl.points.length;
    const avail = H - 0.75 - (py + 0.5);
    const rh = Math.min(0.78, avail / Math.max(1, n2));
    sl.points.forEach((p, i) => {
      const y = py + 0.55 + i * rh;
      s.addShape(pres.ShapeType.ellipse, { x: M, y: y + 0.04, w: 0.34, h: 0.34, fill: { color: toneFg(p.tone ?? "brand") }, line: { color: PAL.white, width: 0 } });
      s.addText(String(i + 1), { x: M, y: y + 0.04, w: 0.34, h: 0.34, fontFace: FONT, fontSize: 11, bold: true, color: PAL.white, align: "center", valign: "middle", margin: 0, isTextBox: true });
      s.addText([{ text: `${p.head}  `, options: { bold: true, color: PAL.ink } }, { text: p.text, options: { color: PAL.text } }], { x: M + 0.55, y, w: W - 2 * M - 0.55, h: rh - 0.08, fontFace: FONT, fontSize: 14, valign: "top", margin: 0, isTextBox: true });
    });
    return;
  }
  if (sl.kind === "chart") {
    const h = H - 0.75 - top;
    if (sl.charts.length === 1) addChart(pres, s, sl.charts[0], M, top, W - 2 * M, h);
    else {
      const cw = (W - 2 * M - 0.3) / 2;
      sl.charts.slice(0, 2).forEach((c, i) => addChart(pres, s, c, M + i * (cw + 0.3), top, cw, h));
    }
    return;
  }
  if (sl.kind === "table") {
    const tw = W - 2 * M;
    const sum = sl.cols.reduce((a, c) => a + c.w, 0);
    const colW = sl.cols.map((c) => (c.w / sum) * tw);
    const al = (a?: string) => (a === "r" ? "right" : a === "c" ? "center" : "left");
    const head = sl.cols.map((c) => ({ text: c.label, options: { bold: true, color: PAL.white, fill: { color: PAL.navy }, align: al(c.align), fontSize: 11 } }));
    const body = sl.rows.map((r, ri) =>
      r.map((c, ci) => {
        const x = cellOf(c);
        return { text: x.v, options: { color: toneFg(x.tone), bold: x.bold, align: al(sl.cols[ci]?.align), fill: { color: ri % 2 ? PAL.soft : PAL.white }, fontSize: 11 } };
      }),
    );
    const foot = sl.total ? [sl.total.map((c, ci) => ({ text: cellOf(c).v, options: { bold: true, color: PAL.ink, fill: { color: "F1F5F9" }, align: al(sl.cols[ci]?.align), fontSize: 11 } }))] : [];
    const rows = [head, ...body, ...foot];
    const rh = Math.min(0.36, (H - 0.8 - top) / rows.length);
    s.addTable(rows as never, { x: M, y: top, w: tw, colW, rowH: rh, fontFace: FONT, valign: "middle", margin: [0.02, 0.08, 0.02, 0.08], border: { type: "solid", pt: 0.5, color: PAL.line } });
  }
}

export async function deckPptx(d: Deck): Promise<Buffer> {
  const pres = new PptxGenJS();
  pres.layout = "LAYOUT_WIDE";
  pres.title = `${d.judul} ${d.periode}`;
  pres.company = "PT Takai Seiki Indonesia";
  pres.author = "Production Monitoring System";
  pres.theme = { headFontFace: FONT, bodyFontFace: FONT };
  d.slides.forEach((sl, i) => slideOf(pres, d, sl, i + 1));
  const out = (await pres.write({ outputType: "nodebuffer" })) as Buffer;
  // Buang entri folder di zip (sebagian layanan cloud gagal membuka file yang memilikinya).
  // pptxgenjs menulis entri folder di zip; salin hanya file supaya paket bersih.
  const src = await JSZip.loadAsync(out, { createFolders: false });
  const zip = new JSZip();
  // [Content_Types].xml harus menjadi entri pertama.
  const names = Object.keys(src.files).filter((n) => !src.files[n].dir).sort((a, b) => (a === "[Content_Types].xml" ? -1 : b === "[Content_Types].xml" ? 1 : 0));
  for (const n of names) zip.file(n, await src.files[n].async("uint8array"), { createFolders: false });
  return zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE", mimeType: "application/vnd.openxmlformats-officedocument.presentationml.presentation" });
}
