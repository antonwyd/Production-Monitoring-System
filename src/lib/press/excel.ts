import "server-only";
import ExcelJS from "exceljs";
import { formatDateId, nowJakarta } from "../dates";
import { addCharts, type ChartSpec } from "../xlsxCharts";
import { argb, C, cell, colL, DEC1, fill, font, HARI, head, heading, INT, kop, namaBulan, pageSetup, PCT, pctRules, tile, totalRow } from "../xlsxPremium";
import type { Hasil, RingkasMc } from "./logic";
import type { MasalahLengkap } from "./pdca";
import { ddmmyyyy, tahap, targetAkhir } from "./pdca-logic";
import { perType, type Kirim, type StokMc } from "./stok";

// Laporan Press bulanan dalam Excel "premium" (gaya sama dengan laporan Barrel):
//   Ringkasan         : kop, kartu KPI, tabel per MC (plan, result, %, jam, kirim, stok)
//   Harian            : plan vs result semua MC per tanggal + kumulatif + 2 grafik Excel asli
//   Qty per MC        : matriks MC × tanggal (hijau capai, merah kurang, M = mati)
//   Stok & Kirim      : stok awal + result − kirim = stok akhir per MC dan per type, daftar kiriman
//   Hasil input       : semua baris input harian (operator, status, jam, penyebab, penginput)
//   PDCA              : masalah Press dan statusnya
// Total, kumulatif dan % memakai rumus, jadi ikut berubah bila angka dikoreksi di Excel.

export type LaporanPress = {
  bulan: string;
  sd: string;
  days: string[];
  rows: RingkasMc[];
  hasil: Hasil[];
  stok: StokMc[];
  kirim: Kirim[];
  revisi: number | null;
  pdca: MasalahLengkap[];
};

const MODUL = "Press";
const tgl = (d: string) => `${Number(d.slice(8))}/${Number(d.slice(5, 7))}`;

