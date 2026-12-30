import "server-only";
import ExcelJS from "exceljs";
import { jsPDF } from "jspdf";
import { autoTable } from "jspdf-autotable";
import { formatDateId, nowJakarta } from "../dates";
import { LOGO_PNG_BASE64, LOGO_RATIO } from "../logo";
import { KELOMPOK, SECTION_INDUK, type SelInduk } from "../planInduk";
import type { InfoInduk, Turunan } from "../planIndukData";
import {
  C,
  INT,
  cell,
  head,
  heading,
  kop,
  namaBulan,
  pageSetup,
  tile,
  totalRow,
} from "../xlsxPremium";
import { pcsJamMolding } from "../kapasitas";
import { JAM_MOLDING } from "../molding/data";

// Download PPIC: Plan Induk dan Master Kapasitas, Excel + PDF.

type Baris = {
  kelompok: string;
  namaK: string;
  part: string;
  d: string;
  total: boolean;
  qty: Record<string, number>;
};

/** Susun sel plan induk jadi baris tabel (total kelompok lalu part), kolom = section. */
export function barisInduk(sel: SelInduk[]): {
  kolom: { k: string; nama: string }[];
  baris: Baris[];
} {
  const kolom = SECTION_INDUK.filter((s) =>
    sel.some((x) => x.section === s.k && x.qty),
  ).map((s) => ({ k: s.k as string, nama: s.nama as string }));
  const baris: Baris[] = [];
  for (const k of KELOMPOK) {
    const isi = sel.filter((x) => x.kelompok === k.k);
    if (!isi.length) continue;
    const kunci = new Map<string, Baris>();
    const tot: Baris = {
      kelompok: k.k,
      namaK: k.nama,
      part: "",
      d: "",
      total: true,
      qty: {},
    };
    for (const x of [...isi].sort((a, b) => a.urut - b.urut)) {
      if (!x.part) {
        tot.qty[x.section] = (tot.qty[x.section] ?? 0) + x.qty;
        continue;
      }
      const id = `${x.part}|${x.d}`;
      if (!kunci.has(id))
        kunci.set(id, {
          kelompok: k.k,
          namaK: k.nama,
          part: x.part,
          d: x.d,
          total: false,
          qty: {},
        });
      const b = kunci.get(id)!;
      b.qty[x.section] = (b.qty[x.section] ?? 0) + x.qty;
    }
    // Total kelompok: pakai baris total Excel, kalau kosong = jumlah part.
    for (const s of kolom)
      if (tot.qty[s.k] == null)
        tot.qty[s.k] = [...kunci.values()].reduce(
          (a, b) => a + (b.qty[s.k] ?? 0),
          0,
        );
    baris.push(tot, ...kunci.values());
  }
  return { kolom, baris };
}

export type DataKap = {
  press: {
    kode: string;
    type_utama: string | null;
    std_pcs_jam: number | null;
    jam_plan_hari?: number | null;
  }[];
  molding: { kode: string; ct: number | null; cavity: string | null }[];
  barelLine: { nama: string; mc: number }[];
  barelType: { type: string; d: string; qty: number | null }[];
};

const dibuat = () =>
  `${formatDateId(nowJakarta().slice(0, 10))} ${nowJakarta().slice(11, 16)} WIB`;
const n = (v: number | null | undefined) =>
  v == null || !Number.isFinite(v) ? null : v;

// ---------------- Excel ----------------

