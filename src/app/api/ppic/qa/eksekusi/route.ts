import { z } from "zod";
import { handle, readJson } from "@/lib/api";
import { HttpError, requireApiRole } from "@/lib/auth";
import { isValidDate } from "@/lib/dates";
import { PLAN_EDIT } from "@/lib/ppic";
import { simpanEksekusiQa } from "@/lib/qa/planQa";

const Body = z.object({
  bulan: z.string().regex(/^\d{4}-\d{2}$/),
  section: z.string(),
  items: z
    .array(
      z.object({
        tanggal: z.string(),
        plan_pcs: z.number().finite().min(0).nullable(),
        alasan: z.string().max(300).nullable(),
      }),
    )
    .min(1)
    .max(31),
});

/** Eksekusi Plan QA per hari (hanya PPIC / admin). */
export async function POST(req: Request) {
  return handle(async () => {
    const s = await requireApiRole(PLAN_EDIT);
    const b = Body.parse(await readJson(req));
    if (b.items.some((i) => !isValidDate(i.tanggal)))
      throw new HttpError(400, "Tanggal tidak valid.");
    const saved = await simpanEksekusiQa(
      b.bulan,
      b.section,
      b.items,
      s.name,
      s.role,
    );
    return Response.json({ ok: true, saved });
  });
}