// ---------- Harian ----------
function sheetHarian(wb: ExcelJS.Workbook, r: LaporanPress, charts: ChartSpec[]) {
  const name = "Harian";
  const ws = wb.addWorksheet(name, { views: [{ state: "frozen", ySplit: 9, showGridLines: false, zoomScale: 90 }], properties: { tabColor: argb(C.maroon) } });
  [2, 10, 8, 14, 14, 12, 11, 15, 15, 12, 12, 13, 10].forEach((w, i) => (ws.getColumn(i + 1).width = w));
  const lastCol = 12;
  kop(wb, ws, "Plan vs result per hari", namaBulan(r.bulan), [["Data s/d", formatDateId(r.sd)], ["Semua MC", `${r.rows.length} mesin`]], lastCol, MODUL);
  heading(ws, 7, 2, lastCol, "1. Total semua MC per tanggal");
  ws.getRow(9).height = 30;
  ["Tgl", "Hari", "Plan pcs", "Result pcs", "Selisih", "Ach.", "Kumulatif plan", "Kumulatif result", "MC jalan", "MC mati", "Kirim Barrel"].forEach((h, i) => head(ws.getCell(9, i + 2), h));
  const first = 10;
  r.days.forEach((d, i) => {
    const row = first + i;
    const sd = d <= r.sd;
    const plan = r.rows.reduce((a, x) => a + x.hari[i].plan, 0);
    const ada = sd && r.rows.some((x) => x.hari[i].actual != null);
    const act = r.rows.reduce((a, x) => a + (x.hari[i].actual ?? 0), 0);
    const mati = r.rows.filter((x) => x.hari[i].mati).length;
    const jalan = r.rows.filter((x) => x.hari[i].actual != null && !x.hari[i].mati).length;
    const kirim = r.kirim.filter((k) => k.tanggal === d).reduce((a, k) => a + k.qty, 0);
    const libur = plan === 0 && !ada;
    const bg = libur ? C.soft : ada && act < plan ? "FFF7F7" : undefined;
    cell(ws.getCell(row, 2), tgl(d), undefined, { bold: true, bg });
    cell(ws.getCell(row, 3), HARI[new Date(`${d}T00:00:00Z`).getUTCDay()], undefined, { hex: C.muted, bg });
    cell(ws.getCell(row, 4), plan || null, INT, { hex: C.muted, bg });
    cell(ws.getCell(row, 5), ada ? act : null, INT, { bold: true, bg });
    cell(ws.getCell(row, 6), ada ? { formula: `E${row}-D${row}` } : null, INT, { bg });
    cell(ws.getCell(row, 7), ada ? { formula: `IF(D${row}>0,E${row}/D${row},"")` } : null, PCT, { bg });
    cell(ws.getCell(row, 8), { formula: `SUM($D$${first}:D${row})` }, INT, { hex: C.muted, bg });
    cell(ws.getCell(row, 9), sd ? { formula: `SUM($E$${first}:E${row})` } : null, INT, { bg });
    cell(ws.getCell(row, 10), ada ? jalan : null, INT, { bg });
    cell(ws.getCell(row, 11), ada && mati ? mati : null, INT, { bg, bold: !!mati, hex: mati ? C.bad : undefined });
    cell(ws.getCell(row, 12), kirim || null, INT, { bg, hex: "6D28D9" });
  });
  const last = first + r.days.length - 1;
  const tr = last + 1;
  cell(ws.getCell(tr, 2), "Total", undefined, { left: true });
  ws.mergeCells(tr, 2, tr, 3);
  for (const c of [4, 5, 6, 12]) cell(ws.getCell(tr, c), { formula: `SUM(${colL(c)}${first}:${colL(c)}${last})` }, INT);
  cell(ws.getCell(tr, 7), { formula: `IFERROR(E${tr}/SUMPRODUCT((E${first}:E${last}<>"")*D${first}:D${last}),"")` }, PCT);
  totalRow(ws, tr, 2, lastCol);
  pctRules(ws, `G${first}:G${tr}`);

  const g = tr + 2;
  heading(ws, g, 2, lastCol, "2. Grafik plan vs result");
  const cats = `'${name}'!$B$${first}:$B$${last}`;
  charts.push(
    { sheet: name, type: "bar", title: "Result per hari vs plan (pcs)", cats, series: [{ name: "Plan", ref: `'${name}'!$D$${first}:$D$${last}`, color: "CBD5E1" }, { name: "Result", ref: `'${name}'!$E$${first}:$E$${last}`, color: C.maroon }], from: { col: 1, row: g }, to: { col: 7, row: g + 18 } },
    { sheet: name, type: "line", title: "Kumulatif plan vs result (pcs)", cats, series: [{ name: "Plan kumulatif", ref: `'${name}'!$H$${first}:$H$${last}`, color: "475569", dash: true }, { name: "Result kumulatif", ref: `'${name}'!$I$${first}:$I$${last}`, color: C.maroon }], from: { col: 7, row: g }, to: { col: 13, row: g + 18 } },
  );
  pageSetup(ws, `Laporan Press harian · ${namaBulan(r.bulan)}`);
}

