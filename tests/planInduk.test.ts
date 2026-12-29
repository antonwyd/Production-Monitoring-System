import { describe, expect, it } from "vitest";
import { bacaTempelInduk, bandingkanPart, kunciPart, perPart, totalInduk } from "@/lib/planInduk";

// Potongan "PLAN PRODUCTION" Des 2026 (FR/PPC/02) seperti disalin dari Excel: sel gabungan jadi kosong.
const T = "\t";
const teks = [
  ["SECTION", "", "Molding", "Press", "Barrel", "Drum Pf", "Bowl Pf", "Seiretsu", "Senbetsu", "Wash", "FG", "Delivery"],
  ["METAL/Iron", "", "0", "8,396,000", "7,743,600", "0", "10,158,732", "151,200", "9,698,400", "9,698,400", "9,698,400", "10,022,400"],
  ["Plastic", "", "1,053,000", "0", "0", "0", "932,055", "0", "906,000", "906,000", "912,000", "930,000"],
  ["Shield", "", "0", "0", "0", "0", "0", "0", "0", "0", "0", "0"],
  ["Total Production", "", "1,053,000", "8,396,000", "7,743,600", "0", "11,090,787", "151,200", "10,604,000", "10,604,000", "10,610,000", "10,952,000"],
  ["6900 T1X", "", "318,000", "", "", "", "318,895", "0.0", "306,000", "306,000", "324,000", "330,000"],
  ["608-X3", "", "735,000", "", "", "", "613,160", "0.0", "600,000", "600,000", "588,000", "600,000"],
  ["625 -H*KD", "D1", "", "", "", "", "", "", "", "1,296,000", "1,344,000", ""],
  ["", "D2", "", "", "", "", "", "", "", "1,344,000", "1,344,000", ""],
  ["627 -J*KD", "D1", "", "6,652,800", "3,866,400", "", "4,929,452", "151,200", "4,838,400", "4,838,400", "4,838,400", "4,989,600"],
  ["", "D2", "", "1,743,200", "3,877,200", "", "5,229,280", "0", "4,860,000", "4,860,000", "4,860,000", "5,032,800"],
  ["625 -H*KD", "D1", "", "", "", "", "", "", "", "0", "0", ""],
  ["", "D2", "", "", "", "", "", "", "", "0", "0", ""],
].map((r) => r.join(T)).join("\n");

describe("plan induk PPIC", () => {
  it("membaca tabel FR/PPC/02 dari Excel", () => {
    const h = bacaTempelInduk(teks);
    expect(h.kolom).toHaveLength(10);
    expect(totalInduk(h.sel, "molding")).toBe(1053000);
    expect(totalInduk(h.sel, "press", "metal")).toBe(8396000);
    expect(totalInduk(h.sel, "seiretsu")).toBe(151200);
    const d2 = h.sel.find((x) => x.section === "press" && x.part === "627 -J*KD" && x.d === "D2");
    expect(d2?.qty).toBe(1743200);
    expect(h.sel.find((x) => x.section === "molding" && x.part === "608-X3")?.kelompok).toBe("plastic");
    // Blok abu-abu (625-H di Wash, muncul dua kali): kemunculan pertama = Plastic, kedua = Metal.
    expect(h.sel.find((x) => x.section === "wash" && x.part === "625 -H*KD" && x.d === "D1" && x.kelompok === "plastic")?.qty).toBe(1296000);
    expect(h.sel.find((x) => x.section === "wash" && x.part === "625 -H*KD" && x.d === "D1" && x.kelompok === "metal")?.qty).toBe(0);
    expect(h.pesan.length).toBeGreaterThan(0); // potongan ini sengaja tidak lengkap
  });

  it("mencocokkan ejaan type Press / Molding dengan plan induk", () => {
    expect(kunciPart("627 -J*KD", "D1")).toBe(kunciPart("627-J D1"));
    expect(kunciPart("688A -H*KD", "D2")).toBe(kunciPart("688A-H D2"));
    const h = bacaTempelInduk(teks);
    const c = bandingkanPart(perPart(h.sel, "press"), [
      { type: "627-J D1", qty: 6652800 },
      { type: "627-J D2", qty: 1700000 },
    ]);
    expect(c.find((x) => x.label === "627 -J*KD D2")?.selisih).toBe(-43200);
    expect(c.find((x) => x.label === "627 -J*KD D1")?.selisih).toBe(0);
  });

  it("tanpa baris judul memberi pesan", () => {
    expect(bacaTempelInduk("1\t2\t3").pesan[0]).toMatch(/judul/);
  });
});

it("file Plan Production Des 2026 lengkap: total tiap section sama dengan Excel", async () => {
  const { existsSync, readFileSync } = await import("node:fs");
  if (!existsSync("/tmp/induk/des.tsv")) return;
  const h = bacaTempelInduk(readFileSync("/tmp/induk/des.tsv", "utf8"));
  expect(h.pesan).toEqual([]);
  expect(totalInduk(h.sel, "wash", "plastic")).toBe(6748200);
  expect(totalInduk(h.sel, "bowl_pf")).toBe(22669411);
});

it("688A-H*KD (PPIC) sama dengan 688 HD2 (Press)", async () => {
  const { kunciPart } = await import("@/lib/planInduk");
  expect(kunciPart("688A -H*KD", "D2")).toBe(kunciPart("688 HD2"));
});
