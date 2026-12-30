import { describe, expect, it } from "vitest";
import { laporanBarelCsv, namaFileBarel } from "../src/lib/barel/csv";
import type { HariLine } from "../src/lib/barel/logic";

const h = (tanggal: string, o: Partial<HariLine> = {}): HariLine => ({ tanggal, kerja: true, planMc: 150, execMc: 150, planPcs: 10000, execPcs: 10000, mcReg: 140, mcOt: 0, pcsReg: 9000, pcsOt: 0, act: 9000, achPlan: 0.9, achExec: 0.9, status: "tidak", diubah: false, mnRencana: 30, mnJalan: 420, mnLoss: 30, mnOt: 0, ...o });

describe("CSV Barrel", () => {
  it("baris per line per hari s/d tanggal data, angka sama dengan dashboard", () => {
    const csv = laporanBarelCsv({ bulan: "2026-12", sd: "2026-12-02", lines: { kakei: { hari: [h("2026-12-01"), h("2026-12-02"), h("2026-12-03")] }, jiki: { hari: [h("2026-12-01", { kerja: false, act: 0 })] } } });
    const rows = csv.trim().split("\r\n");
    expect(rows).toHaveLength(3);
    expect(rows[1]).toContain('"2026-12-01","Kakeishiki","150","150","140","0","10000","10000","9000","0.9000"');
    expect(namaFileBarel("2026-12-18", "pdf")).toBe("Production_Report_BARREL_2026-12-18.pdf");
  });
});