// ---------- Qty per MC per hari ----------
function sheetMatriks(wb: ExcelJS.Workbook, r: LaporanPress) {
  const ws = wb.addWorksheet("Qty per MC", { views: [{ state: "frozen", xSplit: 3, ySplit: 9, showGridLines: false, zoomScale: 85 }], properties: { tabColor: argb("475569") } });
  const days = r.days.filter((d) => d <= r.sd);
  const c0 = 4;
  const cTot = c0 + days.length;
  const lastCol = cTot + 2;
  ws.getColumn(1).width = 2;
  ws.getColumn(2).width = 9;
  ws.getColumn(3).width = 14;
  days.forEach((_, i) => (ws.getColumn(c0 + i).width = 9));
  ws.getColumn(cTot).width = 13;
  ws.getColumn(cTot + 1).width = 13;
  ws.getColumn(cTot + 2).width = 9;
  kop(wb, ws, "Result per MC per hari", namaBulan(r.bulan), [["Data s/d", formatDateId(r.sd)], ["Satuan", "pcs"]], Math.max(lastCol, 8), MODUL);
  heading(ws, 7, 2, lastCol, "Hijau = capai plan · Merah = di bawah plan · M = MC mati (lihat catatan sel)");
  ws.getRow(9).height = 30;
  head(ws.getCell(9, 2), "MC", true);
  head(ws.getCell(9, 3), "Type", true);
  days.forEach((d, i) => head(ws.getCell(9, c0 + i), `${Number(d.slice(8))}\n${HARI[new Date(`${d}T00:00:00Z`).getUTCDay()]}`));
  head(ws.getCell(9, cTot), "Result", false, true);
  head(ws.getCell(9, cTot + 1), "Plan s/d", false, true);
  head(ws.getCell(9, cTot + 2), "Ach.", false, true);
  const first = 10;
  r.rows.forEach((x, i) => {
    const row = first + i;
    cell(ws.getCell(row, 2), x.mesin.kode, undefined, { left: true, bold: true });
    cell(ws.getCell(row, 3), x.type || "-", undefined, { left: true, hex: C.muted });
    days.forEach((d, j) => {
      const h = x.hari[r.days.indexOf(d)];
      const c = ws.getCell(row, c0 + j);
      if (h.mati) {
        cell(c, "M", undefined, { bold: true, hex: C.white, bg: C.bad });
        c.note = `MC mati${h.penyebab ? `: ${h.penyebab}` : ""}`;
      } else if (h.actual != null) cell(c, h.actual, INT, { bg: h.plan > 0 ? (h.actual >= h.plan ? C.goodBg : C.badBg) : undefined, hex: h.plan > 0 && h.actual < h.plan ? C.bad : undefined });
      else cell(c, null, INT, { bg: h.plan > 0 ? "FEF9C3" : undefined });
      if (h.plan > 0 && !h.mati) c.note = `Plan ${h.plan.toLocaleString("id-ID")}${h.operator ? ` · ${h.operator}` : ""}${h.penyebab ? ` · ${h.penyebab}` : ""}`;
    });
    cell(ws.getCell(row, cTot), { formula: `SUM(${colL(c0)}${row}:${colL(cTot - 1)}${row})` }, INT, { bold: true });
    cell(ws.getCell(row, cTot + 1), x.planSd, INT, { hex: C.muted });
    cell(ws.getCell(row, cTot + 2), { formula: `IF(${colL(cTot + 1)}${row}>0,${colL(cTot)}${row}/${colL(cTot + 1)}${row},"")` }, PCT);
  });
  const tr = first + r.rows.length;
  cell(ws.getCell(tr, 2), "Total", undefined, { left: true });
  ws.mergeCells(tr, 2, tr, 3);
  for (let c = c0; c <= cTot + 1; c++) cell(ws.getCell(tr, c), { formula: `SUM(${colL(c)}${first}:${colL(c)}${tr - 1})` }, INT);
  cell(ws.getCell(tr, cTot + 2), { formula: `IF(${colL(cTot + 1)}${tr}>0,${colL(cTot)}${tr}/${colL(cTot + 1)}${tr},"")` }, PCT);
  totalRow(ws, tr, 2, lastCol);
  pctRules(ws, `${colL(cTot + 2)}${first}:${colL(cTot + 2)}${tr}`);
  pageSetup(ws, `Result per MC per hari · ${namaBulan(r.bulan)}`);
}

