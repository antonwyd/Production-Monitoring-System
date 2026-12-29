import "server-only";
import ExcelJS from "exceljs";
import { formatDateId, nowJakarta } from "../dates";
import type { MasalahLengkap } from "../press/pdca";
import { ddmmyyyy, tahap, targetAkhir } from "../press/pdca-logic";
import { addCharts, type ChartSpec } from "../xlsxCharts";
import { C, argb, INT, DEC1, PCT, HARI, namaBulan, colL, kop, heading, tile, head, cell, totalRow, pctRules, pageSetup } from "../xlsxPremium";
import type { LaporanBarel } from "./data";
import { dow, jamDariMc, LINE_LABEL, LINES, type HariLine, type Line } from "./logic";

// Laporan Barrel bulanan dalam Excel "premium":
//   Ringkasan          : kop, kartu KPI, tabel per line, sebab tidak target
//   Kakeishiki / Jiki  : tabel per hari (plan, actual normal/OT, jam, status, sebab, PDCA) + 2 grafik Excel asli
//   Type per hari (x2) : matriks type × tanggal (pcs), skala warna
//   Rekap per part     : pcs normal/OT per line
//   PDCA               : daftar masalah Barrel dan statusnya
// Total, kumulatif dan % memakai rumus, jadi ikut berubah bila angka dikoreksi di Excel.

const STATUS_TXT: Record<string, { t: string; fg: string; bg: string }> = {
  target: { t: "✓ Target", fg: C.good, bg: C.goodBg },
  tidak: { t: "✕ Tidak", fg: C.bad, bg: C.badBg },
  belum: { t: "Belum input", fg: C.warn, bg: C.warnBg },
  libur: { t: "Libur", fg: C.muted, bg: C.soft },
  nanti: { t: "–", fg: C.faint, bg: C.white },
};

export function sebabTxt(r: LaporanBarel, L: Line, h: HariLine): { sebab: string; ket: string; pdca: string } {
  if (h.status !== "tidak") return { sebab: "", ket: "", pdca: "" };
  const i = r.info.get(`${h.tanggal}|${L}`);
  if (!i || i.s === "sebab") return { sebab: "Belum diisi", ket: "", pdca: "" };
  if (i.s === "other") return { sebab: "Other job", ket: i.x?.other_jobs ?? "", pdca: "Tidak perlu" };
  const ms = i.ms[0];
  return { sebab: "Masalah", ket: i.x?.masalah ?? ms?.judul ?? "", pdca: i.s === "belum" ? "Belum dibuat" : `#${ms.id} ${i.s === "open" ? "Open" : "Close"}` };
}

