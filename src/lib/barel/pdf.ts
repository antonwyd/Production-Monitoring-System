import "server-only";
import { jsPDF } from "jspdf";
import { autoTable } from "jspdf-autotable";
import { formatDateId, nowJakarta } from "../dates";
import { LOGO_PNG_BASE64, LOGO_RATIO } from "../logo";
import type { MasalahLengkap } from "../press/pdca";
import { ddmmyyyy, tahap, targetAkhir } from "../press/pdca-logic";
import type { LaporanBarel } from "./data";
import { dow, jamDariMc, LINE_LABEL, LINES, type HariLine, type Line } from "./logic";

// Laporan Barrel bulanan dalam PDF (A4 landscape):
//   1. Ringkasan: kartu KPI, tabel per line, grafik per hari + kumulatif per line
//   2. Per hari per line (plan, actual normal/OT, jam, status, sebab)
//   3. Rekap type per hari per line
//   4. Hari tidak target + PDCA

type RGB = [number, number, number];
const MAROON: RGB = [155, 27, 31];
const INK: RGB = [30, 41, 59];
const MUTED: RGB = [100, 116, 139];
const LINEC: RGB = [226, 232, 240];
const GOOD: RGB = [4, 120, 87];
const BAD: RGB = [190, 18, 60];
const WARN: RGB = [180, 83, 9];
const PLAN: RGB = [30, 41, 59];
const W = 297;
const H = 210;
const M = 10;
const HARI = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const namaBulan = (b: string) => `${BULAN[Number(b.slice(5, 7)) - 1]} ${b.slice(0, 4)}`;
const int = (v: number | null | undefined) => (v == null || !Number.isFinite(v) ? "-" : Math.round(v).toLocaleString("id-ID"));
const dec1 = (v: number | null | undefined) => (v == null || !Number.isFinite(v) ? "-" : v.toLocaleString("id-ID", { minimumFractionDigits: 1, maximumFractionDigits: 1 }));
const pct = (v: number | null | undefined) => (v == null || !Number.isFinite(v) ? "-" : `${(v * 100).toLocaleString("id-ID", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`);
const tg = (d: string) => `${Number(d.slice(8))}/${Number(d.slice(5, 7))}`;
const short = (v: number) => (v >= 1e6 ? `${(v / 1e6).toLocaleString("id-ID", { maximumFractionDigits: 1 })} jt` : v >= 1e3 ? `${Math.round(v / 1e3)}K` : String(Math.round(v)));
const achColor = (v: number | null): RGB => (v == null ? MUTED : v >= 1 ? GOOD : v >= 0.9 ? WARN : BAD);

function kop(doc: jsPDF, r: LaporanBarel, judul: string) {
  doc.addImage(LOGO_PNG_BASE64, "PNG", M, 6, 10 * LOGO_RATIO, 10);
  const tx = M + 10 * LOGO_RATIO + 5;
  doc.setFont("helvetica", "bold").setFontSize(14).setTextColor(...INK);
  doc.text(judul, tx, 11.5);
  doc.setFont("helvetica", "normal").setFontSize(9).setTextColor(...MUTED);
  doc.text(`Production Report · Barrel · ${namaBulan(r.bulan)}`, tx, 16.8);
  // kanan: nomor laporan + periode
  doc.setFont("helvetica", "bold").setFontSize(8.5).setTextColor(...INK);
  doc.text(`No. BRL/PR/${r.bulan.replace("-", "")}`, W - M, 11.5, { align: "right" });
  doc.setFont("helvetica", "normal").setFontSize(8.5).setTextColor(...MUTED);
  doc.text(`Periode 1 – ${formatDateId(r.sd)}`, W - M, 16.8, { align: "right" });
  doc.setDrawColor(...MAROON).setLineWidth(0.6).line(M, 20.5, W - M, 20.5);
}