// ---------- Stok & Kirim ----------
function sheetStok(wb: ExcelJS.Workbook, r: LaporanPress) {
  const ws = wb.addWorksheet("Stok & Kirim", { views: [{ showGridLines: false, zoomScale: 90 }], properties: { tabColor: argb("6D28D9") } });
  [2, 10, 14, 14, 14, 14, 14, 14, 14, 12].forEach((w, i) => (ws.getColumn(i + 1).width = w));
  const lastCol = 9;
  kop(wb, ws, "Stok Press & kirim ke Barrel", namaBulan(r.bulan), [["Data s/d", formatDateId(r.sd)], ["Rumus", "Awal + Result − Kirim"]], lastCol, MODUL);
  heading(ws, 7, 2, lastCol, "1. Stok per MC");
  ws.getRow(9).height = 30;
  ["MC", "Type", "Stok awal", "Plan bulan", "Result", "Balance", "Kirim Barrel", "Stok akhir"].forEach((h, i) => head(ws.getCell(9, i + 2), h, i < 2));
  const first = 10;
  r.stok.forEach((x, i) => {
    const row = first + i;
    cell(ws.getCell(row, 2), x.mesin.kode, undefined, { left: true, bold: true });
    cell(ws.getCell(row, 3), x.type || "-", undefined, { left: true, hex: C.muted });
    cell(ws.getCell(row, 4), x.awal, INT, { hex: x.sumber === "kosong" ? C.faint : undefined });
    cell(ws.getCell(row, 5), x.plan, INT, { hex: C.muted });
    cell(ws.getCell(row, 6), x.result, INT);
    cell(ws.getCell(row, 7), { formula: `F${row}-E${row}` }, INT);
    cell(ws.getCell(row, 8), x.kirim, INT, { hex: "6D28D9" });
    cell(ws.getCell(row, 9), { formula: `D${row}+F${row}-H${row}` }, INT, { bold: true });
  });
  let tr = first + r.stok.length;
  cell(ws.getCell(tr, 2), "Total", undefined, { left: true });
  ws.mergeCells(tr, 2, tr, 3);
  for (let c = 4; c <= 9; c++) cell(ws.getCell(tr, c), { formula: `SUM(${colL(c)}${first}:${colL(c)}${tr - 1})` }, INT);
  totalRow(ws, tr, 2, lastCol);

  // per type
  let row = tr + 3;
  heading(ws, row, 2, lastCol, "2. Stok per type");
  row += 2;
  ws.getRow(row).height = 30;
  ["Type", "MC", "Stok awal", "Plan bulan", "Result", "Balance", "Kirim Barrel", "Stok akhir"].forEach((h, i) => head(ws.getCell(row, i + 2), h, i < 2));
  const t0 = row + 1;
  perType(r.stok).forEach((t, i) => {
    const rr = t0 + i;
    cell(ws.getCell(rr, 2), t.type, undefined, { left: true, bold: true });
    cell(ws.getCell(rr, 3), t.mc.join(", "), undefined, { left: true, hex: C.muted, wrap: true });
    cell(ws.getCell(rr, 4), t.awal, INT);
    cell(ws.getCell(rr, 5), t.plan, INT, { hex: C.muted });
    cell(ws.getCell(rr, 6), t.result, INT);
    cell(ws.getCell(rr, 7), { formula: `F${rr}-E${rr}` }, INT);
    cell(ws.getCell(rr, 8), t.kirim, INT, { hex: "6D28D9" });
    cell(ws.getCell(rr, 9), { formula: `D${rr}+F${rr}-H${rr}` }, INT, { bold: true });
  });
  tr = t0 + perType(r.stok).length;
  cell(ws.getCell(tr, 2), "Total", undefined, { left: true });
  ws.mergeCells(tr, 2, tr, 3);
  for (let c = 4; c <= 9; c++) cell(ws.getCell(tr, c), { formula: `SUM(${colL(c)}${t0}:${colL(c)}${tr - 1})` }, INT);
  totalRow(ws, tr, 2, lastCol);

  // daftar kiriman
  row = tr + 3;
  heading(ws, row, 2, lastCol, "3. Daftar kiriman ke Barrel");
  row += 2;
  ws.getRow(row).height = 24;
  ["Tanggal", "MC", "Type", "Qty", "Diinput oleh", "Catatan"].forEach((h, i) => head(ws.getCell(row, i + 2), h, i !== 3));
  ws.mergeCells(row, 7, row, 9);
  const k0 = row + 1;
  const kode = new Map(r.stok.map((x) => [x.mesin.id, x.mesin.kode]));
  const kirimUrut = [...r.kirim].sort((a, b) => a.tanggal.localeCompare(b.tanggal) || (kode.get(a.mesin_id) ?? "").localeCompare(kode.get(b.mesin_id) ?? ""));
  kirimUrut.forEach((k, i) => {
    const rr = k0 + i;
    cell(ws.getCell(rr, 2), formatDateId(k.tanggal), undefined, { left: true });
    cell(ws.getCell(rr, 3), kode.get(k.mesin_id) ?? `#${k.mesin_id}`, undefined, { left: true, bold: true });
    cell(ws.getCell(rr, 4), k.type ?? "-", undefined, { left: true, hex: C.muted });
    cell(ws.getCell(rr, 5), k.qty, INT, { bold: true, hex: "6D28D9" });
    cell(ws.getCell(rr, 6), k.diinput_oleh ?? "-", undefined, { left: true, hex: C.muted });
    ws.mergeCells(rr, 7, rr, 9);
    cell(ws.getCell(rr, 7), k.catatan ?? "", undefined, { left: true, hex: C.muted });
  });
  if (!r.kirim.length) {
    ws.mergeCells(k0, 2, k0, 9);
    cell(ws.getCell(k0, 2), "Belum ada kiriman bulan ini.", undefined, { hex: C.muted });
  } else {
    const kt = k0 + r.kirim.length;
    cell(ws.getCell(kt, 2), `Total ${r.kirim.length} kiriman`, undefined, { left: true });
    ws.mergeCells(kt, 2, kt, 4);
    cell(ws.getCell(kt, 5), { formula: `SUM(E${k0}:E${kt - 1})` }, INT);
    totalRow(ws, kt, 2, lastCol);
  }
  pageSetup(ws, `Stok Press & kirim ke Barrel · ${namaBulan(r.bulan)}`);
}

