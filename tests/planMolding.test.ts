import { readFileSync, existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { bacaTempelMolding, kunciBaris, kunciType, planPerMc, type PlanTypeCell, type TypeMc } from "@/lib/molding/logic";
import type { Mesin } from "@/lib/press/logic";

describe("plan Molding per type", () => {
  it("membaca format Excel PPIC (No | Part | CT | Cavity | Plan | tgl...)", () => {
    const teks = [
      "No\tPart Name\t\t\"Actual Cycle\n Time\"\tCavity\t\tPlan Molding December  2026",
      "1\t6800 T1X\t\t10\t3/4\tPlan\t0\t0\t0",
      "\t\t\t\t\tActual\t\t\t",
      "\t\t\t\t\tBalance\t0\t0\t0",
      "2\t6900 T1X\t\t8.2\t2/4\tPlan\t18,000\t18,000\t12,000",
      "19\t608-X3\t\t7\t4/4\tPlan\t9,800\t49,000\t49,000",
      "20\t608-X3\t\t7\t1/4\tPlan\t0\t0\t0",
      "TOTAL\t\t\t\t\t\t0\t0\t0",
    ].join("\n");
    const r = bacaTempelMolding(teks, 3);
    expect(r.map((x) => x.type)).toEqual(["6800 T1X", "6900 T1X", "608-X3", "608-X3"]);
    expect(r[1]).toEqual({ type: "6900 T1X", cavity: "2/4", ct: 8.2, qty: [18000, 18000, 12000] });
    expect(kunciBaris(r.map((x) => x.type))).toEqual(["6800 T1X", "6900 T1X", "608-X3", "608-X3 #2"]);
  });

  it("membaca format sederhana Type | tgl", () => {
    expect(bacaTempelMolding("698\t4.800\t24.000", 2)).toEqual([{ type: "698", cavity: null, ct: null, qty: [4800, 24000] }]);
  });

  it("file PPIC Desember 2026: 35 baris, total 2.172.400", () => {
    if (!existsSync("/tmp/mold.tsv")) return;
    const r = bacaTempelMolding(readFileSync("/tmp/mold.tsv", "utf8"), 31);
    expect(r.length).toBe(35);
    expect(r.reduce((a, x) => a + x.qty.reduce((b, y) => b + y, 0), 0)).toBe(2172400);
  });

  it("plan per type dibagi rata ke MC yang menjalankan type itu", () => {
    const mesin = [{ id: 1, kode: "MC02" }, { id: 2, kode: "MC03" }, { id: 3, kode: "MC04" }] as Mesin[];
    const riwayat: TypeMc[] = [
      { mesin_id: 1, berlaku_mulai: "2026-12-01", type: "608-X3" },
      { mesin_id: 2, berlaku_mulai: "2026-12-01", type: "608 X3" },
      { mesin_id: 3, berlaku_mulai: "2026-12-02", type: "698" },
    ];
    const cells: PlanTypeCell[] = [
      { baris: "608-X3", type: "608-X3", cavity: "4/4", ct: 7, tanggal: "2026-12-01", qty: 40000 },
      { baris: "608-X3 #2", type: "608-X3", cavity: "1/4", ct: 7, tanggal: "2026-12-01", qty: 10000 },
      { baris: "698", type: "698", cavity: "3/4", ct: 9, tanggal: "2026-12-01", qty: 4800 },
    ];
    const p = planPerMc(cells, mesin, riwayat);
    expect(p).toEqual([
      { mesin_id: 1, tanggal: "2026-12-01", qty: 25000, type: "608-X3" },
      { mesin_id: 2, tanggal: "2026-12-01", qty: 25000, type: "608-X3" },
    ]);
    expect(kunciType("EWC 0608X")).toBe(kunciType("EWC0608X"));
  });
});
