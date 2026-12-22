import { z } from "zod";
import { handle } from "@/lib/api";
import { HttpError, requireApiRole } from "@/lib/auth";
import { simpanPlanManual } from "@/lib/molding/data";
import { PLAN_EDIT } from "@/lib/ppic";

const Manual = z.object({
  bulan: z.string().regex(/^\d{4}-\d{2}$/),
  alasan: z.string().max(500).default(""),
  rows: z
    .array(
      z.object({
        mesin_id: z.number().int(),
        type: z.string().max(60).nullable(),
        harian: z.record(z.string().regex(/^\d{4}-\d{2}-\d{2}$/), z.number().min(0).max(10_000_000)),
      }),
    )
    .min(1)
    .max(100),
});

/** Plan Molding diketik PPIC di sistem; disimpan sebagai revisi baru (0 = Original Plan). */
export async function POST(req: Request) {
  return handle(async () => {
    const s = await requireApiRole(PLAN_EDIT);
    const parsed = Manual.safeParse(await req.json());
    if (!parsed.success) throw new HttpError(400, "Data plan tidak valid.");
    const { bulan, rows, alasan } = parsed.data;
    try {
      const r = await simpanPlanManual(bulan, rows, s.name, alasan);
      return Response.json({ ok: true, ...r, bulan });
    } catch (e) {
      throw new HttpError(422, e instanceof Error ? e.message : "Gagal menyimpan plan.");
    }
  });
}
