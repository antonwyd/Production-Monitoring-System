import { describe, expect, it } from "vitest";
import { angkaSel, bacaTempelanBulan, nomorMc, pecahTabel } from "@/lib/press/tempel";

describe("tempel dari Excel", () => {
  it("angka sel", () => {
    expect(angkaSel("24.000")).toBe(24000);
    expect(angkaSel("24,000")).toBe(24000);
    expect(angkaSel(" - ")).toBe(0);
    expect(angkaSel("")).toBe(0);
  });
  it("nomor MC", () => {
    expect(nomorMc("MC01")).toBe(1);
    expect(nomorMc("mc 12")).toBe(12);
    expect(nomorMc("7")).toBe(7);
    expect(nomorMc("TOTAL")).toBeNull();
  });
  it("pecah tabel buang baris kosong di akhir", () => {
    expect(pecahTabel("a\tb\r\nc\td\r\n\t\n")).toEqual([
      ["a", "b"],
      ["c", "d"],
    ]);
  });
  it("satu bulan: MC + type + qty, judul dan total dilewati", () => {
    const t = ["MC\tType\t1\t2\t3\tTotal", "MC01\t627-J D1\t24.000\t\t24.000\t48.000", "2\t\t1000\t2000\t3000", "MC99\tX\t1", "Total\t\t25000"].join("\n");
    const r = bacaTempelanBulan(t, ["MC01", "MC02"], 3);
    expect(r.baris).toEqual([
      { kode: "MC01", type: "627-J D1", qty: [24000, 0, 24000] },
      { kode: "MC02", type: null, qty: [1000, 2000, 3000] },
    ]);
    expect(r.dilewati).toBe(2);
    expect(r.tidakDikenal).toEqual(["MC99"]);
  });
  it("type berbentuk angka dikenali dari daftar type", () => {
    const r = bacaTempelanBulan("MC02\t698\t500\t600", ["MC02"], 2, ["698"]);
    expect(r.baris[0]).toEqual({ kode: "MC02", type: "698", qty: [500, 600] });
  });
});