// ---------- Hasil input ----------
function sheetInput(wb: ExcelJS.Workbook, r: LaporanPress) {
  const ws = wb.addWorksheet("Hasil input", { views: [{ state: "frozen", ySplit: 9, showGridLines: false, zoomScale: 90 }], properties: { tabColor: argb("475569") } });
  [2, 12, 8, 13, 20, 10, 12, 12, 9, 9, 9, 11, 34, 16].forEach((w, i) => (ws.getColumn(i + 1).width = w));
  const lastCol = 14;
  kop(wb, ws, "Hasil input harian", namaBulan(r.bulan), [["Data s/d", formatDateId(r.sd)], ["Baris", String(r.hasil.length)]], lastCol, MODUL);
  heading(ws, 7, 2, lastCol, "Semua input per MC per tanggal");
  ws.getRow(9).height = 30;
  ["Tanggal", "MC", "Type", "Operator", "Status", "Plan", "Result", "Ach.", "Jam normal", "Jam OT", "4M", "Penyebab / catatan", "Diinput oleh"].forEach((h, i) => head(ws.getCell(9, i + 2), h, [0, 3, 11, 12].includes(i)));
  const plan = new Map<string, number>();
  const kode = new Map<number, string>();
  r.rows.forEach((x) => {
    kode.set(x.mesin.id, x.mesin.kode);
    x.hari.forEach((h) => plan.set(`${x.mesin.id}|${h.tanggal}`, h.plan));
  });
  const rows = [...r.hasil].sort((a, b) => a.tanggal.localeCompare(b.tanggal) || (kode.get(a.mesin_id) ?? "").localeCompare(kode.get(b.mesin_id) ?? ""));
  const first = 10;
  rows.forEach((h, i) => {
    const row = first + i;
    const mati = h.mc_status === "mati";
    const p = plan.get(`${h.mesin_id}|${h.tanggal}`) ?? 0;
    const bg = mati ? C.badBg : undefined;
    cell(ws.getCell(row, 2), formatDateId(h.tanggal), undefined, { left: true, bg });
    cell(ws.getCell(row, 3), kode.get(h.mesin_id) ?? `#${h.mesin_id}`, undefined, { bold: true, bg });
    cell(ws.getCell(row, 4), h.type ?? "-", undefined, { left: true, hex: C.muted, bg });
    cell(ws.getCell(row, 5), h.operator ?? "-", undefined, { left: true, bg });
    cell(ws.getCell(row, 6), mati ? "Mati" : "Running", undefined, { bold: true, hex: mati ? C.bad : C.good, bg: mati ? C.badBg : C.goodBg });
    cell(ws.getCell(row, 7), p || null, INT, { hex: C.muted, bg });
    cell(ws.getCell(row, 8), h.pcs_ok, INT, { bold: true, bg });
    cell(ws.getCell(row, 9), { formula: `IF(G${row}>0,H${row}/G${row},"")` }, PCT, { bg });
    cell(ws.getCell(row, 10), h.jam_jalan ?? null, DEC1, { bg });
    cell(ws.getCell(row, 11), h.jam_ot ?? null, DEC1, { hex: C.warn, bg });
    cell(ws.getCell(row, 12), h.kategori_4m ?? "", undefined, { bg });
    cell(ws.getCell(row, 13), [h.penyebab, h.catatan].filter(Boolean).join(" · "), undefined, { left: true, wrap: true, bg });
    cell(ws.getCell(row, 14), h.diubah_oleh ?? h.diinput_oleh, undefined, { left: true, hex: C.muted, bg });
  });
  const last = first + Math.max(rows.length, 1) - 1;
  const tr = last + 1;
  cell(ws.getCell(tr, 2), "Total", undefined, { left: true });
  for (const c of [7, 8, 10, 11]) cell(ws.getCell(tr, c), { formula: `SUM(${colL(c)}${first}:${colL(c)}${last})` }, c >= 10 ? DEC1 : INT);
  cell(ws.getCell(tr, 9), { formula: `IF(G${tr}>0,H${tr}/G${tr},"")` }, PCT);
  totalRow(ws, tr, 2, lastCol);
  pctRules(ws, `I${first}:I${tr}`);
  if (rows.length) ws.autoFilter = { from: { row: 9, column: 2 }, to: { row: last, column: lastCol } };
  pageSetup(ws, `Hasil input Press · ${namaBulan(r.bulan)}`);
}