/** Gaya tabel seragam di semua halaman (font 8,5 pt, baris lega, garis tipis). */
const TBL = {
  theme: "grid" as const,
  styles: { font: "helvetica", fontSize: 8.3, cellPadding: { top: 1.7, bottom: 1.7, left: 1.6, right: 1.6 }, textColor: INK, lineColor: LINEC, lineWidth: 0.15, halign: "right" as const, valign: "middle" as const, overflow: "linebreak" as const },
  headStyles: { fillColor: MAROON, textColor: [255, 255, 255] as RGB, fontStyle: "bold" as const, halign: "center" as const, fontSize: 7.8, cellPadding: { top: 2, bottom: 2, left: 1.2, right: 1.2 } },
  footStyles: { fillColor: [248, 236, 236] as RGB, textColor: INK, fontStyle: "bold" as const },
  alternateRowStyles: { fillColor: [250, 251, 252] as RGB },
};

/** Skala sumbu yang bulat (0, 50, 100, 150 ...). */
function nice(v: number, n = 4) {
  const raw = Math.max(v, 1) / n;
  const p = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((k) => k * p).find((k) => k >= raw) ?? 10 * p;
  return { max: step * n, step };
}

function footer(doc: jsPDF) {
  const n = doc.getNumberOfPages();
  const made = `Dibuat ${formatDateId(nowJakarta().slice(0, 10))} ${nowJakarta().slice(11, 16)} WIB · Production Monitoring System · System by Anton Wahyudi`;
  for (let i = 1; i <= n; i++) {
    doc.setPage(i);
    doc.setFont("helvetica", "normal").setFontSize(6.5).setTextColor(...MUTED);
    doc.text(`PT. Takai Seiki Indonesia · ${made}`, M, H - 5);
    doc.text(`Halaman ${i} dari ${n}`, W - M, H - 5, { align: "right" });
  }
}

function heading(doc: jsPDF, t: string, y: number) {
  doc.setFont("helvetica", "bold").setFontSize(10.5).setTextColor(...INK);
  doc.text(t, M, y);
}

function tile(doc: jsPDF, x: number, y: number, w: number, label: string, value: string, sub: string, color: RGB = INK) {
  doc.setFillColor(248, 250, 252).setDrawColor(...LINEC).setLineWidth(0.2).roundedRect(x, y, w, 21, 2, 2, "FD");
  doc.setFillColor(...color).rect(x, y + 3, 1, 15, "F");
  doc.setFont("helvetica", "bold").setFontSize(7).setTextColor(...MUTED);
  doc.text(label.toUpperCase(), x + 4, y + 6);
  doc.setFontSize(15).setTextColor(...color);
  doc.text(value, x + 4, y + 13.5);
  doc.setFont("helvetica", "normal").setFontSize(7).setTextColor(...MUTED);
  doc.text(sub, x + 4, y + 18, { maxWidth: w - 6 });
}

