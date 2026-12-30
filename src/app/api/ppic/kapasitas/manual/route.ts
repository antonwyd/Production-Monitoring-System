import { z } from "zod";
import { handle } from "@/lib/api";
import { HttpError, requireApiRole } from "@/lib/auth";
import { simpanManual } from "@/lib/kapasitasData";
import { PLAN_EDIT } from "@/lib/ppic";

const Body = z.object({
  mode: z.enum(["press", "molding", "barel", "barel_line"]),
  rows: z
    .array(z.record(z.string(), z.string().max(80)))
    .min(1)
    .max(500),
});

/** Ubah master kapasitas langsung di sistem (tanpa upload Excel). Hanya PPIC/admin. */
export async function POST(req: Request) {
  return handle(async () => {
    const s = await requireApiRole(PLAN_EDIT);
    const p = Body.safeParse(await req.json());
    if (!p.success) throw new HttpError(400, "Data tidak valid.");
    try {
      const n = await simpanManual(p.data.mode, p.data.rows, s.name);
      return Response.json({ ok: true, baris: n });
    } catch (e) {
      throw new HttpError(
        422,
        e instanceof Error ? e.message : "Gagal menyimpan.",
      );
    }
  });
}
