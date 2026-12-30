import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("../src/lib/planIndukData", () => ({ bacaInduk: async () => [] }));
vi.mock("../src/lib/press/data", () => ({
  dashboard: async () => ({ rows: [] }),
}));
vi.mock("../src/lib/molding/data", () => ({
  dashboard: async () => ({ rows: [] }),
  JAM_MOLDING: 24,
}));
vi.mock("../src/lib/barel/data", () => ({ dashboard: async () => ({}) }));
vi.mock("../src/lib/monthly", () => ({
  buildMonthly: async () => ({ sections: [] }),
}));
import ExcelJS from "exceljs";
import {
  MODUL_PRESS,
  namaFileLap,
  analisisMolding,
  moldingCsv,
  moldingPdf,
  moldingXlsx,
  namaFileMolding,
  nomorMolding,
  susunLaporan,
} from "../src/lib/molding/laporan";
import { daysOfMonth, type RingkasMc } from "../src/lib/press/logic";

// Data uji terkontrol (bukan data produksi): 1 MC, kapasitas 10.000, result 9.000.
const days = daysOfMonth("2026-12");
const mc = (o: Partial<RingkasMc>): RingkasMc =>
  ({
    mesin: {
      id: 21,
      kode: "MC02",
      jenis: "SE18DU",
      type_utama: "608-X3",
      std_pcs_jam: null,
      berat_pcs_gram: null,
      aktif: true,
      operator: null,
      jam_plan_hari: null,
    },
    type: "608-X3",
    capacityHari: 1000,
    planBulan: 23000,
    originalBulan: 23000,
    planSd: 10000,
    actualSd: 9000,
    ach: 0.9,
    status: "loss",
    hari: [
      {
        tanggal: "2026-12-01",
        plan: 5000,
        actual: 5000,
        status: "on",
        capIssue: false,
        mati: false,
        jam: 24,
        ot: 0,
        operator: null,
        type: "608-X3",
        penyebab: null,
      },
      {
        tanggal: "2026-12-02",
        plan: 5000,
        actual: 4000,
        status: "loss",
        capIssue: false,
        mati: false,
        jam: 20,
        ot: 0,
        operator: null,
        type: "608-X3",
        penyebab: null,
      },
    ],
    hariLoss: 1,
    hariOver: 0,
    hariCap: 0,
    tanpaPenyebab: 1,
    ngKg: null,
    jamNormal: 44,
    jamOt: 0,
    hariMati: 0,
    terakhir: null,
    operator: null,
    ...o,
  }) as RingkasMc;

const L = susunLaporan({
  bulan: "2026-12",
  sd: "2026-12-31",
  days,
  induk: 10000,
  rows: [mc({})],
  types: [
    {
      type: "608-X3",
      mc: ["MC02"],
      plan: 23000,
      planSd: 10000,
      actual: 9000,
      hari: {},
    },
  ],
  stok: [
    {
      type: "608-X3",
      awal: 100,
      kirim: 8000,
      akhir: 1100,
    },
  ],
  masalah: [
    {
      id: 7,
      mesin_id: 21,
      judul: "Short shot",
      kategori_4m: "Mesin",
      tanggal_mulai: "2026-12-02",
      akar_masalah: "Nozzle",
      plan_tindakan: null,
      pic: "Budi",
      target_selesai: "2026-12-10",
      status: "open",
      ditutup_pada: null,
      tindakan: [{ tindakan: "Ganti nozzle", pic: "Budi" }],
    },
    {
      id: 3,
      mesin_id: 21,
      judul: "Lama",
      tanggal_mulai: "2026-10-01",
      status: "close",
      ditutup_pada: "2026-10-05",
      tindakan: [],
    },
  ] as never,
});

describe("Production Report Molding", () => {
  it("Plan 10.000 / Actual 9.000 = 90%, gap 1.000 (sama dengan rumus PPIC)", () => {
    expect(L.ringkas.indukSd).toBeCloseTo(10000);
    expect(L.ringkas.actual).toBe(9000);
    expect(L.ringkas.achSd).toBeCloseTo(0.9);
    expect(L.ringkas.gapSd).toBeCloseTo(1000);
    expect(L.ringkas.achKap).toBeCloseTo(0.9);
    expect(L.ringkas.status).toBe("dekat");
    expect(L.mc[0].ach).toBeCloseTo(0.9);
    expect(L.type[0]).toMatchObject({ kirim: 8000, stok: 1100 });
    expect(L.ringkas.stokAkhir).toBe(1100);
  });
  it("loss per hari dan PDCA bulan ini saja", () => {
    expect(L.loss).toEqual([
      expect.objectContaining({
        tanggal: "2026-12-02",
        mc: "MC02",
        kurang: 1000,
        penyebab: null,
      }),
    ]);
    expect(L.pdca.map((p) => p.id)).toEqual([7]);
    expect(L.pdca[0]).toMatchObject({
      mc: "MC02",
      tindakan: "Ganti nozzle",
      pic: "Budi",
      status: "Open",
    });
    expect(analisisMolding(L).join(" ")).toContain(
      "1 hari loss belum diisi penyebabnya",
    );
  });
  it("nama file dan nomor laporan", () => {
    expect(namaFileMolding("2026-12-29", "pdf")).toBe(
      "Production_Report_MOLDING_2026-12-29.pdf",
    );
    expect(nomorMolding("2026-12-29")).toBe("MLD/PR/20261229");
  });
  it("Excel memakai rumus dan angka yang sama", async () => {
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load((await moldingXlsx(L, "Tester")) as never);
    expect(wb.worksheets.map((w) => w.name)).toEqual([
      "Ringkasan",
      "Performa MC",
      "Per Type",
      "Loss per MC",
      "Loss & Downtime",
      "PDCA",
    ]);
    const s = wb.getWorksheet("Ringkasan")!;
    expect(s.getCell("D15").value).toBe(9000);
    expect(s.getCell("D16").value).toMatchObject({ formula: "D15/D14" });
    expect((s.getCell("D16").value as { result: number }).result).toBeCloseTo(
      0.9,
    );
    expect(s.getCell("D17").value).toMatchObject({ formula: "D14-D15" });
    const m = wb.getWorksheet("Performa MC")!;
    expect(m.getCell("F8").value).toBe(9000);
    expect(m.getCell("G8").value).toMatchObject({ formula: "F8/E8" });
    expect((m.getCell("G8").value as { result: number }).result).toBeCloseTo(
      0.9,
    );
  });
  it("CSV dan PDF", () => {
    const csv = moldingCsv(L);
    expect(csv).toContain('"MC02","SE18DU","608-X3","10000","9000","0.9000"');
    expect(csv).toContain('"TOTAL"');
    expect(moldingPdf(L, "Tester").subarray(0, 4).toString()).toBe("%PDF");
  });
  it("Press memakai rumus yang sama + NG (kg)", () => {
    const P = susunLaporan({
      bulan: "2026-12",
      sd: "2026-12-29",
      days,
      induk: 10000,
      rows: [mc({ ngKg: 12.5 })],
      types: [],
      stok: [],
      masalah: [],
      modul: MODUL_PRESS,
    });
    expect(P.ringkas.achKap).toBeCloseTo(0.9);
    expect(P.ringkas.ngKg).toBe(12.5);
    expect(namaFileLap(P, "pdf")).toBe(
      "Production_Report_PRESS_2026-12-29.pdf",
    );
    expect(moldingCsv(P)).toContain("ng_kg");
    expect(moldingCsv(P)).toContain("PRS/PR/20261229");
    expect(analisisMolding(P).join(" ")).not.toContain("Molding");
  });
});
