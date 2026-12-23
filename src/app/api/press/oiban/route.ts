import { z } from "zod";
import { handle, readJson } from "@/lib/api";
import { HttpError, requireApiRole } from "@/lib/auth";
import { isValidDate } from "@/lib/dates";
import { hapusOiban, oibanHasil, tambahOiban } from "@/lib/press/oiban";

const Baris = z.object({ item: z.string().trim().min(1).max(60), item_id: z.string().trim().max(60).nullable(), lot: z.string().trim().min(1).max(40), oiban: z.number().int().min(1).max(10_000_000), qty: z.number().int().min(1).max(10_000_000) });
const Body = z.object({ tanggal: z.string(), mesin_id: z.number().int(), rows: z.array(Baris).min(1).max(500) });

/** GET ?tanggal=&mesin_id= : oiban hasil satu MC hari itu. */
export async function GET(req: Request) {
  return handle(async () => {
    await requireApiRole(["leader", "manager", "admin", "ppic"]);
    const u = new URL(req.url).searchParams;
    const tanggal = u.get("tanggal") ?? "";
    const mesinId = Number(u.get("mesin_id"));
    if (!isValidDate(tanggal) || !Number.isInteger(mesinId)) throw new HttpError(400, "Tanggal / MC tidak valid.");
    return Response.json({ rows: await oibanHasil(tanggal, mesinId) });
  });
}

/** Tambah oiban hasil MC (jadi stok Press). */
export async function POST(req: Request) {
  return handle(async () => {
    const s = await requireApiRole(["leader", "admin"]);
    const b = Body.parse(await readJson(req));
    if (!isValidDate(b.tanggal)) throw new HttpError(400, "Tanggal tidak valid.");
    const n = await tambahOiban(b.tanggal, b.mesin_id, b.rows, s.name);
    return Response.json({ ok: true, saved: n });
  });
}

/** Hapus oiban (hanya yang belum dikirim). */
export async function DELETE(req: Request) {
  return handle(async () => {
    const s = await requireApiRole(["leader", "admin"]);
    const b = z.object({ ids: z.array(z.number().int()).min(1).max(500) }).parse(await readJson(req));
    return Response.json({ ok: true, deleted: await hapusOiban(b.ids, s.name) });
  });
}
