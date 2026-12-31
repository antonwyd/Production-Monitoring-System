import "server-only";
import type ExcelJS from "exceljs";
import type { jsPDF } from "jspdf";
import { autoTable } from "jspdf-autotable";
import {
  C,
  DEC1,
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
import { analisisManpower, type LaporanManpower } from "./manpower";

const HEAD = [
  "Section",
  "MC",
  "Operator",
  "Produksi (pcs)",
  "Jam normal",
  "Normal / org",
  "Lembur",
  "Total jam",
  "Total / org",
  "Pcs / jam",
  "MC",
  "Operator",
  "Produksi (pcs)",
  "% plan bulan",
  "Gap (pcs)",
  "Jam normal",
  "Normal / org",
  "Lembur",
  "Total jam",
  "% jam plan",
  "Total / org",
  "Pcs / jam",
  "vs plan",
];

/** Sheet "Plan & Actual Manpower": angka turunan memakai rumus Excel supaya bisa ditelusuri. */
export function sheetManpower(
  wb: ExcelJS.Workbook,
  bulan: string,
  M: LaporanManpower,
  nomor: string,
  info: [string, string][],
) {
  const ws = wb.addWorksheet("Plan & Actual Manpower", {
    views: [{ showGridLines: false, state: "frozen", ySplit: 8, xSplit: 2 }],
  });
  const last = HEAD.length + 1;
  ws.columns = [
    { width: 2 },
    { width: 20 },
    ...HEAD.slice(1).map((h) => ({ width: h.includes("Produksi") ? 14 : 10 })),
  ];
  kop(
    wb,
    ws,
    "Plan & Actual Production",
    `Produksi, manpower & produktivitas · ${namaBulan(bulan)}`,
    info,
    last,
    "PPIC",
  );
  ws.mergeCells(7, 3, 7, 11);
  ws.mergeCells(7, 12, 7, last);
  head(ws.getCell(7, 3), "PLAN", false, true);
  head(ws.getCell(7, 12), "ACTUAL", false, true);
  HEAD.forEach((h, i) => head(ws.getCell(8, i + 2), h, i === 0));
  ws.getRow(8).height = 30;
  let r = 9;
  const v = (n: number | null) => (n == null ? null : n);
  for (const x of M.rows) {
    const R = r;
    cell(ws.getCell(R, 2), x.nama, undefined, { left: true, bold: true });
    cell(ws.getCell(R, 3), v(x.plan.mc.v), INT);
    cell(ws.getCell(R, 4), v(x.plan.operator.v), DEC1);
    cell(ws.getCell(R, 5), v(x.plan.pcs.v), INT, { bold: true });
    cell(ws.getCell(R, 6), v(x.plan.jamNormal.v), DEC1);
    cell(
      ws.getCell(R, 7),
      { formula: `IF(AND(D${R}>0,F${R}<>""),F${R}/D${R},"")` },
      DEC1,
    );
    cell(ws.getCell(R, 8), v(x.plan.jamOt.v), DEC1);
    cell(
      ws.getCell(R, 9),
      {
        formula: `IF(AND(F${R}="",H${R}=""),"",N(F${R})+N(H${R}))`,
        result: x.plan.jamTotal ?? undefined,
      },
      DEC1,
    );
    cell(
      ws.getCell(R, 10),
      { formula: `IF(AND(D${R}>0,N(I${R})>0),I${R}/D${R},"")` },
      DEC1,
    );
    cell(
      ws.getCell(R, 11),
      {
        formula: `IF(N(I${R})>0,E${R}/I${R},"")`,
        result: x.plan.produktivitas ?? undefined,
      },
      INT,
      { bold: true },
    );
    cell(ws.getCell(R, 12), v(x.act.mc.v), INT);
    cell(ws.getCell(R, 13), v(x.act.operator.v), DEC1);
    cell(ws.getCell(R, 14), v(x.act.pcs.v), INT, { bold: true });
    cell(
      ws.getCell(R, 15),
      {
        formula: `IF(AND(N(E${R})>0,N${R}<>""),N${R}/E${R},"")`,
        result: x.act.ach ?? undefined,
      },
      PCT,
      { bold: true },
    );
    cell(
      ws.getCell(R, 16),
      {
        formula: `IF(AND(N(E${R})>0,N${R}<>""),N${R}-E${R},"")`,
        result: x.act.gap ?? undefined,
      },
      INT,
    );
    cell(ws.getCell(R, 17), v(x.act.jamNormal.v), DEC1);
    cell(
      ws.getCell(R, 18),
      { formula: `IF(AND(M${R}>0,Q${R}<>""),Q${R}/M${R},"")` },
      DEC1,
    );
    cell(ws.getCell(R, 19), v(x.act.jamOt.v), DEC1);
    cell(
      ws.getCell(R, 20),
      {
        formula: `IF(AND(Q${R}="",S${R}=""),"",N(Q${R})+N(S${R}))`,
        result: x.act.jamTotal ?? undefined,
      },
      DEC1,
    );
    cell(
      ws.getCell(R, 21),
      {
        formula: `IF(AND(N(I${R})>0,T${R}<>""),T${R}/I${R},"")`,
        result: x.act.pakaiJam ?? undefined,
      },
      PCT,
    );
    cell(
      ws.getCell(R, 22),
      { formula: `IF(AND(M${R}>0,N(T${R})>0),T${R}/M${R},"")` },
      DEC1,
    );
    cell(
      ws.getCell(R, 23),
      {
        formula: `IF(AND(N(T${R})>0,N${R}<>""),N${R}/T${R},"")`,
        result: x.act.produktivitas ?? undefined,
      },
      INT,
      { bold: true },
    );
    cell(
      ws.getCell(R, 24),
      {
        formula: `IF(AND(N(K${R})>0,W${R}<>""),W${R}/K${R},"")`,
        result: x.act.produktivitasVsPlan ?? undefined,
      },
      PCT,
    );
    r++;
  }
  if (M.rows.length) {
    const a = 9,
      b = r - 1;
    cell(ws.getCell(r, 2), "Total", undefined, { left: true, bold: true });
    for (const c of [3, 4, 6, 8, 9, 12, 13, 17, 19, 20]) {
      const L = ws.getColumn(c).letter;
      cell(
        ws.getCell(r, c),
        { formula: `SUM(${L}${a}:${L}${b})` },
        c === 3 || c === 12 ? INT : DEC1,
        { bold: true, bg: C.soft },
      );
    }
    pctRules(ws, `O${a}:O${b}`);
    pctRules(ws, `X${a}:X${b}`);
    r++;
  }
  const n = ws.getCell(r + 1, 2);
  n.value =
    "Pcs / jam = produksi ÷ total jam orang (normal + lembur). Plan produksi = Monthly Production Plan (Barrel per line = plan line Barrel). Total pcs antar section tidak dijumlahkan karena part yang sama melewati beberapa proses. Kolom MC, operator dan jam boleh diubah di sini; rumus ikut menyesuaikan.";
  n.font = { size: 8, italic: true, color: { argb: `FF${C.muted}` } };
  n.alignment = { wrapText: true, vertical: "top" };
  ws.mergeCells(r + 1, 2, r + 1, last);
  ws.getRow(r + 1).height = 26;
  heading(ws, r + 3, 2, last, "Analisis");
  let y = r + 4;
  for (const t of analisisManpower(M)) {
    ws.mergeCells(y, 2, y, last);
    cell(ws.getCell(y, 2), `• ${t}`, undefined, { left: true, wrap: true });
    y++;
  }
  pageSetup(ws, `${nomor} · ${namaBulan(bulan)}`);
}

const i0 = (v: number | null | undefined) =>
  v == null || !Number.isFinite(v)
    ? "-"
    : Math.round(v).toLocaleString("id-ID");
const h0 = (v: number | null | undefined) =>
  v == null || !Number.isFinite(v)
    ? "-"
    : `${Math.round(v).toLocaleString("id-ID")} H`;
const p0 = (v: number | null | undefined) =>
  v == null || !Number.isFinite(v) ? "-" : `${Math.round(v * 100)}%`;
const per = (a: number | null, b: number | null) =>
  a != null && b ? a / b : null;

/** Halaman PDF tabel Plan & Actual manpower (landscape). */
export function halamanManpower(doc: jsPDF, M: LaporanManpower, y0: number) {
  const MAROON: [number, number, number] = [155, 27, 31];
  const t = M.total;
  autoTable(doc, {
    startY: y0,
    margin: { left: 6, right: 6, bottom: 12 },
    styles: {
      fontSize: 6,
      cellPadding: 0.9,
      lineColor: [226, 232, 240],
      lineWidth: 0.1,
      textColor: [30, 41, 59],
      halign: "right",
    },
    headStyles: {
      fillColor: MAROON,
      textColor: [255, 255, 255],
      fontStyle: "bold",
      halign: "center",
      fontSize: 6,
    },
    head: [
      [
        { content: "Section", rowSpan: 2 },
        { content: "PLAN", colSpan: 9 },
        { content: "ACTUAL", colSpan: 13 },
      ],
      HEAD.slice(1),
    ],
    body: [
      ...M.rows.map((x) => [
        x.nama,
        i0(x.plan.mc.v),
        i0(x.plan.operator.v),
        i0(x.plan.pcs.v),
        h0(x.plan.jamNormal.v),
        h0(per(x.plan.jamNormal.v, x.plan.operator.v)),
        h0(x.plan.jamOt.v),
        h0(x.plan.jamTotal),
        h0(x.plan.jamPerOrang),
        i0(x.plan.produktivitas),
        i0(x.act.mc.v),
        i0(x.act.operator.v),
        i0(x.act.pcs.v),
        p0(x.act.ach),
        x.act.gap == null ? "-" : `${x.act.gap > 0 ? "+" : ""}${i0(x.act.gap)}`,
        h0(x.act.jamNormal.v),
        h0(per(x.act.jamNormal.v, x.act.operator.v)),
        h0(x.act.jamOt.v),
        h0(x.act.jamTotal),
        p0(x.act.pakaiJam),
        h0(x.act.jamPerOrang),
        i0(x.act.produktivitas),
        p0(x.act.produktivitasVsPlan),
      ]),
      [
        "Total",
        i0(t.planMc),
        i0(t.planOperator),
        "",
        h0(t.planJamNormal),
        "",
        h0(t.planJamOt),
        h0(t.planJamTotal),
        "",
        "",
        i0(t.actMc),
        i0(t.actOperator),
        "",
        "",
        "",
        h0(t.actJamNormal),
        "",
        h0(t.actJamOt),
        h0(t.actJamTotal),
        p0(per(t.actJamTotal, t.planJamTotal)),
        "",
        "",
        "",
      ],
    ],
    columnStyles: {
      0: { halign: "left", fontStyle: "bold" },
      3: { fontStyle: "bold" },
      12: { fontStyle: "bold" },
    },
    didParseCell: (h) => {
      if (h.section !== "body") return;
      if (h.row.index === M.rows.length) {
        h.cell.styles.fontStyle = "bold";
        h.cell.styles.fillColor = [248, 250, 252];
        return;
      }
      const x = M.rows[h.row.index];
      const w =
        h.column.index === 13
          ? x?.act.ach
          : h.column.index === 22
            ? x?.act.produktivitasVsPlan
            : undefined;
      if (w !== undefined)
        h.cell.styles.textColor =
          w == null
            ? [148, 163, 184]
            : w >= 1
              ? [4, 120, 87]
              : w >= 0.9
                ? [180, 83, 9]
                : [190, 18, 60];
    },
  });
  return (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable
    .finalY;
}

export function manpowerCsv(bulan: string, nomor: string, M: LaporanManpower) {
  const H = [
    "no_laporan",
    "bulan",
    "section",
    "plan_mc",
    "plan_operator",
    "plan_pcs",
    "plan_jam_normal",
    "plan_jam_lembur",
    "plan_jam_total",
    "plan_pcs_per_jam",
    "act_mc",
    "act_operator",
    "act_pcs",
    "act_persen_plan",
    "act_gap_pcs",
    "act_jam_normal",
    "act_jam_lembur",
    "act_jam_total",
    "act_persen_jam_plan",
    "act_pcs_per_jam",
    "produktivitas_vs_plan",
    "catatan",
  ];
  const f = (v: number | null) =>
    v == null || !Number.isFinite(v) ? "" : String(Math.round(v * 10) / 10);
  const p = (v: number | null) =>
    v == null || !Number.isFinite(v) ? "" : v.toFixed(4);
  const lines = M.rows.map((x) =>
    [
      nomor,
      bulan,
      x.nama,
      f(x.plan.mc.v),
      f(x.plan.operator.v),
      f(x.plan.pcs.v),
      f(x.plan.jamNormal.v),
      f(x.plan.jamOt.v),
      f(x.plan.jamTotal),
      f(x.plan.produktivitas),
      f(x.act.mc.v),
      f(x.act.operator.v),
      f(x.act.pcs.v),
      p(x.act.ach),
      f(x.act.gap),
      f(x.act.jamNormal.v),
      f(x.act.jamOt.v),
      f(x.act.jamTotal),
      p(x.act.pakaiJam),
      f(x.act.produktivitas),
      p(x.act.produktivitasVsPlan),
      x.catatan ?? "",
    ]
      .map((v) => `"${String(v).replace(/"/g, '""')}"`)
      .join(","),
  );
  return "\uFEFF" + [H.join(","), ...lines].join("\r\n");
}
