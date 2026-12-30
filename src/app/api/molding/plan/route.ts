import { z } from "zod";
import { handle } from "@/lib/api";
import { HttpError, requireApiRole } from "@/lib/auth";
import { simpanPlanType } from "@/lib/molding/data";
import { PLAN_EDIT } from "@/lib/ppic";

const Plan = z.object({
  bulan: z.string().regex(/^\d{4}-\d{2}$/),
  alasan: z.string().max(500).default(""),
  rows: z
    .array(
      z.object({
        baris: z.string().trim().min(1).max(80),
        type: z.string().trim().min(1).max(60),
        cavity: z.string().max(20).nullable(),
        ct: z.number().min(0).max(1000).nullable(),
        harian: z.record(z.string().regex(/^\d{4}-\d{2}-\d{2}$/), z.number().min(0).max(10_000_000)),
      }),
    )
    .min(1)
    .max(200),
});

/** Plan Molding per type dari PPIC: Plan Awal (revisi 0) atau Eksekusi Plan (revisi baru, wajib alasan). */
export async function POST(req: Request) {
  return handle(async () => {
    const s = await requireApiRole(PLAN_EDIT);
    const parsed = Plan.safeParse(await req.json());
    if (!parsed.success) throw new HttpError(400, "Data plan tidak valid.");
    const { bulan, rows, alasan } = parsed.data;
    try {
      const r = await simpanPlanType(bulan, rows, s.name, alasan, s.role);
      return Response.json({ ok: true, ...r, bulan });
    } catch (e) {
      throw new HttpError(422, e instanceof Error ? e.message : "Gagal menyimpan plan.");
    }
  });
}
