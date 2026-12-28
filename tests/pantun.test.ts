import { describe, expect, it } from "vitest";
import { KAMUS_BIJAK, KAMUS_JENAKA, KAMUS_KEHIDUPAN, KAMUS_SEMANGAT, KAMUS_TEBAK, KAMUS_ULTAH } from "../src/lib/kamus";
import { PESAN_AKTIF, jenisKelamin, pesanKirim, pilihIsi, urutNomor } from "../src/lib/pantun";

const tgl = (awal: string, i: number) => new Date(Date.parse(awal + "T00:00:00Z") + i * 86400000).toISOString().slice(0, 10);
const DAFTAR = { kehidupan: KAMUS_KEHIDUPAN, semangat: KAMUS_SEMANGAT, jenaka: KAMUS_JENAKA, bijak: KAMUS_BIJAK, tebak: KAMUS_TEBAK.map((t) => t.q) };

describe("kamus kata-kata harian (v7.3)", () => {
  it("tiap daftar minimal 80 isi, tidak ada yang dobel, pantun/bijak 4 baris, ucapan ulang tahun punya {nama}", () => {
    for (const xs of Object.values(DAFTAR)) {
      expect(xs.length).toBeGreaterThanOrEqual(80);
      expect(new Set(xs).size).toBe(xs.length);
    }
    for (const p of [...KAMUS_KEHIDUPAN, ...KAMUS_SEMANGAT, ...KAMUS_JENAKA, ...KAMUS_BIJAK]) expect(p.split("\n")).toHaveLength(4);
    for (const t of KAMUS_TEBAK) expect(t.a.trim()).not.toBe("");
    for (const u of KAMUS_ULTAH) expect(u).toContain("{nama}");
    const semua = Object.values(DAFTAR).flat();
    expect(new Set(semua).size).toBe(semua.length);
  });
});

describe("pesan setelah kirim", () => {
  it("Senin kehidupan, Selasa semangat, Rabu jenaka, Kamis bijak, Jumat tebakan, Sabtu/Minggu kosong", () => {
    const tema = Array.from({ length: 7 }, (_, i) => pilihIsi("201001", tgl("2026-11-02", i)).tema ?? null);
    expect(tema).toEqual(["kehidupan", "semangat", "jenaka", "bijak", "tebak", null, null]);
    expect(pesanKirim("P", "201001", "2026-11-07").pesan).toBe("");
    expect(pesanKirim("L", "201001", "2026-11-08")).toEqual({ pesan: "" });
    const r = pilihIsi("201001", "2026-11-06");
    expect(KAMUS_TEBAK.map((t) => t.q)).toContain(r.pesan);
    expect(r.jawab).toBeTruthy();
  });
  it("laki-laki, perempuan, dan yang jenis kelaminnya kosong dapat isi dari daftar yang sama", () => {
    for (let u = 0; u < 5; u++) {
      const d = tgl("2026-12-07", u);
      expect(pilihIsi("x", d, "L", 7).pesan).toBe(pilihIsi("x", d, "P", 7).pesan);
      expect(pilihIsi("x", d, "", 7).pesan).toBe(pilihIsi("x", d, "P", 7).pesan);
      expect(pilihIsi("x", d, "L", 7).sholat).toBeUndefined();
    }
  });
  it("satu orang tidak dapat isi yang sama sebelum daftar habis", () => {
    for (const [i, tema] of ["kehidupan", "semangat", "jenaka", "bijak", "tebak"].entries()) {
      const xs = DAFTAR[tema as keyof typeof DAFTAR];
      const isi = Array.from({ length: xs.length }, (_, w) => pilihIsi("201001", tgl("2026-12-07", i + w * 7), "L", 12).pesan);
      expect(new Set(isi).size).toBe(xs.length);
    }
  });
  it("80 orang campur laki-laki/perempuan di hari yang sama dapat isi berbeda, setiap hari kerja selama setahun", () => {
    for (let d = 0; d < 365; d++) {
      const date = tgl("2026-12-07", d);
      const isi = Array.from({ length: 80 }, (_, u) => pilihIsi(`nik${u}`, date, u % 2 ? "L" : "P", u).pesan);
      if (!isi[0]) continue;
      expect(new Set(isi).size).toBe(80);
    }
  });
  it("nomor urut: QA dulu (urut NIK), perbantuan di belakang, semua unik", () => {
    const members = ["Budi", "Ani", "Rahayu", "Cici"];
    const nik = { Budi: "201005", Ani: "201001", Rahayu: "190001", Cici: "201003" } as Record<string, string>;
    const section = { Rahayu: "Barrel", Budi: "QA", Ani: "QA", Cici: "" } as Record<string, string>;
    expect(members.map((m) => urutNomor(m, members, nik, section))).toEqual([2, 0, 3, 1]);
    expect(urutNomor("Orang Lain", members, nik, section)).toBeUndefined();
  });
  it("membaca isi kolom jenis kelamin", () => {
    expect(jenisKelamin("L")).toBe("L");
    expect(jenisKelamin(" Perempuan ")).toBe("P");
    expect(jenisKelamin("wanita")).toBe("P");
    expect(jenisKelamin("")).toBe("");
  });
});

describe("kamus habis: otomatis", () => {
  it("putaran berikutnya diacak otomatis, tetap tidak ada yang kembar di hari yang sama", async () => {
    const { mingguKamus, statusKamus } = await import("../src/lib/pantun");
    // Senin 82 minggu setelah mulai: putaran kedua untuk kehidupan (80 isi)
    const senin = tgl("2026-12-07", 82 * 7);
    expect(mingguKamus(senin)).toBe(82);
    const isi = Array.from({ length: 80 }, (_, u) => pilihIsi(`n${u}`, senin, "P", u).pesan);
    expect(new Set(isi).size).toBe(80);
    // satu orang dalam putaran kedua juga tidak berulang, dan urutannya beda dengan putaran pertama
    const p1 = Array.from({ length: 80 }, (_, w) => pilihIsi("a", tgl("2026-12-07", w * 7), "P", 3).pesan);
    const p2 = Array.from({ length: 80 }, (_, w) => pilihIsi("a", tgl("2026-12-07", (80 + w) * 7), "P", 3).pesan);
    expect(new Set(p2).size).toBe(80);
    expect(p2).not.toEqual(p1);
    // status: awal banyak sisa, mendekati habis -> perluBaru
    expect(statusKamus("2026-12-07").every((x) => !x.perluBaru)).toBe(true);
    const dekat = statusKamus(tgl("2026-12-07", 72 * 7)).find((x) => x.tema === "kehidupan")!;
    expect(dekat.sisaMinggu).toBe(7);
    expect(dekat.perluBaru).toBe(true);
    expect(statusKamus(tgl("2026-12-07", 90 * 7)).find((x) => x.tema === "kehidupan")!.sisaMinggu).toBe(0);
  });
});

describe("v7.7: pesan setelah kirim dimatikan", () => {
  it("pesanKirim kosong untuk semua orang selama PESAN_AKTIF = false", () => {
    expect(PESAN_AKTIF).toBe(false);
    for (let d = 0; d < 7; d++) expect(pesanKirim("P", "201001", tgl("2026-12-28", d), 3)).toEqual({ pesan: "" });
  });
});
