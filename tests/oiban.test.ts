import { describe, expect, it } from "vitest";
import { parseTempel, rentangOiban, teksRentang } from "@/lib/press/oibanParse";

describe("oiban Press", () => {
  it("rentang oiban", () => {
    expect(rentangOiban("325-333")).toEqual([325, 326, 327, 328, 329, 330, 331, 332, 333]);
    expect(rentangOiban("340, 325-327 326")).toEqual([325, 326, 327, 340]);
    expect(() => rentangOiban("333-325")).toThrow();
    expect(() => rentangOiban("abc")).toThrow();
    expect(teksRentang([330, 325, 326, 327, 340])).toBe("325-327, 330, 340");
  });

  it("tempel dari sistem dengan judul kolom", () => {
    const t = "ITEMID\tITEM NAME\tQTY\tUNIT\tLOTNUMBER\tOIBAN\tA\nSPCC-629-J*KD1\t629-J D1\t12000\tPCS\t312609043\t325\tx\nSPCC-629-J*KD1\t629-J D1\t12,000\tPCS\t312609043\t326\tx\n";
    const r = parseTempel(t);
    expect(r.salah).toEqual([]);
    expect(r.rows).toEqual([
      { item: "629-J D1", item_id: "SPCC-629-J*KD1", lot: "312609043", oiban: 325, qty: 12000 },
      { item: "629-J D1", item_id: "SPCC-629-J*KD1", lot: "312609043", oiban: 326, qty: 12000 },
    ]);
  });

  it("tempel tanpa judul memakai urutan kolom sistem", () => {
    const r = parseTempel("SPCC-629-J*KD1\t629-J D1\t12000\tPCS\t312609043\t333\nrusak");
    expect(r.rows).toHaveLength(1);
    expect(r.rows[0].oiban).toBe(333);
    expect(r.salah).toHaveLength(1);
  });
});
