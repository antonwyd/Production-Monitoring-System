import "server-only";
import ExcelJS from "exceljs";
import { jsPDF } from "jspdf";
import { autoTable } from "jspdf-autotable";
import { formatDateId, nowJakarta } from "../dates";
import { LOGO_PNG_BASE64, LOGO_RATIO } from "../logo";
import {
  C,
  INT,
  PCT,
  cell,
  head,
  heading,
  kop,
  namaBulan,
  pageSetup,
  pctRules,
} from "../xlsxPremium";
import type { PvaSection, StatusPva } from "./aktual";
import { analisisManpower, type LaporanManpower } from "./manpower";
import { halamanManpower, sheetManpower } from "./manpowerEkspor";

// Laporan PPIC "Monthly Production Plan vs Actual" per section: Excel, PDF, CSV. Sumber = planVsActual() (sama dengan halaman).

export const STATUS_PVA: Record<StatusPva, string> = {
  tercapai: "Tercapai",
  dekat: "Mendekati (90-99%)",
  tertinggal: "Tertinggal",
  belumData: "Belum ada data",
  tanpaPlan: "Tidak ada plan",
  tanpaModul: "Belum ada modul",
  error: "Data tidak terbaca",
};
export const nomorLaporan = (bulan: string) =>
  `PPIC/PVA/${bulan.replace("-", "")}`;
export const namaFile = (bulan: string, ext: string) =>
  `Production_Report_PPIC_${bulan}.${ext}`;
const dibuat = () =>
  `${formatDateId(nowJakarta().slice(0, 10))} ${nowJakarta().slice(11, 16)} WIB`;
const tgl = (d: string | null) => (d ? formatDateId(d) : "-");

/** Kalimat analisis yang langsung dari angka (tanpa asumsi penyebab). */
export function analisis(rows: PvaSection[]): string[] {
  const out: string[] = [];
  for (const r of rows) {
    if (r.status === "tertinggal" || r.status === "dekat")
      out.push(
        `${r.nama}: actual ${Math.round(r.actual ?? 0).toLocaleString("id-ID")} pcs = ${Math.round((r.achSd ?? 0) * 100)}% dari plan s/d ${tgl(r.sd)}, kurang ${Math.round(r.gapSd ?? 0).toLocaleString("id-ID")} pcs.` +
          (r.perluPerHari
            ? ` Perlu ${Math.round(r.perluPerHari).toLocaleString("id-ID")} pcs per hari kerja (${r.hariKerjaSisa} hari) untuk mencapai Monthly Production Plan.`
            : ""),
      );
    if (r.status === "belumData" && r.induk)
      out.push(
        `${r.nama}: ada Monthly Production Plan ${Math.round(r.induk).toLocaleString("id-ID")} pcs, belum ada input actual bulan ini.`,
      );
    if (r.catatan) out.push(`${r.nama}: ${r.catatan.replace(/\.+$/, "")}.`);
  }
  if (!out.length)
    out.push(
      "Semua section dengan data sudah sesuai atau di atas plan s/d tanggal data terakhir.",
    );
  return out;
}

const baris = (rows: PvaSection[]) =>
  rows.filter((r) => r.induk > 0 || r.actual != null);

