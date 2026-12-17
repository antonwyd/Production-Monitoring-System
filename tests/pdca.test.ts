import { describe, expect, it } from "vitest";
import { langkah, syaratTutup, tahap, terlambat, type Masalah } from "../src/lib/press/pdca-logic";

const base: Masalah = {
  id: 1, proses: "press", mesin_id: 1, judul: "Dies retak", kategori_4m: "Machine", tanggal_mulai: "2026-12-01", tanggal_akhir: null, downtime_jam: 4, dampak_pcs: 1000,
  why1: null, why2: null, why3: null, why4: null, why5: null, akar_masalah: null, plan_tindakan: null, pic: null, target_selesai: null,
  do_pelaksanaan: null, do_tanggal: null, check_hasil: null, check_efektif: null, act_standar: null, status: "open",
  ditutup_oleh: null, ditutup_pada: null, dibuat_oleh: "x", dibuat_pada: "2026-12-01T00:00:00Z", diubah_oleh: null, diubah_pada: null,
};
const lengkap: Masalah = { ...base, why1: "a", why2: "b", why3: "c", why4: "d", why5: "e", akar_masalah: "e", plan_tindakan: "p", pic: "Idris", target_selesai: "2026-12-20", do_pelaksanaan: "d", check_hasil: "ok", check_efektif: true, act_standar: "SOP" };

describe("PDCA", () => {
  it("tahap berjalan dari Analisa sampai Siap ditutup", () => {
    expect(tahap(base)).toBe("Analisa");
    expect(tahap({ ...base, why1: "a", akar_masalah: "x" })).toBe("Plan");
    expect(tahap({ ...lengkap, act_standar: null })).toBe("Act");
    expect(tahap(lengkap)).toBe("Siap ditutup");
    expect(tahap({ ...lengkap, status: "close" })).toBe("Close");
  });
  it("Close wajib 5 Why lengkap dan perbaikan efektif", () => {
    expect(syaratTutup(lengkap)).toEqual([]);
    expect(syaratTutup({ ...lengkap, why4: "" })[0]).toContain("Why ke-4");
    expect(syaratTutup({ ...lengkap, check_efektif: false }).join()).toContain("belum efektif");
    expect(syaratTutup(base).length).toBeGreaterThan(5);
  });
  it("progres P-D-C-A dan terlambat", () => {
    expect(langkah(lengkap)).toEqual({ P: true, D: true, C: true, A: true });
    expect(langkah(base).P).toBe(false);
    expect(terlambat(lengkap, "2026-12-21")).toBe(true);
    expect(terlambat(lengkap, "2026-12-20")).toBe(false);
    expect(terlambat({ ...lengkap, status: "close" }, "2027-01-01")).toBe(false);
  });
});
