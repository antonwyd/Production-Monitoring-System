import { describe, expect, it } from "vitest";
import {
  analisisManpower,
  planIndukBaris,
  susunIsian,
  susunManpower,
} from "@/lib/ppic/manpower";
import type { PvaSection } from "@/lib/ppic/aktual";
import type { SelInduk } from "@/lib/planInduk";

const sel: SelInduk[] = [
  { section: "press", kelompok: "metal", part: "", d: "", qty: 10000, urut: 0 },
  {
    section: "press",
    kelompok: "metal",
    part: "627 -J*KD",
    d: "D1",
    qty: 9999,
    urut: 1,
  },
  {
    section: "senbetsu",
    kelompok: "metal",
    part: "",
    d: "",
    qty: 800,
    urut: 0,
  },
  {
    section: "senbetsu",
    kelompok: "shield",
    part: "",
    d: "",
    qty: 200,
    urut: 0,
  },
  {
    section: "senbetsu",
    kelompok: "plastic",
    part: "",
    d: "",
    qty: 500,
    urut: 0,
  },
  { section: "wash", kelompok: "metal", part: "", d: "", qty: 2000, urut: 0 },
];
const pva = [
  {
    section: "press",
    rinci: [
      {
        kunci: "press",
        nama: "Press",
        planBulan: null,
        actual: 9000,
        mcJalan: 18,
        mcTotal: 20,
        orang: null,
      },
    ],
  },
  {
    section: "senbetsu",
    rinci: [
      {
        kunci: "senbetsu-iron",
        nama: "Senbetsu Iron",
        planBulan: null,
        actual: 1100,
        mcJalan: null,
        mcTotal: null,
        orang: { jumlah: 2, jamNormal: 300, jamOt: 20 },
      },
    ],
  },
] as unknown as PvaSection[];

describe("Laporan Plan & Actual manpower", () => {
  it("plan dari baris total kelompok; Shield ikut Iron", () => {
    expect(planIndukBaris(sel, "press", null)).toBe(10000);
    expect(planIndukBaris(sel, "senbetsu", "iron")).toBe(1000);
    expect(planIndukBaris(sel, "senbetsu", "plastic")).toBe(500);
  });

  it("uji konsistensi: plan 10.000, actual 9.000 = 90%, gap -1.000; produktivitas = pcs ÷ jam", () => {
    const L = susunManpower({
      sel,
      pva,
      hariKerja: 20,
      input: [
        {
          baris: "press",
          plan_mc: 20,
          plan_operator: 2,
          plan_jam_normal: null,
          plan_jam_ot: 40,
          act_mc: null,
          act_operator: 2,
          act_jam_normal: 300,
          act_jam_ot: 0,
          act_pcs: null,
          catatan: null,
        },
        {
          baris: "wash_iron",
          plan_mc: null,
          plan_operator: 1,
          plan_jam_normal: 100,
          plan_jam_ot: null,
          act_mc: null,
          act_operator: 1,
          act_jam_normal: 100,
          act_jam_ot: 0,
          act_pcs: 2200,
          catatan: "Line 2",
        },
      ],
    });
    const p = L.rows.find((r) => r.k === "press")!;
    expect(p.plan.pcs.v).toBe(10000);
    expect(p.plan.jamNormal).toEqual({ v: 320, asal: "rumus" }); // 2 org × 20 hari × 8 jam
    expect(p.plan.jamTotal).toBe(360);
    expect(p.plan.produktivitas).toBeCloseTo(10000 / 360);
    expect(p.act.ach).toBeCloseTo(0.9);
    expect(p.act.gap).toBe(-1000);
    expect(p.act.mc).toEqual({ v: 18, asal: "data" });
    expect(p.act.produktivitas).toBeCloseTo(30);
    const s = L.rows.find((r) => r.k === "senbetsu_iron")!;
    expect(s.act.operator).toEqual({ v: 2, asal: "data" });
    expect(s.act.jamTotal).toBe(320);
    expect(s.act.ach).toBeCloseTo(1.1);
    const w = L.rows.find((r) => r.k === "wash_iron")!;
    expect(w.act.pcs).toEqual({ v: 2200, asal: "input" });
    expect(w.catatan).toBe("Line 2");
    expect(L.total.planOperator).toBe(3);
    expect(L.total.actJamTotal).toBe(300 + 320 + 100);
    expect(analisisManpower(L).join(" ")).toContain(
      "Operator plan belum diisi PPIC: Senbetsu Iron",
    );
  });

  it("Press disembunyikan untuk role yang tidak boleh", () => {
    const L = susunManpower({
      sel,
      pva,
      hariKerja: 20,
      input: [],
      boleh: (s) => s !== "press",
    });
    expect(L.rows.some((r) => r.k === "press")).toBe(false);
    const I = susunIsian({ pva, input: [], boleh: (s) => s !== "press" });
    expect(I.some((r) => r.k === "press")).toBe(false);
    expect(I.find((r) => r.k === "senbetsu_iron")!.otomatis.act_operator).toBe(
      "2",
    );
  });
});

describe("Lembur otomatis", () => {
  it("plan = plan pcs ÷ pcs/jam bulan lalu − jam normal; actual dari input harian", () => {
    const pv = [
      {
        section: "press",
        rinci: [
          {
            kunci: "press",
            nama: "Press",
            planBulan: null,
            actual: 9000,
            mcJalan: 18,
            mcTotal: 20,
            orang: null,
            jamOt: 12,
          },
        ],
      },
    ] as unknown as PvaSection[];
    const L = susunManpower({
      sel,
      pva: pv,
      hariKerja: 20,
      prodLalu: new Map([["press", 25]]),
      input: [
        {
          baris: "press",
          plan_mc: null,
          plan_operator: 2,
          plan_jam_normal: null,
          plan_jam_ot: null,
          act_mc: null,
          act_operator: null,
          act_jam_normal: null,
          act_jam_ot: null,
          act_pcs: null,
          catatan: null,
        },
      ],
    });
    const p = L.rows.find((r) => r.k === "press")!;
    // 10.000 ÷ 25 = 400 jam dibutuhkan − 320 jam normal = 80 jam lembur
    expect(p.plan.jamOt).toEqual({ v: 80, asal: "rumus" });
    expect(p.act.jamOt).toEqual({ v: 12, asal: "data" });
    const L2 = susunManpower({
      sel,
      pva: pv,
      hariKerja: 20,
      prodLalu: new Map([["press", 100]]),
      input: [
        {
          baris: "press",
          plan_mc: null,
          plan_operator: 2,
          plan_jam_normal: null,
          plan_jam_ot: 5,
          act_mc: null,
          act_operator: null,
          act_jam_normal: null,
          act_jam_ot: null,
          act_pcs: null,
          catatan: null,
        },
      ],
    });
    expect(L2.rows[0].plan.jamOt).toEqual({ v: 5, asal: "input" });
  });
});
