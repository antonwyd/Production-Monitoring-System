import { describe, expect, it } from "vitest";
import { gabungPerMc, rekapType, ringkasMolding, stokPerType, stokTypeSebelum, typeAktif, type HasilMolding, type TypeMc } from "@/lib/molding/logic";
import type { Mesin } from "@/lib/press/logic";

const mc = (id: number): Mesin => ({ id, kode: `MC${String(id).padStart(2, "0")}`, jenis: null, type_utama: null, std_pcs_jam: null, berat_pcs_gram: null, aktif: true });
const riwayat: TypeMc[] = [
  { mesin_id: 1, berlaku_mulai: "2026-11-01", type: "A" },
  { mesin_id: 1, berlaku_mulai: "2026-12-10", type: "B" },
  { mesin_id: 2, berlaku_mulai: "2026-12-01", type: "C" },
];
const h = (mesin_id: number, tanggal: string, type: string, pcs_ok: number, extra: Partial<HasilMolding> = {}): HasilMolding => ({
  mesin_id,
  tanggal,
  type,
  pcs_ok,
  jam_jalan: 8,
  jam_ot: 0,
  mc_status: "running",
  penyebab: null,
  kategori_4m: null,
  catatan: null,
  diinput_oleh: "t",
  ...extra,
});

describe("Molding: type aktif per MC", () => {
  it("memakai riwayat terakhir yang sudah berlaku", () => {
    expect(typeAktif(riwayat, 1, "2026-12-09")?.type).toBe("A");
    expect(typeAktif(riwayat, 1, "2026-12-10")?.type).toBe("B");
    expect(typeAktif(riwayat, 2, "2026-11-30")).toBeNull();
  });
});

describe("Molding: hari ganti type", () => {
  const hasil = [h(1, "2026-12-10", "A", 300, { jam_jalan: 3 }), h(1, "2026-12-10", "B", 500, { jam_jalan: 5 }), h(2, "2026-12-10", "C", 900)];
  it("menggabungkan 2 type jadi satu baris per MC untuk plan vs actual", () => {
    const g = gabungPerMc(hasil);
    expect(g).toHaveLength(2);
    const m1 = g.find((x) => x.mesin_id === 1)!;
    expect(m1.pcs_ok).toBe(800);
    expect(m1.jam_jalan).toBe(8);
    expect(m1.type).toBe("A + B");
  });
  it("ringkasan per MC memakai plan PPIC", () => {
    const plan = [
      { mesin_id: 1, tanggal: "2026-12-10", qty: 1000, type: "B" },
      { mesin_id: 2, tanggal: "2026-12-10", qty: 900, type: "C" },
    ];
    const rows = ringkasMolding("2026-12", "2026-12-10", 8, [mc(1), mc(2)], riwayat, plan, plan, hasil);
    expect(rows[0].actualSd).toBe(800);
    expect(rows[0].status).toBe("loss");
    expect(rows[1].status).toBe("on");
    expect(rows[0].mesin.type_utama).toBe("B");
  });
  it("rekap per type memisahkan qty tiap type", () => {
    const r = rekapType("2026-12", "2026-12-31", [mc(1), mc(2)], riwayat, [{ mesin_id: 1, tanggal: "2026-12-10", qty: 1000, type: null }], hasil);
    expect(r.find((x) => x.type === "A")!.actual).toBe(300);
    expect(r.find((x) => x.type === "B")!.actual).toBe(500);
    expect(r.find((x) => x.type === "B")!.plan).toBe(1000);
  });
});

describe("Molding: stok per type", () => {
  it("First + Result - Kirim QA, dibawa ke bulan berikutnya", () => {
    const awal = [{ bulan: "2026-11", type: "A", qty: 100 }];
    const hasil = [
      { tanggal: "2026-11-05", type: "A", pcs_ok: 1000 },
      { tanggal: "2026-12-02", type: "A", pcs_ok: 500 },
    ];
    const kirim = [
      { tanggal: "2026-11-06", type: "A", qty: 600 },
      { tanggal: "2026-12-03", type: "A", qty: 200 },
    ];
    const [a] = stokPerType("2026-12", awal, hasil, kirim);
    expect(a.awal).toBe(500);
    expect(a.sumber).toBe("bawaan");
    expect(a.akhir).toBe(800);
    expect(stokTypeSebelum(a, "2026-12-03")).toBe(1000);
    const opname = stokPerType("2026-12", [...awal, { bulan: "2026-12", type: "A", qty: 50 }], hasil, kirim)[0];
    expect(opname.awal).toBe(50);
    expect(opname.sumber).toBe("opname");
  });
});
