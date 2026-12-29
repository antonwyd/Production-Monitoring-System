import { z } from "zod";
import { handle, readJson } from "@/lib/api";
import { requireApiRole } from "@/lib/auth";
import { simpanStokAwal } from "@/lib/press/data";

const Body = z.object({
  bulan: z.string().regex(/^\d{4}-\d{2}$/),
  rows: z.array(z.object({ mesin_id: z.number().int(), type: z.string().max(40).nullable(), qty: z.number().int().min(0).max(1_000_000_000).nullable() })).min(1).max(100),
});

/** Stok awal bulan Press per MC (stock opname). Kosong = ikut stok akhir bulan lalu. */
export async function POST(req: Request) {
  return handle(async () => {
    const s = await requireApiRole(["leader", "admin"]);
    const b = Body.parse(await readJson(req));
    const n = await simpanStokAwal(b.bulan, b.rows, s.name);
    return Response.json({ ok: true, saved: n });
  });
}
