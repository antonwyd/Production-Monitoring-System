import { z } from "zod";

const t = (n = 2000) => z.string().max(n).nullable().optional();
const d = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional();
export const PatchSchema = z.object({
  mesin_id: z.number().int().nullable().optional(),
  judul: z.string().trim().min(3).max(200).optional(),
  kategori_4m: t(20),
  tanggal_mulai: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  tanggal_akhir: d,
  downtime_jam: z.number().min(0).max(10000).nullable().optional(),
  dampak_pcs: z.number().int().min(0).nullable().optional(),
  why1: t(),
  why2: t(),
  why3: t(),
  why4: t(),
  why5: t(),
  akar_masalah: t(),
  plan_tindakan: t(),
  pic: t(120),
  target_selesai: d,
  do_pelaksanaan: t(),
  do_tanggal: d,
  check_hasil: t(),
  check_efektif: z.boolean().nullable().optional(),
  act_standar: t(),
});