// ---------- sheet per line ----------
function sheetLine(wb: ExcelJS.Workbook, r: LaporanBarel, L: Line, charts: ChartSpec[]) {
  const name = LINE_LABEL[L];
  const ws = wb.addWorksheet(name, { views: [{ showGridLines: false, zoomScale: 90 }], properties: { tabColor: argb(L === "kakei" ? C.maroon : "2563EB") } });
  const lastCol = 20;
  const widths = [2, 12, 10, 9, 12, 10, 9, 12, 11, 12, 13, 13, 9, 9, 9, 9, 10, 10, 12, 34, 14];
  widths.forEach((w, i) => (ws.getColumn(i + 1).width = w));
  const ln = r.lines[L];
  const mpj = ln.setting?.mc_per_jam ?? null;
  kop(wb, ws, `Laporan Barrel · ${name}`, namaBulan(r.bulan), [["Data s/d", formatDateId(r.sd)], ["Menit per M/c", ln.r.menitPerMc ? `${ln.r.menitPerMc.toLocaleString("id-ID", { maximumFractionDigits: 2 })} (prepare + 5S ${ln.setting?.loss_terencana ?? 0} mnt/hari)` : "-"], ["Plan / bulan", `${Math.round(ln.r.planBulan).toLocaleString("id-ID")} pcs`]], lastCol);

  heading(ws, 7, 2, lastCol, "1. Plan vs actual per hari");
  const H = ["Tgl", "Hari", "Plan M/c", "Plan pcs", "M/c normal", "M/c OT", "Pcs normal", "Pcs OT", "Pcs total", "Kumulatif plan", "Kumulatif actual", "Ach. M/c", "Ach. pcs", "Jam normal", "Jam OT", "Prep + 5S (mnt)", "Lost time (mnt)", "Status", "Sebab / keterangan"];
  const hr = 9;
  ws.getRow(hr).height = 30;
  H.forEach((h, i) => head(ws.getCell(hr, i + 2), h, i === 18));
  // kolom: B tgl, C hari, D planMc, E planPcs, F mcReg, G mcOt, H pcsReg, I pcsOt, J total, K kumPlan, L kumAct, M achMc, N achPcs, O jamN, P jamOt, Q prep+5S, R lost time, S status, T sebab
  const rows = ln.hari.filter((h) => h.kerja || h.mcReg + h.mcOt > 0);
  const first = hr + 1;
  rows.forEach((h, i) => {
    const row = first + i;
    const sd = h.tanggal <= r.sd;
    const st = STATUS_TXT[h.status];
    const s = sebabTxt(r, L, h);
    const bg = h.status === "tidak" ? "FFF7F7" : undefined;
    cell(ws.getCell(row, 2), `${Number(h.tanggal.slice(8))}/${Number(h.tanggal.slice(5, 7))}`, undefined, { bold: true, bg });
    cell(ws.getCell(row, 3), HARI[dow(h.tanggal)], undefined, { hex: C.muted, bg });
    cell(ws.getCell(row, 4), h.execMc, INT, { bg, hex: h.diubah ? C.warn : undefined });
    cell(ws.getCell(row, 5), Math.round(h.execPcs), INT, { bg, hex: C.muted });
    cell(ws.getCell(row, 6), sd ? h.mcReg : null, INT, { bold: true, bg, hex: h.status === "tidak" ? C.bad : undefined });
    cell(ws.getCell(row, 7), sd ? h.mcOt : null, INT, { bg, hex: C.warn });
    cell(ws.getCell(row, 8), sd ? Math.round(h.pcsReg) : null, INT, { bg });
    cell(ws.getCell(row, 9), sd ? Math.round(h.pcsOt) : null, INT, { bg, hex: C.warn });
    cell(ws.getCell(row, 10), sd ? { formula: `H${row}+I${row}` } : null, INT, { bold: true, bg });
    cell(ws.getCell(row, 11), { formula: `SUM($E$${first}:E${row})` }, INT, { bg, hex: C.muted });
    cell(ws.getCell(row, 12), sd ? { formula: `SUM($J$${first}:J${row})` } : null, INT, { bg });
    cell(ws.getCell(row, 13), sd ? { formula: `IF(D${row}>0,F${row}/D${row},"")` } : null, PCT, { bg });
    cell(ws.getCell(row, 14), sd ? { formula: `IF(E${row}>0,J${row}/E${row},"")` } : null, PCT, { bg });
    cell(ws.getCell(row, 15), sd && mpj ? { formula: `F${row}/${mpj}` } : null, DEC1, { bg });
    cell(ws.getCell(row, 16), sd && mpj ? { formula: `G${row}/${mpj}` } : null, DEC1, { bg, hex: C.warn });
    cell(ws.getCell(row, 17), sd && h.mnRencana ? h.mnRencana : null, INT, { bg, hex: C.muted });
    cell(ws.getCell(row, 18), sd && h.mnRencana ? h.mnLoss : null, INT, { bg, bold: !!h.mnLoss, hex: h.mnLoss ? C.bad : undefined });
    cell(ws.getCell(row, 19), sd ? st.t : "–", undefined, { bold: true, hex: st.fg, bg: sd ? st.bg : undefined });
    cell(ws.getCell(row, 20), [s.sebab, s.ket, s.pdca && s.pdca !== "Tidak perlu" ? `PDCA ${s.pdca}` : ""].filter(Boolean).join(" · "), undefined, { left: true, bg, hex: s.sebab === "Masalah" ? C.bad : s.sebab === "Other job" ? C.warn : undefined, wrap: true });
  });
  const last = first + rows.length - 1;
  const tr = last + 1;
  cell(ws.getCell(tr, 2), "Total", undefined, { left: true });
  ws.mergeCells(tr, 2, tr, 3);
  for (const [c, f] of [
    [4, "SUM"],
    [5, "SUM"],
    [6, "SUM"],
    [7, "SUM"],
    [8, "SUM"],
    [9, "SUM"],
    [10, "SUM"],
    [15, "SUM"],
    [16, "SUM"],
    [17, "SUM"],
    [18, "SUM"],
  ] as const)
    cell(ws.getCell(tr, c), { formula: `${f}(${colL(c)}${first}:${colL(c)}${last})` }, c === 15 || c === 16 ? DEC1 : INT);
  cell(ws.getCell(tr, 13), { formula: `IFERROR(SUMIF(F${first}:F${last},"<>")/SUMPRODUCT((F${first}:F${last}<>"")*D${first}:D${last}),"")` }, PCT);
  cell(ws.getCell(tr, 14), { formula: `IFERROR(J${tr}/SUMPRODUCT((J${first}:J${last}<>"")*E${first}:E${last}),"")` }, PCT);
  totalRow(ws, tr, 2, lastCol);
  pctRules(ws, `M${first}:N${tr}`);
  ws.views = [{ state: "frozen", ySplit: hr, showGridLines: false, zoomScale: 90 }];
  ws.autoFilter = { from: { row: hr, column: 2 }, to: { row: last, column: 20 } };

  // Grafik (Excel asli) di bawah tabel.
  const g = tr + 2;
  heading(ws, g, 2, lastCol, "2. Grafik plan vs actual");
  const cats = `'${name}'!$B$${first}:$B$${last}`;
  charts.push(
    { sheet: name, type: "bar", title: `${name}: pcs per hari (plan vs actual)`, cats, series: [{ name: "Plan pcs", ref: `'${name}'!$E$${first}:$E$${last}`, color: "CBD5E1" }, { name: "Actual pcs", ref: `'${name}'!$J$${first}:$J$${last}`, color: C.maroon }], from: { col: 1, row: g }, to: { col: 10, row: g + 18 } },
    { sheet: name, type: "line", title: `${name}: kumulatif plan vs actual`, cats, series: [{ name: "Plan kumulatif", ref: `'${name}'!$K$${first}:$K$${last}`, color: "475569", dash: true }, { name: "Actual kumulatif", ref: `'${name}'!$L$${first}:$L$${last}`, color: C.maroon }], from: { col: 10, row: g }, to: { col: 20, row: g + 18 } },
  );
  pageSetup(ws, `Laporan Barrel ${name} · ${namaBulan(r.bulan)}`);
}

