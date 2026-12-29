import { describe, expect, it } from "vitest";
import { perType, stokAwalBulan, stokBulanan, stokSebelum } from "@/lib/press/stok";
import type { Mesin } from "@/lib/press/logic";

const mc = (id: number, kode: string, type: string): Mesin => ({ id, kode, jenis: "SD", type_utama: type, std_pcs_jam: null, berat_pcs_gram: null, aktif: true, jam_plan_hari: 13 });

describe("stok Press (Excel Control Daily Production)", () => {
  const mesin = [mc(1, "MC01", "625 HD1"), mc(2, "MC05", "625 HD1")];
  it("last stock = first stock + result - out to Barrel", () => {
    const rows = stokBulanan(
      "2026-12",
      "2026-12-03",
      mesin,
      [{ mesin_id: 1, tanggal: "2026-12-01", qty: 24000, type: "625 HD1" }, { mesin_id: 1, tanggal: "2026-12-02", qty: 24000, type: "625 HD1" }],
      [{ bulan: "2026-12", mesin_id: 1, type: "625 HD1", qty: 984000 }],
      [{ mesin_id: 1, tanggal: "2026-12-01", pcs_ok: 24000, jam_jalan: 13 }, { mesin_id: 1, tanggal: "2026-12-02", pcs_ok: 20000, jam_jalan: 13 }],
      [{ tanggal: "2026-12-02", mesin_id: 1, type: "625 HD1", qty: 216000 }],
    );
    const r = rows[0];
    expect(r.awal).toBe(984000);
    expect(r.result).toBe(44000);
    expect(r.kirim).toBe(216000);
    expect(r.akhir).toBe(984000 + 44000 - 216000);
    expect(r.balance).toBe(44000 - 48000);
    expect(r.jam).toBe(26);
    expect(stokSebelum(r, "2026-12-02")).toBe(1008000);
    expect(rows[1].sumber).toBe("kosong");
    expect(perType(rows)[0]).toMatchObject({ type: "625 HD1", mc: ["MC01", "MC05"], akhir: r.akhir });
  });

  it("stok awal bulan berikut = stok akhir bulan lalu, kecuali ada stock opname", () => {
    const awal = [{ bulan: "2026-12", mesin_id: 1, type: null, qty: 1000 }];
    const hasil = [{ mesin_id: 1, tanggal: "2026-12-10", pcs_ok: 500 }];
    const kirim = [{ tanggal: "2026-12-11", mesin_id: 1, type: null, qty: 300 }];
    expect(stokAwalBulan("2027-01", [1], awal, hasil, kirim).get(1)).toMatchObject({ qty: 1200, sumber: "bawaan" });
    expect(stokAwalBulan("2027-02", [1], awal, hasil, kirim).get(1)).toMatchObject({ qty: 1200, sumber: "bawaan" });
    const opname = [...awal, { bulan: "2027-01", mesin_id: 1, type: null, qty: 999 }];
    expect(stokAwalBulan("2027-01", [1], opname, hasil, kirim).get(1)).toMatchObject({ qty: 999, sumber: "opname" });
  });
});
