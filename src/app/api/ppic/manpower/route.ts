import { z } from "zod";
import { handle } from "@/lib/api";
import { HttpError, requireApiRole } from "@/lib/auth";
import { PLAN_EDIT } from "@/lib/ppic";
import { simpanManpower } from "@/lib/ppic/manpowerData";

const Body = z.object({
  bulan: z.string().regex(/^\d{4}-\d{2}$/),
  rows: z
    .array(
      z.record(
        z.string(),
        z.union([z.string().max(300), z.number(), z.null()]),
      ),
    )
    .min(1)
    .max(40),
});

/** Isian PPIC untuk laporan Plan & Actual: MC, operator, jam normal & lembur per section. Hanya PPIC/admin. */
export async function POST(req: Request) {
  return handle(async () => {
    const s = await requireApiRole(PLAN_EDIT);
    const p = Body.safeParse(await req.json());
    if (!p.success) throw new HttpError(400, "Data tidak valid.");
    try {
      const n = await simpanManpower(p.data.bulan, p.data.rows, s.name);
      return Response.json({ ok: true, baris: n });
    } catch (e) {
      throw new HttpError(
        422,
        e instanceof Error ? e.message : "Gagal menyimpan.",
      );
    }
  });
}