// ---------- ringkasan ----------
function sheetRingkasan(wb: ExcelJS.Workbook, r: LaporanBarel, pdca: MasalahLengkap[]) {
  const ws = wb.getWorksheet("Ringkasan")!;
  const lastCol = 14;
  [2, 14, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 16, 16].forEach((w, i) => (ws.getColumn(i + 1).width = w));
  kop(wb, ws, "Laporan Produksi Barrel", namaBulan(r.bulan), [["Data s/d", formatDateId(r.sd)], ["Dibuat", `${formatDateId(nowJakarta().slice(0, 10))} ${nowJakarta().slice(11, 16)}`], ["Hari kerja", `${r.lines.kakei.r.hariKerjaSd} dari ${r.lines.kakei.r.hariKerja}`]], lastCol);

  const sum = (f: (L: Line) => number) => LINES.reduce((a, L) => a + f(L), 0);
  const act = sum((L) => r.lines[L].r.act);
  const planSd = sum((L) => r.lines[L].r.execSd);
  const jamN = sum((L) => jamDariMc(r.lines[L].r.mcReg, r.lines[L].setting?.mc_per_jam) ?? 0);
  const jamOt = sum((L) => jamDariMc(r.lines[L].r.mcOt, r.lines[L].setting?.mc_per_jam) ?? 0);
  const tidak = LINES.flatMap((L) => r.lines[L].hari.filter((h) => h.tanggal <= r.sd && h.status === "tidak").map((h) => ({ L, h, s: r.info.get(`${h.tanggal}|${L}`)?.s ?? "sebab" })));
  const nMasalah = tidak.filter((x) => ["belum", "open", "close"].includes(x.s)).length;
  const nOther = tidak.filter((x) => x.s === "other").length;
  const open = pdca.filter((m) => m.status === "open").length;
  const ach = planSd ? act / planSd : null;
  const tone = ach == null ? undefined : ach >= 1 ? { fg: C.good, bg: C.goodBg } : ach >= 0.9 ? { fg: C.warn, bg: C.warnBg } : { fg: C.bad, bg: C.badBg };
  tile(ws, 7, 2, 3, "Total produksi (pcs)", act, INT, `Plan s/d ${planSd.toLocaleString("id-ID")} pcs`);
  tile(ws, 7, 4, 5, "Achievement", ach, PCT, "Actual ÷ plan s/d tanggal data", tone);
  tile(ws, 7, 6, 7, "Jam normal", jamN, DEC1, `Overtime ${jamOt.toLocaleString("id-ID", { maximumFractionDigits: 1 })} jam`);
  tile(ws, 7, 8, 9, "Hari tidak target", tidak.length, INT, `${nMasalah} masalah · ${nOther} other job`, tidak.length ? { fg: C.bad, bg: C.badBg } : undefined);
  tile(ws, 7, 10, 11, "PDCA Open", open, INT, `${pdca.length - open} sudah Close`, open ? { fg: C.warn, bg: C.warnBg } : undefined);

  heading(ws, 11, 2, lastCol, "1. Ringkasan per line");
  const H = ["Line", "Plan bulan", "Plan s/d", "Pcs normal", "Pcs OT", "Pcs total", "Ach. pcs", "M/c plan s/d", "M/c normal", "Ach. M/c", "Jam normal", "Jam OT", "Hari target", "Hari tidak"];
  ws.getRow(13).height = 30;
  H.forEach((h, i) => head(ws.getCell(13, i + 2), h, i === 0));
  LINES.forEach((L, i) => {
    const row = 14 + i;
    const x = r.lines[L].r;
    const mpj = r.lines[L].setting?.mc_per_jam;
    cell(ws.getCell(row, 2), LINE_LABEL[L], undefined, { left: true, bold: true });
    cell(ws.getCell(row, 3), Math.round(x.planBulan), INT);
    cell(ws.getCell(row, 4), Math.round(x.execSd), INT);
    cell(ws.getCell(row, 5), Math.round(x.actReg), INT);
    cell(ws.getCell(row, 6), Math.round(x.actOt), INT, { hex: C.warn });
    cell(ws.getCell(row, 7), { formula: `E${row}+F${row}` }, INT, { bold: true });
    cell(ws.getCell(row, 8), { formula: `IF(D${row}>0,G${row}/D${row},"")` }, PCT);
    cell(ws.getCell(row, 9), x.mcExecSd, INT);
    cell(ws.getCell(row, 10), x.mcReg, INT);
    cell(ws.getCell(row, 11), { formula: `IF(I${row}>0,J${row}/I${row},"")` }, PCT);
    cell(ws.getCell(row, 12), jamDariMc(x.mcReg, mpj), DEC1);
    cell(ws.getCell(row, 13), jamDariMc(x.mcOt, mpj), DEC1, { hex: C.warn });
    cell(ws.getCell(row, 14), x.hariTarget, INT, { hex: C.good });
    cell(ws.getCell(row, 15), x.hariTidak, INT, { hex: C.bad });
  });
  cell(ws.getCell(16, 2), "Total", undefined, { left: true });
  for (const c of [3, 4, 5, 6, 7, 9, 10, 12, 13, 14, 15]) cell(ws.getCell(16, c), { formula: `SUM(${colL(c)}14:${colL(c)}15)` }, c === 12 || c === 13 ? DEC1 : INT);
  cell(ws.getCell(16, 8), { formula: `IF(D16>0,G16/D16,"")` }, PCT);
  cell(ws.getCell(16, 11), { formula: `IF(I16>0,J16/I16,"")` }, PCT);
  totalRow(ws, 16, 2, 15);
  pctRules(ws, "H14:H16");
  pctRules(ws, "K14:K16");

  heading(ws, 19, 2, lastCol, "2. Hari tidak target dan sebabnya");
  const H2 = ["Tanggal", "Line", "Plan M/c", "M/c normal", "Loss pcs", "Sebab", "Keterangan", "", "", "", "PDCA"];
  ws.getRow(21).height = 22;
  H2.forEach((h, i) => head(ws.getCell(21, i + 2), h, i === 6));
  ws.mergeCells(21, 8, 21, 11);
  let row = 22;
  for (const { L, h } of tidak.sort((a, b) => a.h.tanggal.localeCompare(b.h.tanggal))) {
    const s = sebabTxt(r, L, h);
    cell(ws.getCell(row, 2), formatDateId(h.tanggal), undefined, { left: true });
    cell(ws.getCell(row, 3), LINE_LABEL[L], undefined, { left: true, bold: true });
    cell(ws.getCell(row, 4), h.execMc, INT);
    cell(ws.getCell(row, 5), h.mcReg, INT, { hex: C.bad, bold: true });
    cell(ws.getCell(row, 6), Math.max(0, Math.round(h.execPcs - h.act)), INT);
    cell(ws.getCell(row, 7), s.sebab, undefined, { bold: true, hex: s.sebab === "Masalah" ? C.bad : s.sebab === "Other job" ? C.warn : C.muted, bg: s.sebab === "Masalah" ? C.badBg : s.sebab === "Other job" ? C.warnBg : C.soft });
    ws.mergeCells(row, 8, row, 11);
    cell(ws.getCell(row, 8), s.ket || "-", undefined, { left: true, wrap: true });
    cell(ws.getCell(row, 12), s.pdca || "-", undefined, { hex: s.pdca.includes("Open") || s.pdca.startsWith("Belum") ? C.bad : s.pdca.includes("Close") ? C.good : C.muted });
    row++;
  }
  if (!tidak.length) {
    ws.mergeCells(row, 2, row, 12);
    cell(ws.getCell(row, 2), "Semua hari kerja tercapai target. 👍", undefined, { hex: C.good });
    row++;
  }
  pageSetup(ws, `Laporan Barrel · ${namaBulan(r.bulan)}`);
}

