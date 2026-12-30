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

/** Plan Induk 1 lembar A4 landscape (desain FR/PPC/02): kop navy, ringkasan per section, tabel per part, catatan + pengesahan. */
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
  const NAVY: RGB = [15, 41, 66]; // kop & total
  const NAVY_D: RGB = [0, 20, 40]; // kepala tabel
  const ON_NAVY: RGB = [226, 236, 247];
  const TXT: RGB = [13, 28, 46];
  const SUB: RGB = [71, 85, 105];
  const OUT: RGB = [100, 116, 139];
  const GARIS: RGB = [203, 213, 225];
  const LOW: RGB = [248, 250, 252];
  const MERAH: RGB = [182, 25, 26];
  const pill: Record<"kurang" | "beda" | "ok", { bg: RGB; fg: RGB; dot: RGB }> = {
    kurang: { bg: [254, 226, 226], fg: [153, 27, 27], dot: MERAH },
    beda: { bg: [254, 243, 199], fg: [146, 64, 14], dot: [180, 83, 9] },
    ok: { bg: [220, 252, 231], fg: [22, 101, 52], dot: [21, 128, 61] },
  };
  const { kolom, baris } = barisInduk(sel);
  const pic = info?.pic || info?.diubah_oleh || "";

  // ---- Kop ----
  const hK = 19;
  doc.setFillColor(...NAVY).rect(0, 0, W, hK, "F");
  const wLogo = 8 * LOGO_RATIO + 6;
  doc.setFillColor(255, 255, 255).roundedRect(M, 3.5, wLogo, 12, 1.2, 1.2, "F");
  doc.addImage(LOGO_PNG_BASE64, "PNG", M + 3, 5.5, 8 * LOGO_RATIO, 8);
  const xT = M + wLogo + 6;
  doc.setFont("helvetica", "bold").setFontSize(15).setTextColor(255, 255, 255);
  doc.text("PLAN PRODUCTION", xT, 9.6);
  doc.setFont("helvetica", "normal").setFontSize(7.8).setTextColor(...ON_NAVY);
  doc.text("PT. Takai Seiki Indonesia  ·  Plan Induk PPIC  ·  FR/PPC/02", xT, 14.6);
  const meta: [string, string][] = [
    ["Periode", namaBulan(bulan)],
    ["Up Date", info?.update_tgl ? formatDateId(info.update_tgl) : info?.diubah_pada ? formatDateId(info.diubah_pada.slice(0, 10)) : "-"],
    ["PIC", pic || "-"],
    ["No. Dokumen", `PPC/PI/${bulan.replace("-", "")}`],
  ];
  let xm = W - M;
  for (const [l, v] of [...meta].reverse()) {
    doc.setFont("helvetica", "bold").setFontSize(9.5);
    const wv = doc.getTextWidth(v);
    doc.setFont("helvetica", "normal").setFontSize(6.3);
    const wl = doc.getTextWidth(l.toUpperCase());
    const wc = Math.max(wv, wl);
    const x0 = xm - wc;
    doc.setTextColor(...ON_NAVY).text(l.toUpperCase(), x0, 8.3);
    doc.setFont("helvetica", "bold").setFontSize(9.5).setTextColor(255, 255, 255).text(v, x0, 14.3);
    xm = x0 - 9;
  }

  // ---- Ringkasan per section ----
  const total: Record<string, number> = {};
  for (const b of baris)
    if (b.total) for (const k of kolom) total[k.k] = (total[k.k] ?? 0) + (b.qty[k.k] ?? 0);
  let y = hK + 5;
  doc.setFont("helvetica", "bold").setFontSize(7).setTextColor(...SUB);
  doc.text("RINGKASAN TARGET PRODUKSI PER SECTION (PCS)", M, y);
  let xl = W - M;
  for (const [l, c] of [["Sesuai plan", pill.ok.dot], ["Beda di sistem", pill.beda.dot], ["Kapasitas kurang", pill.kurang.dot]] as [string, RGB][]) {
    doc.setFont("helvetica", "normal").setFontSize(6.8).setTextColor(...SUB);
    const w = doc.getTextWidth(l);
    doc.text(l, xl - w, y);
    doc.setFillColor(...c).circle(xl - w - 2.2, y - 0.9, 0.9, "F");
    xl -= w + 8;
  }
  y += 2;
  const nK = Math.max(1, kolom.length);
  const perBaris = nK > 6 ? Math.ceil(nK / 2) : nK;
  const gap = 2;
  const wK = (W - 2 * M - gap * (perBaris - 1)) / perBaris;
  const hC = 9.2;
  kolom.forEach((k, i) => {
    const x = M + (i % perBaris) * (wK + gap);
    const yc = y + Math.floor(i / perBaris) * (hC + gap);
    const t = turunan.find((x) => x.section === k.k);
    doc.setFillColor(255, 255, 255).setDrawColor(...GARIS).setLineWidth(0.2);
    doc.roundedRect(x, yc, wK, hC, 1.3, 1.3, "FD");
    doc.setFont("helvetica", "bold").setFontSize(6.5).setTextColor(...SUB);
    doc.text(k.nama.toUpperCase(), x + 2.5, yc + 3.6);
    doc.setFontSize(10.5).setTextColor(...TXT);
    doc.text(int(total[k.k]), x + 2.5, yc + 7.8);
    let st: { t: string; p: (typeof pill)["ok"] } | null = null;
    if (t && t.turunan != null && t.induk > 0) {
      const sl = t.turunan - t.induk;
      st =
        t.mode === "kapasitas"
          ? sl >= 0 ? { t: "Kapasitas cukup", p: pill.ok } : { t: "Kapasitas kurang", p: pill.kurang }
          : Math.abs(sl) <= 5 ? { t: "Sesuai plan", p: pill.ok } : { t: "Beda di sistem", p: pill.beda };
    }
    if (st) {
      doc.setFont("helvetica", "bold").setFontSize(5.6);
      const wp = doc.getTextWidth(st.t) + 3;
      doc.setFillColor(...st.p.bg).roundedRect(x + wK - 2 - wp, yc + 1.3, wp, 3.4, 0.8, 0.8, "F");
      doc.setTextColor(...st.p.fg).text(st.t, x + wK - 2 - wp / 2, yc + 3.65, { align: "center" });
    }
  });
  y += Math.ceil(nK / perBaris) * (hC + gap) - gap + 2;

  // ---- Tabel per part: tinggi baris & huruf menyesuaikan supaya muat 1 lembar ----
  const body: string[][] = [];
  const jenis: ("grup" | "part" | "grand")[] = [];
  for (const b of baris) {
    // baris part tanpa angka sama sekali tidak dicetak supaya muat 1 lembar
    if (!b.total && kolom.every((k) => !b.qty[k.k])) continue;
    body.push(b.total ? [b.namaK.toUpperCase(), "—", ...kolom.map((k) => int(b.qty[k.k]).replace(/^-$/, "—"))] : [b.part, b.d || "—", ...kolom.map((k) => int(b.qty[k.k]).replace(/^-$/, "—"))]);
    jenis.push(b.total ? "grup" : "part");
  }
  body.push(["TOTAL PRODUCTION", "—", ...kolom.map((k) => int(total[k.k]))]);
  jenis.push("grand");
  const hFoot = 6.5;
  const hBawah = 16; // catatan + pengesahan
  const tinggi = H - hFoot - hBawah - 3.5 - y;
  const rowH = Math.min(5.2, tinggi / (body.length + 1));
  // tinggi baris = huruf × 1,0 + padding; huruf sekecil mungkin 4,5 pt supaya tetap terbaca
  const fs = Math.max(4.5, Math.min(8, (rowH - 0.3) / 0.3528));
  const padV = Math.max(0.05, (rowH - fs * 0.3528) / 2);
  doc.setLineHeightFactor(1);
  const wPart = 34;
  const wD = 9;
  const wN = (W - 2 * M - wPart - wD) / nK;
  const yTab = y;
  autoTable(doc, {
    startY: y,
    margin: { left: M, right: M, top: M, bottom: 4 },
    theme: "plain",
    pageBreak: "avoid",
    rowPageBreak: "avoid",
    head: [["PART / TYPE", "D", ...kolom.map((k) => k.nama.toUpperCase())]],
    body,
    styles: {
      font: "helvetica",
      fontSize: fs,
      cellPadding: { top: padV, bottom: padV, left: 1.8, right: 1.8 },
      textColor: TXT,
      lineColor: [226, 232, 240],
      lineWidth: { bottom: 0.1 },
      minCellHeight: rowH,
      valign: "middle",
    },
    headStyles: {
      fillColor: NAVY_D,
      textColor: [255, 255, 255],
      fontStyle: "bold",
      fontSize: Math.max(5, fs - 0.3),
      halign: "right",
      lineWidth: 0,
    },
    columnStyles: {
      0: { cellWidth: wPart, halign: "left" },
      1: { cellWidth: wD, halign: "center", textColor: SUB },
      ...Object.fromEntries(kolom.map((_, i) => [i + 2, { cellWidth: wN, halign: "right" as const }])),
    },
    didParseCell: (h) => {
      if (h.section === "head" && h.column.index < 2) h.cell.styles.halign = h.column.index ? "center" : "left";
      if (h.section !== "body") return;
      const j = jenis[h.row.index];
      if (j === "grup") {
        h.cell.styles.fontStyle = "bold";
        h.cell.styles.fillColor = pill.kurang.bg;
        h.cell.styles.textColor = pill.kurang.fg;
      } else if (j === "grand") {
        h.cell.styles.fontStyle = "bold";
        h.cell.styles.fillColor = NAVY;
        h.cell.styles.textColor = [255, 255, 255];
      } else {
        h.cell.styles.fillColor = h.row.index % 2 ? LOW : [255, 255, 255];
        if (h.column.index === 0) h.cell.styles.cellPadding = { top: padV, bottom: padV, left: 3.5, right: 1.8 };
        if (h.cell.raw === "—") h.cell.styles.textColor = OUT;
      }
    },
  });
  // bingkai tabel
  doc.setDrawColor(...GARIS).setLineWidth(0.25).roundedRect(M, yTab, W - 2 * M, lastY(doc) - yTab, 1.2, 1.2, "S");

  doc.setLineHeightFactor(1.15);

  // ---- Catatan + pengesahan ----
  const yB = H - hFoot - hBawah - 3; // menempel di bawah, tabel sudah diukur supaya tidak menabrak
  const wIsi = W - 2 * M;
  const wCat = wIsi * (5 / 12) - 2;
  doc.setFillColor(...LOW).setDrawColor(...GARIS).setLineWidth(0.2).roundedRect(M, yB, wCat, hBawah, 1.3, 1.3, "FD");
  doc.setFont("helvetica", "bold").setFontSize(7).setTextColor(...TXT).text("CATATAN", M + 3, yB + 4);
  doc.setFont("helvetica", "normal").setFontSize(7).setTextColor(...SUB);
  const cat = [
    ...(info?.catatan ? [info.catatan] : []),
    "Plan Induk adalah patokan plan bulanan semua section. Angka dalam satuan pcs.",
  ];
  doc.text(doc.splitTextToSize(cat.join("\n"), wCat - 6), M + 3, yB + 7.5);
  doc.setFontSize(6.3).setTextColor(...OUT);
  doc.text(`Acuan resmi koordinasi PPIC, Produksi, dan Pengiriman periode ${namaBulan(bulan)}.`, M + 3, yB + hBawah - 2.2);
  const xS = M + wIsi * (5 / 12) + 2;
  const wS = (W - M - xS - 2 * 3) / 3;
  ["Dibuat (PPIC)", "Diperiksa", "Disetujui"].forEach((l, i) => {
    const x = xS + i * (wS + 3);
    doc.setFillColor(255, 255, 255).setDrawColor(...GARIS).setLineWidth(0.2).roundedRect(x, yB, wS, hBawah, 1.3, 1.3, "FD");
    doc.setFont("helvetica", "bold").setFontSize(6.8).setTextColor(...SUB).text(l, x + wS / 2, yB + 4.3, { align: "center" });
    doc.setDrawColor(...GARIS).line(x + 3, yB + 6, x + wS - 3, yB + 6);
    if (i === 0 && pic) {
      doc.setFont("helvetica", "bold").setFontSize(7).setTextColor(...TXT).text(pic, x + wS / 2, yB + hBawah - 2.5, { align: "center" });
    } else {
      doc.setFont("helvetica", "normal").setFontSize(6.5).setTextColor(...OUT).text("( ........................................ )", x + wS / 2, yB + hBawah - 2.5, { align: "center" });
    }
  });

  // ---- Footer ----
  doc.setFillColor(...LOW).rect(0, H - hFoot, W, hFoot, "F");
  doc.setDrawColor(...GARIS).setLineWidth(0.2).line(0, H - hFoot, W, H - hFoot);
  doc.setFont("helvetica", "normal").setFontSize(6.5).setTextColor(...SUB);
  doc.text(`PT. Takai Seiki Indonesia · Dibuat ${dibuat()} · Production Monitoring System · System by Anton Wahyudi`, M, H - 2.5);
  doc.text(`Halaman 1 dari ${doc.getNumberOfPages()}`, W - M, H - 2.5, { align: "right" });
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