// ---------- PDCA ----------
function sheetPdca(wb: ExcelJS.Workbook, r: LaporanPress) {
  const ws = wb.addWorksheet("PDCA", { views: [{ state: "frozen", ySplit: 9, showGridLines: false, zoomScale: 90 }], properties: { tabColor: argb(C.warn) } });
  [2, 6, 9, 40, 11, 10, 12, 16, 12, 36, 12, 12].forEach((w, i) => (ws.getColumn(i + 1).width = w));
  const kode = new Map(r.rows.map((x) => [x.mesin.id, x.mesin.kode]));
  const open = r.pdca.filter((m) => m.status === "open").length;
  kop(wb, ws, "PDCA Press", "Daftar masalah dan statusnya", [["Per tanggal", formatDateId(nowJakarta().slice(0, 10))], ["Open", String(open)]], 11, MODUL);
  heading(ws, 7, 2, 12, "Masalah (4M, 5 Why, Plan-Do-Check-Act)");
  ws.getRow(9).height = 30;
  ["No.", "MC", "Masalah", "4M", "Prioritas", "Mulai", "PIC", "Target", "Root cause", "Tahap", "Status"].forEach((h, i) => head(ws.getCell(9, i + 2), h, i === 2 || i === 8));
  r.pdca.forEach((m, i) => {
    const row = 10 + i;
    const closed = m.status === "close";
    cell(ws.getCell(row, 2), `#${m.id}`, undefined, { bold: true });
    cell(ws.getCell(row, 3), m.mesin_id ? (kode.get(m.mesin_id) ?? `#${m.mesin_id}`) : "Umum");
    cell(ws.getCell(row, 4), m.judul, undefined, { left: true, wrap: true });
    cell(ws.getCell(row, 5), m.kategori_4m ?? "-");
    cell(ws.getCell(row, 6), m.prioritas);
    cell(ws.getCell(row, 7), ddmmyyyy(m.tanggal_mulai));
    cell(ws.getCell(row, 8), m.pic ?? "-", undefined, { left: true });
    cell(ws.getCell(row, 9), ddmmyyyy(targetAkhir(m, m.tindakan)) || "-");
    cell(ws.getCell(row, 10), m.akar_masalah ?? "Belum ditemukan", undefined, { left: true, wrap: true, hex: m.akar_masalah ? undefined : C.faint });
    cell(ws.getCell(row, 11), tahap(m, m.tindakan));
    cell(ws.getCell(row, 12), closed ? "Close" : "Open", undefined, { bold: true, hex: closed ? C.good : C.warn, bg: closed ? C.goodBg : C.warnBg });
  });
  if (!r.pdca.length) {
    ws.mergeCells(10, 2, 10, 12);
    cell(ws.getCell(10, 2), "Belum ada masalah Press.", undefined, { hex: C.muted });
  }
  pageSetup(ws, `PDCA Press · ${namaBulan(r.bulan)}`);
}

