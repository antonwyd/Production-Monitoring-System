// PDCA masalah: logika murni (dipakai server & browser).

export const PRIORITAS = ["Critical", "High", "Medium", "Low"] as const;
export type Prioritas = (typeof PRIORITAS)[number];
export const STATUS_TINDAKAN = ["Belum", "Proses", "Selesai"] as const;
export type StatusTindakan = (typeof STATUS_TINDAKAN)[number];

export type Masalah = {
  id: number;
  proses: string;
  mesin_id: number | null;
  /** Barrel: kakei / jiki. */
  line?: string | null;
  judul: string;
  kategori_4m: string | null;
  prioritas: Prioritas;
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
  plan_tindakan: string | null; // lama, diganti masalah_tindakan
  pic: string | null; // PIC utama masalah
  target_selesai: string | null; // = target action plan paling akhir
  plan_disetujui_oleh: string | null;
  plan_disetujui_pada: string | null;
  do_pelaksanaan: string | null;
  do_tanggal: string | null;
  do_bukti: string | null;
  check_sebelum: string | null;
  check_sesudah: string | null;
  check_nilai_sebelum: number | null;
  check_nilai_sesudah: number | null;
  check_satuan: string | null;
  check_hasil: string | null;
  check_efektif: boolean | null;
  act_standar: string | null;
  act_sop: string | null;
  act_pencegahan: string | null;
  siklus: number;
  status: "open" | "close";
  ditutup_oleh: string | null;
  ditutup_pada: string | null;
  dibuat_oleh: string;
  dibuat_pada: string;
  diubah_oleh: string | null;
  diubah_pada: string | null;
};
export type Tindakan = {
  id: number;
  masalah_id: number;
  urut: number;
  tindakan: string;
  pic: string | null;
  target: string | null;
  status: StatusTindakan;
  bukti: string | null;
};
export type Catatan = {
  id: number;
  masalah_id: number;
  oleh: string;
  peran: string | null;
  jabatan?: string | null;
  jenis?: "catatan" | "arahan" | "status";
  isi: string;
  waktu: string;
  tindak_lanjut?: "Belum" | "Sudah" | null;
  tindak_lanjut_isi?: string | null;
  tindak_lanjut_oleh?: string | null;
  tindak_lanjut_pada?: string | null;
};

/** Kolom yang boleh diubah lewat form (selain status/persetujuan). */
export const EDITABLE = [
  "line",
  "mesin_id", "judul", "kategori_4m", "prioritas", "tanggal_mulai", "tanggal_akhir", "downtime_jam", "dampak_pcs", "pic",
  "why1", "why2", "why3", "why4", "why5", "akar_masalah",
  "do_pelaksanaan", "do_tanggal", "do_bukti",
  "check_sebelum", "check_sesudah", "check_nilai_sebelum", "check_nilai_sesudah", "check_satuan", "check_hasil", "check_efektif",
  "act_standar", "act_sop", "act_pencegahan",
] as const;

const ada = (s: string | null | undefined) => !!s && s.trim() !== "";
export const WHYS = ["why1", "why2", "why3", "why4", "why5"] as const;

export type Tahap = "Draft" | "Analisa" | "Plan" | "Do" | "Check" | "Act" | "Menunggu Close" | "Closed";
export const TAHAP_INFO: Record<Tahap, string> = {
  Draft: "Identifikasi masalah belum lengkap",
  Analisa: "Analisa 5 Why belum lengkap",
  Plan: "Root cause / action plan belum selesai atau belum disetujui",
  Do: "Plan disetujui, tindakan sedang dikerjakan",
  Check: "Tindakan selesai, menunggu verifikasi hasil",
  Act: "Perbaikan efektif, standarisasi belum lengkap",
  "Menunggu Close": "Semua lengkap, menunggu persetujuan Close Top Management",
  Closed: "Masalah selesai dan disetujui",
};

export const STEPS = [
  { key: "identifikasi", label: "Identifikasi" },
  { key: "why", label: "Analisa 5 Why" },
  { key: "akar", label: "Root Cause" },
  { key: "plan", label: "Plan" },
  { key: "do", label: "Do" },
  { key: "check", label: "Check" },
  { key: "act", label: "Act" },
  { key: "close", label: "Close" },
] as const;
export type StepKey = (typeof STEPS)[number]["key"];

type M = Omit<Masalah, "id" | "proses" | "dibuat_oleh" | "dibuat_pada" | "diubah_oleh" | "diubah_pada" | "ditutup_oleh" | "ditutup_pada" | "plan_tindakan">;
type T = Pick<Tindakan, "tindakan" | "pic" | "target" | "status">;

