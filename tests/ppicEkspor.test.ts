import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("../src/lib/molding/data", () => ({ JAM_MOLDING: 24 }));
import ExcelJS from "exceljs";
import {
  barisInduk,
  indukPdf,
  indukXlsx,
  kapasitasPdf,
  kapasitasXlsx,
} from "../src/lib/ppic/ekspor";
import type { SelInduk } from "../src/lib/planInduk";

const sel: SelInduk[] = [
  { section: "press", kelompok: "metal", part: "", d: "", qty: 300, urut: 0 },
  {
    section: "press",
    kelompok: "metal",
    part: "627 -J*KD",
    d: "D1",
    qty: 100,
    urut: 1,
  },
  {
    section: "press",
    kelompok: "metal",
    part: "627 -J*KD",
    d: "D2",
    qty: 200,
    urut: 2,
  },
  {
    section: "barel",
    kelompok: "metal",
    part: "627 -J*KD",
    d: "D1",
    qty: 100,
    urut: 1,
  },
  {
    section: "molding",
    kelompok: "plastic",
    part: "608-X3",
    d: "",
    qty: 50,
    urut: 3,
  },
];
const info = {
  bulan: "2026-12",
  pic: "Bayu",
  update_tgl: "2026-12-16",
  catatan: "catatan",
  diubah_oleh: "x",
  diubah_pada: "2026-12-16",
};
const tur = [
  {
    section: "press" as const,
    nama: "Press",
    induk: 300,
    turunan: 400,
    label: "Kapasitas",
    href: null,
    rincian: [],
    part: [],
    mode: "kapasitas" as const,
  },
];
const kap = {
  press: [
    { kode: "MC01", type_utama: "627-J", std_pcs_jam: 3000, jam_plan_hari: 8 },
  ],
  molding: [{ kode: "608-X3", ct: 8.25, cavity: "4/4" }],
  barelLine: [{ nama: "Kakeishiki", mc: 150 }],
  barelType: [{ type: "627-J", d: "D1", qty: 21600 }],
};

describe("ekspor PPIC", () => {
  it("baris induk: total kelompok + part, kolom hanya section berisi", () => {
    const { kolom, baris } = barisInduk(sel);
    expect(kolom.map((k) => k.k)).toEqual(["molding", "press", "barel"]);
    const tot = baris.find((b) => b.total && b.kelompok === "metal")!;
    expect(tot.qty.press).toBe(300);
    expect(tot.qty.barel).toBe(100); // tanpa baris total Excel = jumlah part
    expect(baris.filter((b) => !b.total)).toHaveLength(3);
  });
  it("Excel + PDF terbentuk", async () => {
    const x = await indukXlsx("2026-12", sel, info, tur);
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(x as unknown as ArrayBuffer);
    expect(wb.worksheets.map((w) => w.name)).toEqual([
      "Ringkasan",
      "Monthly Production Plan",
    ]);
    expect(indukPdf("2026-12", sel, info, tur).subarray(0, 4).toString()).toBe(
      "%PDF",
    );
    const k = await kapasitasXlsx(kap);
    const wb2 = new ExcelJS.Workbook();
    await wb2.xlsx.load(k as unknown as ArrayBuffer);
    expect(wb2.worksheets.map((w) => w.name)).toEqual([
      "Press",
      "Molding",
      "Barrel",
    ]);
    expect(wb2.getWorksheet("Molding")!.getCell(8, 6).value).toBe(41891);
    expect(
      kapasitasPdf({ ...kap, press: [], molding: [] })
        .subarray(0, 4)
        .toString(),
    ).toBe("%PDF");
  });
});
