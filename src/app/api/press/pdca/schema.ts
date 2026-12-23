import { z } from "zod";
import { PRIORITAS, STATUS_TINDAKAN } from "@/lib/press/pdca-logic";

const t = (n = 2000) => z.string().max(n).nullable().optional();
const d = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional();
const num = z.number().finite().nullable().optional();
export const PatchSchema = z.object({
  mesin_id: z.number().int().nullable().optional(),
  line: z.enum(["kakei", "jiki"]).nullable().optional(),
  judul: z.string().trim().min(3, "Judul masalah minimal 3 huruf.").max(200).optional(),
  kategori_4m: t(20),
  prioritas: z.enum(PRIORITAS).optional(),
  tanggal_mulai: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  tanggal_akhir: d,
  downtime_jam: z.number().min(0).max(10000).nullable().optional(),
  dampak_pcs: z.number().int().min(0).nullable().optional(),
  pic: t(120),
  why1: t(), why2: t(), why3: t(), why4: t(), why5: t(),
  akar_masalah: t(),
  do_pelaksanaan: t(), do_tanggal: d, do_bukti: t(),
  check_sebelum: t(), check_sesudah: t(), check_nilai_sebelum: num, check_nilai_sesudah: num, check_satuan: t(30), check_hasil: t(), check_efektif: z.boolean().nullable().optional(),
  act_standar: t(), act_sop: t(), act_pencegahan: t(),
});
export const TindakanSchema = z.object({
  tindakan: z.string().trim().min(3, "Tulis tindakan perbaikan (minimal 3 huruf).").max(1000),
  pic: t(120),
  target: d,
  status: z.enum(STATUS_TINDAKAN).optional(),
  bukti: t(1000),
});