// ---------- Ringkasan ----------
function sheetRingkasan(wb: ExcelJS.Workbook, r: LaporanPress) {
  const ws = wb.getWorksheet("Ringkasan")!;
  const lastCol = 15;
  [2, 9, 13, 20, 13, 13, 13, 10, 10, 9, 9, 13, 13, 12, 12, 2].forEach((w, i) => (ws.getColumn(i + 1).width = w));
  const kerja = r.days.filter((d) => r.rows.some((x) => x.hari[r.days.indexOf(d)].plan > 0));
  kop(wb, ws, "Laporan Produksi Press", namaBulan(r.bulan), [["Data s/d", formatDateId(r.sd)], ["Hari kerja", `${kerja.filter((d) => d <= r.sd).length} dari ${kerja.length}`], ["Plan PPIC", r.revisi == null ? "Belum diisi" : r.revisi === 0 ? "Plan Awal" : `Eksekusi rev ${r.revisi}`]], lastCol, MODUL);

  const planSd = r.rows.reduce((a, x) => a + x.planSd, 0);
  const act = r.rows.reduce((a, x) => a + x.actualSd, 0);
  const planBulan = r.rows.reduce((a, x) => a + x.planBulan, 0);
  const jamN = r.rows.reduce((a, x) => a + x.jamNormal, 0);
  const jamOt = r.rows.reduce((a, x) => a + x.jamOt, 0);
  const S = r.stok.reduce((a, x) => ({ awal: a.awal + x.awal, kirim: a.kirim + x.kirim, akhir: a.akhir + x.akhir }), { awal: 0, kirim: 0, akhir: 0 });
  const mati = r.rows.reduce((a, x) => a + x.hariMati, 0);
  const open = r.pdca.filter((m) => m.status === "open").length;
  const ach = planSd ? act / planSd : null;
  const tone = ach == null ? undefined : ach >= 1 ? { fg: C.good, bg: C.goodBg } : ach >= 0.9 ? { fg: C.warn, bg: C.warnBg } : { fg: C.bad, bg: C.badBg };
  tile(ws, 8, 2, 4, "Result (pcs)", act, INT, `Plan s/d ${planSd.toLocaleString("id-ID")} · bulan ${planBulan.toLocaleString("id-ID")}`);
  tile(ws, 8, 5, 6, "Achievement", ach, PCT, "Result ÷ plan s/d tanggal data", tone);
  tile(ws, 8, 7, 9, "Stok Press akhir", S.akhir, INT, `Awal ${S.awal.toLocaleString("id-ID")} · kirim ${S.kirim.toLocaleString("id-ID")}`, { fg: "6D28D9", bg: "F3EEFE" });
  tile(ws, 8, 10, 11, "Jam kerja MC", jamN + jamOt, DEC1, `Normal ${jamN.toLocaleString("id-ID", { maximumFractionDigits: 1 })} · OT ${jamOt.toLocaleString("id-ID", { maximumFractionDigits: 1 })} jam`);
  tile(ws, 8, 12, 13, "MC mati (hari)", mati, INT, `${r.rows.filter((x) => x.hariMati > 0).length} MC pernah mati`, mati ? { fg: C.bad, bg: C.badBg } : undefined);
  tile(ws, 8, 14, 15, "PDCA Open", open, INT, `${r.pdca.length - open} sudah Close`, open ? { fg: C.warn, bg: C.warnBg } : undefined);

  heading(ws, 12, 2, lastCol, "1. Ringkasan per mesin");
  ws.getRow(14).height = 30;
  ["MC", "Type", "Operator", "Plan bulan", "Plan s/d", "Result", "Ach.", "Hari kurang", "Hari mati", "Jam normal", "Jam OT", "Kirim Barrel", "Stok akhir", "Status"].forEach((h, i) => head(ws.getCell(14, i + 2), h, i < 3));
  const first = 15;
  const stokMc = new Map(r.stok.map((x) => [x.mesin.id, x]));
  r.rows.forEach((x, i) => {
    const row = first + i;
    const st = stokMc.get(x.mesin.id);
    const mt = x.terakhir?.mc === "mati";
    cell(ws.getCell(row, 2), x.mesin.kode, undefined, { left: true, bold: true });
    cell(ws.getCell(row, 3), x.type || "-", undefined, { left: true, hex: C.muted });
    cell(ws.getCell(row, 4), x.operator ?? "-", undefined, { left: true });
    cell(ws.getCell(row, 5), x.planBulan, INT, { hex: C.muted });
    cell(ws.getCell(row, 6), x.planSd, INT);
    cell(ws.getCell(row, 7), x.actualSd, INT, { bold: true });
    cell(ws.getCell(row, 8), { formula: `IF(F${row}>0,G${row}/F${row},"")` }, PCT);
    cell(ws.getCell(row, 9), x.hariLoss || null, INT, { hex: x.hariLoss ? C.bad : undefined });
    cell(ws.getCell(row, 10), x.hariMati || null, INT, { hex: x.hariMati ? C.bad : undefined, bold: !!x.hariMati });
    cell(ws.getCell(row, 11), x.jamNormal || null, DEC1);
    cell(ws.getCell(row, 12), x.jamOt || null, DEC1, { hex: C.warn });
    cell(ws.getCell(row, 13), st?.kirim || null, INT, { hex: "6D28D9" });
    cell(ws.getCell(row, 14), st?.akhir ?? null, INT, { bold: true, hex: (st?.akhir ?? 0) < 0 ? C.bad : undefined });
    cell(ws.getCell(row, 15), x.terakhir ? (mt ? "Mati" : "Running") : "-", undefined, { bold: true, hex: x.terakhir ? (mt ? C.bad : C.good) : C.faint, bg: x.terakhir ? (mt ? C.badBg : C.goodBg) : undefined });
  });
  const tr = first + r.rows.length;
  cell(ws.getCell(tr, 2), "Total", undefined, { left: true });
  ws.mergeCells(tr, 2, tr, 4);
  for (const c of [5, 6, 7, 9, 10, 11, 12, 13, 14]) cell(ws.getCell(tr, c), { formula: `SUM(${colL(c)}${first}:${colL(c)}${tr - 1})` }, c === 11 || c === 12 ? DEC1 : INT);
  cell(ws.getCell(tr, 8), { formula: `IF(F${tr}>0,G${tr}/F${tr},"")` }, PCT);
  totalRow(ws, tr, 2, lastCol);
  pctRules(ws, `H${first}:H${tr}`);
  if (r.rows.length)
    ws.addConditionalFormatting({ ref: `G${first}:G${tr - 1}`, rules: [{ type: "dataBar", priority: 4, gradient: false, cfvo: [{ type: "num", value: 0 }, { type: "max" }], color: argb("E8A5A7") } as unknown as ExcelJS.ConditionalFormattingRule] });

  // Hari MC mati
  let row = tr + 3;
  heading(ws, row, 2, lastCol, "2. MC mati dan penyebabnya");
  row += 2;
  ws.getRow(row).height = 22;
  ["Tanggal", "MC", "Type", "Operator", "Plan", "4M", "Penyebab"].forEach((h, i) => head(ws.getCell(row, i + 2), h, i !== 4));
  ws.mergeCells(row, 8, row, 15);
  row++;
  const matiList = r.rows.flatMap((x) => x.hari.filter((h) => h.mati && h.tanggal <= r.sd).map((h) => ({ x, h }))).sort((a, b) => a.h.tanggal.localeCompare(b.h.tanggal));
  const m4 = new Map(r.hasil.map((h) => [`${h.mesin_id}|${h.tanggal}`, h.kategori_4m]));
  for (const { x, h } of matiList) {
    cell(ws.getCell(row, 2), formatDateId(h.tanggal), undefined, { left: true });
    cell(ws.getCell(row, 3), x.mesin.kode, undefined, { left: true, bold: true });
    cell(ws.getCell(row, 4), h.type ?? "-", undefined, { left: true, hex: C.muted });
    cell(ws.getCell(row, 5), h.operator ?? "-", undefined, { left: true });
    cell(ws.getCell(row, 6), h.plan || null, INT, { hex: C.muted });
    cell(ws.getCell(row, 7), m4.get(`${x.mesin.id}|${h.tanggal}`) ?? "-", undefined, { left: true });
    ws.mergeCells(row, 8, row, 15);
    cell(ws.getCell(row, 8), h.penyebab ?? "Belum diisi", undefined, { left: true, wrap: true, hex: h.penyebab ? C.bad : C.faint });
    row++;
  }
  if (!matiList.length) {
    ws.mergeCells(row, 2, row, 15);
    cell(ws.getCell(row, 2), "Tidak ada MC mati bulan ini.", undefined, { hex: C.good });
    row++;
  }
  ws.views = [{ showGridLines: false, zoomScale: 90 }];
  pageSetup(ws, `Laporan Press · ${namaBulan(r.bulan)}`);
  ws.getCell(6, 2).value = { richText: [{ text: "Isi file: ", font: font({ size: 9, bold: true, hex: C.muted }) }, { text: "Ringkasan · Harian (grafik) · Qty per MC · Stok & Kirim · Hasil input · PDCA", font: font({ size: 9, hex: C.muted }) }] };
  ws.getCell(6, 2).fill = fill(C.white);
}

export async function laporanPressXlsx(r: LaporanPress): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "Production Monitoring System";
  wb.created = new Date();
  wb.addWorksheet("Ringkasan", { views: [{ showGridLines: false, zoomScale: 90 }], properties: { tabColor: argb(C.ink) } });
  const charts: ChartSpec[] = [];
  sheetHarian(wb, r, charts);
  sheetMatriks(wb, r);
  sheetStok(wb, r);
  sheetInput(wb, r);
  sheetPdca(wb, r);
  sheetRingkasan(wb, r);
  const buf = Buffer.from(await wb.xlsx.writeBuffer());
  return addCharts(buf, charts);
}