export async function laporanXlsx(
  bulan: string,
  rows: PvaSection[],
  oleh: string,
  M?: LaporanManpower | null,
): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "Production Monitoring System";
  const ws = wb.addWorksheet("Plan vs Actual", {
    views: [{ showGridLines: false, state: "frozen", ySplit: 7 }],
  });
  const H = [
    "Section",
    "Monthly Production Plan (bulan)",
    "Data s/d",
    "Plan s/d",
    "Actual s/d",
    "Ach. s/d",
    "Gap s/d",
    "Ach. bulan",
    "Sisa ke Monthly Production Plan",
    "Hari kerja sisa",
    "Perlu / hari",
    "Status",
    "Sumber data",
  ];
  const last = H.length + 1;
  ws.columns = [
    { width: 2 },
    { width: 16 },
    { width: 15 },
    { width: 12 },
    { width: 14 },
    { width: 14 },
    { width: 10 },
    { width: 13 },
    { width: 10 },
    { width: 15 },
    { width: 10 },
    { width: 13 },
    { width: 18 },
    { width: 44 },
  ];
  kop(
    wb,
    ws,
    "Production Report PPIC",
    `Monthly Production Plan vs Actual · ${namaBulan(bulan)}`,
    [
      ["No.", nomorLaporan(bulan)],
      ["Dibuat", dibuat()],
      ["Oleh", oleh],
    ],
    last,
    "PPIC",
  );
  H.forEach((h, i) => head(ws.getCell(7, i + 2), h, i === 0 || i >= 11));
  ws.getRow(7).height = 30;
  let r = 8;
  for (const x of baris(rows)) {
    cell(ws.getCell(r, 2), x.nama, undefined, { left: true, bold: true });
    cell(ws.getCell(r, 3), x.induk || null, INT);
    cell(ws.getCell(r, 4), x.sd ? formatDateId(x.sd) : "-");
    cell(ws.getCell(r, 5), x.planSd == null ? null : Math.round(x.planSd), INT);
    cell(
      ws.getCell(r, 6),
      x.actual == null ? null : Math.round(x.actual),
      INT,
      { bold: true },
    );
    // Rumus supaya angka di Excel bisa ditelusuri.
    cell(
      ws.getCell(r, 7),
      x.actual != null && x.planSd
        ? { formula: `F${r}/E${r}`, result: x.achSd ?? undefined }
        : null,
      PCT,
    );
    cell(
      ws.getCell(r, 8),
      x.actual != null && x.planSd != null
        ? { formula: `E${r}-F${r}`, result: x.gapSd ?? undefined }
        : null,
      INT,
    );
    cell(
      ws.getCell(r, 9),
      x.actual != null && x.induk
        ? { formula: `F${r}/C${r}`, result: x.achBulan ?? undefined }
        : null,
      PCT,
    );
    cell(
      ws.getCell(r, 10),
      x.actual != null && x.induk
        ? { formula: `MAX(0,C${r}-F${r})`, result: x.sisa ?? undefined }
        : null,
      INT,
    );
    cell(ws.getCell(r, 11), x.hariKerjaSisa, INT);
    cell(
      ws.getCell(r, 12),
      x.actual != null && x.induk && x.hariKerjaSisa
        ? { formula: `J${r}/K${r}`, result: x.perluPerHari ?? undefined }
        : null,
      INT,
    );
    cell(ws.getCell(r, 13), STATUS_PVA[x.status], undefined, {
      left: true,
      hex:
        x.status === "tercapai"
          ? C.good
          : x.status === "tertinggal"
            ? C.bad
            : x.status === "dekat"
              ? C.warn
              : C.muted,
      bold: true,
    });
    cell(ws.getCell(r, 14), x.sumber, undefined, { left: true, hex: C.muted });
    r++;
  }
  pctRules(ws, `G8:G${r - 1}`);
  const n = ws.getCell(r + 1, 2);
  n.value =
    "Catatan: total antar section tidak dijumlahkan karena part yang sama melewati beberapa proses (akan terhitung dua kali). Plan s/d = Monthly Production Plan dibagi ke hari kerja dengan aturan tiap section.";
  n.font = { size: 8, italic: true, color: { argb: `FF${C.muted}` } };
  ws.mergeCells(r + 1, 2, r + 1, last);
  heading(ws, r + 3, 2, last, "Analisis");
  let y = r + 4;
  for (const t of analisis(rows)) {
    ws.mergeCells(y, 2, y, last);
    cell(ws.getCell(y, 2), `• ${t}`, undefined, { left: true, wrap: true });
    ws.getRow(y).height = 18;
    y++;
  }
  y += 1;
  heading(ws, y, 2, last, "Pengesahan");
  y++;
  [
    ["Prepared by", oleh],
    ["Checked by", ""],
    ["Approved by", ""],
  ].forEach(([k, v], i) => {
    const c0 = 2 + i * 4;
    ws.mergeCells(y, c0, y, c0 + 2);
    ws.mergeCells(y + 1, c0, y + 3, c0 + 2);
    ws.mergeCells(y + 4, c0, y + 4, c0 + 2);
    cell(ws.getCell(y, c0), k, undefined, { bold: true });
    ws.getCell(y + 1, c0).border = {
      bottom: { style: "thin", color: { argb: `FF${C.line}` } },
    };
    cell(ws.getCell(y + 4, c0), v || "(nama & tanggal)", undefined, {
      hex: v ? undefined : C.faint,
    });
  });
  pageSetup(ws, `${nomorLaporan(bulan)} · ${namaBulan(bulan)}`);
  if (M)
    sheetManpower(wb, bulan, M, nomorLaporan(bulan), [
      ["No.", nomorLaporan(bulan)],
      ["Dibuat", dibuat()],
      ["Oleh", oleh],
    ]);
  return Buffer.from(await wb.xlsx.writeBuffer());
}

