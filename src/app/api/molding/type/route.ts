import { z } from "zod";
import { handle, readJson } from "@/lib/api";
import { HttpError, requireApiRole } from "@/lib/auth";
import { isValidDate } from "@/lib/dates";
import { hapusType, simpanType } from "@/lib/molding/data";

const Body = z.object({
  mesin_id: z.number().int(),
  berlaku_mulai: z.string(),
  type: z.string().trim().min(1).max(60),
  catatan: z.string().max(300).nullable().default(null),
});

/** Ganti type MC Molding mulai tanggal tertentu. */
export async function POST(req: Request) {
  return handle(async () => {
    const s = await requireApiRole(["leader", "admin"]);
    const b = Body.parse(await readJson(req));
    if (!isValidDate(b.berlaku_mulai)) throw new HttpError(400, "Tanggal tidak valid.");
    try {
      await simpanType(b.mesin_id, b.berlaku_mulai, b.type.toUpperCase(), b.catatan?.trim() || null, s.name);
    } catch (e) {
      throw new HttpError(422, e instanceof Error ? e.message : "Gagal menyimpan.");
    }
    return Response.json({ ok: true });
  });
}

export async function DELETE(req: Request) {
  return handle(async () => {
    const s = await requireApiRole(["leader", "admin"]);
    const u = new URL(req.url);
    const mesinId = Number(u.searchParams.get("mesin_id"));
    const tgl = u.searchParams.get("berlaku_mulai") ?? "";
    if (!Number.isInteger(mesinId) || !isValidDate(tgl)) throw new HttpError(400, "Parameter tidak valid.");
    return Response.json({ ok: await hapusType(mesinId, tgl, s.name) });
  });
}