export async function indukXlsx(
  bulan: string,
  sel: SelInduk[],
  info: InfoInduk | null,
  turunan: Turunan[],
): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "Production Monitoring System";
  const { kolom, baris } = barisInduk(sel);

  // Sheet 1: Ringkasan per section.
  const r1 = wb.addWorksheet("Ringkasan", {
    views: [{ showGridLines: false }],
  });
  r1.columns = [
    { width: 2 },
    { width: 22 },
    { width: 18 },
    { width: 18 },
    { width: 18 },
    { width: 34 },
  ];
  kop(
    wb,
    r1,
    "Plan Induk PPIC",
    `Plan Production · ${namaBulan(bulan)}`,
    [
      ["PIC", info?.pic ?? "-"],
      ["Up date", info?.update_tgl ? formatDateId(info.update_tgl) : "-"],
      ["Dibuat", dibuat()],
    ],
    6,
    "PPIC",
  );
  const tot = (k: string) => turunan.find((t) => t.section === k)?.induk ?? 0;
  tile(r1, 7, 2, 2, "Press", tot("press"), INT, "pcs sebulan");
  tile(r1, 7, 3, 3, "Molding", tot("molding"), INT, "pcs sebulan");
  tile(r1, 7, 4, 4, "Barrel", tot("barel"), INT, "pcs sebulan");
  tile(
    r1,
    7,
    5,
    5,
    "Drum + Bowl PF",
    tot("drum_pf") + tot("bowl_pf"),
    INT,
    "pcs sebulan",
  );
  heading(r1, 11, 2, 6, "Plan induk vs sistem tiap section");
  ["Section", "Plan Induk", "Di sistem", "Selisih", "Keterangan"].forEach(
    (h, i) => head(r1.getCell(12, i + 2), h, i === 0 || i === 4),
  );
  let row = 13;
  for (const t of turunan) {
    if (!t.induk && !t.turunan) continue;
    cell(r1.getCell(row, 2), t.nama, undefined, { left: true, bold: true });
    cell(r1.getCell(row, 3), t.induk, INT);
    cell(r1.getCell(row, 4), t.turunan, INT);
    const sel_ = t.turunan == null ? null : t.turunan - t.induk;
    cell(r1.getCell(row, 5), sel_, INT, {
      hex:
        sel_ == null
          ? undefined
          : t.mode === "kapasitas"
            ? sel_ >= 0
              ? C.good
              : C.bad
            : Math.abs(sel_) <= 5
              ? C.good
              : C.bad,
    });
    const ket =
      t.turunan == null
        ? "Belum ada modul"
        : t.mode === "kapasitas"
          ? sel_! >= 0
            ? `Kapasitas cukup · ${t.label}`
            : `Kapasitas kurang · ${t.label}`
          : Math.abs(sel_!) <= 5
            ? `Sesuai · ${t.label}`
            : `Beda · ${t.label}`;
    cell(r1.getCell(row, 6), ket, undefined, { left: true });
    row++;
  }
  if (info?.catatan) {
    heading(r1, row + 1, 2, 6, "Notes");
    r1.mergeCells(row + 2, 2, row + 4, 6);
    cell(r1.getCell(row + 2, 2), info.catatan, undefined, {
      left: true,
      wrap: true,
    });
  }
  pageSetup(r1, `Plan Induk ${namaBulan(bulan)}`);

  // Sheet 2: Plan induk lengkap (part x section).
  const ws = wb.addWorksheet("Plan Induk", {
    views: [{ showGridLines: false, state: "frozen", xSplit: 4, ySplit: 7 }],
  });
  const last = 4 + kolom.length;
  ws.columns = [
    { width: 2 },
    { width: 14 },
    { width: 22 },
    { width: 6 },
    ...kolom.map(() => ({ width: 14 })),
  ];
  kop(
    wb,
    ws,
    "Plan Production PT. Takai Seiki Indonesia",
    `Plan Induk · ${namaBulan(bulan)}`,
    [
      ["PIC", info?.pic ?? "-"],
      ["Up date", info?.update_tgl ? formatDateId(info.update_tgl) : "-"],
    ],
    last,
    "PPIC",
  );
  ["Kelompok", "Part", "D"].forEach((h, i) =>
    head(ws.getCell(7, i + 2), h, i < 2),
  );
  kolom.forEach((s, i) => head(ws.getCell(7, i + 5), s.nama));
  ws.getRow(7).height = 22;
  row = 8;
  for (const b of baris) {
    cell(ws.getCell(row, 2), b.total ? b.namaK : "", undefined, {
      left: true,
      bold: b.total,
    });
    cell(ws.getCell(row, 3), b.total ? "TOTAL" : b.part, undefined, {
      left: true,
      bold: b.total,
    });
    cell(ws.getCell(row, 4), b.d);
    kolom.forEach((s, i) =>
      cell(ws.getCell(row, i + 5), n(b.qty[s.k]) || null, INT, {
        bold: b.total,
      }),
    );
    if (b.total) totalRow(ws, row, 2, last);
    row++;
  }
  pageSetup(ws, `Plan Induk ${namaBulan(bulan)}`);
  return Buffer.from(await wb.xlsx.writeBuffer());
}

