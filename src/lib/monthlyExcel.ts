import ExcelJS from "exceljs";
import JSZip from "jszip";
import { formatDateId, nowJakarta } from "./dates";
import { LOGO_PNG_BASE64, LOGO_RATIO } from "./logo";
import { monthShort, type MonthlyReport, type SectionReport } from "./monthly";

// Production Report bulanan (pengganti PPT ke Presdir) dalam Excel "premium":
//   Ringkasan  : kop, kartu KPI, tabel semua section + status, 2 grafik (Plan vs Result, % pencapaian)
//   1 sheet per section : kartu KPI, 1. Grafik (batang harian + garis kumulatif, seperti PPT),
//                         2. Daily Production, 3. Plan & Result (+ plan bulan depan), Catatan, 4. Rincian per part
//   Data Harian : hasil harian semua section dalam satu tabel (mudah difilter / dipivot)
// Grafik = grafik Excel asli (XML disisipkan, ExcelJS belum bisa membuat chart), jadi ikut berubah bila angka dikoreksi.

const C = {
  maroon: "9B1B1F",
  maroonDark: "6E1216",
  tint: "FBF1F1",
  ink: "1F2937",
  muted: "64748B",
  faint: "94A3B8",
  line: "E2E8F0",
  soft: "F8FAFC",
  off: "EAEFF5",
  gold: "D69E2E",
  slate: "475569",
  planBar: "CBD5E1",
  good: "047857",
  goodBg: "E7F6EF",
  warn: "B45309",
  warnBg: "FEF5E2",
  bad: "B91C1C",
  badBg: "FDECEC",
  white: "FFFFFF",
};
const argb = (hex: string) => ({ argb: `FF${hex}` });
const fill = (hex: string) => ({ type: "pattern" as const, pattern: "solid" as const, fgColor: argb(hex) });
/** Isian untuk conditional formatting: Excel membaca bgColor pada dxf. */
const cfFill = (hex: string) => ({ type: "pattern" as const, pattern: "solid" as const, fgColor: argb(hex), bgColor: argb(hex) });
const FONT = "Calibri";
const font = (o: Partial<ExcelJS.Font> & { hex?: string } = {}): Partial<ExcelJS.Font> => {
  const { hex, ...rest } = o;
  return { name: FONT, size: 10, color: argb(hex ?? C.ink), ...rest };
};
const hair = { style: "hair" as const, color: argb("CBD5E1") };
const thinLine = { style: "thin" as const, color: argb(C.line) };

const INT = '#,##0;[Red](#,##0);"–"';
const INT_SIGNED = '+#,##0;(#,##0);"–"';
const DEC1_SIGNED = '+#,##0.0;(#,##0.0);"–"';
const DEC1 = '#,##0.0;[Red](#,##0.0);"–"';
const PCT = '0.0%;[Red]-0.0%;"–"';
const PCT2 = '0.00%;[Red]-0.00%;"–"';
/** Keterangan sumber & pembuat sistem (permintaan Anton, 1 Des 2026). */
const SOURCE = "Data diunduh langsung dari QA Production Monitoring System";
const CREDIT = "System by Anton Wahyudi";
/** PIC laporan seperti di PPT (bisa diganti di sel kuning). */
const PIC = "Dian Kartika";
const HARI = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];

type Status = { label: string; fg: string; bg: string };
function statusOf(pct: number | null, hasPlan: boolean): Status {
  if (!hasPlan || pct == null) return { label: "Belum ada plan", fg: C.muted, bg: C.off };
  if (pct >= 1) return { label: "▲ Tercapai", fg: C.good, bg: C.goodBg };
  if (pct >= 0.95) return { label: "● Hampir", fg: C.warn, bg: C.warnBg };
  return { label: "▼ Kurang", fg: C.bad, bg: C.badBg };
}