const lastY = (doc: jsPDF) => (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;

/** Grafik per hari (batang M/c normal hijau/merah + OT oranye, garis plan) dan kumulatif pcs. */
function grafik(doc: jsPDF, r: LaporanBarel, L: Line, x: number, y: number, w: number, h: number) {
  const hari = r.lines[L].hari;
  const GREEN: RGB = [16, 185, 129];
  const ORANGE: RGB = [245, 158, 11];
  doc.setFillColor(255, 255, 255).setDrawColor(...LINEC).setLineWidth(0.25).roundedRect(x, y, w, h, 2, 2, "FD");
  doc.setFont("helvetica", "bold").setFontSize(10).setTextColor(...INK);
  doc.text(`Grafik ${LINE_LABEL[L]}`, x + 5, y + 7);
  // legenda di baris sendiri, rata kiri
  doc.setFont("helvetica", "normal").setFontSize(7).setTextColor(...MUTED);
  let lx = x + 5;
  const ly = y + 12.5;
  const kotak = (c: RGB, t: string) => {
    doc.setFillColor(...c).rect(lx, ly - 2.2, 2.6, 2.6, "F");
    doc.text(t, lx + 3.6, ly);
    lx += 3.6 + doc.getTextWidth(t) + 5;
  };
  const garis = (c: RGB, t: string, dash: boolean) => {
    if (dash) doc.setLineDashPattern([1.2, 1], 0);
    doc.setDrawColor(...c).setLineWidth(0.6).line(lx, ly - 0.9, lx + 5, ly - 0.9);
    doc.setLineDashPattern([], 0);
    doc.text(t, lx + 6.2, ly);
    lx += 6.2 + doc.getTextWidth(t) + 5;
  };
  kotak(GREEN, "Target");
  kotak(BAD, "Tidak target");
  kotak(ORANGE, "Lembur (OT)");
  garis(PLAN, "Plan M/c", false);
  garis(MUTED, "Plan kumulatif", true);

  const px = x + 17;
  const pw = w - 22;
  const bw = pw / hari.length;
  const xLabel = (yy: number) => {
    doc.setFont("helvetica", "normal").setFontSize(6.3).setTextColor(...MUTED);
    hari.forEach((d, i) => {
      if (i % 2 === 0) doc.text(String(Number(d.tanggal.slice(8))), px + i * bw + bw / 2, yy, { align: "center" });
    });
  };
  const sumbu = (py: number, ph: number, max: number, step: number, fmt: (v: number) => string) => {
    doc.setFont("helvetica", "normal").setFontSize(6.5).setTextColor(...MUTED);
    for (let v = 0; v <= max + 1e-9; v += step) {
      const yy = py + ph - (v / max) * ph;
      doc.setDrawColor(235, 239, 244).setLineWidth(0.15).line(px, yy, px + pw, yy);
      doc.text(fmt(v), px - 2, yy + 1, { align: "right" });
    }
  };
  const avail = h - 18 - 5 - 9 - 5 - 3;
  // panel 1: M/c per hari
  const p1y = y + 22;
  const p1h = avail * 0.5;
  doc.setFont("helvetica", "bold").setFontSize(7.5).setTextColor(...INK);
  doc.text("M/c per hari", x + 5, p1y - 2.5);
  const s1 = nice(Math.max(1, ...hari.map((d) => Math.max(d.execMc, d.mcReg + d.mcOt))) * 1.05);
  hari.forEach((d, i) => {
    if (!d.kerja) doc.setFillColor(246, 248, 250).rect(px + i * bw, p1y, bw, p1h, "F");
  });
  sumbu(p1y, p1h, s1.max, s1.step, (v) => String(Math.round(v)));
  hari.forEach((d, i) => {
    const bx = px + i * bw + bw * 0.16;
    const bwi = bw * 0.68;
    if (d.tanggal <= r.sd && d.mcReg + d.mcOt > 0) {
      const hn = (d.mcReg / s1.max) * p1h;
      const ho = (d.mcOt / s1.max) * p1h;
      doc.setFillColor(...(d.status === "tidak" ? BAD : d.status === "target" ? GREEN : MUTED)).rect(bx, p1y + p1h - hn, bwi, hn, "F");
      if (ho) doc.setFillColor(...ORANGE).rect(bx, p1y + p1h - hn - ho, bwi, ho, "F");
    }
    if (d.kerja && d.execMc) {
      const yy = p1y + p1h - (d.execMc / s1.max) * p1h;
      doc.setDrawColor(...PLAN).setLineWidth(0.6).line(px + i * bw + 0.2, yy, px + (i + 1) * bw - 0.2, yy);
    }
  });
  doc.setDrawColor(203, 213, 225).setLineWidth(0.25).line(px, p1y + p1h, px + pw, p1y + p1h);
  xLabel(p1y + p1h + 3.6);

  // panel 2: kumulatif pcs
  const p2y = p1y + p1h + 5 + 9;
  const p2h = avail * 0.5;
  doc.setFont("helvetica", "bold").setFontSize(7.5).setTextColor(...INK);
  doc.text("Kumulatif pcs (actual vs plan)", x + 5, p2y - 2.5);
  let cp = 0;
  let ca = 0;
  const pts = hari.map((d) => {
    cp += d.execPcs;
    if (d.tanggal <= r.sd) ca += d.act;
    return { cp, ca: d.tanggal <= r.sd ? ca : null };
  });
  const s2 = nice(Math.max(1, cp, ca) * 1.05);
  sumbu(p2y, p2h, s2.max, s2.step, (v) => (v ? short(v) : "0"));
  const X = (i: number) => px + i * bw + bw / 2;
  const Y = (v: number) => p2y + p2h - (v / s2.max) * p2h;
  doc.setDrawColor(...MUTED).setLineWidth(0.5);
  doc.setLineDashPattern([1.2, 1], 0);
  for (let i = 1; i < pts.length; i++) doc.line(X(i - 1), Y(pts[i - 1].cp), X(i), Y(pts[i].cp));
  doc.setLineDashPattern([], 0);
  const act = pts.filter((p) => p.ca != null);
  const ahead = act.length ? act.at(-1)!.ca! >= pts[act.length - 1].cp : true;
  const AC = ahead ? GOOD : BAD;
  doc.setDrawColor(...AC).setLineWidth(0.8);
  for (let i = 1; i < act.length; i++) doc.line(X(i - 1), Y(act[i - 1].ca!), X(i), Y(act[i].ca!));
  doc.setDrawColor(203, 213, 225).setLineWidth(0.25).line(px, p2y + p2h, px + pw, p2y + p2h);
  xLabel(p2y + p2h + 3.6);
  // label akhir: actual & plan pada tanggal data, plan akhir bulan
  doc.setFont("helvetica", "bold").setFontSize(7);
  if (act.length) {
    const i = act.length - 1;
    const ya = Y(act[i].ca!);
    const yp = Y(pts[i].cp);
    doc.setFillColor(...AC).circle(X(i), ya, 1, "F");
    // label di kanan titik, dijauhkan minimal 4 mm supaya tidak bertumpuk
    let la = ya + 1;
    let lp = yp + 1;
    if (Math.abs(la - lp) < 4) {
      const mid = (la + lp) / 2;
      la = ya <= yp ? mid - 2 : mid + 2;
      lp = ya <= yp ? mid + 2 : mid - 2;
    }
    const kanan = X(i) + 2.5 + 22 <= px + pw;
    const tx = kanan ? X(i) + 2.5 : X(i) - 2.5;
    const al = kanan ? "left" : "right";
    const label = (t: string, yy: number, c: RGB) => {
      const tw = doc.getTextWidth(t);
      doc.setFillColor(255, 255, 255).rect(kanan ? tx - 0.8 : tx - tw - 0.8, yy - 2.7, tw + 1.6, 3.6, "F");
      doc.setTextColor(...c).text(t, tx, yy, { align: al });
    };
    label(`Plan ${short(pts[i].cp)}`, lp, MUTED);
    label(`Actual ${short(act[i].ca!)}`, la, AC);
  }
}

function sebab(r: LaporanBarel, L: Line, h: HariLine) {
  if (h.status !== "tidak") return "";
  const i = r.info.get(`${h.tanggal}|${L}`);
  if (!i || i.s === "sebab") return "Sebab belum diisi";
  if (i.s === "other") return `Other job${i.x?.other_jobs ? `: ${i.x.other_jobs}` : ""}`;
  const m = i.ms[0];
  return `Masalah${i.x?.masalah ? `: ${i.x.masalah}` : ""} · ${i.s === "belum" ? "PDCA belum dibuat" : `PDCA #${m.id} ${i.s === "open" ? "Open" : "Close"}`}`;
}

export function laporanBarelPdf(r: LaporanBarel, pdca: MasalahLengkap[], oleh = ""): Buffer {
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4", compress: true });
  doc.setProperties({ title: `Laporan Barrel ${namaBulan(r.bulan)}`, author: "PT. Takai Seiki Indonesia", creator: "Production Monitoring System" });

  // ---------- Halaman 1: ringkasan ----------
  kop(doc, r, "LAPORAN PRODUKSI BARREL");
  const sum = (f: (L: Line) => number) => LINES.reduce((a, L) => a + f(L), 0);
  const act = sum((L) => r.lines[L].r.act);
  const planSd = sum((L) => r.lines[L].r.execSd);
  const ach = planSd ? act / planSd : null;
  const jamN = sum((L) => jamDariMc(r.lines[L].r.mcReg, r.lines[L].setting?.mc_per_jam) ?? 0);
  const jamOt = sum((L) => jamDariMc(r.lines[L].r.mcOt, r.lines[L].setting?.mc_per_jam) ?? 0);
  const tidak = LINES.flatMap((L) => r.lines[L].hari.filter((h) => h.tanggal <= r.sd && h.status === "tidak").map((h) => ({ L, h, s: r.info.get(`${h.tanggal}|${L}`)?.s ?? "sebab" })));
  const nMasalah = tidak.filter((x) => ["belum", "open", "close"].includes(x.s)).length;
  const nOther = tidak.filter((x) => x.s === "other").length;
  const open = pdca.filter((m) => m.status === "open").length;
  const tw = (W - 2 * M - 4 * 4) / 5;
  tile(doc, M, 25, tw, "Total produksi", `${int(act)} pcs`, `Plan s/d ${int(planSd)} pcs`);
  tile(doc, M + (tw + 4), 25, tw, "Achievement", pct(ach), "Actual ÷ plan s/d tanggal data", achColor(ach));
  tile(doc, M + 2 * (tw + 4), 25, tw, "Jam normal", `${dec1(jamN)} jam`, `Overtime ${dec1(jamOt)} jam`);
  tile(doc, M + 3 * (tw + 4), 25, tw, "Hari tidak target", `${tidak.length} hari`, `${nMasalah} masalah · ${nOther} other job`, tidak.length ? BAD : INK);
  tile(doc, M + 4 * (tw + 4), 25, tw, "PDCA Open", String(open), `${pdca.length - open} sudah Close`, open ? WARN : GOOD);

  autoTable(doc, {
    startY: 51,
    margin: { left: M, right: M },
    head: [["Line", "Plan bulan", "Plan s/d", "Pcs normal", "Pcs OT", "Pcs total", "Ach. pcs", "M/c plan s/d", "M/c normal", "Ach. M/c", "Jam normal", "Jam OT", "Hari target", "Hari tidak"]],
    body: LINES.map((L) => {
      const x = r.lines[L].r;
      const mpj = r.lines[L].setting?.mc_per_jam;
      return [LINE_LABEL[L], int(x.planBulan), int(x.execSd), int(x.actReg), int(x.actOt), int(x.act), pct(x.execSd ? x.act / x.execSd : null), int(x.mcExecSd), int(x.mcReg), pct(x.mcExecSd ? x.mcReg / x.mcExecSd : null), dec1(jamDariMc(x.mcReg, mpj)), dec1(jamDariMc(x.mcOt, mpj)), String(x.hariTarget), String(x.hariTidak)];
    }),
    ...TBL,
    columnStyles: { 0: { halign: "left", fontStyle: "bold", cellWidth: 24 } },
    didParseCell: (c) => {
      if (c.section === "body" && (c.column.index === 6 || c.column.index === 9)) {
        const L = LINES[c.row.index];
        const x = r.lines[L].r;
        const v = c.column.index === 6 ? (x.execSd ? x.act / x.execSd : null) : x.mcExecSd ? x.mcReg / x.mcExecSd : null;
        c.cell.styles.textColor = achColor(v);
        c.cell.styles.fontStyle = "bold";
      }
    },
  });
  const gy = lastY(doc) + 5;
  const gw = (W - 2 * M - 6) / 2;
  LINES.forEach((L, i) => grafik(doc, r, L, M + i * (gw + 6), gy, gw, H - gy - 11));

  // ---------- Halaman per line: per hari ----------
  for (const L of LINES) {
    doc.addPage();
    kop(doc, r, `${LINE_LABEL[L].toUpperCase()} PER HARI`);
    const mpj = r.lines[L].setting?.mc_per_jam;
    const rows = r.lines[L].hari.filter((h) => h.tanggal <= r.sd && (h.kerja || h.mcReg + h.mcOt > 0));
    const ST: Record<string, string> = { target: "Target", tidak: "Tidak", belum: "Belum input", libur: "Libur", nanti: "-" };
    autoTable(doc, {
      startY: 25,
      margin: { left: M, right: M, top: 25, bottom: 12 },
      head: [["Tgl", "Hari", "Plan M/c", "Plan pcs", "M/c normal", "M/c OT", "Pcs normal", "Pcs OT", "Pcs total", "Ach. pcs", "Jam normal", "Jam OT", "Prep & 5S", "Lost time", "Status", "Sebab / keterangan"]],
      body: rows.map((h) => [tg(h.tanggal), HARI[dow(h.tanggal)], int(h.execMc), int(h.execPcs), int(h.mcReg), h.mcOt ? int(h.mcOt) : "-", int(h.pcsReg), h.pcsOt ? int(h.pcsOt) : "-", int(h.act), pct(h.achExec), dec1(jamDariMc(h.mcReg, mpj)), h.mcOt ? dec1(jamDariMc(h.mcOt, mpj)) : "-", h.mnRencana ? int(h.mnRencana) : "-", h.mnRencana ? int(h.mnLoss) : "-", ST[h.status], sebab(r, L, h)]),
      foot: [
        (() => {
          const x = r.lines[L].r;
          return ["Total", "", int(x.mcExecSd), int(x.execSd), int(x.mcReg), int(x.mcOt), int(x.actReg), int(x.actOt), int(x.act), pct(x.execSd ? x.act / x.execSd : null), dec1(jamDariMc(x.mcReg, mpj)), dec1(jamDariMc(x.mcOt, mpj)), int(x.mnRencana), int(x.mnLoss), `${x.hariTarget} target`, `${x.hariTidak} hari tidak target`];
        })(),
      ],
      ...TBL,
      columnStyles: {
        0: { halign: "left", fontStyle: "bold", cellWidth: 11 },
        1: { halign: "left", textColor: MUTED, cellWidth: 9 },
        2: { cellWidth: 12 },
        3: { cellWidth: 19 },
        4: { cellWidth: 13 },
        5: { cellWidth: 11 },
        6: { cellWidth: 19 },
        7: { cellWidth: 17 },
        8: { cellWidth: 19 },
        9: { cellWidth: 14 },
        10: { cellWidth: 13 },
        11: { cellWidth: 11 },
        12: { cellWidth: 12 },
        13: { cellWidth: 12 },
        14: { halign: "center", cellWidth: 17 },
        15: { halign: "left" },
      },
      didParseCell: (c) => {
        if (c.section !== "body") return;
        const h = rows[c.row.index];
        if (h.status === "tidak") c.cell.styles.fillColor = [254, 242, 242];
        if (c.column.index === 13 && h.mnLoss) {
          c.cell.styles.textColor = BAD;
          c.cell.styles.fontStyle = "bold";
        }
        if (c.column.index === 14) {
          c.cell.styles.fontStyle = "bold";
          c.cell.styles.textColor = h.status === "target" ? GOOD : h.status === "tidak" ? BAD : WARN;
        }
        if (c.column.index === 4 && h.status === "tidak") c.cell.styles.textColor = BAD;
        if ((c.column.index === 5 || c.column.index === 7 || c.column.index === 11) && h.mcOt) c.cell.styles.textColor = WARN;
        if (c.column.index === 15) c.cell.styles.textColor = String(c.cell.raw).startsWith("Masalah") ? BAD : String(c.cell.raw).startsWith("Other") ? WARN : MUTED;
      },
      willDrawPage: (d) => {
        if (d.pageNumber > 1) kop(doc, r, `${LINE_LABEL[L].toUpperCase()} PER HARI`);
      },
    });
  }

  // ---------- Rekap type per hari ----------
  for (const L of LINES) {
    doc.addPage();
    kop(doc, r, `REKAP TYPE PER HARI · ${LINE_LABEL[L].toUpperCase()}`);
    const days = r.lines[L].hari.filter((h) => h.tanggal <= r.sd && (h.kerja || h.mcReg + h.mcOt > 0));
    const rows = r.rekapHari[L];
    const k = (v: number | undefined) => (v ? (v / 1000).toLocaleString("id-ID", { maximumFractionDigits: v >= 100000 ? 0 : 1 }) : "");
    const max = Math.max(1, ...rows.flatMap((t) => days.map((d) => t.hari[d.tanggal]?.pcs ?? 0)));
    const tot = rows.reduce((a, t) => a + t.pcs, 0);
    autoTable(doc, {
      startY: 25,
      margin: { left: M, right: M, top: 25, bottom: 12 },
      head: [["Type", ...days.map((d) => `${Number(d.tanggal.slice(8))}\n${HARI[dow(d.tanggal)]}`), "Total pcs", "Porsi"]],
      body: rows.map((t) => [`${t.nama} ${t.d}`, ...days.map((d) => k(t.hari[d.tanggal]?.pcs)), int(t.pcs), tot ? pct(t.pcs / tot) : "-"]),
      foot: [
        ["Total / hari", ...days.map((d) => k(d.act)), int(tot), "100%"],
        ["Plan / hari", ...days.map((d) => k(d.execPcs)), "", ""],
      ],
      ...TBL,
      alternateRowStyles: {},
      styles: { ...TBL.styles, fontSize: days.length > 20 ? 6.8 : 7.6, halign: "center", cellPadding: { top: 1.6, bottom: 1.6, left: 0.6, right: 0.6 } },
      headStyles: { ...TBL.headStyles, fontSize: 7 },
      columnStyles: { 0: { halign: "left", fontStyle: "bold", cellWidth: 30, cellPadding: { top: 1.6, bottom: 1.6, left: 1.6, right: 1 } }, [days.length + 1]: { halign: "right", fontStyle: "bold", cellWidth: 21 }, [days.length + 2]: { halign: "right", textColor: MUTED, cellWidth: 14 } },
      didParseCell: (c) => {
        if (c.section !== "body" || c.column.index < 1 || c.column.index > days.length) return;
        const v = rows[c.row.index].hari[days[c.column.index - 1].tanggal]?.pcs ?? 0;
        if (v) {
          const a = 0.06 + 0.32 * (v / max);
          c.cell.styles.fillColor = [Math.round(255 - (255 - 155) * a), Math.round(255 - (255 - 27) * a), Math.round(255 - (255 - 31) * a)];
        }
      },
    });
    doc.setFont("helvetica", "italic").setFontSize(7).setTextColor(...MUTED);
    doc.text("Angka dalam ribuan pcs (normal + OT), contoh 21,6 = 21.600 pcs. Warna makin tua = makin banyak.", M, lastY(doc) + 5);
  }

  // ---------- Hari tidak target + PDCA ----------
  doc.addPage();
  kop(doc, r, "HARI TIDAK TARGET & PDCA");
  heading(doc, "Hari tidak target dan sebabnya", 28);
  autoTable(doc, {
    startY: 31,
    margin: { left: M, right: M, top: 25, bottom: 12 },
    head: [["Tanggal", "Line", "Plan M/c", "M/c normal", "Loss pcs", "Sebab / keterangan"]],
    body: tidak.length
      ? tidak.sort((a, b) => a.h.tanggal.localeCompare(b.h.tanggal)).map(({ L, h }) => [formatDateId(h.tanggal), LINE_LABEL[L], int(h.execMc), int(h.mcReg), int(Math.max(0, h.execPcs - h.act)), sebab(r, L, h)])
      : [[{ content: "Semua hari kerja tercapai target.", colSpan: 6, styles: { halign: "center", textColor: GOOD } }]],
    ...TBL,
    columnStyles: { 0: { halign: "left", cellWidth: 30 }, 1: { halign: "left", fontStyle: "bold", cellWidth: 26 }, 2: { cellWidth: 20 }, 3: { cellWidth: 22 }, 4: { cellWidth: 24 }, 5: { halign: "left" } },
    didParseCell: (c) => {
      if (c.section === "body" && c.column.index === 5) c.cell.styles.textColor = String(c.cell.raw).startsWith("Masalah") ? BAD : String(c.cell.raw).startsWith("Other") ? WARN : MUTED;
    },
  });
  const py = lastY(doc) + 9;
  heading(doc, "PDCA Barrel", py);
  autoTable(doc, {
    startY: py + 3,
    margin: { left: M, right: M, top: 25, bottom: 12 },
    head: [["No.", "Line", "Masalah", "4M", "Prioritas", "Mulai", "PIC", "Target", "Root cause", "Tahap", "Status"]],
    body: pdca.length
      ? pdca.map((m) => [`#${m.id}`, m.line ? LINE_LABEL[m.line as Line] ?? m.line : "Umum", m.judul, m.kategori_4m ?? "-", m.prioritas, ddmmyyyy(m.tanggal_mulai), m.pic ?? "-", ddmmyyyy(targetAkhir(m, m.tindakan)) || "-", m.akar_masalah ?? "Belum ditemukan", tahap(m, m.tindakan), m.status === "close" ? "Close" : "Open"])
      : [[{ content: "Belum ada masalah Barrel.", colSpan: 11, styles: { halign: "center", textColor: MUTED } }]],
    ...TBL,
    styles: { ...TBL.styles, halign: "left" },
    columnStyles: { 0: { fontStyle: "bold", cellWidth: 12 }, 2: { cellWidth: 68 }, 8: { cellWidth: 55 }, 10: { halign: "center", fontStyle: "bold" } },
    didParseCell: (c) => {
      if (c.section === "body" && c.column.index === 10) c.cell.styles.textColor = c.cell.raw === "Close" ? GOOD : WARN;
    },
    willDrawPage: (d) => {
      if (d.pageNumber > 1) kop(doc, r, "HARI TIDAK TARGET & PDCA");
    },
  });

  // ---------- Pengesahan ----------
  let sy = lastY(doc) + 10;
  if (sy + 38 > H - 12) {
    doc.addPage();
    kop(doc, r, "HARI TIDAK TARGET & PDCA");
    sy = 30;
  }
  heading(doc, "Pengesahan", sy);
  const bw2 = 62;
  [
    ["Disiapkan oleh", oleh],
    ["Diperiksa oleh", ""],
    ["Disetujui oleh", ""],
  ].forEach(([k, v], i) => {
    const bx = W - M - (3 - i) * bw2 - (2 - i) * 5;
    doc.setDrawColor(...LINEC).setLineWidth(0.25).roundedRect(bx, sy + 3, bw2, 30, 1.5, 1.5, "S");
    doc.setFont("helvetica", "bold").setFontSize(8).setTextColor(...MUTED);
    doc.text(k, bx + bw2 / 2, sy + 8, { align: "center" });
    doc.setDrawColor(...MUTED).setLineWidth(0.2).line(bx + 8, sy + 26, bx + bw2 - 8, sy + 26);
    doc.setFont("helvetica", "normal").setFontSize(7.5).setTextColor(...(v ? INK : [176, 186, 200] as RGB));
    doc.text(v || "Nama & tanggal", bx + bw2 / 2, sy + 30, { align: "center" });
  });

  footer(doc);
  return Buffer.from(doc.output("arraybuffer"));
}
