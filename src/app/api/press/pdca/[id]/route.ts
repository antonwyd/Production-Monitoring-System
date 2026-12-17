import { z } from "zod";
import { handle, readJson } from "@/lib/api";
import { HttpError, requireApiRole } from "@/lib/auth";
import { bukaLagi, simpanMasalah, tambahCatatan, tutupMasalah } from "@/lib/press/pdca";
import { PatchSchema } from "../schema";

const PERAN: Record<string, string> = { leader: "Leader", admin: "Admin", manager: "Top Management", ppic: "PPIC" };
const Body = z.discriminatedUnion("aksi", [
  z.object({ aksi: z.literal("simpan"), data: PatchSchema }),
  z.object({ aksi: z.literal("tutup") }),
  z.object({ aksi: z.literal("buka"), alasan: z.string().max(500) }),
  z.object({ aksi: z.literal("catatan"), isi: z.string().max(2000) }),
]);

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const id = Number((await ctx.params).id);
    if (!Number.isInteger(id)) throw new HttpError(400, "ID tidak valid.");
    const r = Body.safeParse(await readJson(req));
    if (!r.success) throw new HttpError(400, "Data tidak valid.");
    const b = r.data;
    // Catatan/arahan boleh dari Top Management; ubah isi dan status hanya leader/admin.
    const s = await requireApiRole(b.aksi === "catatan" ? ["leader", "admin", "manager"] : ["leader", "admin"]);
    const peran = PERAN[s.role] ?? s.role;
    try {
      if (b.aksi === "simpan") return Response.json({ ok: true, m: await simpanMasalah(id, b.data, s.name) });
      if (b.aksi === "tutup") return Response.json({ ok: true, m: await tutupMasalah(id, s.name, peran) });
      if (b.aksi === "buka") return Response.json({ ok: true, m: await bukaLagi(id, b.alasan, s.name, peran) });
      return Response.json({ ok: true, c: await tambahCatatan(id, b.isi, s.name, peran) });
    } catch (e) {
      throw new HttpError(422, e instanceof Error ? e.message : "Gagal.");
    }
  });
}
