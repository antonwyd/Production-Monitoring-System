import { z } from "zod";
import { handle, readJson } from "@/lib/api";
import { HttpError, requireApiRole } from "@/lib/auth";
import { isValidDate, todayJakarta } from "@/lib/dates";
import { simpanInput } from "@/lib/barel/data";
import { ALASAN_PLAN, KATEGORI_4M } from "@/lib/barel/logic";

const txt = (n = 500) => z.string().max(n).nullable();
const mc = z.number().finite().min(0).max(1000);
const Harian = z.object({
  exec_mc: mc.nullable(),
  alasan_plan: z.enum(ALASAN_PLAN.map((a) => a.k) as [string, ...string[]]).nullable(),
  kategori_4m: z.enum(KATEGORI_4M).nullable(),
  masalah: txt(),
  akar_masalah: txt(),
  tindakan: txt(),
  pic: txt(80),
  target_selesai: z.string().nullable(),
  hasil_cek: z.enum(["Efektif", "Belum efektif"]).nullable(),
  tgl_cek: z.string().nullable(),
  standarisasi: txt(),
  other_jobs: txt(),
  stop_jam: z.number().finite().min(0).max(24).nullable(),
  status_line: txt(200),
  safety: txt(200),
  sebab: z.enum(["Other job", "Masalah"]).nullable().optional(),
});
const Body = z.object({
  tanggal: z.string(),
  lines: z.array(z.object({ line: z.enum(["kakei", "jiki"]), rows: z.array(z.object({ type_id: z.number().int(), mc_reg: mc, mc_ot: mc })).max(200), harian: Harian })).min(1).max(2),
});

export async function POST(req: Request) {
  return handle(async () => {
    const s = await requireApiRole(["leader", "admin"]);
    const b = Body.parse(await readJson(req));
    if (!isValidDate(b.tanggal) || b.tanggal > todayJakarta()) throw new HttpError(400, "Tanggal tidak valid.");
    for (const L of b.lines) {
      const h = L.harian;
      for (const d of [h.target_selesai, h.tgl_cek]) if (d && !isValidDate(d)) throw new HttpError(400, "Tanggal di catatan tidak valid.");
      if (h.exec_mc != null && !h.alasan_plan) throw new HttpError(422, `${L.line === "kakei" ? "Kakeishiki" : "Jiki"}: plan hari ini diubah, pilih alasannya.`);
    }
    const n = await simpanInput(b.tanggal, b.lines, s.name);
    return Response.json({ ok: true, saved: n });
  });
}
