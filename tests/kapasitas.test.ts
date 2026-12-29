import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { bacaKapasitas } from "../src/lib/kapasitasXlsx";
import { hariKerjaNormal, indukHarian, pcsJamMolding, pcsPerJam, selKapasitas } from "../src/lib/kapasitas";

const buf = (f: string) => {
  const b = readFileSync(`public/template/${f}`);
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
};

describe("kapasitas", () => {
  it("menghitung pcs/jam dari isian per 1/8/12 jam dan dari CT x cavity", () => {
    expect(pcsPerJam(64000, 8)).toBe(8000);
    expect(pcsPerJam(8000, 1)).toBe(8000);
    expect(pcsPerJam(null, 8)).toBeNull();
    expect(Math.round(pcsJamMolding(7, "4/4")!)).toBe(2057);
    expect(pcsJamMolding(10, "3/4")).toBe(1080);
    expect(pcsJamMolding(null, "3/4")).toBeNull();
  });

  it("target harian hanya di hari kerja, Sabtu ikut kalau ada hasil", () => {
    expect(hariKerjaNormal("2026-12-05")).toBe(false); // Sabtu
    expect(hariKerjaNormal("2026-12-07")).toBe(true);
    const c = selKapasitas("2026-12", [{ id: 1, aktif: true, type: "627 JD1", kapHari: 100000 }], (_id, d) => d === "2026-12-05");
    expect(c.length).toBe(24); // 23 hari kerja + 1 Sabtu lembur
    expect(c.every((x) => x.qty === 100000)).toBe(true);
    const ih = indukHarian(2300, ["2026-12-04", "2026-12-05", "2026-12-07"], hariKerjaNormal);
    expect(ih).toEqual([1150, 0, 1150]);
  });

  it("membaca template Press", async () => {
    const d = await bacaKapasitas(buf("kapasitas-press.xlsx"));
    expect(d.jenis).toBe("press");
    if (d.jenis !== "press") return;
    expect(d.press.length).toBe(20);
    expect(d.press[0]).toMatchObject({ mc: "MC01", pcs_jam: 3200, jam_hari: 13 });
  });

  it("membaca template Molding: baris tanpa MC dilewati", async () => {
    const d = await bacaKapasitas(buf("kapasitas-molding.xlsx"));
    expect(d.jenis).toBe("molding");
    if (d.jenis !== "molding") return;
    expect(d.molding.length).toBe(0);
  });

  it("membaca template Barrel & Washing sekaligus", async () => {
    const d = await bacaKapasitas(buf("konversi-barrel-washing.xlsx"));
    expect(d.jenis).toBe("barel");
    if (d.jenis !== "barel") return;
    expect(d.type.length).toBe(44);
    expect(d.type.find((t) => t.type === "627-J" && t.d === "D1")).toMatchObject({ qty_kakei: 21600, qty_jiki: 21600 });
    expect(d.line.map((l) => l.line)).toEqual(["kakei", "jiki"]);
    expect(Math.round(d.line[0].mc_jam * d.line[0].jam_hari)).toBe(150);
    expect(d.wash?.type.length).toBe(47);
  });
});