export function laporanCsv(bulan: string, rows: PvaSection[]): string {
  const H = [
    "no_laporan",
    "bulan",
    "section",
    "plan_induk",
    "data_sd",
    "plan_sd",
    "actual_sd",
    "ach_sd",
    "gap_sd",
    "ach_bulan",
    "sisa",
    "hari_kerja_sisa",
    "perlu_per_hari",
    "status",
  ];
  const f = (v: number | null) =>
    v == null || !Number.isFinite(v) ? "" : String(Math.round(v));
  const p = (v: number | null) =>
    v == null || !Number.isFinite(v) ? "" : v.toFixed(4);
  const lines = baris(rows).map((x) =>
    [
      nomorLaporan(bulan),
      bulan,
      x.nama,
      f(x.induk),
      x.sd ?? "",
      f(x.planSd),
      f(x.actual),
      p(x.achSd),
      f(x.gapSd),
      p(x.achBulan),
      f(x.sisa),
      x.hariKerjaSisa ?? "",
      f(x.perluPerHari),
      STATUS_PVA[x.status],
    ]
      .map((v) => `"${String(v).replace(/"/g, '""')}"`)
      .join(","),
  );
  return "\uFEFF" + [H.join(","), ...lines].join("\r\n");
}

type RGB = [number, number, number];
const MAROON: RGB = [155, 27, 31];
const INK: RGB = [30, 41, 59];
const MUTED: RGB = [100, 116, 139];
const int = (v: number | null | undefined) =>
  v == null || !Number.isFinite(v)
    ? "-"
    : Math.round(v).toLocaleString("id-ID");
const pct = (v: number | null | undefined) =>
  v == null || !Number.isFinite(v)
    ? "-"
    : `${(v * 100).toLocaleString("id-ID", { maximumFractionDigits: 1 })}%`;

