import { describe, expect, it } from "vitest";
import type { SelInduk } from "../src/lib/planInduk";
import {
  polaRouting,
  routingCsv,
  routingDariInduk,
  sectionDipakai,
} from "../src/lib/ppic/routing";

const s = (
  section: SelInduk["section"],
  kelompok: SelInduk["kelompok"],
  part: string,
  d: string,
  qty: number,
  urut: number,
): SelInduk => ({ section, kelompok, part, d, qty, urut });
// Data uji terkontrol: 1 part metal lewat Press -> Barrel -> Senbetsu, 1 plastic lewat Molding -> Senbetsu saja.
const sel = [
  s("press", "metal", "", "", 10000, 0),
  s("press", "metal", "627 -J*KD", "", 10000, 1),
  s("barel", "metal", "627 -J*KD", "D1", 6000, 2),
  s("barel", "metal", "627 -J*KD", "D2", 4000, 3),
  s("senbetsu", "metal", "627 -J*KD", "D1", 5800, 4),
  s("molding", "plastic", "608-X3", "", 500, 10),
  s("senbetsu", "plastic", "608-X3", "", 480, 11),
  s("drum_pf", "metal", "627 -J*KD", "D2", 0, 5),
];

describe("Routing dari Plan Induk", () => {
  const rows = routingDariInduk(sel);
  it("part hanya lewat section yang punya qty (tidak semua proses)", () => {
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({
      part: "627 -J",
      route: ["press", "barel", "senbetsu"],
    });
    expect(rows[0].qty).toEqual({ press: 10000, barel: 10000, senbetsu: 5800 });
    expect(rows[0].d.barel).toEqual({ D1: 6000, D2: 4000 });
    expect(rows[1]).toMatchObject({
      part: "608-X3",
      route: ["molding", "senbetsu"],
    });
    expect(rows[0].route).not.toContain("drum_pf");
  });
  it("pola, kolom, CSV", () => {
    expect(polaRouting(rows).map((p) => p.parts.length)).toEqual([1, 1]);
    expect(sectionDipakai(rows)).toEqual([
      "molding",
      "press",
      "barel",
      "senbetsu",
    ]);
    expect(routingCsv("2026-12", rows)).toContain(
      '"627 -J","Press > Barrel > Senbetsu","","10000","10000","5800"',
    );
  });
});
