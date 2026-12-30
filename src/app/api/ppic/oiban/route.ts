import { z } from "zod";
import { handle } from "@/lib/api";
import { HttpError, requireApiRole } from "@/lib/auth";
import { simpanOibanStandar } from "@/lib/oibanStandar";
import { PLAN_EDIT } from "@/lib/ppic";

const Body = z.object({
  rows: z
    .array(z.object({ item: z.string().max(60), qty: z.number().nullable() }))
    .max(500),
  hapus: z.array(z.string().max(60)).max(500).default([]),
});

/** Standar packing (pcs per oiban) per item. Hanya PPIC/admin. */
export async function POST(req: Request) {
  return handle(async () => {
    const s = await requireApiRole(PLAN_EDIT);
    const p = Body.safeParse(await req.json());
    if (!p.success) throw new HttpError(400, "Data tidak valid.");
    try {
      const n = await simpanOibanStandar(p.data.rows, p.data.hapus, s.name);
      return Response.json({ ok: true, baris: n });
    } catch (e) {
      throw new HttpError(
        422,
        e instanceof Error ? e.message : "Gagal menyimpan.",
      );
    }
  });
}