const sheetName = (s: string) => s.replace(/[\\/?*[\]:]/g, " ").slice(0, 31);
const colL = (c: number) => {
  let s = "";
  for (let n = c; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
  return s;
};

// ---------- blok tampilan ----------

/** Kop: logo, judul, subjudul, info kanan, garis aksen merah tua. */
function kop(wb: ExcelJS.Workbook, ws: ExcelJS.Worksheet, o: { title: string; subtitle: string; note: string; info: [string, string][]; lastCol: number }) {
  const logo = wb.addImage({ base64: LOGO_PNG_BASE64, extension: "png" });
  ws.addImage(logo, { tl: { col: 1, row: 0.35 }, ext: { width: Math.round(46 * LOGO_RATIO), height: 46 } });
  ws.getRow(1).height = 30;
  ws.getRow(2).height = 18;
  ws.getRow(3).height = 16;
  const t = ws.getCell(1, 4);
  t.value = o.title;
  t.font = font({ size: 20, bold: true });
  t.alignment = { vertical: "bottom" };
  const s = ws.getCell(2, 4);
  s.value = o.subtitle;
  s.font = font({ size: 12, bold: true, hex: C.maroon });
  const n = ws.getCell(3, 4);
  n.value = o.note;
  n.font = font({ size: 9, italic: true, hex: C.muted });
  // info kanan (2 kolom terakhir): label abu kecil, nilai tebal
  o.info.forEach(([k, v], i) => {
    const kc = ws.getCell(i + 1, o.lastCol - 1);
    kc.value = k.toUpperCase();
    kc.font = font({ size: 8, bold: true, hex: C.faint });
    kc.alignment = { horizontal: "right", vertical: i === 0 ? "bottom" : "middle" };
    const vc = ws.getCell(i + 1, o.lastCol);
    vc.value = v;
    vc.font = font({ size: 10, bold: true });
    vc.alignment = { horizontal: "left", vertical: i === 0 ? "bottom" : "middle", indent: 1 };
  });
  ws.getRow(4).height = 5;
  for (let c = 1; c <= o.lastCol + 1; c++) ws.getCell(4, c).fill = fill(c <= 3 ? C.maroonDark : C.maroon);
  ws.getRow(5).height = 14;
  const cr = ws.getCell(5, o.lastCol);
  cr.value = {
    richText: [
      { text: `${SOURCE}  ·  `, font: font({ size: 8, italic: true, hex: C.muted }) },
      { text: CREDIT, font: font({ size: 8, bold: true, italic: true, hex: C.maroon }) },
    ],
  };
  cr.alignment = { horizontal: "right", vertical: "middle" };
}

/** Judul bagian: nomor dalam kotak merah + teks, garis bawah tipis sepanjang blok. */
function heading(ws: ExcelJS.Worksheet, row: number, from: number, to: number, no: string, text: string) {
  ws.getRow(row).height = 22;
  const b = ws.getCell(row, from);
  b.value = no ? `${no}   ${text}` : text;
  b.font = font({ size: 12, bold: true, hex: C.ink });
  b.alignment = { vertical: "middle" };
  for (let c = from; c <= to; c++) ws.getCell(row, c).border = { bottom: { style: "medium", color: argb(C.maroon) } };
}

/** Kartu KPI: 3 baris (label, angka besar, keterangan), aksen kiri merah tua. */
function tile(ws: ExcelJS.Worksheet, row: number, from: number, to: number, label: string, value: ExcelJS.CellValue, numFmt: string, sub: string, tone?: Status) {
  const bg = tone?.bg ?? C.soft;
  for (let r = row; r < row + 3; r++) {
    if (to > from) ws.mergeCells(r, from, r, to);
    for (let c = from; c <= to; c++) {
      const cell = ws.getCell(r, c);
      cell.fill = fill(bg);
      cell.border = { left: c === from ? { style: "thick", color: argb(tone?.fg ?? C.maroon) } : undefined };
    }
  }
  const l = ws.getCell(row, from);
  l.value = label.toUpperCase();
  l.font = font({ size: 8, bold: true, hex: C.muted });
  l.alignment = { vertical: "bottom", indent: 1 };
  const v = ws.getCell(row + 1, from);
  v.value = value ?? "–";
  v.numFmt = numFmt;
  v.font = font({ size: 18, bold: true, hex: tone?.fg ?? C.ink });
  v.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
  const s = ws.getCell(row + 2, from);
  s.value = sub;
  s.font = font({ size: 8, hex: C.muted });
  s.alignment = { vertical: "top", indent: 1 };
}

function head(c: ExcelJS.Cell, v: string, opts: { left?: boolean; dark?: boolean } = {}) {
  c.value = v;
  c.font = font({ size: 9, bold: true, hex: C.white });
  c.fill = fill(opts.dark ? C.maroonDark : C.maroon);
  c.alignment = { horizontal: opts.left ? "left" : "center", vertical: "middle", wrapText: true, indent: opts.left ? 1 : 0 };
  c.border = { left: { style: "thin", color: argb(C.maroonDark) }, right: { style: "thin", color: argb(C.maroonDark) }, top: { style: "thin", color: argb(C.maroonDark) }, bottom: { style: "thin", color: argb(C.maroonDark) } };
}

function body(c: ExcelJS.Cell, v: ExcelJS.CellValue, numFmt?: string, o: { bold?: boolean; hex?: string; bg?: string; left?: boolean } = {}) {
  c.value = v;
  if (numFmt) c.numFmt = numFmt;
  c.font = font({ size: 9.5, bold: o.bold, hex: o.hex });
  c.alignment = { horizontal: o.left ? "left" : numFmt ? "right" : "center", vertical: "middle", indent: o.left ? 1 : 0 };
  c.border = { bottom: hair };
  if (o.bg) c.fill = fill(o.bg);
}

function totalRow(ws: ExcelJS.Worksheet, row: number, from: number, to: number) {
  ws.getRow(row).height = 19;
  for (let c = from; c <= to; c++) {
    const cell = ws.getCell(row, c);
    cell.fill = fill(C.tint);
    cell.font = { ...font({ size: 9.5, bold: true }), ...(cell.font?.color ? { color: cell.font.color } : {}) };
    cell.border = { top: { style: "medium", color: argb(C.maroon) }, bottom: { style: "thin", color: argb(C.maroon) } };
  }
}

/** Warna % pencapaian (hijau ≥100%, kuning ≥95%, merah di bawahnya). */
function pctRules(ws: ExcelJS.Worksheet, ref: string) {
  ws.addConditionalFormatting({
    ref,
    rules: [
      { type: "expression", priority: 1, formulae: [`AND(ISNUMBER(${ref.split(":")[0].replace(/\$/g, "")}),${ref.split(":")[0].replace(/\$/g, "")}>=1)`], style: { fill: cfFill(C.goodBg), font: { color: argb(C.good), bold: true } } },
      { type: "expression", priority: 2, formulae: [`AND(ISNUMBER(${ref.split(":")[0].replace(/\$/g, "")}),${ref.split(":")[0].replace(/\$/g, "")}>=0.95)`], style: { fill: cfFill(C.warnBg), font: { color: argb(C.warn), bold: true } } },
      { type: "expression", priority: 3, formulae: [`AND(ISNUMBER(${ref.split(":")[0].replace(/\$/g, "")}),${ref.split(":")[0].replace(/\$/g, "")}<0.95)`], style: { fill: cfFill(C.badBg), font: { color: argb(C.bad), bold: true } } },
    ],
  });
}

function dataBar(ws: ExcelJS.Worksheet, ref: string, hex: string, max?: number) {
  ws.addConditionalFormatting({
    ref,
    rules: [
      {
        type: "dataBar",
        priority: 10,
        gradient: false,
        minLength: 0,
        maxLength: 100,
        cfvo: [{ type: "num", value: 0 }, max != null ? { type: "num", value: max } : { type: "max" }],
        color: argb(hex),
      } as unknown as ExcelJS.ConditionalFormattingRule,
    ],
  });
}

function pageSetup(ws: ExcelJS.Worksheet, title: string, fitHeight = 1) {
  ws.pageSetup = {
    orientation: "landscape",
    paperSize: 9,
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: fitHeight,
    horizontalCentered: true,
    margins: { left: 0.3, right: 0.3, top: 0.4, bottom: 0.45, header: 0.2, footer: 0.2 },
  };
  ws.headerFooter = { oddFooter: `&L&8&K64748BPT. Takai Seiki Indonesia · ${title}&C&8&K64748B${SOURCE} · &B${CREDIT}&B&R&8&K64748BHalaman &P / &N` };
}

// ---------- sel isian manual (kuning) ----------

const INPUT_BG = "FFF7D1";
function input(c: ExcelJS.Cell, v: ExcelJS.CellValue, numFmt?: string, o: { left?: boolean; bold?: boolean; wrap?: boolean } = {}) {
  c.value = v;
  if (numFmt) c.numFmt = numFmt;
  c.fill = fill(INPUT_BG);
  c.font = font({ size: 9.5, bold: o.bold ?? true, hex: "7C4A03" });
  c.alignment = { horizontal: o.left ? "left" : numFmt ? "right" : "center", vertical: "middle", indent: o.left ? 1 : 0, wrapText: !!o.wrap };
  const d = { style: "dotted" as const, color: argb(C.gold) };
  c.border = { top: d, left: d, bottom: d, right: d };
}

/** Warna huruf % pencapaian saja (untuk kartu KPI yang latarnya tetap). */
function pctFontRules(ws: ExcelJS.Worksheet, cell: string) {
  ws.addConditionalFormatting({
    ref: cell,
    rules: [
      { type: "expression", priority: 1, formulae: [`AND(ISNUMBER(${cell}),${cell}>=1)`], style: { font: { color: argb(C.good), bold: true } } },
      { type: "expression", priority: 2, formulae: [`AND(ISNUMBER(${cell}),${cell}>=0.95)`], style: { font: { color: argb(C.warn), bold: true } } },
      { type: "expression", priority: 3, formulae: [`AND(ISNUMBER(${cell}),${cell}<0.95)`], style: { font: { color: argb(C.bad), bold: true } } },
    ],
  });
}

/** Angka selisih: hijau bila positif, merah bila negatif. */
function signRules(ws: ExcelJS.Worksheet, ref: string) {
  const c = ref.split(":")[0].replace(/\$/g, "");
  ws.addConditionalFormatting({
    ref,
    rules: [
      { type: "expression", priority: 30, formulae: [`AND(ISNUMBER(${c}),${c}>0)`], style: { font: { color: argb(C.good) } } },
      { type: "expression", priority: 31, formulae: [`AND(ISNUMBER(${c}),${c}<0)`], style: { font: { color: argb(C.bad) } } },
    ],
  });
}

// ---------- sheet per section ----------

const L0 = 2; // kolom B: awal blok kiri
const L1 = 8; // kolom H: akhir blok kiri
const R0 = 10; // kolom J: awal tabel harian
const CHART_ROW = 11; // baris (0-based) awal grafik section
const CHART_END = 31;

type ChartJob = { sheet: string; sheetIndex: number; charts: ChartDef[] };
/** Alamat sel penting di sheet section (dipakai rumus Ringkasan & Data Harian). */
type SectionRefs = { plan: string; result: string; pct: string; unitsP: string; unitsR: string; prodP: string; prodR: string; otP: string; next: string; pic: string; ng: string; dailyPlan: (i: number) => string };

function sectionSheet(wb: ExcelJS.Workbook, r: MonthlyReport, s: SectionReport, printed: string): { ws: ExcelJS.Worksheet; charts: ChartDef[]; refs: SectionRefs } {
  const ws = wb.addWorksheet(sheetName(s.def.name), { views: [{ showGridLines: false, zoomScale: 90 }], properties: { tabColor: argb(C.maroon) } });
  const nCols = s.columns.length;
  const cDate = R0,
    cWork = R0 + 1,
    cPlan = R0 + 2,
    cFirst = R0 + 3,
    cTot = cFirst + nCols,
    cBal = cTot + 1,
    cCumP = cTot + 2,
    cCumR = cTot + 3;
  const lastCol = cCumR;
  const A = (c: number, row: number) => `${colL(c)}${row}`;
  const AA = (c: number, row: number) => `$${colL(c)}$${row}`;

  ws.getColumn(1).width = 1.5;
  ws.getColumn(L0).width = 24;
  for (let c = 3; c <= L1; c++) ws.getColumn(c).width = 12;
  ws.getColumn(9).width = 3;
  ws.getColumn(cDate).width = 9;
  ws.getColumn(cWork).width = 7;
  for (let c = cPlan; c <= lastCol; c++) ws.getColumn(c).width = 12.5;
  ws.getColumn(lastCol).width = 17; // juga kolom nilai kop (PIC)

  // Baris tabel harian & Plan & Result (alamat dibutuhkan lebih dulu untuk rumus kartu KPI)
  const h1 = 11,
    h2 = 12,
    first = h2 + 1,
    last = first + s.daily.length - 1,
    dTot = last + 1;
  const prHead = CHART_END + 2;
  const P = prHead + 3; // baris Production
  const ROW = { prod: P, tn: P + 1, tr: P + 2, ot: P + 3, units: P + 4, pdy: P + 5 };
  const planCell = AA(3, ROW.prod);
  const workRange = `${AA(cWork, first)}:${AA(cWork, last)}`;

  kop(wb, ws, {
    title: "PRODUCTION REPORT",
    subtitle: `${s.def.name}  ·  ${r.label}`,
    note: `Kategori: ${s.def.categories.join(" + ")}  ·  Sel kuning = diisi manual (Plan, hari kerja, PIC, catatan); angka lain dari sistem`,
    info: [
      ["Periode", r.label],
      ["PIC", PIC],
      ["Dicetak", printed],
    ],
    lastCol,
  });
  input(ws.getCell(2, lastCol), PIC, undefined, { left: true });

  // Kartu KPI
  tile(ws, 6, L0, L0, "Plan produksi", { formula: `IF(${planCell}="","",${planCell})`, result: s.hasPlan ? s.total.plan : "" }, INT, "isi di sel kuning bagian 3");
  tile(ws, 6, 3, 4, "Result", { formula: A(cTot, dTot), result: s.total.total }, INT, `Normal ${fmtN(sumCols(s, "N"))} · OT ${fmtN(sumCols(s, "OT"))}`);
  tile(ws, 6, 5, 6, "Pencapaian", { formula: `IFERROR(${A(cTot, dTot)}/${planCell},"")`, result: s.lines[0].pct ?? "" }, "0.0%", "");
  ws.getCell(8, 5).value = {
    formula: `IF(${planCell}="","Plan belum diisi",IF(${A(cTot, dTot)}/${planCell}>=1,"Tercapai",IF(${A(cTot, dTot)}/${planCell}>=0.95,"Hampir tercapai","Di bawah plan")))`,
    result: s.hasPlan ? statusOf(s.lines[0].pct, true).label.slice(2) : "Plan belum diisi",
  };
  pctFontRules(ws, "E7");
  signRules(ws, "G7");
  tile(ws, 6, 7, 8, "Balance", { formula: `IF(${planCell}="","",${A(cTot, dTot)}-${planCell})`, result: s.hasPlan ? s.total.balance : "" }, INT_SIGNED, "Result − Plan");
  const pdy = s.lines[5];
  tile(ws, 6, cDate, cPlan, "Productivity", pdy.result, "#,##0", pdy.label.replace(/^Productivity /, "").replace(/[()]/g, ""));
  tile(ws, 6, cFirst, Math.min(cFirst + 1, lastCol), "NG rate", s.quality.rate, PCT2, `NG ${fmtN(s.quality.ng)} pcs`);
  for (let r0 = 6; r0 <= 8; r0++) ws.getRow(r0).height = r0 === 7 ? 28 : 15;
  ws.getRow(9).height = 10;

  // 1. Grafik (disisipkan nanti)
  heading(ws, 10, L0, L1, "1", "Grafik Plan vs Result");

  // 2. Daily Production
  heading(ws, 10, cDate, lastCol, "2", "Daily Production");
  ws.mergeCells(h1, cDate, h2, cDate);
  head(ws.getCell(h1, cDate), "Date");
  ws.mergeCells(h1, cWork, h2, cWork);
  head(ws.getCell(h1, cWork), "Kerja\n(1/0)");
  ws.mergeCells(h1, cPlan, h2, cPlan);
  head(ws.getCell(h1, cPlan), "Daily Plan");
  ws.mergeCells(h1, cFirst, h1, cTot);
  head(ws.getCell(h1, cFirst), "Daily Result");
  s.columns.forEach((c, i) => head(ws.getCell(h2, cFirst + i), c));
  head(ws.getCell(h2, cTot), "Total Result", { dark: true });
  (
    [
      [cBal, "Balance"],
      [cCumP, "Total Plan (kumulatif)"],
      [cCumR, "Total Result (kumulatif)"],
    ] as const
  ).forEach(([c, t]) => {
    ws.mergeCells(h1, c, h2, c);
    head(ws.getCell(h1, c), t, { dark: c !== cBal });
  });
  ws.getRow(h1).height = 18;
  ws.getRow(h2).height = 30;
  s.daily.forEach((d, i) => {
    const dr = first + i;
    const wd = new Date(`${d.date}T00:00:00Z`).getUTCDay();
    const future = d.date > r.asOf;
    const fg = future ? C.faint : undefined;
    body(ws.getCell(dr, cDate), `${HARI[wd]} ${d.day}`, undefined, { hex: fg });
    input(ws.getCell(dr, cWork), d.work ? 1 : 0, "0");
    body(ws.getCell(dr, cPlan), { formula: `IF(OR(${planCell}="",${A(cWork, dr)}<>1),"",${planCell}/SUM(${workRange}))`, result: d.work && s.hasPlan ? d.plan : "" }, INT, { hex: C.slate });
    d.cols.forEach((v, k) => body(ws.getCell(dr, cFirst + k), v || null, INT, { hex: fg }));
    body(ws.getCell(dr, cTot), { formula: `SUM(${A(cFirst, dr)}:${A(cTot - 1, dr)})`, result: d.total }, INT, { bg: C.soft, bold: true, hex: fg });
    body(ws.getCell(dr, cBal), future ? null : { formula: `IF(${A(cPlan, dr)}="",IF(${A(cTot, dr)}>0,${A(cTot, dr)},""),${A(cTot, dr)}-${A(cPlan, dr)})`, result: s.hasPlan ? (d.work ? d.balance : d.total || "") : d.total || "" }, INT_SIGNED);
    body(ws.getCell(dr, cCumP), { formula: `IF(${planCell}="","",${i ? `N(${A(cCumP, dr - 1)})+` : ""}N(${A(cPlan, dr)}))`, result: s.hasPlan ? d.cumPlan : "" }, INT, { hex: C.slate });
    body(ws.getCell(dr, cCumR), future ? null : { formula: i ? `${A(cCumR, dr - 1)}+${A(cTot, dr)}` : A(cTot, dr), result: d.cumResult }, INT, { bold: true, hex: C.maroon });
    ws.getRow(dr).height = 15.5;
  });
  // Hari libur (Kerja = 0): abu-abu, tanggal merah — ikut berubah bila kolom Kerja diubah
  ws.addConditionalFormatting({
    ref: `${A(cDate, first)}:${A(lastCol, last)}`,
    rules: [{ type: "expression", priority: 20, formulae: [`$${colL(cWork)}${first}=0`], style: { fill: cfFill(C.off) } }],
  });
  ws.addConditionalFormatting({
    ref: `${A(cDate, first)}:${A(cDate, last)}`,
    rules: [{ type: "expression", priority: 21, formulae: [`$${colL(cWork)}${first}=0`], style: { font: { color: argb(C.bad), bold: true } } }],
  });
  body(ws.getCell(dTot, cDate), "Total");
  body(ws.getCell(dTot, cWork), { formula: `SUM(${A(cWork, first)}:${A(cWork, last)})`, result: s.daily.filter((d) => d.work).length }, "0");
  body(ws.getCell(dTot, cPlan), { formula: `IF(${planCell}="","",SUM(${A(cPlan, first)}:${A(cPlan, last)}))`, result: s.hasPlan ? s.total.plan : "" }, INT);
  for (let c = cFirst; c <= cTot; c++) body(ws.getCell(dTot, c), { formula: `SUM(${A(c, first)}:${A(c, last)})`, result: c === cTot ? s.total.total : s.total.cols[c - cFirst] }, INT);
  body(ws.getCell(dTot, cBal), { formula: `IF(${planCell}="","",${A(cTot, dTot)}-${A(cPlan, dTot)})`, result: s.hasPlan ? s.total.balance : "" }, INT_SIGNED);
  body(ws.getCell(dTot, cCumP), null);
  body(ws.getCell(dTot, cCumR), null);
  totalRow(ws, dTot, cDate, lastCol);
  signRules(ws, `${A(cBal, first)}:${A(cBal, dTot)}`);
  const lg = ws.getCell(dTot + 1, cDate);
  lg.value = "Kerja: 1 = hari kerja, 0 = libur. Daily Plan = Plan ÷ jumlah hari kerja. Balance hijau = di atas plan harian, merah = di bawah.";
  lg.font = font({ size: 8, italic: true, hex: C.muted });

  // 3. Plan & Result
  heading(ws, prHead, L0, L1, "3", "Plan & Result");
  const hr = prHead + 1;
  ws.mergeCells(hr, L0, hr + 1, L0);
  head(ws.getCell(hr, L0), "Description", { left: true });
  ws.mergeCells(hr, 3, hr, 6);
  head(ws.getCell(hr, 3), monthShort(r.month));
  ws.mergeCells(hr, 7, hr + 1, 7);
  head(ws.getCell(hr, 7), `Plan ${monthShort(r.nextMonth)}`, { dark: true });
  ws.mergeCells(hr, 8, hr + 1, 8);
  head(ws.getCell(hr, 8), "Satuan", { dark: true });
  ["Plan", "Result", "%", "Selisih"].forEach((h, i) => head(ws.getCell(hr + 1, 3 + i), h));
  ws.getRow(hr).height = 17;
  ws.getRow(hr + 1).height = 17;
  const un = s.def.unit === "machine" ? "mesin" : "orang";
  const satuan = ["pcs", `jam / ${un}`, `jam / ${un}`, `jam / ${un}`, un, `pcs / jam / ${un}`];
  const hpd = r.normalMin / 60;
  const nextDays = r.nextWorkDays;
  const cur = s.plan,
    nx = s.nextPlan;
  s.lines.forEach((l, i) => {
    const row = P + i;
    const fmt = l.format === "dec1" ? DEC1 : INT;
    const zebra = i % 2 ? C.soft : undefined;
    body(ws.getCell(row, L0), l.label, undefined, { bold: true, left: true, bg: zebra });
    // Plan bulan ini: Production, Member/MC, Productivity diisi manual; jam dihitung
    const pc = ws.getCell(row, 3);
    const gc = ws.getCell(row, 7);
    if (row === ROW.prod) {
      input(pc, cur?.production || null, INT);
      input(gc, nx?.production || null, INT);
    } else if (row === ROW.units) {
      input(pc, cur?.units || null, INT);
      input(gc, nx?.units || cur?.units || null, INT);
    } else if (row === ROW.pdy) {
      input(pc, cur?.productivity || null, INT);
      input(gc, nx?.productivity || cur?.productivity || null, INT);
    } else if (row === ROW.tn) {
      input(pc, cur?.hoursNormal ? cur.hoursNormal : { formula: `ROUND(SUM(${workRange})*${hpd},1)`, result: l.plan ?? 0 }, DEC1);
      input(gc, nx?.hoursNormal || Math.round(nextDays * hpd * 10) / 10, DEC1);
    } else if (row === ROW.tr) {
      body(pc, { formula: `IFERROR(C${ROW.prod}/(C${ROW.pdy}*C${ROW.units}),"")`, result: l.plan ?? "" }, fmt, { bg: zebra, hex: C.slate });
      body(gc, { formula: `IFERROR(G${ROW.prod}/(G${ROW.pdy}*G${ROW.units}),"")`, result: l.next ?? "" }, fmt, { bg: zebra, hex: C.slate });
    } else {
      body(pc, { formula: `IFERROR(C${ROW.tr}-C${ROW.tn},"")`, result: l.plan ?? "" }, fmt, { bg: zebra, hex: C.slate });
      body(gc, { formula: `IFERROR(G${ROW.tr}-G${ROW.tn},"")`, result: l.next ?? "" }, fmt, { bg: zebra, hex: C.slate });
    }
    body(ws.getCell(row, 4), row === ROW.prod ? { formula: A(cTot, dTot), result: s.total.total } : l.result, fmt, { bg: zebra, bold: true });
    body(ws.getCell(row, 5), { formula: `IFERROR(D${row}/C${row},"")`, result: l.pct ?? "" }, "0.0%", { bg: zebra, bold: true });
    body(ws.getCell(row, 6), { formula: `IF(AND(ISNUMBER(C${row}),ISNUMBER(D${row})),D${row}-C${row},"")`, result: l.plan != null && l.result != null ? l.result - l.plan : "" }, l.format === "dec1" ? DEC1_SIGNED : INT_SIGNED, { bg: zebra });
    body(ws.getCell(row, 8), satuan[i], undefined, { bg: zebra, hex: C.muted });
    ws.getRow(row).height = 18;
  });
  pctRules(ws, `E${ROW.prod}:E${ROW.prod}`);
  signRules(ws, `F${ROW.prod}:F${ROW.pdy}`);
  ws.mergeCells(ROW.pdy + 1, L0, ROW.pdy + 1, L1);
  ws.getRow(ROW.pdy + 1).height = 24;
  const ex = ws.getCell(ROW.pdy + 1, L0);
  ex.alignment = { wrapText: true, vertical: "top" };
  ex.value = `Isi sel kuning: Plan Production, ${s.def.unit === "machine" ? "Machine" : "Member"}, Productivity (Time Normal otomatis = hari kerja × ${hpd} jam, boleh diketik). Time Required = Plan ÷ (Productivity × ${s.def.unit === "machine" ? "Machine" : "Member"}); Need OT = Time Required − Time Normal.`;
  ex.font = font({ size: 8, italic: true, hex: C.muted });

  // Notes
  let row = ROW.pdy + 3;
  heading(ws, row, L0, L1, "", "Notes");
  row++;
  ws.mergeCells(row, L0, row + 3, L1);
  input(ws.getCell(row, L0), s.note || "", undefined, { left: true, bold: false });
  ws.getCell(row, L0).alignment = { wrapText: true, vertical: "top", indent: 1 };
  row += 5;

  // 4. Rincian per part & kualitas
  row = Math.max(row, dTot + 3);
  heading(ws, row, L0, L1, "4", "Rincian per Part & Kualitas");
  row++;
  const multi = new Set(s.parts.map((p) => p.category)).size > 1;
  ["Part", "Result (pcs)", "Porsi", "OT (pcs)", "NG (pcs)", "NG rate", "NG terbanyak"].forEach((h, i) => head(ws.getCell(row, L0 + i), h, { left: i === 0 }));
  ws.getRow(row).height = 20;
  row++;
  const pFirst = row;
  for (const p of s.parts) {
    const label = multi ? `${p.part}  ·  ${p.category.replace(/^(Senbetsu|Seiretsu)\s*/i, "").replace(/\s*Cage$/i, "")}` : p.part;
    body(ws.getCell(row, L0), label, undefined, { bold: true, left: true });
    body(ws.getCell(row, 3), p.qty, INT);
    body(ws.getCell(row, 4), p.share, PCT);
    body(ws.getCell(row, 5), p.qtyOt || null, INT, { hex: C.slate });
    body(ws.getCell(row, 6), p.ng || null, INT);
    body(ws.getCell(row, 7), p.rate, PCT2, { hex: p.rate != null && p.rate > 0.001 ? C.bad : undefined });
    body(ws.getCell(row, 8), p.topNg || "", undefined, { hex: C.muted });
    row++;
  }
  if (s.parts.length) {
    dataBar(ws, `D${pFirst}:D${row - 1}`, "E9B8BA");
    body(ws.getCell(row, L0), "Total", undefined, { left: true });
    body(ws.getCell(row, 3), { formula: `SUM(C${pFirst}:C${row - 1})`, result: s.quality.qty }, INT);
    body(ws.getCell(row, 4), null);
    body(ws.getCell(row, 5), { formula: `SUM(E${pFirst}:E${row - 1})` }, INT);
    body(ws.getCell(row, 6), { formula: `SUM(F${pFirst}:F${row - 1})`, result: s.quality.ng }, INT);
    body(ws.getCell(row, 7), { formula: `IFERROR(F${row}/(C${row}+F${row}),"")`, result: s.quality.rate ?? "" }, PCT2);
    body(ws.getCell(row, 8), s.quality.top[0]?.name ?? "");
    totalRow(ws, row, L0, L1);
  } else {
    ws.mergeCells(row, L0, row, L1);
    body(ws.getCell(row, L0), "Belum ada laporan untuk section ini di bulan ini.", undefined, { left: true, hex: C.muted });
  }

  pageSetup(ws, `Production Report ${s.def.name} · ${r.label}`, 1);
  ws.pageSetup.printArea = `A1:${colL(lastCol + 1)}${Math.max(row, dTot + 1)}`;

  const q = `'${ws.name.replace(/'/g, "''")}'!`;
  const ref = (c: number) => `${q}$${colL(c)}$${first}:$${colL(c)}$${last}`;
  const charts: ChartDef[] = [
    {
      kind: "combo",
      title: `${s.def.name} · Daily & Kumulatif`,
      cats: ref(cDate),
      bars: [
        { name: "Daily Plan", ref: ref(cPlan), color: C.planBar },
        { name: "Daily Result", ref: ref(cTot), color: C.maroon },
      ],
      lines: [
        { name: "Total Plan", ref: ref(cCumP), color: C.slate, dash: true },
        { name: "Total Result", ref: ref(cCumR), color: C.gold },
      ],
      from: { col: L0 - 1, row: CHART_ROW - 1 + 1 },
      to: { col: L1, row: CHART_END },
    },
  ];
  const refs: SectionRefs = {
    plan: `${q}${AA(3, ROW.prod)}`,
    result: `${q}${AA(4, ROW.prod)}`,
    pct: `${q}${AA(5, ROW.prod)}`,
    unitsP: `${q}${AA(3, ROW.units)}`,
    unitsR: `${q}${AA(4, ROW.units)}`,
    prodP: `${q}${AA(3, ROW.pdy)}`,
    prodR: `${q}${AA(4, ROW.pdy)}`,
    otP: `${q}${AA(3, ROW.ot)}`,
    next: `${q}${AA(7, ROW.prod)}`,
    pic: `${q}${AA(lastCol, 2)}`,
    ng: `${q}${AA(cFirst, 7)}`,
    dailyPlan: (i: number) => `${q}${AA(cPlan, first + i)}`,
  };
  return { ws, charts, refs };
}

const fmtN = (n: number) => Math.round(n).toLocaleString("id-ID");
function sumCols(s: SectionReport, which: "N" | "OT") {
  if (s.def.split === "part") return which === "N" ? s.total.total : 0;
  return s.columns.reduce((a, c, i) => a + ((/^OT\b/.test(c) ? "OT" : "N") === which ? s.total.cols[i] : 0), 0);
}

// ---------- Ringkasan ----------

function summarySheet(wb: ExcelJS.Workbook, r: MonthlyReport, printed: string, refs: SectionRefs[]): { ws: ExcelJS.Worksheet; charts: ChartDef[] } {
  const ws = wb.getWorksheet("Ringkasan")!;
  const cols: [string, number][] = [
    ["Section", 22],
    ["Plan (pcs)", 14],
    ["Result (pcs)", 14],
    ["Pencapaian", 12],
    ["Balance (pcs)", 14],
    ["Status", 15],
    ["Member/MC\nPlan", 11],
    ["Member/MC\nResult", 11],
    ["Productivity\nPlan", 12],
    ["Productivity\nResult", 12],
    ["Need OT\nPlan (jam)", 11],
    ["NG rate", 10],
    [`Plan ${monthShort(r.nextMonth)}`, 14],
    ["PIC", 18],
  ];
  const lastCol = cols.length + 1;
  ws.getColumn(1).width = 1.5;
  cols.forEach(([, w], i) => (ws.getColumn(i + 2).width = w));
  ws.getColumn(lastCol + 1).width = 1.5;

  const finished = r.asOf >= r.sections[0].daily[r.sections[0].daily.length - 1].date;
  kop(wb, ws, {
    title: "PRODUCTION REPORT",
    subtitle: `Ringkasan semua section  ·  ${r.label}`,
    note: "Result dari laporan harian QA yang sudah disetujui leader · Plan diketik di sel kuning tiap sheet section, ringkasan & grafik ikut menghitung",
    info: [
      ["Periode", r.label],
      ["Data s/d", r.asOf.endsWith("-00") ? "-" : formatDateId(r.asOf)],
      ["Dicetak", printed],
    ],
    lastCol,
  });

  const first = 12;
  const lastRow = first + r.sections.length - 1;
  const rng = (c: string) => `${c}${first}:${c}${lastRow}`;
  const ng = r.sections.reduce((a, s) => a + s.quality.ng, 0);
  const qty = r.sections.reduce((a, s) => a + s.quality.qty, 0);
  const otH = r.sections.reduce((a, s) => a + (s.lines[3].result ?? 0) * (s.lines[4].result ?? 0), 0);
  const workDays = r.sections[0].daily.filter((d) => d.work).length;
  const withPlan = r.sections.filter((s) => s.hasPlan);
  tile(ws, 6, 2, 2, "Hari kerja", workDays, "0", finished ? "Kalender Kerja PPIC, bulan penuh" : "Kalender Kerja PPIC, bulan berjalan");
  tile(ws, 6, 3, 4, "Section capai plan", { formula: `IF(COUNT(${rng("C")})=0,"–",COUNTIF(${rng("E")},">=1")&" / "&COUNT(${rng("C")}))`, result: withPlan.length ? `${withPlan.filter((s) => (s.lines[0].pct ?? 0) >= 1).length} / ${withPlan.length}` : "–" }, "@", "dari section yang plannya sudah diisi");
  tile(ws, 6, 5, 6, "Rata-rata pencapaian", { formula: `IFERROR(AVERAGE(${rng("E")}),"")`, result: "" }, "0.0%", "rata-rata section yang punya plan");
  pctFontRules(ws, "E7");
  tile(ws, 6, 7, 8, "Total result", qty, INT, "jumlah pcs semua proses");
  tile(ws, 6, 9, 10, "Jam lembur (OT)", otH, "#,##0", "total jam OT orang + mesin");
  tile(ws, 6, 11, 12, "NG rate", qty + ng ? ng / (qty + ng) : null, PCT2, `NG ${fmtN(ng)} pcs`);
  tile(ws, 6, 13, 14, "Plan bulan depan", { formula: `COUNT(${rng("N")})&" / ${r.sections.length}"`, result: `${r.sections.filter((s) => s.nextPlan).length} / ${r.sections.length}` }, "@", `section sudah isi plan ${r.nextLabel}`);
  for (let r0 = 6; r0 <= 8; r0++) ws.getRow(r0).height = r0 === 7 ? 28 : 15;
  ws.getRow(9).height = 10;

  heading(ws, 10, 2, lastCol, "1", "Plan vs Result per Section");
  cols.forEach(([h], i) => head(ws.getCell(11, i + 2), h, { left: i === 0 }));
  ws.getRow(11).height = 30;
  r.sections.forEach((s, k) => {
    const row = first + k;
    const l = s.lines;
    const f = refs[k];
    const zebra = k % 2 ? C.soft : undefined;
    const ifv = (ref: string) => `IF(${ref}="","",${ref})`;
    body(ws.getCell(row, 2), { text: s.def.name, hyperlink: `#'${sheetName(s.def.name)}'!A1` }, undefined, { bold: true, left: true, bg: zebra, hex: C.maroon });
    body(ws.getCell(row, 3), { formula: ifv(f.plan), result: l[0].plan ?? "" }, INT, { bg: zebra, hex: C.slate });
    body(ws.getCell(row, 4), { formula: f.result, result: l[0].result ?? 0 }, INT, { bg: zebra, bold: true });
    body(ws.getCell(row, 5), { formula: `IFERROR(D${row}/C${row},"")`, result: l[0].pct ?? "" }, "0.0%", { bg: zebra, bold: true });
    body(ws.getCell(row, 6), { formula: `IF(C${row}="","",D${row}-C${row})`, result: s.hasPlan ? s.total.balance : "" }, INT_SIGNED, { bg: zebra });
    body(ws.getCell(row, 7), { formula: `IF(C${row}="","Belum ada plan",IF(E${row}>=1,"▲ Tercapai",IF(E${row}>=0.95,"● Hampir","▼ Kurang")))`, result: statusOf(l[0].pct, s.hasPlan).label }, undefined, { bold: true, bg: zebra });
    body(ws.getCell(row, 8), { formula: ifv(f.unitsP), result: l[4].plan ?? "" }, INT, { bg: zebra, hex: C.slate });
    body(ws.getCell(row, 9), { formula: ifv(f.unitsR), result: l[4].result ?? "" }, INT, { bg: zebra });
    body(ws.getCell(row, 10), { formula: ifv(f.prodP), result: l[5].plan ?? "" }, INT, { bg: zebra, hex: C.slate });
    body(ws.getCell(row, 11), { formula: ifv(f.prodR), result: l[5].result ?? "" }, INT, { bg: zebra });
    body(ws.getCell(row, 12), { formula: ifv(f.otP), result: l[3].plan ?? "" }, DEC1, { bg: zebra });
    body(ws.getCell(row, 13), { formula: f.ng, result: s.quality.rate ?? "" }, PCT2, { bg: zebra });
    body(ws.getCell(row, 14), { formula: ifv(f.next), result: l[0].next ?? "" }, INT, { bg: zebra, hex: C.slate });
    body(ws.getCell(row, 15), { formula: ifv(f.pic), result: PIC }, undefined, { bg: zebra, left: true, hex: C.muted });
    ws.getRow(row).height = 20;
  });
  pctRules(ws, `E${first}:E${lastRow}`);
  signRules(ws, rng("F"));
  const st = `G${first}`;
  ws.addConditionalFormatting({
    ref: rng("G"),
    rules: [
      { type: "expression", priority: 4, formulae: [`LEFT(${st},1)="▲"`], style: { fill: cfFill(C.goodBg), font: { color: argb(C.good), bold: true } } },
      { type: "expression", priority: 5, formulae: [`LEFT(${st},1)="●"`], style: { fill: cfFill(C.warnBg), font: { color: argb(C.warn), bold: true } } },
      { type: "expression", priority: 6, formulae: [`LEFT(${st},1)="▼"`], style: { fill: cfFill(C.badBg), font: { color: argb(C.bad), bold: true } } },
      { type: "expression", priority: 7, formulae: [`LEFT(${st},1)="B"`], style: { font: { color: argb(C.muted), bold: false } } },
    ],
  });
  const tip = ws.getCell(lastRow + 1, 2);
  tip.value = "Klik nama section untuk membuka detail & mengisi Plan. Status: ▲ Tercapai ≥ 100% · ● Hampir 95–99% · ▼ Kurang < 95%. Pcs antar proses tidak dijumlahkan (part yang sama melewati beberapa proses).";
  tip.font = font({ size: 8, italic: true, hex: C.muted });

  heading(ws, lastRow + 3, 2, 8, "2", "Grafik Plan vs Result");
  heading(ws, lastRow + 3, 9, lastCol, "3", "Pencapaian (%)");
  const chartTop = lastRow + 3;
  const chartBottom = chartTop + 20;

  const dr = chartBottom + 2;
  heading(ws, dr, 2, lastCol, "", "Definisi");
  const defs = [
    "Plan  : diketik di sel kuning tiap sheet section (bagian 3. Plan & Result). Daily Plan = Plan ÷ jumlah hari kerja (kolom Kerja = 1).",
    "Result : pcs dari laporan harian QA yang sudah disetujui leader (Normal + OT). Section PF dihitung per mesin (menit MC), Senbetsu/Seiretsu per orang.",
    "Productivity : pcs per jam per orang (Senbetsu/Seiretsu) atau per mesin (PF).  Time Required = Plan ÷ (Productivity × Member/MC).  Need OT = Time Required − Time Normal.",
    "NG rate : NG ÷ (OK + NG) dari laporan section tersebut.",
  ];
  defs.forEach((t, i) => {
    ws.mergeCells(dr + 1 + i, 2, dr + 1 + i, lastCol);
    const c = ws.getCell(dr + 1 + i, 2);
    c.value = t;
    c.font = font({ size: 9, hex: C.muted });
    c.alignment = { indent: 1, vertical: "middle" };
  });
  // Pita sumber data & pembuat sistem
  const br = dr + defs.length + 2;
  ws.mergeCells(br, 2, br, lastCol);
  ws.getRow(br).height = 26;
  const band = ws.getCell(br, 2);
  band.value = {
    richText: [
      { text: `${SOURCE} (laporan harian QA yang disetujui leader)   ·   `, font: font({ size: 10, hex: C.white }) },
      { text: CREDIT, font: font({ size: 11, bold: true, hex: "F6D58E" }) },
    ],
  };
  band.fill = fill(C.maroon);
  band.alignment = { horizontal: "center", vertical: "middle" };

  pageSetup(ws, `Production Report · ${r.label}`);
  ws.pageSetup.printArea = `A1:${colL(lastCol + 1)}${br}`;

  const ref = (c: number) => `'Ringkasan'!$${colL(c)}$${first}:$${colL(c)}$${lastRow}`;
  return {
    ws,
    charts: [
      {
        kind: "bar",
        title: `Plan vs Result · ${r.label}`,
        cats: ref(2),
        bars: [
          { name: "Plan", ref: ref(3), color: C.planBar },
          { name: "Result", ref: ref(4), color: C.maroon },
        ],
        lines: [],
        numFmt: '#,##0.0,,"jt"',
        labels: true,
        from: { col: 1, row: chartTop },
        to: { col: 8, row: chartBottom },
      },
      {
        kind: "bar",
        title: "Pencapaian vs plan",
        cats: ref(2),
        bars: [{ name: "Pencapaian", ref: ref(5), color: C.gold }],
        lines: [],
        numFmt: "0%",
        labels: true,
        horizontal: true,
        from: { col: 8, row: chartTop },
        to: { col: lastCol, row: chartBottom },
      },
    ],
  };
}

// ---------- Data Harian (semua section dalam satu tabel) ----------

function dailySheet(wb: ExcelJS.Workbook, r: MonthlyReport, refs: SectionRefs[]) {
  const ws = wb.addWorksheet("Data Harian", { views: [{ state: "frozen", xSplit: 3, ySplit: 3, showGridLines: false }], properties: { tabColor: argb(C.slate) } });
  ws.getColumn(1).width = 1.5;
  ws.getColumn(2).width = 12;
  ws.getColumn(3).width = 8;
  const t = ws.getCell(1, 2);
  t.value = `Data harian semua section · ${r.label}`;
  t.font = font({ size: 13, bold: true });
  ws.getRow(1).height = 24;
  const sub = ws.getCell(2, 2);
  sub.value = `Plan mengikuti sheet section, Result (pcs) dari laporan yang sudah disetujui. Pakai filter di baris judul untuk menyaring.  ·  ${SOURCE} · ${CREDIT}`;
  sub.font = font({ size: 8, italic: true, hex: C.muted });
  const hdr = ["Tanggal", "Hari", ...r.sections.flatMap((s) => [`${s.def.name}\nPlan`, `${s.def.name}\nResult`])];
  hdr.forEach((h, i) => {
    head(ws.getCell(3, i + 2), h, { dark: i >= 2 && i % 2 === 0 });
    if (i >= 2) ws.getColumn(i + 2).width = 13;
  });
  ws.getRow(3).height = 32;
  const days = r.sections[0].daily;
  days.forEach((d, i) => {
    const row = 4 + i;
    const wd = new Date(`${d.date}T00:00:00Z`).getUTCDay();
    const bg = wd % 6 ? undefined : C.off;
    body(ws.getCell(row, 2), new Date(`${d.date}T00:00:00Z`), "dd-mmm-yy", { bg });
    ws.getCell(row, 2).alignment = { horizontal: "center" };
    body(ws.getCell(row, 3), HARI[wd], undefined, { bg, hex: wd % 6 ? undefined : C.bad });
    r.sections.forEach((s, k) => {
      const dd = s.daily[i];
      body(ws.getCell(row, 4 + k * 2), { formula: `IF(${refs[k].dailyPlan(i)}="","",${refs[k].dailyPlan(i)})`, result: s.hasPlan && dd.work ? dd.plan : "" }, INT, { bg, hex: C.slate });
      body(ws.getCell(row, 5 + k * 2), dd.total || null, INT, { bg, bold: true });
    });
  });
  const tr = 4 + days.length;
  body(ws.getCell(tr, 2), "Total");
  body(ws.getCell(tr, 3), null);
  for (let c = 4; c < 4 + r.sections.length * 2; c++) body(ws.getCell(tr, c), { formula: `SUM(${colL(c)}4:${colL(c)}${tr - 1})` }, INT);
  totalRow(ws, tr, 2, 3 + r.sections.length * 2);
  ws.autoFilter = { from: { row: 3, column: 2 }, to: { row: tr - 1, column: 3 + r.sections.length * 2 } };
  pageSetup(ws, `Data harian · ${r.label}`, 1);
}

// ---------- Jam per orang ----------

function orangSheet(wb: ExcelJS.Workbook, r: MonthlyReport) {
  const ws = wb.addWorksheet("Jam per Orang", { views: [{ showGridLines: false, zoomScale: 90 }], properties: { tabColor: argb(C.slate) } });
  const W = [1.5, 5, 28, 10, 12, 12, 11, 14, 13, 30];
  W.forEach((w, i) => (ws.getColumn(i + 1).width = w));
  const t = ws.getCell(1, 2);
  t.value = `Jam kerja per orang per section · ${r.label}`;
  t.font = font({ size: 13, bold: true });
  ws.getRow(1).height = 24;
  const sub = ws.getCell(2, 2);
  sub.value = `Jam normal & OT dari menit orang di laporan input (yang sudah disetujui). Result Time Normal (per orang) = total jam normal ÷ jumlah orang. Orang yang hanya sebagian hari di section ini (kuning) ikut dihitung 1 orang penuh, jadi menurunkan rata-rata. Perbantuan = orang yang Section-nya di Master Data bukan QA.  ·  ${SOURCE}`;
  sub.font = font({ size: 8, italic: true, hex: C.muted });
  sub.alignment = { wrapText: true, vertical: "top" };
  ws.mergeCells(2, 2, 2, 10);
  ws.getRow(2).height = 30;
  let row = 4;
  // Perbantuan dari section lain (Master Data: Section bukan QA)
  const B = r.bantu ?? [];
  {
    const c = ws.getCell(row, 2);
    c.value = `Perbantuan dari section lain (${B.length} orang)`;
    c.font = font({ size: 11, bold: true, hex: C.maroon });
    row++;
    if (!B.length) {
      body(ws.getCell(row, 3), "Tidak ada perbantuan bulan ini.", undefined, { left: true, hex: C.muted });
      row += 2;
    } else {
      ["No", "Nama", "Hari lapor", "Jam normal", "Rata-rata jam/hari", "Jam OT", "Pcs", "Asal section", "Membantu di"].forEach((h, i) => head(ws.getCell(row, i + 2), h, { left: i === 1 || i >= 7 }));
      ws.getRow(row).height = 30;
      const f = row + 1;
      B.forEach((o, i) => {
        const rr = f + i;
        body(ws.getCell(rr, 2), i + 1);
        body(ws.getCell(rr, 3), o.nama, undefined, { left: true });
        body(ws.getCell(rr, 4), o.hari, INT);
        body(ws.getCell(rr, 5), Math.round(o.jamNormal * 10) / 10, DEC1, { bold: true });
        body(ws.getCell(rr, 6), { formula: `IFERROR(E${rr}/D${rr},"")`, result: o.hari ? o.jamNormal / o.hari : "" }, DEC1);
        body(ws.getCell(rr, 7), Math.round(o.jamOt * 10) / 10, DEC1);
        body(ws.getCell(rr, 8), o.qty, INT);
        body(ws.getCell(rr, 9), o.asal, undefined, { left: true, bold: true });
        body(ws.getCell(rr, 10), o.ke.join(", "), undefined, { left: true });
      });
      const l = f + B.length - 1;
      const tr = l + 1;
      body(ws.getCell(tr, 3), `Total · ${B.length} orang`, undefined, { left: true });
      for (const [c2, fmt] of [["D", INT], ["E", DEC1], ["G", DEC1], ["H", INT]] as const) body(ws.getCell(`${c2}${tr}`), { formula: `SUM(${c2}${f}:${c2}${l})` }, fmt);
      totalRow(ws, tr, 2, 10);
      row = tr + 2;
    }
  }
  for (const s of r.sections) {
    if (!s.perOrang.length) continue;
    const planJam = s.lines[1].plan;
    const c = ws.getCell(row, 2);
    c.value = `${s.def.name}${s.def.unit === "machine" ? "  (Result Time Normal section ini dihitung per mesin, bukan per orang)" : ""}`;
    c.font = font({ size: 11, bold: true, hex: C.maroon });
    row++;
    ["No", "Nama", "Hari lapor", "Jam normal", "Rata-rata jam/hari", "Jam OT", "Pcs", "Jam normal vs plan/orang", "Keterangan"].forEach((h, i) => head(ws.getCell(row, i + 2), h, { left: i === 1 || i === 8 }));
    ws.getRow(row).height = 30;
    const first = row + 1;
    const maxHari = Math.max(...s.perOrang.map((o) => o.hari));
    s.perOrang.forEach((o, i) => {
      const rr = first + i;
      const sebagian = o.hari < maxHari / 2;
      const bg = sebagian ? C.warnBg : undefined;
      body(ws.getCell(rr, 2), i + 1, undefined, { bg });
      body(ws.getCell(rr, 3), o.nama, undefined, { left: true, bg });
      body(ws.getCell(rr, 4), o.hari, INT, { bg });
      body(ws.getCell(rr, 5), Math.round(o.jamNormal * 10) / 10, DEC1, { bold: true, bg });
      body(ws.getCell(rr, 6), { formula: `IFERROR(E${rr}/D${rr},"")`, result: o.hari ? o.jamNormal / o.hari : "" }, DEC1, { bg });
      body(ws.getCell(rr, 7), Math.round(o.jamOt * 10) / 10, DEC1, { bg });
      body(ws.getCell(rr, 8), o.qty, INT, { bg });
      body(ws.getCell(rr, 9), planJam ? { formula: `IFERROR(E${rr}/${planJam},"")`, result: o.jamNormal / planJam } : "", PCT, { bg });
      const ket = [o.asal && !/^qa$/i.test(o.asal) ? `Perbantuan dari ${o.asal}` : "", sebagian ? `Sebagian (${o.hari} dari ${maxHari} hari)` : ""].filter(Boolean).join(" · ");
      body(ws.getCell(rr, 10), ket, undefined, { left: true, bg, hex: C.warn });
    });
    const last = first + s.perOrang.length - 1;
    const tr = last + 1;
    body(ws.getCell(tr, 2), "");
    body(ws.getCell(tr, 3), `Total · ${s.perOrang.length} orang`, undefined, { left: true });
    body(ws.getCell(tr, 4), null);
    body(ws.getCell(tr, 5), { formula: `SUM(E${first}:E${last})` }, DEC1);
    body(ws.getCell(tr, 6), null);
    body(ws.getCell(tr, 7), { formula: `SUM(G${first}:G${last})` }, DEC1);
    body(ws.getCell(tr, 8), { formula: `SUM(H${first}:H${last})` }, INT);
    body(ws.getCell(tr, 9), null);
    body(ws.getCell(tr, 10), null);
    totalRow(ws, tr, 2, 10);
    const ar = tr + 1;
    body(ws.getCell(ar, 3), "Rata-rata per orang (Time Normal)", undefined, { left: true, bold: true });
    body(ws.getCell(ar, 5), { formula: `IFERROR(E${tr}/COUNTA(C${first}:C${last}),"")`, result: s.perOrang.reduce((a, o) => a + o.jamNormal, 0) / s.perOrang.length }, DEC1, { bold: true });
    body(ws.getCell(ar, 9), planJam ? { formula: `IFERROR(E${ar}/${planJam},"")` } : "", PCT, { bold: true });
    body(ws.getCell(ar, 10), planJam ? `plan ${planJam.toLocaleString("id-ID")} jam/orang` : "plan belum diisi", undefined, { left: true, hex: C.muted });
    row = ar + 2;
  }
  pageSetup(ws, `Jam per orang · ${r.label}`, 0);
}

// ---------- Lost time & another job ----------

function lostSheet(wb: ExcelJS.Workbook, r: MonthlyReport) {
  const L = r.lost;
  if (!L) return;
  const ws = wb.addWorksheet("Lost Time", { views: [{ showGridLines: false, zoomScale: 90 }], properties: { tabColor: argb(C.gold) } });
  [1.5, 5, 30, 14, 12, 12, 10, 10, 4, 28, 12, 12, 12].forEach((w, i) => (ws.getColumn(i + 1).width = w));
  const t = ws.getCell(1, 2);
  t.value = `Lost Time & Another Job · ${r.label}`;
  t.font = font({ size: 13, bold: true });
  ws.getRow(1).height = 24;
  const sub = ws.getCell(2, 2);
  sub.value = `Dari Input - Lost Time (laporan disetujui). % = menit ÷ total menit kerja orang (produksi normal + OT + lost time + another job). Per section dibagi menurut porsi kerja orang itu di tiap section pada hari yang sama.  ·  ${SOURCE}`;
  sub.font = font({ size: 8, italic: true, hex: C.muted });
  sub.alignment = { wrapText: true, vertical: "top" };
  ws.mergeCells(2, 2, 2, 13);
  ws.getRow(2).height = 30;
  const pct = (m: number) => (L.kerja ? m / L.kerja : null);
  tile(ws, 4, 2, 3, "Lost Time", Math.round((L.lt / 60) * 10) / 10, '#,##0.0" jam"', `${pct(L.lt) == null ? "-" : ((pct(L.lt) ?? 0) * 100).toFixed(1) + "%"} dari jam kerja orang`);
  tile(ws, 4, 4, 6, "Another Job", Math.round((L.aj / 60) * 10) / 10, '#,##0.0" jam"', `${pct(L.aj) == null ? "-" : ((pct(L.aj) ?? 0) * 100).toFixed(1) + "%"} dari jam kerja orang`);
  tile(ws, 4, 7, 8, "Jam kerja orang", Math.round(L.kerja / 60), "#,##0", "normal + OT + lost + another job");

  // Per jenis
  let row = 8;
  ws.getCell(row - 1, 2).value = "Per jenis";
  ws.getCell(row - 1, 2).font = font({ size: 11, bold: true, hex: C.maroon });
  ["No", "Jenis", "Grup", "Jam", "Menit", "Kejadian", "Orang"].forEach((h, i) => head(ws.getCell(row, i + 2), h, { left: i === 1 }));
  ws.getRow(row).height = 22;
  const f1 = row + 1;
  L.jenis.forEach((j, i) => {
    const rr = f1 + i;
    const bg = j.group === "Another Job" ? C.soft : undefined;
    body(ws.getCell(rr, 2), i + 1, undefined, { bg });
    body(ws.getCell(rr, 3), j.name, undefined, { left: true, bg });
    body(ws.getCell(rr, 4), j.group, undefined, { bg, hex: j.group === "Lost Time" ? C.bad : C.slate });
    body(ws.getCell(rr, 5), { formula: `F${rr}/60`, result: j.menit / 60 }, DEC1, { bold: true, bg });
    body(ws.getCell(rr, 6), j.menit, INT, { bg });
    body(ws.getCell(rr, 7), j.kali, INT, { bg });
    body(ws.getCell(rr, 8), j.orang, INT, { bg });
  });
  const l1 = f1 + Math.max(L.jenis.length, 1) - 1;
  const t1 = l1 + 1;
  body(ws.getCell(t1, 3), "Total", undefined, { left: true });
  body(ws.getCell(t1, 5), { formula: `SUM(E${f1}:E${l1})` }, DEC1);
  body(ws.getCell(t1, 6), { formula: `SUM(F${f1}:F${l1})` }, INT);
  body(ws.getCell(t1, 7), { formula: `SUM(G${f1}:G${l1})` }, INT);
  totalRow(ws, t1, 2, 8);
  if (L.jenis.length) dataBar(ws, `E${f1}:E${l1}`, C.gold);

  // Per section (kanan)
  ws.getCell(7, 10).value = "Per section (jam)";
  ws.getCell(7, 10).font = font({ size: 11, bold: true, hex: C.maroon });
  ["Section", "Lost Time", "Another Job", "Total"].forEach((h, i) => head(ws.getCell(8, 10 + i), h, { left: i === 0 }));
  L.perSection.forEach((x, i) => {
    const rr = 9 + i;
    body(ws.getCell(rr, 10), x.name, undefined, { left: true });
    body(ws.getCell(rr, 11), Math.round((x.lt / 60) * 10) / 10, DEC1);
    body(ws.getCell(rr, 12), Math.round((x.aj / 60) * 10) / 10, DEC1);
    body(ws.getCell(rr, 13), { formula: `K${rr}+L${rr}` }, DEC1, { bold: true });
  });

  // Per orang
  row = Math.max(t1, 9 + L.perSection.length) + 3;
  ws.getCell(row - 1, 2).value = "Per orang (jam)";
  ws.getCell(row - 1, 2).font = font({ size: 11, bold: true, hex: C.maroon });
  ["No", "Nama", "Lost Time", "Another Job", "Total"].forEach((h, i) => head(ws.getCell(row, i + 2), h, { left: i === 1 }));
  const f2 = row + 1;
  L.perOrang.forEach((o, i) => {
    const rr = f2 + i;
    body(ws.getCell(rr, 2), i + 1);
    body(ws.getCell(rr, 3), o.nama, undefined, { left: true });
    body(ws.getCell(rr, 4), Math.round((o.lt / 60) * 10) / 10, DEC1);
    body(ws.getCell(rr, 5), Math.round((o.aj / 60) * 10) / 10, DEC1);
    body(ws.getCell(rr, 6), { formula: `D${rr}+E${rr}` }, DEC1, { bold: true });
  });
  if (L.perOrang.length) {
    const l2 = f2 + L.perOrang.length - 1;
    const t2 = l2 + 1;
    body(ws.getCell(t2, 3), `Total · ${L.perOrang.length} orang`, undefined, { left: true });
    for (const c of ["D", "E", "F"]) body(ws.getCell(`${c}${t2}`), { formula: `SUM(${c}${f2}:${c}${l2})` }, DEC1);
    totalRow(ws, t2, 2, 6);
  }
  pageSetup(ws, `Lost time · ${r.label}`, 0);
}

// ---------- Grafik Excel asli ----------

type Ser = { name: string; ref: string; color: string; dash?: boolean };
type ChartDef = {
  kind: "combo" | "bar";
  title: string;
  cats: string;
  bars: Ser[];
  lines: Ser[];
  numFmt?: string;
  labels?: boolean;
  horizontal?: boolean;
  from: { col: number; row: number };
  to: { col: number; row: number };
};

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const txPr = (sz: number, hex = C.muted, b = false) =>
  `<c:txPr><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="${sz}" b="${b ? 1 : 0}"><a:solidFill><a:srgbClr val="${hex}"/></a:solidFill><a:latin typeface="${FONT}"/></a:defRPr></a:pPr><a:endParaRPr lang="en-US"/></a:p></c:txPr>`;

function serXml(i: number, s: Ser, cats: string, kind: "bar" | "line", labels: string) {
  const sp =
    kind === "bar"
      ? `<c:spPr><a:solidFill><a:srgbClr val="${s.color}"/></a:solidFill><a:ln><a:noFill/></a:ln></c:spPr><c:invertIfNegative val="0"/>`
      : `<c:spPr><a:ln w="31750" cap="rnd"><a:solidFill><a:srgbClr val="${s.color}"/></a:solidFill>${s.dash ? '<a:prstDash val="sysDash"/>' : ""}<a:round/></a:ln></c:spPr><c:marker><c:symbol val="none"/></c:marker>`;
  return `<c:ser><c:idx val="${i}"/><c:order val="${i}"/><c:tx><c:v>${esc(s.name)}</c:v></c:tx>${sp}${labels}<c:cat><c:strRef><c:f>${esc(cats)}</c:f></c:strRef></c:cat><c:val><c:numRef><c:f>${esc(s.ref)}</c:f></c:numRef></c:val>${kind === "line" ? '<c:smooth val="0"/>' : ""}</c:ser>`;
}

function axXml(tag: "catAx" | "valAx", id: number, cross: number, pos: string, o: { del?: boolean; grid?: boolean; fmt?: string; crosses?: "autoZero" | "max"; min?: number; rot?: boolean } = {}) {
  const grid = o.grid ? `<c:majorGridlines><c:spPr><a:ln w="6350"><a:solidFill><a:srgbClr val="${C.line}"/></a:solidFill></a:ln></c:spPr></c:majorGridlines>` : "";
  const fmt = tag === "valAx" ? `<c:numFmt formatCode="${esc(o.fmt ?? "#,##0")}" sourceLinked="0"/>` : "";
  const line = tag === "catAx" ? `<c:spPr><a:ln w="9525"><a:solidFill><a:srgbClr val="CBD5E1"/></a:solidFill></a:ln></c:spPr>` : `<c:spPr><a:ln><a:noFill/></a:ln></c:spPr>`;
  const tail = tag === "catAx" ? '<c:auto val="1"/><c:lblAlgn val="ctr"/><c:lblOffset val="100"/><c:noMultiLvlLbl val="0"/>' : '<c:crossBetween val="between"/>';
  return `<c:${tag}><c:axId val="${id}"/><c:scaling><c:orientation val="minMax"/>${o.min != null ? `<c:min val="${o.min}"/>` : ""}</c:scaling><c:delete val="${o.del ? 1 : 0}"/><c:axPos val="${pos}"/>${grid}${fmt}<c:majorTickMark val="none"/><c:minorTickMark val="none"/><c:tickLblPos val="${tag === "catAx" ? "low" : "nextTo"}"/>${line}${o.rot ? `<c:txPr><a:bodyPr rot="-5400000" vert="horz"/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="700"><a:solidFill><a:srgbClr val="${C.muted}"/></a:solidFill></a:defRPr></a:pPr><a:endParaRPr lang="en-US"/></a:p></c:txPr>` : txPr(750)}<c:crossAx val="${cross}"/><c:crosses val="${o.crosses ?? "autoZero"}"/>${tail}</c:${tag}>`;
}

function chartXml(c: ChartDef) {
  const lbl = c.labels
    ? `<c:dLbls><c:numFmt formatCode="${esc(c.numFmt ?? "#,##0")}" sourceLinked="0"/><c:spPr><a:noFill/><a:ln><a:noFill/></a:ln></c:spPr>${txPr(750, C.ink, true)}<c:dLblPos val="outEnd"/><c:showLegendKey val="0"/><c:showVal val="1"/><c:showCatName val="0"/><c:showSerName val="0"/><c:showPercent val="0"/><c:showBubbleSize val="0"/></c:dLbls>`
    : `<c:dLbls><c:showLegendKey val="0"/><c:showVal val="0"/><c:showCatName val="0"/><c:showSerName val="0"/><c:showPercent val="0"/><c:showBubbleSize val="0"/></c:dLbls>`;
  const bars = `<c:barChart><c:barDir val="${c.horizontal ? "bar" : "col"}"/><c:grouping val="clustered"/><c:varyColors val="0"/>${c.bars.map((s, i) => serXml(i, s, c.cats, "bar", lbl)).join("")}<c:gapWidth val="${c.kind === "combo" ? 45 : 70}"/><c:overlap val="${c.kind === "combo" ? -10 : -5}"/><c:axId val="1001"/><c:axId val="1002"/></c:barChart>`;
  const noLbl = `<c:dLbls><c:showLegendKey val="0"/><c:showVal val="0"/><c:showCatName val="0"/><c:showSerName val="0"/><c:showPercent val="0"/><c:showBubbleSize val="0"/></c:dLbls>`;
  const lines = c.lines.length
    ? `<c:lineChart><c:grouping val="standard"/><c:varyColors val="0"/>${c.lines.map((s, i) => serXml(c.bars.length + i, s, c.cats, "line", noLbl)).join("")}<c:marker val="1"/><c:axId val="1003"/><c:axId val="1004"/></c:lineChart>`
    : "";
  const axes = c.horizontal
    ? axXml("catAx", 1001, 1002, "l") + axXml("valAx", 1002, 1001, "b", { grid: true, fmt: c.numFmt, min: 0 })
    : axXml("catAx", 1001, 1002, "b", { rot: c.kind === "combo" }) + axXml("valAx", 1002, 1001, "l", { grid: true, fmt: c.kind === "combo" ? '#,##0,"k"' : c.numFmt, min: 0 });
  const secondary = c.lines.length ? axXml("catAx", 1003, 1004, "b", { del: true }) + axXml("valAx", 1004, 1003, "r", { fmt: '#,##0.0,,"jt"', crosses: "max", min: 0 }) : "";
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<c:chartSpace xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><c:date1904 val="0"/><c:lang val="en-US"/><c:roundedCorners val="0"/><c:chart><c:title><c:tx><c:rich><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="1050" b="1"/></a:pPr><a:r><a:rPr lang="en-US" sz="1050" b="1"><a:solidFill><a:srgbClr val="${C.ink}"/></a:solidFill><a:latin typeface="${FONT}"/></a:rPr><a:t>${esc(c.title)}</a:t></a:r></a:p></c:rich></c:tx><c:overlay val="0"/></c:title><c:autoTitleDeleted val="0"/><c:plotArea><c:layout/>${bars}${lines}${axes}${secondary}</c:plotArea><c:legend><c:legendPos val="t"/><c:overlay val="0"/>${txPr(800)}</c:legend><c:plotVisOnly val="1"/><c:dispBlanksAs val="gap"/></c:chart><c:spPr><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill><a:ln w="9525"><a:solidFill><a:srgbClr val="${C.line}"/></a:solidFill></a:ln></c:spPr><c:txPr><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr><a:latin typeface="${FONT}"/></a:defRPr></a:pPr><a:endParaRPr lang="en-US"/></a:p></c:txPr></c:chartSpace>`;
}

const anchorXml = (rid: string, id: number, c: ChartDef) =>
  `<xdr:twoCellAnchor editAs="oneCell"><xdr:from><xdr:col>${c.from.col}</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${c.from.row}</xdr:row><xdr:rowOff>60000</xdr:rowOff></xdr:from><xdr:to><xdr:col>${c.to.col}</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${c.to.row}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:to><xdr:graphicFrame macro=""><xdr:nvGraphicFramePr><xdr:cNvPr id="${id}" name="Chart ${id}"/><xdr:cNvGraphicFramePr/></xdr:nvGraphicFramePr><xdr:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></xdr:xfrm><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/chart"><c:chart xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" r:id="${rid}"/></a:graphicData></a:graphic></xdr:graphicFrame><xdr:clientData/></xdr:twoCellAnchor>`;

/** Sisipkan grafik ke drawing sheet (drawing sudah ada karena logo di kop). */
async function injectCharts(buf: Buffer, jobs: ChartJob[]) {
  const zip = await JSZip.loadAsync(buf);
  let types = await zip.file("[Content_Types].xml")!.async("string");
  let n = 0;
  for (const job of jobs) {
    const rels = await zip.file(`xl/worksheets/_rels/sheet${job.sheetIndex}.xml.rels`)?.async("string");
    const target = rels?.match(/Target="([^"]*drawings\/drawing\d+\.xml)"/)?.[1];
    if (!target) continue;
    const file = target.split("/").pop()!;
    const drawingPath = `xl/drawings/${file}`;
    const drawingRels = `xl/drawings/_rels/${file}.rels`;
    let d = await zip.file(drawingPath)!.async("string");
    let dr = (await zip.file(drawingRels)?.async("string")) ?? '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"></Relationships>';
    for (const c of job.charts) {
      n++;
      const chartPath = `xl/charts/chart${n}.xml`;
      zip.file(chartPath, chartXml(c));
      const rid = `rIdChart${n}`;
      dr = dr.replace("</Relationships>", `<Relationship Id="${rid}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/chart" Target="../charts/chart${n}.xml"/></Relationships>`);
      d = d.replace("</xdr:wsDr>", `${anchorXml(rid, 100 + n, c)}</xdr:wsDr>`);
      types = types.replace("</Types>", `<Override PartName="/${chartPath}" ContentType="application/vnd.openxmlformats-officedocument.drawingml.chart+xml"/></Types>`);
    }
    zip.file(drawingRels, dr);
    zip.file(drawingPath, d);
  }
  zip.file("[Content_Types].xml", types);
  return zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
}

export async function monthlyToXlsx(r: MonthlyReport): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "QA Production Monitoring System · by Anton Wahyudi";
  wb.company = "PT. Takai Seiki Indonesia";
  wb.description = `${SOURCE}. ${CREDIT}.`;
  wb.title = `Production Report ${r.label}`;
  wb.created = new Date();
  wb.calcProperties = { fullCalcOnLoad: true };
  const printed = formatDateId(nowJakarta().slice(0, 10));
  // Ringkasan dibuat dulu supaya jadi sheet pertama; isinya merujuk sel di sheet section.
  wb.addWorksheet("Ringkasan", { views: [{ showGridLines: false, zoomScale: 90 }], properties: { tabColor: argb(C.ink) } });
  const jobs: ChartJob[] = [];
  const refs = r.sections.map((s, i) => {
    const { ws, charts, refs } = sectionSheet(wb, r, s, printed);
    jobs.push({ sheet: ws.name, sheetIndex: i + 2, charts });
    return refs;
  });
  const sum = summarySheet(wb, r, printed, refs);
  jobs.unshift({ sheet: sum.ws.name, sheetIndex: 1, charts: sum.charts });
  dailySheet(wb, r, refs);
  orangSheet(wb, r);
  lostSheet(wb, r);
  const buf = Buffer.from(await wb.xlsx.writeBuffer());
  return injectCharts(buf, jobs);
}
