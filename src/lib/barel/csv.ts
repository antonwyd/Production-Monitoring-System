import { LINES, type HariLine } from "./logic";

const NAMA = { kakei: "Kakeishiki", jiki: "Jiki" } as const;

/** Nama file standar laporan Barrel: Production_Report_BARREL_<tanggal s/d>.<ext>. */
export const namaFileBarel = (sd: string, ext: string) => `Production_Report_BARREL_${sd}.${ext}`;

/** CSV harian per line s/d tanggal data (untuk olah data lanjut). Angka sama dengan dashboard & Excel. */
export function laporanBarelCsv(r: { bulan: string; sd: string; lines: Record<(typeof LINES)[number], { hari: HariLine[] }> }): string {
  const H = ["bulan", "tanggal", "line", "plan_mc", "eksekusi_mc", "mc_normal", "mc_ot", "plan_pcs", "eksekusi_pcs", "actual_pcs", "ach_plan", "ach_eksekusi", "status", "menit_lost_tak_terencana"];
  const q = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const p = (v: number | null) => (v == null || !Number.isFinite(v) ? "" : v.toFixed(4));
  const rows: string[] = [];
  for (const L of LINES)
    for (const h of r.lines[L].hari)
      if (h.tanggal <= r.sd && (h.kerja || h.act > 0))
        rows.push([r.bulan, h.tanggal, NAMA[L], h.planMc, h.execMc, h.mcReg, h.mcOt, Math.round(h.planPcs), Math.round(h.execPcs), Math.round(h.act), p(h.achPlan), p(h.achExec), h.status, Math.round(h.mnLoss)].map(q).join(","));
  rows.sort();
  return "\uFEFF" + [H.join(","), ...rows].join("\r\n");
}
