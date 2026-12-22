import { z } from "zod";
import { handle, readJson } from "@/lib/api";
import { HttpError, requireApiRole } from "@/lib/auth";
import { isValidDate } from "@/lib/dates";
import { batalKirimOiban, kirimOiban } from "@/lib/press/oiban";

/** Kirim oiban dari stok Press ke Barrel. */
export async function POST(req: Request) {
  return handle(async () => {
    const s = await requireApiRole(["leader", "admin"]);
    const b = z.object({ tanggal: z.string(), ids: z.array(z.number().int()).min(1).max(1000) }).parse(await readJson(req));
    if (!isValidDate(b.tanggal)) throw new HttpError(400, "Tanggal tidak valid.");
    return Response.json({ ok: true, ...(await kirimOiban(b.tanggal, b.ids, s.name)) });
  });
}

/** Batalkan kiriman (oiban kembali ke stok). */
export async function DELETE(req: Request) {
  return handle(async () => {
    const s = await requireApiRole(["leader", "admin"]);
    const b = z.object({ ids: z.array(z.number().int()).min(1).max(1000) }).parse(await readJson(req));
    return Response.json({ ok: true, batal: await batalKirimOiban(b.ids, s.name) });
  });
}