/** Kekurangan per langkah. Kosong = langkah itu lengkap. */
export function kurangLangkah(m: M, t: T[]): Record<StepKey, string[]> {
  const r: Record<StepKey, string[]> = { identifikasi: [], why: [], akar: [], plan: [], do: [], check: [], act: [], close: [] };
  if (!ada(m.judul)) r.identifikasi.push("Judul masalah belum diisi");
  if (!m.tanggal_mulai) r.identifikasi.push("Tanggal mulai belum diisi");
  if (!m.kategori_4m) r.identifikasi.push("Kategori 4M belum dipilih");
  if (!ada(m.pic)) r.identifikasi.push("PIC utama belum diisi");
  const kosong = WHYS.map((w, i) => (ada(m[w]) ? 0 : i + 1)).filter(Boolean);
  if (kosong.length) r.why.push(`Why ke-${kosong.join(", ")} belum diisi`);
  if (!ada(m.akar_masalah)) r.akar.push("Root cause belum diisi");
  if (t.length === 0) r.plan.push("Belum ada action plan");
  t.forEach((x, i) => {
    if (!ada(x.pic) || !x.target) r.plan.push(`Tindakan ${i + 1}: PIC / target belum diisi`);
  });
  if (!m.plan_disetujui_oleh) r.plan.push("Plan belum disetujui");
  if (!ada(m.do_pelaksanaan)) r.do.push("Realisasi tindakan belum diisi");
  if (!m.do_tanggal) r.do.push("Tanggal pelaksanaan belum diisi");
  const belum = t.filter((x) => x.status !== "Selesai").length;
  if (belum) r.do.push(`${belum} tindakan belum Selesai`);
  if (!ada(m.check_sebelum)) r.check.push("Kondisi sebelum perbaikan belum diisi");
  if (!ada(m.check_sesudah)) r.check.push("Kondisi sesudah perbaikan belum diisi");
  if (!ada(m.check_hasil)) r.check.push("Hasil verifikasi belum diisi");
  if (m.check_efektif !== true) r.check.push("Efektif / belum efektif belum dipilih");
  if (!ada(m.act_standar)) r.act.push("Standarisasi belum diisi");
  if (!ada(m.act_pencegahan)) r.act.push("Tindakan pencegahan belum diisi");
  if (m.status !== "close") r.close.push("Belum disetujui Close oleh Top Management");
  return r;
}

const URUT: StepKey[] = ["identifikasi", "why", "akar", "plan", "do", "check", "act"];
const TAHAP_STEP: Record<StepKey, Tahap> = { identifikasi: "Draft", why: "Analisa", akar: "Plan", plan: "Plan", do: "Do", check: "Check", act: "Act", close: "Menunggu Close" };

/** Status otomatis = langkah pertama yang belum lengkap. */
export function tahap(m: M, t: T[]): Tahap {
  if (m.status === "close") return "Closed";
  const k = kurangLangkah(m, t);
  for (const s of URUT) if (k[s].length) return TAHAP_STEP[s];
  return "Menunggu Close";
}
/** Langkah aktif (untuk progress indicator). */
export function langkahAktif(m: M, t: T[]): StepKey {
  if (m.status === "close") return "close";
  const k = kurangLangkah(m, t);
  return URUT.find((s) => k[s].length) ?? "close";
}

/** Titik P-D-C-A di daftar. */
export function langkah(m: M, t: T[]) {
  const k = kurangLangkah(m, t);
  return { P: !k.why.length && !k.akar.length && !k.plan.length, D: !k.do.length, C: !k.check.length, A: !k.act.length };
}

/** Yang masih kurang sebelum boleh Close. Kosong = boleh ditutup. */
export function syaratTutup(m: M, t: T[]): string[] {
  const k = kurangLangkah(m, t);
  return URUT.flatMap((s) => k[s]);
}

/** Target masalah = target action plan paling akhir (kalau ada), else kolom target_selesai. */
export function targetAkhir(m: Pick<Masalah, "target_selesai">, t: Pick<Tindakan, "target">[]): string | null {
  const ts = t.map((x) => x.target).filter((x): x is string => !!x).sort();
  return ts.at(-1) ?? m.target_selesai;
}
export function terlambat(m: Pick<Masalah, "status" | "target_selesai">, today: string, t: Pick<Tindakan, "target" | "status">[] = []): boolean {
  if (m.status !== "open") return false;
  if (m.target_selesai && m.target_selesai < today) return true;
  return t.some((x) => x.status !== "Selesai" && !!x.target && x.target < today);
}

/** "2026-12-05" -> "05/12/2026". */
export const ddmmyyyy = (s: string | null | undefined) => (s ? `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}` : "");
/** "05/12/2026" atau "5-12-2026" -> "2026-12-05" (null kalau tidak valid). */
export function parseTgl(s: string): string | null {
  const m = s.trim().match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  if (!m) return null;
  const [d, mo, y] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
  return `${y}-${String(mo).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}
/** Perubahan Check: (sesudah - sebelum) / sebelum. */
export function perubahan(a: number | null, b: number | null): number | null {
  if (a == null || b == null || a === 0) return null;
  return (b - a) / Math.abs(a);
}

export type Hak = { edit: boolean; setujuiPlan: boolean; close: boolean; catatan: boolean; arahan: boolean; admin: boolean };
/** Hak akses PDCA per role. Isi: leader/admin. Setujui Plan: Section Head (leader), admin, Top Management. Close: Top Management / admin. */
export function hakDari(role: string): Hak {
  const edit = role === "leader" || role === "admin";
  return { edit, setujuiPlan: edit || role === "manager", close: role === "admin" || role === "manager", catatan: edit || role === "manager", arahan: role === "manager" || role === "admin", admin: role === "admin" };
}
