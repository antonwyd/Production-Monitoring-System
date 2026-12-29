import { describe, expect, it } from "vitest";
import { pctSetting, qtyCek, qtyDikonfirmasi } from "../src/lib/qtyCheck";

const std = { "PF Iron Cage|627-J|D1": [6125, 8099] as [number, number], "Seiretsu Iron Cage|626-J|D1": [6324, 0] as [number, number] };

describe("qtyCek", () => {
  it("MC row uses Std MC per MC minute", () => {
    const c = qtyCek({ category: "PF Iron Cage", part: "627-J", type: "D1", normalQty: 8099, mcMin: 60 }, std, true)!;
    expect(c.pct).toBe(100);
    expect(c.lvl).toBe(0);
  });
  it("yellow above 130%, red above 200%", () => {
    expect(qtyCek({ category: "PF Iron Cage", part: "627-J", type: "D1", normalQty: 11000, mcMin: 60 }, std, true)!.lvl).toBe(1);
    const r = qtyCek({ category: "PF Iron Cage", part: "627-J", type: "D1", normalQty: 200000, mcMin: 480 }, std, true)!;
    expect(r.lvl).toBe(2);
    expect(r.pct).toBe(309);
  });
  it("non-MC row uses STKI per person minute incl. OT", () => {
    const c = qtyCek({ category: "Seiretsu Iron Cage", part: "626-J", type: "D1", normalQty: 50000, normalMin: 240, otQty: 10000, otMin: 60 }, std, false)!;
    expect(c.rate).toBe(12000);
    expect(c.lvl).toBe(1);
  });
  it("no standard or no minutes = no check", () => {
    expect(qtyCek({ category: "X", part: "Y", normalQty: 5, normalMin: 1 }, std, false)).toBeNull();
    expect(qtyCek({ category: "Seiretsu Iron Cage", part: "626-J", type: "D1", normalQty: 5 }, std, false)).toBeNull();
  });
  it("red needs retyped qty + reason", () => {
    const it0 = { category: "Seiretsu Iron Cage", part: "626-J", type: "D1", normalQty: 100000, normalMin: 60 };
    const c = qtyCek(it0, std, false);
    expect(qtyDikonfirmasi(it0, c)).toBe(false);
    expect(qtyDikonfirmasi({ ...it0, qtyUlang: "100000", qtyAlasan: "x" }, c)).toBe(false);
    expect(qtyDikonfirmasi({ ...it0, qtyUlang: "10000", qtyAlasan: "2 orang digabung" }, c)).toBe(false);
    expect(qtyDikonfirmasi({ ...it0, qtyUlang: "100000", qtyAlasan: "2 orang digabung" }, c)).toBe(true);
  });
  it("pctSetting reads 130 or 1.3", () => {
    expect(pctSetting(130, 0)).toBe(130);
    expect(pctSetting(1.3, 0)).toBe(130);
    expect(pctSetting("", 200)).toBe(200);
  });
});