export async function kapasitasXlsx(d: DataKap): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "Production Monitoring System";
  const info: [string, string][] = [["Dibuat", dibuat()]];

  let r = 0;
  if (d.press.length) {
    const p = wb.addWorksheet("Press", {
      views: [{ showGridLines: false, state: "frozen", ySplit: 10 }],
    });
    p.columns = [
      { width: 2 },
      { width: 10 },
      { width: 24 },
      { width: 14 },
      { width: 12 },
      { width: 16 },
    ];
    kop(wb, p, "Kapasitas Harian", "Press · per MC", info, 6, "PPIC");
    const kapP = d.press.reduce(
      (a, m) => a + Number(m.std_pcs_jam ?? 0) * Number(m.jam_plan_hari ?? 0),
      0,
    );
    tile(p, 6, 2, 3, "Total kapasitas", kapP, INT, "pcs per hari");
    tile(p, 6, 4, 6, "Jumlah MC", d.press.length, INT, "MC aktif");
    ["MC", "Type", "Pcs / jam", "Jam / hari", "Kapasitas / hari"].forEach(
      (h, i) => head(p.getCell(10, i + 2), h, i < 2),
    );
    r = 11;
    for (const m of d.press) {
      cell(p.getCell(r, 2), m.kode, undefined, { left: true, bold: true });
      cell(p.getCell(r, 3), m.type_utama ?? "-", undefined, { left: true });
      cell(
        p.getCell(r, 4),
        n(m.std_pcs_jam == null ? null : Number(m.std_pcs_jam)),
        INT,
      );
      cell(
        p.getCell(r, 5),
        n(m.jam_plan_hari == null ? null : Number(m.jam_plan_hari)),
        "0.0",
      );
      cell(p.getCell(r, 6), { formula: `D${r}*E${r}` }, INT, { bold: true });
      r++;
    }
    cell(p.getCell(r, 2), "TOTAL", undefined, { left: true });
    cell(p.getCell(r, 6), { formula: `SUM(F11:F${r - 1})` }, INT);
    totalRow(p, r, 2, 6);
    pageSetup(p, "Kapasitas Press");
  }

  if (d.molding.length) {
    const m = wb.addWorksheet("Molding", {
      views: [{ showGridLines: false, state: "frozen", ySplit: 7 }],
    });
    m.columns = [
      { width: 2 },
      { width: 24 },
      { width: 12 },
      { width: 10 },
      { width: 14 },
      { width: 16 },
    ];
    kop(
      wb,
      m,
      "Kapasitas Harian",
      `Molding · per type (${JAM_MOLDING} jam)`,
      info,
      6,
      "PPIC",
    );
    ["Type", "CT (detik)", "Cavity", "Pcs / jam", `Pcs / hari`].forEach(
      (h, i) => head(m.getCell(7, i + 2), h, i === 0),
    );
    r = 8;
    for (const t of d.molding) {
      const pj = pcsJamMolding(t.ct, t.cavity);
      cell(m.getCell(r, 2), t.kode, undefined, { left: true, bold: true });
      cell(m.getCell(r, 3), n(t.ct == null ? null : Number(t.ct)), "0.00");
      cell(m.getCell(r, 4), t.cavity ?? "-");
      cell(m.getCell(r, 5), pj == null ? null : Math.round(pj), INT);
      cell(
        m.getCell(r, 6),
        pj == null ? null : Math.round(pj * JAM_MOLDING),
        INT,
        { bold: true },
      );
      r++;
    }
    pageSetup(m, "Kapasitas Molding");
  }

  const b = wb.addWorksheet("Barrel", { views: [{ showGridLines: false }] });
  b.columns = [{ width: 2 }, { width: 20 }, { width: 8 }, { width: 16 }];
  kop(
    wb,
    b,
    "Kapasitas Harian",
    "Barrel · M/c per hari + pcs per tsubo",
    info,
    4,
    "PPIC",
  );
  ["Line", "", "M/c per hari"].forEach((h, i) =>
    head(b.getCell(7, i + 2), h, i === 0),
  );
  r = 8;
  for (const l of d.barelLine) {
    cell(b.getCell(r, 2), l.nama, undefined, { left: true, bold: true });
    cell(b.getCell(r, 3), "");
    cell(b.getCell(r, 4), l.mc, INT, { bold: true });
    r++;
  }
  r++;
  heading(b, r, 2, 4, "Standar pcs per tsubo (M/c)");
  r++;
  ["Type", "D", "Pcs / tsubo"].forEach((h, i) =>
    head(b.getCell(r, i + 2), h, i === 0),
  );
  r++;
  for (const t of d.barelType) {
    cell(b.getCell(r, 2), t.type, undefined, { left: true });
    cell(b.getCell(r, 3), t.d);
    cell(b.getCell(r, 4), n(t.qty == null ? null : Number(t.qty)), INT, {
      bg: t.qty ? undefined : C.warnBg,
    });
    r++;
  }
  pageSetup(b, "Kapasitas Barrel");
  return Buffer.from(await wb.xlsx.writeBuffer());
}

