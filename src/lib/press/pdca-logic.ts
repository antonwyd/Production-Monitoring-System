// PDCA masalah: logika murni (dipakai server & browser).

export type Masalah = {
  id: number;
  proses: string;
  mesin_id: number | null;
  judul: string;
  kategori_4m: string | null;
  tanggal_mulai: string;
  tanggal_akhir: string | null;
  downtime_jam: number | null;
  dampak_pcs: number | null;
  why1: string | null;
  why2: string | null;
  why3: string | null;
  why4: string | null;
  why5: string | null;
  akar_masalah: string | null;
  plan_tindakan: string | null;
  pic: string | null;
  target_selesai: string | null;
  do_pelaksanaan: string | null;
  do_tanggal: string | null;
  check_hasil: string | null;
  check_efektif: boolean | null;
  act_standar: string | null;
  status: "open" | "close";
  ditutup_oleh: string | null;
  ditutup_pada: string | null;
  dibuat_oleh: string;
  dibuat_pada: string;
  diubah_oleh: string | null;
  diubah_pada: string | null;
};
export type Catatan = { id: number; masalah_id: number; oleh: string; peran: string | null; isi: string; waktu: string };

export const EDITABLE = [
  "mesin_id",
  "judul",
  "kategori_4m",
  "tanggal_mulai",
  "tanggal_akhir",
  "downtime_jam",
  "dampak_pcs",
  "why1",
  "why2",
  "why3",
  "why4",
  "why5",
  "akar_masalah",
  "plan_tindakan",
  "pic",
  "target_selesai",
  "do_pelaksanaan",
  "do_tanggal",
  "check_hasil",
  "check_efektif",
  "act_standar",
] as const;

const ada = (s: string | null | undefined) => !!s && s.trim() !== "";

export type Tahap = "Analisa" | "Plan" | "Do" | "Check" | "Act" | "Siap ditutup" | "Close";
/** Tahap berikutnya yang harus dikerjakan. */
export function tahap(m: Pick<Masalah, "status" | "why1" | "akar_masalah" | "plan_tindakan" | "pic" | "target_selesai" | "do_pelaksanaan" | "check_hasil" | "check_efektif" | "act_standar">): Tahap {
  if (m.status === "close") return "Close";
  if (!ada(m.why1) || !ada(m.akar_masalah)) return "Analisa";
  if (!ada(m.plan_tindakan) || !ada(m.pic) || !m.target_selesai) return "Plan";
  if (!ada(m.do_pelaksanaan)) return "Do";
  if (!ada(m.check_hasil) || m.check_efektif == null) return "Check";
  if (!ada(m.act_standar)) return "Act";
  return "Siap ditutup";
}

/** Langkah PDCA yang sudah lengkap (untuk 4 titik progres). */
export function langkah(m: Masalah) {
  return {
    P: ada(m.why1) && ada(m.akar_masalah) && ada(m.plan_tindakan) && ada(m.pic) && !!m.target_selesai,
    D: ada(m.do_pelaksanaan),
    C: ada(m.check_hasil) && m.check_efektif != null,
    A: ada(m.act_standar),
  };
}

/** Yang masih kurang sebelum boleh Close. Kosong = boleh ditutup. */
export function syaratTutup(m: Masalah): string[] {
  const k: string[] = [];
  const whys = [m.why1, m.why2, m.why3, m.why4, m.why5];
  const kosong = whys.map((w, i) => (ada(w) ? 0 : i + 1)).filter(Boolean);
  if (kosong.length) k.push(`Why ke-${kosong.join(", ")} belum diisi`);
  if (!ada(m.akar_masalah)) k.push("Akar masalah belum diisi");
  if (!ada(m.plan_tindakan)) k.push("Plan (tindakan perbaikan) belum diisi");
  if (!ada(m.pic)) k.push("PIC belum diisi");
  if (!m.target_selesai) k.push("Target selesai belum diisi");
  if (!ada(m.do_pelaksanaan)) k.push("Do (pelaksanaan) belum diisi");
  if (!ada(m.check_hasil)) k.push("Check (hasil verifikasi) belum diisi");
  if (m.check_efektif !== true) k.push(m.check_efektif === false ? "Check: perbaikan belum efektif, ulangi PDCA" : "Check: efektif atau tidak belum dipilih");
  if (!ada(m.act_standar)) k.push("Act (standarisasi) belum diisi");
  return k;
}

export const terlambat = (m: Pick<Masalah, "status" | "target_selesai">, today: string) => m.status === "open" && !!m.target_selesai && m.target_selesai < today;
