import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("../src/lib/planIndukData", () => ({ bacaInduk: async () => [] }));
vi.mock("../src/lib/press/data", () => ({
  dashboard: async () => ({ rows: [] }),
}));
vi.mock("../src/lib/molding/data", () => ({
  dashboard: async () => ({ rows: [] }),
}));
vi.mock("../src/lib/barel/data", () => ({ dashboard: async () => ({}) }));
vi.mock("../src/lib/monthly", () => ({
  buildMonthly: async () => ({ sections: [] }),
}));
import ExcelJS from "exceljs";
import { hitung, statusOf, type PvaSection } from "../src/lib/ppic/aktual";
import {
  analisis,
  laporanCsv,
  laporanPdf,
  laporanXlsx,
  namaFile,
  nomorLaporan,
} from "../src/lib/ppic/laporan";

const row = (o: Partial<PvaSection>): PvaSection => {
  const base = {
    section: "press" as const,
    nama: "Press",
    induk: 20000,
    planSd: 10000,
    actual: 9000,
    sd: "2026-12-15",
    hariKerjaSisa: 10,
  };
  const x = { ...base, ...o };
  return { ...x, ...hitung(x), sumber: "tes", href: null } as PvaSection;
};

describe("Plan vs Actual PPIC", () => {
  it("plan 10.000 actual 9.000 = 90%, gap 1.000", () => {
    const r = row({});
    expect(r.achSd).toBeCloseTo(0.9);
    expect(r.gapSd).toBe(1000);
    expect(r.sisa).toBe(11000);
    expect(r.perluPerHari).toBe(1100);
    expect(r.status).toBe("dekat");
    expect(statusOf(1, 1, 1)).toBe("tercapai");
    expect(statusOf(0.5, 1, 1)).toBe("tertinggal");
    expect(statusOf(null, null, 5)).toBe("belumData");
    expect(statusOf(null, null, 0)).toBe("tanpaPlan");
  });
  it("tanpa data actual: tidak ada angka buatan", () => {
    const r = row({ actual: null });
    expect([r.achSd, r.gapSd, r.sisa, r.perluPerHari]).toEqual([
      null,
      null,
      null,
      null,
    ]);
    expect(analisis([r])[0]).toContain("belum ada input actual");
  });
  it("angka sama di Excel, CSV, PDF", async () => {
    const rows = [row({})];
    const buf = await laporanXlsx("2026-12", rows, "Anton");
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buf as unknown as ArrayBuffer);
    const ws = wb.getWorksheet("Plan vs Actual")!;
    expect(ws.getCell("F8").value).toBe(9000);
    expect(
      (ws.getCell("G8").value as { formula: string; result: number }).result,
    ).toBeCloseTo(0.9);
    expect(
      (ws.getCell("H8").value as { formula: string; result: number }).result,
    ).toBe(1000);
    const csv = laporanCsv("2026-12", rows).split("\r\n");
    expect(csv[1]).toContain('"9000","0.9000","1000"');
    expect(laporanPdf("2026-12", rows, "Anton").subarray(0, 4).toString()).toBe(
      "%PDF",
    );
    expect(namaFile("2026-12", "pdf")).toBe(
      "Production_Report_PPIC_2026-12.pdf",
    );
    expect(nomorLaporan("2026-12")).toBe("PPIC/PVA/202612");
  });
});
