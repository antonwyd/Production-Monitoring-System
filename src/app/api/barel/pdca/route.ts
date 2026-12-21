import { z } from "zod";
import { handle, readJson } from "@/lib/api";
import { HttpError, requireApiRole } from "@/lib/auth";
import { isValidDate } from "@/lib/dates";
import { simpanPdca } from "@/lib/barel/data";
import { KATEGORI_4M } from "@/lib/barel/logic";

const txt = (n = 500) => z.string().max(n).nullable();
const Body = z.object({
  tanggal: z.string(),
  line: z.enum(["kakei", "jiki"]),
  kategori_4m: z.enum(KATEGORI_4M).nullable(),
  masalah: txt(),
  akar_masalah: txt(),
  tindakan: txt(),
  pic: txt(80),
  target_selesai: z.string().nullable(),
  hasil_cek: z.enum(["Efektif", "Belum efektif"]).nullable(),
  tgl_cek: z.string().nullable(),
  standarisasi: txt(),
});

export async function POST(req: Request) {
  return handle(async () => {
    const s = await requireApiRole(["leader", "admin"]);
    const { tanggal, line, ...patch } = Body.parse(await readJson(req));
    for (const d of [tanggal, patch.target_selesai, patch.tgl_cek]) if (d && !isValidDate(d)) throw new HttpError(400, "Tanggal tidak valid.");
    await simpanPdca(tanggal, line, patch, s.name);
    return Response.json({ ok: true });
  });
}