// ---------- type per hari ----------
function sheetTypeHari(wb: ExcelJS.Workbook, r: LaporanBarel, L: Line) {
  const name = `Type per hari ${L === "kakei" ? "Kakei" : "Jiki"}`;
  const ws = wb.addWorksheet(name, { views: [{ state: "frozen", xSplit: 3, ySplit: 9, showGridLines: false, zoomScale: 90 }], properties: { tabColor: argb("475569") } });
  const days = r.lines[L].hari.filter((h) => h.tanggal <= r.sd && (h.kerja || h.mcReg + h.mcOt > 0));
  const rows = r.rekapHari[L];
  const lastCol = 3 + days.length + 2;
  ws.getColumn(1).width = 2;
  ws.getColumn(2).width = 14;
  ws.getColumn(3).width = 5;
  days.forEach((_, i) => (ws.getColumn(4 + i).width = 10));
  ws.getColumn(lastCol - 1).width = 13;
  ws.getColumn(lastCol).width = 8;
  kop(wb, ws, `Rekap type per hari · ${LINE_LABEL[L]}`, namaBulan(r.bulan), [["Data s/d", formatDateId(r.sd)], ["Satuan", "pcs (normal + OT)"]], Math.max(lastCol, 8));
  heading(ws, 7, 2, lastCol, "Pcs per type per tanggal");
  ws.getRow(9).height = 30;
  head(ws.getCell(9, 2), "Type", true);
  head(ws.getCell(9, 3), "D");
  days.forEach((d, i) => head(ws.getCell(9, 4 + i), `${Number(d.tanggal.slice(8))}\n${HARI[dow(d.tanggal)]}`, false, !d.kerja));
  head(ws.getCell(9, lastCol - 1), "Total pcs", false, true);
  head(ws.getCell(9, lastCol), "Porsi", false, true);
  const first = 10;
  rows.forEach((t, i) => {
    const row = first + i;
    cell(ws.getCell(row, 2), t.nama, undefined, { left: true, bold: true });
    cell(ws.getCell(row, 3), t.d, undefined, { hex: C.muted });
    days.forEach((d, j) => {
      const x = t.hari[d.tanggal];
      cell(ws.getCell(row, 4 + j), x?.pcs ? Math.round(x.pcs) : null, INT);
      if (x?.ot) ws.getCell(row, 4 + j).note = `Normal ${Math.round(x.reg).toLocaleString("id-ID")} · OT ${Math.round(x.ot).toLocaleString("id-ID")} pcs`;
    });
    cell(ws.getCell(row, lastCol - 1), { formula: `SUM(${colL(4)}${row}:${colL(lastCol - 2)}${row})` }, INT, { bold: true });
    cell(ws.getCell(row, lastCol), { formula: `IFERROR(${colL(lastCol - 1)}${row}/${colL(lastCol - 1)}$${first + rows.length},"")` }, PCT, { hex: C.muted });
  });
  const tr = first + rows.length;
  cell(ws.getCell(tr, 2), "Total / hari", undefined, { left: true });
  for (let c = 4; c <= lastCol - 1; c++) cell(ws.getCell(tr, c), { formula: `SUM(${colL(c)}${first}:${colL(c)}${tr - 1})` }, INT);
  cell(ws.getCell(tr, lastCol), 1, PCT);
  totalRow(ws, tr, 2, lastCol);
  cell(ws.getCell(tr + 1, 2), "Plan / hari", undefined, { left: true, hex: C.muted });
  days.forEach((d, j) => cell(ws.getCell(tr + 1, 4 + j), Math.round(d.execPcs), INT, { hex: d.status === "tidak" ? C.bad : C.muted }));
  if (rows.length && days.length)
    ws.addConditionalFormatting({
      ref: `D${first}:${colL(lastCol - 2)}${tr - 1}`,
      rules: [{ type: "colorScale", priority: 1, cfvo: [{ type: "min" }, { type: "max" }], color: [argb("FFFFFF"), argb("E8A5A7")] }],
    });
  pageSetup(ws, `${name} · ${namaBulan(r.bulan)}`);
}

