import { describe, expect, it } from "vitest";
import { ddmmyyyy, hakDari, kurangLangkah, langkah, langkahAktif, parseTgl, perubahan, syaratTutup, tahap, targetAkhir, terlambat, type Masalah, type Tindakan } from "../src/lib/press/pdca-logic";

const base: Masalah = {
  id: 1, proses: "press", mesin_id: 1, judul: "Dies retak", kategori_4m: null, prioritas: "High", tanggal_mulai: "2026-12-01", tanggal_akhir: null, downtime_jam: 4, dampak_pcs: 1000, pic: null,
  why1: null, why2: null, why3: null, why4: null, why5: null, akar_masalah: null, plan_tindakan: null, target_selesai: null, plan_disetujui_oleh: null, plan_disetujui_pada: null,
  do_pelaksanaan: null, do_tanggal: null, do_bukti: null, check_sebelum: null, check_sesudah: null, check_nilai_sebelum: null, check_nilai_sesudah: null, check_satuan: null, check_hasil: null, check_efektif: null,
  act_standar: null, act_sop: null, act_pencegahan: null, siklus: 1, status: "open",
  ditutup_oleh: null, ditutup_pada: null, dibuat_oleh: "x", dibuat_pada: "2026-12-01T00:00:00Z", diubah_oleh: null, diubah_pada: null,
};
const t1: Tindakan = { id: 1, masalah_id: 1, urut: 1, tindakan: "Ganti punch", pic: "Idris", target: "2026-12-20", status: "Belum", bukti: null };
const ident = { ...base, kategori_4m: "Machine", pic: "Idris" };
const why = { ...ident, why1: "a", why2: "b", why3: "c", why4: "d", why5: "e", akar_masalah: "e" };
const planOk = { ...why, plan_disetujui_oleh: "Idris" };
const doOk = { ...planOk, do_pelaksanaan: "sudah", do_tanggal: "2026-12-10" };
const checkOk = { ...doOk, check_sebelum: "4x/minggu", check_sesudah: "0", check_hasil: "ok", check_efektif: true };
const lengkap = { ...checkOk, act_standar: "SOP", act_pencegahan: "MC lain" };
const selesai = [{ ...t1, status: "Selesai" as const }];

describe("PDCA status otomatis", () => {
  it("berurutan Draft → Analisa → Plan → Do → Check → Act → Menunggu Close → Closed", () => {
    expect(tahap(base, [])).toBe("Draft");
    expect(tahap(ident, [])).toBe("Analisa");
    expect(tahap(why, [])).toBe("Plan");
    expect(tahap(why, [t1])).toBe("Plan"); // belum disetujui
    expect(tahap(planOk, [t1])).toBe("Do");
    expect(tahap({ ...doOk }, [t1])).toBe("Do"); // tindakan belum Selesai
    expect(tahap(doOk, selesai)).toBe("Check");
    expect(tahap({ ...checkOk, check_efektif: false }, selesai)).toBe("Check");
    expect(tahap(checkOk, selesai)).toBe("Act");
    expect(tahap(lengkap, selesai)).toBe("Menunggu Close");
    expect(tahap({ ...lengkap, status: "close" }, selesai)).toBe("Closed");
    expect(langkahAktif(why, [t1])).toBe("plan");
  });
  it("Close hanya kalau semua syarat lengkap", () => {
    expect(syaratTutup(lengkap, selesai)).toEqual([]);
    expect(syaratTutup({ ...lengkap, why4: "" }, selesai)[0]).toContain("Why ke-4");
    expect(syaratTutup(lengkap, [t1]).join()).toContain("belum Selesai");
    expect(syaratTutup(lengkap, []).join()).toContain("Belum ada action plan");
    expect(kurangLangkah(why, [{ ...t1, pic: null }]).plan.join()).toContain("PIC / target");
  });
  it("P-D-C-A, target & overdue", () => {
    expect(langkah(lengkap, selesai)).toEqual({ P: true, D: true, C: true, A: true });
    expect(langkah(base, []).P).toBe(false);
    expect(targetAkhir(base, [t1, { ...t1, target: "2026-12-28" }])).toBe("2026-12-28");
    expect(terlambat({ status: "open", target_selesai: "2026-12-20" }, "2026-12-21")).toBe(true);
    expect(terlambat({ status: "open", target_selesai: "2026-12-30" }, "2026-12-21", [t1])).toBe(true); // tindakan lewat target
    expect(terlambat({ status: "open", target_selesai: "2026-12-30" }, "2026-12-21", selesai)).toBe(false);
    expect(terlambat({ status: "close", target_selesai: "2026-12-01" }, "2027-01-01")).toBe(false);
  });
  it("tanggal DD/MM/YYYY, perubahan, hak akses", () => {
    expect(ddmmyyyy("2026-12-05")).toBe("05/12/2026");
    expect(parseTgl("5/12/2026")).toBe("2026-12-05");
    expect(parseTgl("31/02/2026")).toBeNull();
    expect(perubahan(4, 1)).toBe(-0.75);
    expect(hakDari("leader")).toMatchObject({ edit: true, setujuiPlan: true, close: false });
    expect(hakDari("manager")).toMatchObject({ edit: false, close: true, arahan: true });
    expect(hakDari("ppic")).toMatchObject({ edit: false, close: false, catatan: false });
  });
});
