import { z } from "zod";
import { handle, readJson } from "@/lib/api";
import { requireApiRole } from "@/lib/auth";
import { simpanStokAwal } from "@/lib/molding/data";

const Body = z.object({
  bulan: z.string().regex(/^\d{4}-\d{2}$/),
  rows: z.array(z.object({ type: z.string().trim().min(1).max(60), qty: z.number().int().min(0).max(1_000_000_000).nullable() })).min(1).max(200),
});

/** Stok awal bulan per type (stock opname). */
export async function POST(req: Request) {
  return handle(async () => {
    const s = await requireApiRole(["leader", "admin"]);
    const b = Body.parse(await readJson(req));
    return Response.json({ ok: true, saved: await simpanStokAwal(b.bulan, b.rows.map((r) => ({ ...r, type: r.type.toUpperCase() })), s.name) });
  });
}