// ---------- rekap per part ----------
function sheetPart(wb: ExcelJS.Workbook, r: LaporanBarel) {
  const ws = wb.addWorksheet("Rekap per part", { views: [{ state: "frozen", ySplit: 9, showGridLines: false, zoomScale: 90 }], properties: { tabColor: argb("475569") } });
  [2, 14, 6, 14, 12, 14, 12, 14, 10].forEach((w, i) => (ws.getColumn(i + 1).width = w));
  kop(wb, ws, "Rekap per part", namaBulan(r.bulan), [["Data s/d", formatDateId(r.sd)]], 8);
  heading(ws, 7, 2, 9, "Actual pcs per part (tanpa plan)");
  ws.getRow(9).height = 30;
  ["Type", "D", "Kakei normal", "Kakei OT", "Jiki normal", "Jiki OT", "Total pcs", "Porsi"].forEach((h, i) => head(ws.getCell(9, i + 2), h, i === 0));
  const rows = r.rekap.map((x) => ({ ...x, total: x.act.kakei + x.act.jiki })).filter((x) => x.total > 0).sort((a, b) => b.total - a.total);
  rows.forEach((x, i) => {
    const row = 10 + i;
    cell(ws.getCell(row, 2), x.t.type, undefined, { left: true, bold: true });
    cell(ws.getCell(row, 3), x.t.d, undefined, { hex: C.muted });
    cell(ws.getCell(row, 4), Math.round(x.reg.kakei), INT);
    cell(ws.getCell(row, 5), Math.round(x.ot.kakei), INT, { hex: C.warn });
    cell(ws.getCell(row, 6), Math.round(x.reg.jiki), INT);
    cell(ws.getCell(row, 7), Math.round(x.ot.jiki), INT, { hex: C.warn });
    cell(ws.getCell(row, 8), { formula: `SUM(D${row}:G${row})` }, INT, { bold: true });
    cell(ws.getCell(row, 9), { formula: `IFERROR(H${row}/H$${10 + rows.length},"")` }, PCT, { hex: C.muted });
  });
  const tr = 10 + rows.length;
  cell(ws.getCell(tr, 2), "Total", undefined, { left: true });
  for (let c = 4; c <= 8; c++) cell(ws.getCell(tr, c), { formula: `SUM(${colL(c)}10:${colL(c)}${tr - 1})` }, INT);
  cell(ws.getCell(tr, 9), 1, PCT);
  totalRow(ws, tr, 2, 9);
  if (rows.length)
    ws.addConditionalFormatting({ ref: `H10:H${tr - 1}`, rules: [{ type: "dataBar", priority: 1, gradient: false, cfvo: [{ type: "num", value: 0 }, { type: "max" }], color: argb("E8A5A7") } as unknown as ExcelJS.ConditionalFormattingRule] });
  pageSetup(ws, `Rekap per part · ${namaBulan(r.bulan)}`);
}

