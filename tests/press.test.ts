import { describe, expect, it } from "vitest";
import ExcelJS from "exceljs";
import { kodeMc, normType, ringkas, statusOf, ngKg, type Mesin } from "../src/lib/press/logic";
import { parsePlanXlsx } from "../src/lib/press/planXlsx";

async function contohPlan(): Promise<Buffer> {
  // Bentuk sama dengan file PPIC "Planning Produksi Press November 2026 Rev".
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Sheet1");
  ws.getCell("A2").value = "Planning Produksi Press November 2026";
  ws.getCell("AH4").value = "Date :";
  ws.getCell("AI4").value = new Date(Date.UTC(2026, 10, 20));
  ws.getCell("AH5").value = "PIC :";
  ws.getCell("AI5").value = "Bayu";
  ws.getCell("A6").value = "No";
  ws.getCell("B6").value = "Part Name";
  for (let i = 0; i < 31; i++) ws.getCell(6, 4 + i).value = new Date(Date.UTC(2026, 10, 1 + i)); // 1 Nov .. 1 Des
  const baris = (r: number, label: string, vals: (d: number) => number | { formula: string }) => {
    ws.getCell(r, 2).value = label;
    ws.getCell(r, 3).value = "Plan";
    for (let i = 0; i < 31; i++) ws.getCell(r, 4 + i).value = vals(i + 1) as ExcelJS.CellValue;
    ws.getCell(r + 1, 3).value = "Actual";
  };
  baris(7, "625-HD1 Mc.01(SD)", (d) => (d === 2 || d === 3 ? 24000 : 0));
  baris(9, "627JD2 (6301Z) Mc.07", (d) => (d === 2 ? 64800 : d === 4 ? { formula: "[1]Sheet2!K10" } : 0));
  return Buffer.from(await wb.xlsx.writeBuffer());
}

describe("Press: baca plan PPIC", () => {
  it("nomor MC dan type dirapikan", () => {
    expect(kodeMc("629 JD1 Mc.03(J)")).toBe("MC03");
    expect(kodeMc("688 HD2Mc.20 (SD)")).toBe("MC20");
    expect(normType("625-HD1 Mc.01(SD)")).toBe("625 HD1");
    expect(normType("688AHD1 Mc.02(SD)")).toBe("688A HD1");
    expect(normType("627JD2 (6301Z) Mc.07")).toBe("627 JD2");
  });
  it("plan per MC per hari, kolom 1 Des diabaikan, link putus diberi peringatan", async () => {
    const p = await parsePlanXlsx(await contohPlan());
    expect(p.bulan).toBe("2026-11");
    expect(p.pic).toBe("Bayu");
    expect(p.tanggalRevisi).toBe("2026-11-20");
    expect(p.rows.map((r) => [r.mc, r.type])).toEqual([["MC01", "625 HD1"], ["MC07", "627 JD2"]]);
    expect(Object.keys(p.rows[0].harian)).toHaveLength(30);
    expect(p.rows[0].harian["2026-11-02"]).toBe(24000);
    expect(p.rows[1].harian["2026-11-04"]).toBe(0);
    expect(p.warnings.join(" ")).toContain("2026-12-01");
    expect(p.warnings.join(" ")).toContain("MC07 tanggal 2026-11-04");
  });
});

describe("Press: target, kapasitas, NG", () => {
  it("On Target hanya bila tepat 100%", () => {
    expect(statusOf(24000, 24000)).toBe("on");
    expect(statusOf(24000, 23999)).toBe("loss");
    expect(statusOf(24000, 24001)).toBe("over");
    expect(statusOf(0, 0)).toBe("libur");
    expect(statusOf(0, 500)).toBe("over");
    expect(statusOf(1000, null)).toBe("belum");
  });
  it("NG kg = material masuk - pcs x berat", () => {
    expect(ngKg(10, 4000, 2)).toBe(2);
    expect(ngKg(null, 4000, 2)).toBeNull();
    expect(ngKg(10, 4000, null)).toBeNull();
  });
  it("ringkasan per MC: plan s/d hari ini, achievement, capacity issue, penyebab kosong", () => {
    const m: Mesin = { id: 1, kode: "MC01", jenis: "SD", type_utama: "625 HD1", std_pcs_jam: 2500, berat_pcs_gram: 2, aktif: true };
    const plan = [
      { mesin_id: 1, tanggal: "2026-11-02", qty: 24000, type: "625 HD1" }, // kapasitas 2500 x 8 = 20000 -> Capacity Issue
      { mesin_id: 1, tanggal: "2026-11-03", qty: 18000, type: "625 HD1" },
      { mesin_id: 1, tanggal: "2026-11-04", qty: 18000, type: "625 HD1" },
    ];
    const original = plan.map((p) => ({ ...p, qty: 20000 }));
    const hasil = [
      { mesin_id: 1, tanggal: "2026-11-02", type: "625 HD1", pcs_ok: 20000, material_kg: 41, jam_jalan: 8, penyebab: "Mold aus", kategori_4m: "Machine", catatan: null, diinput_oleh: "Idris" },
      { mesin_id: 1, tanggal: "2026-11-03", type: "625 HD1", pcs_ok: 18000, material_kg: null, jam_jalan: 8, penyebab: null, kategori_4m: null, catatan: null, diinput_oleh: "Idris" },
    ];
    const [r] = ringkas("2026-11", "2026-11-03", 8, [m], plan, original, hasil);
    expect(r.capacityHari).toBe(20000);
    expect(r.planBulan).toBe(60000);
    expect(r.originalBulan).toBe(60000);
    expect(r.planSd).toBe(42000);
    expect(r.actualSd).toBe(38000);
    expect(r.status).toBe("loss");
    expect(r.hariLoss).toBe(1);
    expect(r.hariCap).toBe(1);
    expect(r.tanpaPenyebab).toBe(0);
    expect(r.ngKg).toBe(1);
    expect(r.hari.find((h) => h.tanggal === "2026-11-04")?.status).toBe("belum");
  });
});
