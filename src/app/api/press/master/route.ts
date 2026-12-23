import { z } from "zod";
import { handle, readJson } from "@/lib/api";
import { requireApiRole } from "@/lib/auth";
import { simpanMesin, tambahMesin } from "@/lib/press/data";
import { kodeMc } from "@/lib/press/logic";
import { HttpError } from "@/lib/auth";

const Body = z.union([
  z.object({ tambah: z.string() }),
  z.object({
    id: z.number().int(),
    jenis: z.string().max(10).nullable(),
    type_utama: z.string().max(40).nullable(),
    std_pcs_jam: z.number().min(0).nullable(),
    berat_pcs_gram: z.number().min(0).nullable().optional(),
    operator: z.string().max(60).nullable().optional(),
    jam_plan_hari: z.number().min(0).max(24).nullable().optional(),
    aktif: z.boolean(),
  }),
]);

export async function POST(req: Request) {
  return handle(async () => {
    const s = await requireApiRole(["leader", "admin"]);
    const b = Body.parse(await readJson(req));
    if ("tambah" in b) {
      const kode = kodeMc(b.tambah) ?? kodeMc(`MC${b.tambah}`);
      if (!kode) throw new HttpError(400, "Kode MC tidak valid, contoh: MC21.");
      return Response.json({ ok: true, mesin: await tambahMesin(kode, s.name) });
    }
    const { id, ...patch } = b;
    return Response.json({ ok: true, mesin: await simpanMesin(id, patch, s.name) });
  });
}
