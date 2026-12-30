import { describe, expect, it } from "vitest";
import { kunciItem, qtyStandar } from "@/lib/oibanKunci";

const std = Object.fromEntries(
  [
    ["629-J D1", 12000],
    ["625-H D2", 12000],
    ["688A-H D1", 6000],
    ["608-JCL-D1", 24000],
    ["6900T1X", 6000],
    ["696T12ZZ", 6000],
  ].map(([k, v]) => [kunciItem(k as string), v as number]),
);

describe("standar packing per oiban", () => {
  it("cocok dengan berbagai penulisan type Press", () => {
    expect(qtyStandar(std, "629 JD1")).toBe(12000);
    expect(qtyStandar(std, "629-J D1")).toBe(12000);
    expect(qtyStandar(std, "SPCC-629-J*KD1")).toBe(12000);
    expect(qtyStandar(std, "625 HD2")).toBe(12000);
    expect(qtyStandar(std, "688 HD1")).toBe(6000);
    expect(qtyStandar(std, "608JCL-1-J D1")).toBeNull();
    expect(qtyStandar(std, "608-JCL D1")).toBe(24000);
  });
  it("cocok dengan type Molding", () => {
    expect(qtyStandar(std, "6900 T1X")).toBe(6000);
    expect(qtyStandar(std, "696T12ZZ")).toBe(6000);
    expect(qtyStandar(std, "605-4")).toBeNull();
    expect(qtyStandar(std, "")).toBeNull();
  });
});