export function laporanPdf(
  bulan: string,
  rows: PvaSection[],
  oleh: string,
  M?: LaporanManpower | null,
): Buffer {
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const W = doc.internal.pageSize.getWidth();
  const Hh = doc.internal.pageSize.getHeight();
  doc.addImage(LOGO_PNG_BASE64, "PNG", 10, 6, 10 * LOGO_RATIO, 10);
  doc
    .setFont("helvetica", "bold")
    .setFontSize(15)
    .setTextColor(...INK)
    .text("Production Report PPIC", 10 + 10 * LOGO_RATIO + 5, 11.5);
  doc
    .setFontSize(10)
    .setTextColor(...MAROON)
    .text(
      `Monthly Production Plan vs Actual · ${namaBulan(bulan)}`,
      10 + 10 * LOGO_RATIO + 5,
      17,
    );
  doc
    .setFont("helvetica", "normal")
    .setFontSize(8)
    .setTextColor(...MUTED);
  doc.text([`No. ${nomorLaporan(bulan)}`, `Dibuat ${dibuat()}`], W - 10, 10, {
    align: "right",
  });
  doc
    .setDrawColor(...MAROON)
    .setLineWidth(0.7)
    .line(10, 21, W - 10, 21);
  const B = baris(rows);
  autoTable(doc, {
    startY: 26,
    margin: { left: 10, right: 10, bottom: 14 },
    styles: {
      fontSize: 7.5,
      cellPadding: 1.5,
      textColor: INK,
      lineColor: [226, 232, 240],
      lineWidth: 0.1,
    },
    headStyles: {
      fillColor: MAROON,
      textColor: [255, 255, 255],
      fontStyle: "bold",
      halign: "center",
    },
    head: [
      [
        "Section",
        "Monthly Production Plan",
        "Data s/d",
        "Plan s/d",
        "Actual s/d",
        "Ach. s/d",
        "Gap s/d",
        "Ach. bulan",
        "Sisa",
        "Perlu/hari",
        "Status",
      ],
    ],
    body: B.map((x) => [
      x.nama,
      int(x.induk || null),
      x.sd ? formatDateId(x.sd) : "-",
      int(x.planSd),
      int(x.actual),
      pct(x.achSd),
      int(x.gapSd),
      pct(x.achBulan),
      int(x.sisa),
      int(x.perluPerHari),
      STATUS_PVA[x.status],
    ]),
    columnStyles: {
      0: { fontStyle: "bold" },
      1: { halign: "right" },
      3: { halign: "right" },
      4: { halign: "right", fontStyle: "bold" },
      5: { halign: "right" },
      6: { halign: "right" },
      7: { halign: "right" },
      8: { halign: "right" },
      9: { halign: "right" },
    },
    didParseCell: (h) => {
      if (h.section !== "body") return;
      const s = B[h.row.index]?.status;
      if (h.column.index === 10 || h.column.index === 5)
        h.cell.styles.textColor =
          s === "tercapai"
            ? [4, 120, 87]
            : s === "tertinggal"
              ? [190, 18, 60]
              : s === "dekat"
                ? [180, 83, 9]
                : MUTED;
    },
  });
  let y =
    (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable
      .finalY + 4;
  doc
    .setFont("helvetica", "italic")
    .setFontSize(7)
    .setTextColor(...MUTED);
  doc.text(
    "Total antar section tidak dijumlahkan (part yang sama melewati beberapa proses). Plan s/d = Monthly Production Plan dibagi ke hari kerja dengan aturan tiap section.",
    10,
    y,
  );
  if (M && M.rows.length) {
    doc.addPage();
    doc
      .setFont("helvetica", "bold")
      .setFontSize(10)
      .setTextColor(...INK)
      .text("Plan & Actual produksi, manpower dan produktivitas", 6, 12);
    y = halamanManpower(doc, M, 15) + 4;
    doc
      .setFont("helvetica", "italic")
      .setFontSize(7)
      .setTextColor(...MUTED)
      .text(
        "Pcs / jam = produksi ÷ total jam orang (normal + lembur). Plan produksi = Monthly Production Plan (Barrel per line = plan line Barrel).",
        6,
        y,
      );
  }
  y += 7;
  doc
    .setFont("helvetica", "bold")
    .setFontSize(10)
    .setTextColor(...INK)
    .text("Analisis", 10, y);
  y += 5;
  doc.setFont("helvetica", "normal").setFontSize(8);
  for (const t of [...analisis(rows), ...(M ? analisisManpower(M) : [])]) {
    const l = doc.splitTextToSize(`• ${t}`, W - 20);
    if (y + l.length * 4 > Hh - 45) {
      doc.addPage();
      y = 16;
    }
    doc.text(l, 10, y);
    y += l.length * 4 + 1;
  }
  if (y > Hh - 42) {
    doc.addPage();
    y = 16;
  }
  y += 4;
  const w = (W - 20 - 20) / 3;
  [
    ["Prepared by", oleh],
    ["Checked by", ""],
    ["Approved by", ""],
  ].forEach(([k, v], i) => {
    const x = 10 + i * (w + 10);
    doc
      .setDrawColor(226, 232, 240)
      .setLineWidth(0.2)
      .roundedRect(x, y, w, 30, 1.5, 1.5, "S");
    doc
      .setFont("helvetica", "bold")
      .setFontSize(8)
      .setTextColor(...INK)
      .text(k, x + 3, y + 5);
    doc.setDrawColor(203, 213, 225).line(x + 3, y + 23, x + w - 3, y + 23);
    doc
      .setFont("helvetica", "normal")
      .setFontSize(7.5)
      .setTextColor(...(v ? INK : MUTED))
      .text(v || "Nama & tanggal", x + 3, y + 27);
  });
  const t = doc.getNumberOfPages();
  for (let i = 1; i <= t; i++) {
    doc.setPage(i);
    doc
      .setFont("helvetica", "normal")
      .setFontSize(6.5)
      .setTextColor(...MUTED);
    doc.text(
      `PT. Takai Seiki Indonesia · ${nomorLaporan(bulan)} · Production Monitoring System · System by Anton Wahyudi`,
      10,
      Hh - 5,
    );
    doc.text(`Halaman ${i} dari ${t}`, W - 10, Hh - 5, { align: "right" });
  }
  return Buffer.from(doc.output("arraybuffer"));
}