// ---------------- PDF ----------------

type RGB = [number, number, number];
const MAROON: RGB = [155, 27, 31];
const INK: RGB = [30, 41, 59];
const MUTED: RGB = [100, 116, 139];
const int = (v: number | null | undefined) =>
  v == null || !Number.isFinite(v) || v === 0
    ? "-"
    : Math.round(v).toLocaleString("id-ID");

function pdfKop(doc: jsPDF, judul: string, sub: string) {
  const W = doc.internal.pageSize.getWidth();
  doc.addImage(LOGO_PNG_BASE64, "PNG", 10, 6, 10 * LOGO_RATIO, 10);
  doc
    .setFont("helvetica", "bold")
    .setFontSize(15)
    .setTextColor(...INK);
  doc.text(judul, 10 + 10 * LOGO_RATIO + 5, 11.5);
  doc.setFontSize(10).setTextColor(...MAROON);
  doc.text(sub, 10 + 10 * LOGO_RATIO + 5, 17);
  doc
    .setDrawColor(...MAROON)
    .setLineWidth(0.7)
    .line(10, 21, W - 10, 21);
}
function pdfFooter(doc: jsPDF) {
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const t = doc.getNumberOfPages();
  for (let i = 1; i <= t; i++) {
    doc.setPage(i);
    doc
      .setFont("helvetica", "normal")
      .setFontSize(6.5)
      .setTextColor(...MUTED);
    doc.text(
      `PT. Takai Seiki Indonesia · Dibuat ${dibuat()} · Production Monitoring System · System by Anton Wahyudi`,
      10,
      H - 5,
    );
    doc.text(`Halaman ${i} dari ${t}`, W - 10, H - 5, { align: "right" });
  }
}
const lastY = (doc: jsPDF) =>
  (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable
    .finalY;
const gaya = {
  styles: {
    fontSize: 7.5,
    cellPadding: 1.4,
    textColor: INK,
    lineColor: [226, 232, 240] as RGB,
    lineWidth: 0.1,
  },
  headStyles: {
    fillColor: MAROON,
    textColor: [255, 255, 255] as RGB,
    fontStyle: "bold" as const,
  },
  alternateRowStyles: { fillColor: [248, 250, 252] as RGB },
  margin: { left: 10, right: 10, top: 26, bottom: 12 },
};

/** Plan Induk 1 lembar A4 landscape: kop, ringkasan per section, tabel per part, pengesahan. */
export function indukPdf(
  bulan: string,
  sel: SelInduk[],
  info: InfoInduk | null,
  turunan: Turunan[],
): Buffer {
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const M = 8;
  const NAVY: RGB = [15, 23, 41];
  const { kolom, baris } = barisInduk(sel);

  // ---- Kop ----
  doc.setFillColor(...NAVY).rect(0, 0, W, 21, "F");
  doc.setFillColor(...MAROON).rect(0, 21, W, 1.1, "F");
  doc.setFillColor(255, 255, 255).roundedRect(M, 4, 9 * LOGO_RATIO + 4, 13, 1.5, 1.5, "F");
  doc.addImage(LOGO_PNG_BASE64, "PNG", M + 2, 6, 9 * LOGO_RATIO, 9);
  const xT = M + 9 * LOGO_RATIO + 9;
  doc.setFont("helvetica", "bold").setFontSize(15).setTextColor(255, 255, 255);
  doc.text("PLAN PRODUCTION", xT, 10.5);
  doc.setFont("helvetica", "normal").setFontSize(8.5).setTextColor(203, 213, 225);
  doc.text("PT. Takai Seiki Indonesia  ·  Plan Induk PPIC  ·  FR/PPC/02", xT, 16);
  const meta: [string, string][] = [
    ["Periode", namaBulan(bulan)],
    ["Up date", info?.update_tgl ? formatDateId(info.update_tgl) : info?.diubah_pada ? formatDateId(info.diubah_pada.slice(0, 10)) : "-"],
    ["PIC", info?.pic || info?.diubah_oleh || "-"],
    ["No.", `PPC/PI/${bulan.replace("-", "")}`],
  ];
  let xm = W - M;
  for (const [l, v] of [...meta].reverse()) {
    doc.setFont("helvetica", "bold").setFontSize(9);
    const wv = Math.max(doc.getTextWidth(v), 14);
    doc.setTextColor(255, 255, 255).text(v, xm, 15.5, { align: "right" });
    doc.setFont("helvetica", "normal").setFontSize(6.5).setTextColor(148, 163, 184);
    doc.text(l.toUpperCase(), xm, 9.5, { align: "right" });
    xm -= wv + 7;
  }

  // ---- Ringkasan per section ----
  const total: Record<string, number> = {};
  for (const b of baris)
    if (b.total) for (const k of kolom) total[k.k] = (total[k.k] ?? 0) + (b.qty[k.k] ?? 0);
  const yK = 26;
  const nK = Math.max(1, kolom.length);
  const gap = 1.8;
  const wK = (W - 2 * M - gap * (nK - 1)) / nK;
  kolom.forEach((k, i) => {
    const x = M + i * (wK + gap);
    const t = turunan.find((x) => x.section === k.k);
    doc.setFillColor(248, 250, 252).setDrawColor(226, 232, 240).setLineWidth(0.2);
    doc.roundedRect(x, yK, wK, 13, 1.5, 1.5, "FD");
    doc.setFillColor(...MAROON).rect(x, yK + 2.5, 0.8, 8, "F");
    doc.setFont("helvetica", "bold").setFontSize(6.3).setTextColor(...MUTED);
    doc.text(k.nama.toUpperCase(), x + 2.6, yK + 4.3);
    doc.setFontSize(10.5).setTextColor(...INK);
    doc.text(int(total[k.k]), x + 2.6, yK + 9.6);
    let ket = "";
    if (t && t.turunan != null && t.induk > 0) {
      const sl = t.turunan - t.induk;
      ket =
        t.mode === "kapasitas"
          ? sl >= 0 ? "kapasitas cukup" : "kapasitas kurang"
          : Math.abs(sl) <= 5 ? "sesuai sistem" : "beda di sistem";
    }
    if (ket) {
      doc.setFont("helvetica", "normal").setFontSize(5.4);
      doc.setTextColor(...(ket.includes("kurang") || ket.includes("beda") ? MAROON : ([4, 120, 87] as RGB)));
      doc.text(ket, x + 2.6, yK + 12);
    }
  });

  // ---- Tabel per part: ukuran huruf menyesuaikan supaya muat 1 lembar ----
  const body: string[][] = [];
  const jenis: ("grup" | "part" | "grand")[] = [];
  for (const b of baris) {
    body.push(b.total ? [b.namaK.toUpperCase(), "", ...kolom.map((k) => int(b.qty[k.k]))] : [b.part, b.d, ...kolom.map((k) => int(b.qty[k.k]))]);
    jenis.push(b.total ? "grup" : "part");
  }
  body.push(["TOTAL PRODUCTION", "", ...kolom.map((k) => int(total[k.k]))]);
  jenis.push("grand");
  const yT = yK + 16;
  const bawah = 27; // catatan + pengesahan + footer
  const tinggi = H - yT - bawah;
  const rowH = Math.min(5.2, tinggi / (body.length + 1));
  const fs = Math.max(5, Math.min(8, rowH * 1.75));
  const padV = Math.max(0.25, (rowH - fs * 0.3528 * 1.15) / 2);
  const wPart = 34;
  const wD = 9;
  const wN = (W - 2 * M - wPart - wD) / nK;
  autoTable(doc, {
    startY: yT,
    margin: { left: M, right: M, top: M, bottom: 6 },
    theme: "plain",
    pageBreak: "avoid",
    rowPageBreak: "avoid",
    head: [["Part / Type", "D", ...kolom.map((k) => k.nama)]],
    body,
    styles: {
      font: "helvetica",
      fontSize: fs,
      cellPadding: { top: padV, bottom: padV, left: 1.6, right: 1.6 },
      textColor: INK,
      lineColor: [226, 232, 240],
      lineWidth: { bottom: 0.1 },
      minCellHeight: rowH,
      valign: "middle",
    },
    headStyles: {
      fillColor: NAVY,
      textColor: [255, 255, 255],
      fontStyle: "bold",
      fontSize: fs + 0.4,
      halign: "right",
      lineWidth: 0,
    },
    columnStyles: {
      0: { cellWidth: wPart, halign: "left" },
      1: { cellWidth: wD, halign: "center", textColor: MUTED },
      ...Object.fromEntries(kolom.map((_, i) => [i + 2, { cellWidth: wN, halign: "right" as const }])),
    },
    didParseCell: (h) => {
      if (h.section === "head" && h.column.index < 2) h.cell.styles.halign = h.column.index ? "center" : "left";
      if (h.section !== "body") return;
      const j = jenis[h.row.index];
      if (j === "grup") {
        h.cell.styles.fontStyle = "bold";
        h.cell.styles.fillColor = [251, 238, 238];
        h.cell.styles.textColor = h.column.index === 0 ? MAROON : INK;
      } else if (j === "grand") {
        h.cell.styles.fontStyle = "bold";
        h.cell.styles.fillColor = MAROON;
        h.cell.styles.textColor = [255, 255, 255];
      } else {
        if (h.row.index % 2 === 0) h.cell.styles.fillColor = [250, 251, 252];
        if (h.column.index === 0) h.cell.styles.cellPadding = { top: padV, bottom: padV, left: 4, right: 1.6 };
        if (h.column.index > 1 && h.cell.raw === "-") h.cell.styles.textColor = [203, 213, 225];
      }
    },
  });

  // ---- Catatan + pengesahan ----
  const hTtd = 16;
  const yB = Math.min(Math.max(lastY(doc) + 3, H - bawah + 2), H - 9 - hTtd);
  const wTtd = 30;
  const xTtd = W - M - 3 * wTtd - 4;
  doc.setFont("helvetica", "bold").setFontSize(7).setTextColor(...INK).text("Catatan", M, yB + 3);
  doc.setFont("helvetica", "normal").setFontSize(6.8).setTextColor(...MUTED);
  const cat = [
    info?.catatan || "-",
    "Plan Induk adalah patokan plan bulanan semua section. Angka dalam pcs.",
  ];
  doc.text(doc.splitTextToSize(cat.join("\n"), xTtd - M - 6), M, yB + 7);
  ["Dibuat (PPIC)", "Diperiksa", "Disetujui"].forEach((l, i) => {
    const x = xTtd + i * (wTtd + 2);
    doc.setDrawColor(203, 213, 225).setLineWidth(0.2).rect(x, yB, wTtd, hTtd);
    doc.setFillColor(241, 245, 249).rect(x, yB, wTtd, 4.5, "F");
    doc.setFont("helvetica", "bold").setFontSize(6.3).setTextColor(...INK).text(l, x + wTtd / 2, yB + 3.2, { align: "center" });
    if (i === 0 && (info?.pic || info?.diubah_oleh)) {
      doc.setFont("helvetica", "normal").setFontSize(6.3).text(String(info?.pic || info?.diubah_oleh), x + wTtd / 2, yB + hTtd - 1.8, { align: "center" });
    }
  });
  pdfFooter(doc);
  return Buffer.from(doc.output("arraybuffer"));
}

export function kapasitasPdf(d: DataKap): Buffer {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  pdfKop(
    doc,
    "Master Kapasitas Harian",
    `PPIC · ${[d.press.length ? "Press" : "", d.molding.length ? "Molding" : "", "Barrel"].filter(Boolean).join(", ")}`,
  );
  const kapP = d.press.reduce(
    (a, m) => a + Number(m.std_pcs_jam ?? 0) * Number(m.jam_plan_hari ?? 0),
    0,
  );
  let y = 26;
  if (d.press.length) {
    autoTable(doc, {
      ...gaya,
      startY: y,
      head: [["Press · MC", "Type", "Pcs/jam", "Jam/hari", "Kapasitas/hari"]],
      body: d.press.map((m) => [
        m.kode,
        m.type_utama ?? "-",
        int(m.std_pcs_jam == null ? null : Number(m.std_pcs_jam)),
        m.jam_plan_hari == null ? "-" : String(m.jam_plan_hari),
        int(Number(m.std_pcs_jam ?? 0) * Number(m.jam_plan_hari ?? 0)),
      ]),
      foot: [["TOTAL", "", "", "", int(kapP)]],
      footStyles: {
        fillColor: [251, 241, 241],
        textColor: INK,
        fontStyle: "bold",
      },
      columnStyles: {
        2: { halign: "right" },
        3: { halign: "right" },
        4: { halign: "right" },
      },
    });
    y = lastY(doc) + 8;
  }
  if (d.molding.length) {
    autoTable(doc, {
      ...gaya,
      startY: y,
      head: [
        [
          `Molding · Type`,
          "CT (detik)",
          "Cavity",
          "Pcs/jam",
          `Pcs/hari (${JAM_MOLDING} jam)`,
        ],
      ],
      body: d.molding.map((t) => {
        const pj = pcsJamMolding(t.ct, t.cavity);
        return [
          t.kode,
          t.ct == null ? "-" : String(t.ct),
          t.cavity ?? "-",
          int(pj),
          int(pj == null ? null : pj * JAM_MOLDING),
        ];
      }),
      columnStyles: {
        1: { halign: "right" },
        2: { halign: "center" },
        3: { halign: "right" },
        4: { halign: "right" },
      },
    });
    y = lastY(doc) + 8;
  }
  autoTable(doc, {
    ...gaya,
    startY: y,
    head: [["Barrel · Line", "M/c per hari"]],
    body: d.barelLine.map((l) => [l.nama, int(l.mc)]),
    columnStyles: { 1: { halign: "right" } },
  });
  autoTable(doc, {
    ...gaya,
    startY: lastY(doc) + 8,
    head: [["Barrel · Type", "D", "Pcs per tsubo"]],
    body: d.barelType.map((t) => [
      t.type,
      t.d,
      int(t.qty == null ? null : Number(t.qty)),
    ]),
    columnStyles: { 2: { halign: "right" } },
  });
  pdfFooter(doc);
  return Buffer.from(doc.output("arraybuffer"));
}
