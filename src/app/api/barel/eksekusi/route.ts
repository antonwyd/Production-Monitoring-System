import { PLAN_EDIT } from "@/lib/ppic";
import { z } from "zod";
import { handle, readJson } from "@/lib/api";
import { HttpError, requireApiRole } from "@/lib/auth";
import { isValidDate } from "@/lib/dates";
import { simpanEksekusi } from "@/lib/barel/data";

const Body = z.object({
  bulan: z.string().regex(/^\d{4}-\d{2}$/),
  items: z
    .array(z.object({ tanggal: z.string(), line: z.enum(["kakei", "jiki"]), exec_mc: z.number().finite().min(0).max(1000).nullable(), alasan: z.string().max(300).nullable() }))
    .min(1)
    .max(62),
});

/** Eksekusi Plan Barrel per hari (hanya PPIC / admin). */
export async function POST(req: Request) {
  return handle(async () => {
    const s = await requireApiRole(PLAN_EDIT);
    const b = Body.parse(await readJson(req));
    if (b.items.some((i) => !isValidDate(i.tanggal))) throw new HttpError(400, "Tanggal tidak valid.");
    const n = await simpanEksekusi(b.bulan, b.items, s.name, s.role);
    return Response.json({ ok: true, saved: n });
  });
}