// ---------- PDCA ----------
function sheetPdca(wb: ExcelJS.Workbook, r: LaporanBarel, pdca: MasalahLengkap[]) {
  const ws = wb.addWorksheet("PDCA", { views: [{ state: "frozen", ySplit: 9, showGridLines: false, zoomScale: 90 }], properties: { tabColor: argb(C.warn) } });
  [2, 6, 12, 40, 11, 10, 12, 16, 12, 36, 12, 14].forEach((w, i) => (ws.getColumn(i + 1).width = w));
  kop(wb, ws, "PDCA Barrel", "Daftar masalah dan statusnya", [["Per tanggal", formatDateId(nowJakarta().slice(0, 10))], ["Open", String(pdca.filter((m) => m.status === "open").length)]], 11);
  heading(ws, 7, 2, 12, "Masalah (4M, 5 Why, Plan-Do-Check-Act)");
  ws.getRow(9).height = 30;
  ["No.", "Line", "Masalah", "4M", "Prioritas", "Mulai", "PIC", "Target", "Root cause", "Tahap", "Status"].forEach((h, i) => head(ws.getCell(9, i + 2), h, i === 2 || i === 8));
  pdca.forEach((m, i) => {
    const row = 10 + i;
    const closed = m.status === "close";
    cell(ws.getCell(row, 2), `#${m.id}`, undefined, { bold: true });
    cell(ws.getCell(row, 3), m.line ? LINE_LABEL[m.line as Line] ?? m.line : "Umum");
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
  if (!pdca.length) {
    ws.mergeCells(10, 2, 10, 12);
    cell(ws.getCell(10, 2), "Belum ada masalah Barrel.", undefined, { hex: C.muted });
  }
  pageSetup(ws, `PDCA Barrel · ${namaBulan(r.bulan)}`);
}

export async function laporanBarelXlsx(r: LaporanBarel, pdca: MasalahLengkap[]): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "Production Monitoring System";
  wb.created = new Date();
  wb.addWorksheet("Ringkasan", { views: [{ showGridLines: false, zoomScale: 90 }], properties: { tabColor: argb(C.ink) } });
  const charts: ChartSpec[] = [];
  for (const L of LINES) sheetLine(wb, r, L, charts);
  for (const L of LINES) sheetTypeHari(wb, r, L);
  sheetPart(wb, r);
  sheetPdca(wb, r, pdca);
  sheetRingkasan(wb, r, pdca);
  const buf = Buffer.from(await wb.xlsx.writeBuffer());
  return addCharts(buf, charts);
}
