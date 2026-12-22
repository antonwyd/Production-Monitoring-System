import { z } from "zod";
import { handle, readJson } from "@/lib/api";
import { HttpError, requireApiRole } from "@/lib/auth";
import { buatMasalah } from "@/lib/press/pdca";
import { PatchSchema } from "./schema";

const Baru = PatchSchema.extend({ judul: z.string().trim().min(3, "Judul masalah minimal 3 huruf.").max(200), tanggal_mulai: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal mulai belum diisi."), proses: z.enum(["press", "barel", "molding"]).optional() });

export async function POST(req: Request) {
  return handle(async () => {
    const s = await requireApiRole(["leader", "admin"]);
    const r = Baru.safeParse(await readJson(req));
    if (!r.success) throw new HttpError(400, r.error.issues[0]?.message ?? "Data tidak valid.");
    const { proses, ...data } = r.data;
    const m = await buatMasalah(data, s.name, s.role === "admin" ? "Admin" : "Leader", proses ?? "press");
    return Response.json({ ok: true, id: m.id });
  });
}
