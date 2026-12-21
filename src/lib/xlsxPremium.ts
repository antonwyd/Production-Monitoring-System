import ExcelJS from "exceljs";
import { LOGO_PNG_BASE64, LOGO_RATIO } from "./logo";

// Gaya bersama untuk laporan Excel "premium" modul produksi (Barrel, Press): kop dengan logo,
// judul bagian, kartu KPI, header tabel merah TKI, baris total, warna % capai, setelan cetak.

export const C = {
  maroon: "9B1B1F",
  maroonDark: "6E1216",
  tint: "FBF1F1",
  ink: "1F2937",
  muted: "64748B",
  faint: "94A3B8",
  line: "E2E8F0",
  soft: "F8FAFC",
  good: "047857",
  goodBg: "E7F6EF",
  warn: "B45309",
  warnBg: "FEF5E2",
  bad: "B91C1C",
  badBg: "FDECEC",
  white: "FFFFFF",
};
export const argb = (hex: string) => ({ argb: `FF${hex}` });
export const fill = (hex: string) => ({ type: "pattern" as const, pattern: "solid" as const, fgColor: argb(hex) });
export const cfFill = (hex: string) => ({ type: "pattern" as const, pattern: "solid" as const, fgColor: argb(hex), bgColor: argb(hex) });
export const font = (o: Partial<ExcelJS.Font> & { hex?: string } = {}): Partial<ExcelJS.Font> => {
  const { hex, ...rest } = o;
  return { name: "Calibri", size: 10, color: argb(hex ?? C.ink), ...rest };
};
export const hair = { style: "hair" as const, color: argb("CBD5E1") };
export const INT = '#,##0;[Red](#,##0);"–"';
export const DEC1 = '#,##0.0;[Red](#,##0.0);"–"';
export const PCT = '0.0%;[Red]-0.0%;"–"';
export const HARI = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
export const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
export const namaBulan = (b: string) => `${BULAN[Number(b.slice(5, 7)) - 1]} ${b.slice(0, 4)}`;
export const colL = (c: number) => {
  let s = "";
  for (let n = c; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
  return s;
};

export function kop(wb: ExcelJS.Workbook, ws: ExcelJS.Worksheet, title: string, subtitle: string, info: [string, string][], lastCol: number, modul = "Barrel") {
  const logo = wb.addImage({ base64: LOGO_PNG_BASE64, extension: "png" });
  ws.addImage(logo, { tl: { col: 1, row: 0.35 }, ext: { width: Math.round(46 * LOGO_RATIO), height: 46 } });
  ws.getRow(1).height = 30;
  ws.getRow(2).height = 18;
  ws.getRow(3).height = 16;
  const t = ws.getCell(1, 4);
  t.value = title;
  t.font = font({ size: 20, bold: true });
  t.alignment = { vertical: "bottom" };
  const s = ws.getCell(2, 4);
  s.value = subtitle;
  s.font = font({ size: 12, bold: true, hex: C.maroon });
  const n = ws.getCell(3, 4);
  n.value = `Data dari Production Monitoring System · Modul ${modul}`;
  n.font = font({ size: 9, italic: true, hex: C.muted });
  info.forEach(([k, v], i) => {
    const kc = ws.getCell(i + 1, lastCol - 1);
    kc.value = k.toUpperCase();
    kc.font = font({ size: 8, bold: true, hex: C.faint });
    kc.alignment = { horizontal: "right", vertical: i === 0 ? "bottom" : "middle" };
    const vc = ws.getCell(i + 1, lastCol);
    vc.value = v;
    vc.font = font({ size: 10, bold: true });
    vc.alignment = { horizontal: "left", vertical: i === 0 ? "bottom" : "middle", indent: 1 };
  });
  ws.getRow(4).height = 5;
  for (let c = 1; c <= lastCol + 1; c++) ws.getCell(4, c).fill = fill(c <= 3 ? C.maroonDark : C.maroon);
  ws.getRow(5).height = 14;
  const cr = ws.getCell(5, lastCol);
  cr.value = { richText: [{ text: "System by ", font: font({ size: 8, italic: true, hex: C.muted }) }, { text: "Anton Wahyudi", font: font({ size: 8, bold: true, italic: true, hex: C.maroon }) }] };
  cr.alignment = { horizontal: "right" };
}

export function heading(ws: ExcelJS.Worksheet, row: number, from: number, to: number, text: string) {
  ws.getRow(row).height = 22;
  const b = ws.getCell(row, from);
  b.value = text;
  b.font = font({ size: 12, bold: true });
  b.alignment = { vertical: "middle" };
  for (let c = from; c <= to; c++) ws.getCell(row, c).border = { bottom: { style: "medium", color: argb(C.maroon) } };
}

export function tile(ws: ExcelJS.Worksheet, row: number, from: number, to: number, label: string, value: ExcelJS.CellValue, numFmt: string, sub: string, tone?: { fg: string; bg: string }) {
  for (let r = row; r < row + 3; r++) {
    if (to > from) ws.mergeCells(r, from, r, to);
    for (let c = from; c <= to; c++) {
      const cell = ws.getCell(r, c);
      cell.fill = fill(tone?.bg ?? C.soft);
      cell.border = { left: c === from ? { style: "thick", color: argb(tone?.fg ?? C.maroon) } : undefined };
    }
  }
  const l = ws.getCell(row, from);
  l.value = label.toUpperCase();
  l.font = font({ size: 8, bold: true, hex: C.muted });
  l.alignment = { vertical: "bottom", indent: 1 };
  const v = ws.getCell(row + 1, from);
  v.value = value;
  v.numFmt = numFmt;
  v.font = font({ size: 18, bold: true, hex: tone?.fg ?? C.ink });
  v.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
  const s = ws.getCell(row + 2, from);
  s.value = sub;
  s.font = font({ size: 8, hex: C.muted });
  s.alignment = { vertical: "top", indent: 1 };
}

export function head(c: ExcelJS.Cell, v: string, left = false, dark = false) {
  c.value = v;
  c.font = font({ size: 9, bold: true, hex: C.white });
  c.fill = fill(dark ? C.maroonDark : C.maroon);
  c.alignment = { horizontal: left ? "left" : "center", vertical: "middle", wrapText: true, indent: left ? 1 : 0 };
  const b = { style: "thin" as const, color: argb(C.maroonDark) };
  c.border = { left: b, right: b, top: b, bottom: b };
}

export function cell(c: ExcelJS.Cell, v: ExcelJS.CellValue, numFmt?: string, o: { bold?: boolean; hex?: string; bg?: string; left?: boolean; wrap?: boolean } = {}) {
  c.value = v;
  if (numFmt) c.numFmt = numFmt;
  c.font = font({ size: 9.5, bold: o.bold, hex: o.hex });
  c.alignment = { horizontal: o.left ? "left" : numFmt ? "right" : "center", vertical: "middle", indent: o.left ? 1 : 0, wrapText: o.wrap };
  c.border = { bottom: hair };
  if (o.bg) c.fill = fill(o.bg);
}

export function totalRow(ws: ExcelJS.Worksheet, row: number, from: number, to: number) {
  ws.getRow(row).height = 19;
  for (let c = from; c <= to; c++) {
    const x = ws.getCell(row, c);
    x.fill = fill(C.tint);
    x.font = { ...font({ size: 9.5, bold: true }), ...(x.font?.color ? { color: x.font.color } : {}) };
    x.border = { top: { style: "medium", color: argb(C.maroon) }, bottom: { style: "thin", color: argb(C.maroon) } };
  }
}

export function pctRules(ws: ExcelJS.Worksheet, ref: string) {
  const a = ref.split(":")[0];
  ws.addConditionalFormatting({
    ref,
    rules: [
      { type: "expression", priority: 1, formulae: [`AND(ISNUMBER(${a}),${a}>=1)`], style: { fill: cfFill(C.goodBg), font: { color: argb(C.good), bold: true } } },
      { type: "expression", priority: 2, formulae: [`AND(ISNUMBER(${a}),${a}>=0.9)`], style: { fill: cfFill(C.warnBg), font: { color: argb(C.warn), bold: true } } },
      { type: "expression", priority: 3, formulae: [`AND(ISNUMBER(${a}),${a}<0.9)`], style: { fill: cfFill(C.badBg), font: { color: argb(C.bad), bold: true } } },
    ],
  });
}

export function pageSetup(ws: ExcelJS.Worksheet, title: string) {
  ws.pageSetup = { paperSize: 9, orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0, margins: { left: 0.3, right: 0.3, top: 0.4, bottom: 0.5, header: 0.2, footer: 0.2 } };
  ws.headerFooter = { oddFooter: `&L&8${title}&R&8Halaman &P dari &N` };
}

