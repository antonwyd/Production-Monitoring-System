import { describe, expect, it } from "vitest";
import { buatRiwayat, cekLot, mirip } from "../src/lib/lotCheck";

const hist = buatRiwayat([
  { part: "629-J", lot: "312607033" },
  { part: "6900-J", lot: "012606033" },
  { part: "6800-J", lot: "012606095" },
  { part: "688A-H", lot: "312607033" },
]);
const iron = (part: string, lot: string, category = "Senbetsu Iron Cage") => ({ category, part, type: "D1", lot });

describe("cek lot halaman leader", () => {
  it("mirip: satu angka beda atau dua angka tertukar", () => {
    expect(mirip("321607033", "312607033")).toBe(true);
    expect(mirip("010606033", "012606033")).toBe(true);
    expect(mirip("312607033", "312607033")).toBe(false);
    expect(mirip("312608041", "312607033")).toBe(false);
  });
  it("lot yang sudah dikenal untuk part itu: tidak ada catatan", () => {
    expect(cekLot([iron("629-J", "312607033")], "2026-11-20", hist)).toEqual([]);
    expect(cekLot([iron("688A -H*KD", "312607033")], "2026-11-20", hist)).toEqual([]);
  });
  it("part Jepang dengan lot 31 = salah", () => {
    const r = cekLot([iron("6800-J", "312606095")], "2026-11-20", hist);
    expect(r[0]).toMatchObject({ i: 0, err: true });
    expect(r[0].msg).toContain("harus 01");
  });
  it("awalan tidak dikenal, bulan salah, lot dari masa depan", () => {
    expect(cekLot([iron("629-J", "322606028")], "2026-11-20", hist)[0].err).toBe(true);
    expect(cekLot([iron("629-J", "312689041")], "2026-11-30", hist)[0].msg).toContain("bulan");
    expect(cekLot([iron("629-J", "312612041")], "2026-11-30", hist)[0].msg).toContain("lebih baru");
    expect(cekLot([iron("6902-J", "018607032")], "2026-11-17", hist)[0].err).toBe(true);
  });
  it("salah ketik tertukar (Mita 3216.. vs 3126..) = perlu dicek dengan saran", () => {
    const r = cekLot([iron("629-J", "312607034"), iron("629-J", "321607033")], "2026-11-20", hist);
    expect(r[0]).toMatchObject({ i: 0, err: false });
    expect(r[1].err).toBe(true); // awalan 32 tidak dikenal
    const t = cekLot([iron("6900-J", "010606033")], "2026-11-24", hist);
    expect(t[0].err).toBe(false);
    expect(t[0].msg).toContain("012606033");
  });
  it("plastik harus 33/30", () => {
    expect(cekLot([{ category: "Senbetsu Plastik Cage", part: "684T12L", lot: "312604010" }], "2026-11-17", hist)[0].err).toBe(true);
    expect(cekLot([{ category: "PF Plastik", part: "684T12L", lot: "332604010" }], "2026-11-17", hist)[0].err).toBe(false);
  });
});
