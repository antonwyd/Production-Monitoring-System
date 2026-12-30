import { describe, expect, it } from "vitest";
import { alasanValid, batasPlanAwal, gabungAlasan, pecahAlasan, planAwalTerkunci, tanggalTerkunci } from "../src/lib/planLapis";

describe("plan 3 lapis", () => {
  it("batas Plan Awal = tgl 25 bulan sebelumnya", () => {
    expect(batasPlanAwal("2027-01")).toBe("2026-12-25");
    expect(batasPlanAwal("2026-12")).toBe("2026-11-25");
    expect(planAwalTerkunci("2027-01", "2026-12-25")).toBe(false);
    expect(planAwalTerkunci("2027-01", "2026-12-26")).toBe(true);
  });
  it("tanggal lewat dan hari ini terkunci", () => {
    expect(tanggalTerkunci("2026-12-29", "2026-12-29")).toBe(true);
    expect(tanggalTerkunci("2026-12-30", "2026-12-29")).toBe(false);
  });
  it("alasan kategori + catatan", () => {
    expect(gabungAlasan("PO", " turun 20% ")).toBe("PO — turun 20%");
    expect(gabungAlasan("Mesin", "")).toBe("Mesin");
    expect(pecahAlasan("PO — turun 20%")).toEqual({ k: "PO", catatan: "turun 20%" });
    expect(pecahAlasan("PO turun")).toEqual({ k: null, catatan: "PO turun" });
    expect(alasanValid("Material")).toBe(true);
    expect(alasanValid("")).toBe(false);
    expect(alasanValid("Problem")).toBe(false);
  });
});
