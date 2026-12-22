import { z } from "zod";
import { handle, readJson } from "@/lib/api";
import { HttpError, requireApiRole } from "@/lib/auth";
import { isValidDate } from "@/lib/dates";
import { simpanKirim } from "@/lib/molding/data";

const Body = z.object({
  tanggal: z.string(),
  rows: z.array(z.object({ type: z.string().trim().min(1).max(60), qty: z.number().int().min(0).max(100_000_000), catatan: z.string().max(300).nullable().optional() })).min(1).max(100),
});

/** Kirim hasil Molding ke QA (qty 0 = hapus). */
export async function POST(req: Request) {
  return handle(async () => {
    const s = await requireApiRole(["leader", "admin"]);
    const b = Body.parse(await readJson(req));
    if (!isValidDate(b.tanggal)) throw new HttpError(400, "Tanggal tidak valid.");
    try {
      return Response.json({ ok: true, saved: await simpanKirim(b.tanggal, b.rows, s.name) });
    } catch (e) {
      throw new HttpError(422, e instanceof Error ? e.message : "Gagal menyimpan.");
    }
  });
}
