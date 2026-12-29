import { z } from "zod";
import { handle, readJson } from "@/lib/api";
import { HttpError, requireApiRole } from "@/lib/auth";
import type { Role } from "@/lib/types";
import { bukaLagi, getMasalah, hapusTindakan, setujuiPlan, simpanMasalah, tambahCatatan, tambahTindakan, tindakLanjut, tutupMasalah, ubahTindakan } from "@/lib/press/pdca";
import { PatchSchema, TindakanSchema } from "../schema";

const PERAN: Record<string, string> = { leader: "Leader", admin: "Admin", manager: "Top Management", ppic: "PPIC" };
const Body = z.discriminatedUnion("aksi", [
  z.object({ aksi: z.literal("simpan"), data: PatchSchema }),
  z.object({ aksi: z.literal("tindakan_tambah"), data: TindakanSchema }),
  z.object({ aksi: z.literal("tindakan_ubah"), tid: z.number().int(), data: TindakanSchema.partial() }),
  z.object({ aksi: z.literal("tindakan_hapus"), tid: z.number().int() }),
  z.object({ aksi: z.literal("setujui_plan") }),
  z.object({ aksi: z.literal("tutup") }),
  z.object({ aksi: z.literal("buka"), alasan: z.string().max(500) }),
  z.object({ aksi: z.literal("catatan"), isi: z.string().max(2000), arahan: z.boolean().optional(), jabatan: z.string().max(80).nullable().optional() }),
  z.object({ aksi: z.literal("tindak_lanjut"), cid: z.number().int(), isi: z.string().max(2000) }),
]);
type Aksi = z.infer<typeof Body>["aksi"];
const EDIT: Role[] = ["leader", "admin"];
// Isi PDCA: leader/admin. Setujui Plan: Section Head (leader), admin, Top Management. Close: Top Management / admin.
const HAK: Record<Aksi, Role[]> = {
  simpan: EDIT, tindakan_tambah: EDIT, tindakan_ubah: EDIT, tindakan_hapus: EDIT, tindak_lanjut: EDIT,
  setujui_plan: ["leader", "admin", "manager"],
  tutup: ["admin", "manager"],
  buka: ["leader", "admin", "manager"],
  catatan: ["leader", "admin", "manager"],
};

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const id = Number((await ctx.params).id);
    if (!Number.isInteger(id)) throw new HttpError(400, "ID tidak valid.");
    const r = Body.safeParse(await readJson(req));
    if (!r.success) throw new HttpError(400, r.error.issues[0]?.message ?? "Data tidak valid.");
    const b = r.data;
    const s = await requireApiRole(HAK[b.aksi]);
    const peran = PERAN[s.role] ?? s.role;
    try {
      if (b.aksi === "simpan") await simpanMasalah(id, b.data, s.name, peran);
      else if (b.aksi === "tindakan_tambah") await tambahTindakan(id, b.data, s.name, peran);
      else if (b.aksi === "tindakan_ubah") await ubahTindakan(id, b.tid, b.data, s.name, peran);
      else if (b.aksi === "tindakan_hapus") await hapusTindakan(id, b.tid, s.name, peran);
      else if (b.aksi === "setujui_plan") await setujuiPlan(id, s.name, peran);
      else if (b.aksi === "tutup") await tutupMasalah(id, s.name, peran);
      else if (b.aksi === "buka") await bukaLagi(id, b.alasan, s.name, peran);
      else if (b.aksi === "catatan") await tambahCatatan(id, b.isi, s.name, peran, s.role === "manager" || (s.role === "admin" && !!b.arahan), b.jabatan ?? null);
      else await tindakLanjut(id, b.cid, b.isi, s.name);
    } catch (e) {
      throw new HttpError(422, e instanceof Error ? e.message : "Gagal.");
    }
    // Selalu kirim keadaan terbaru supaya tampilan sinkron dengan database.
    return Response.json({ ok: true, ...(await getMasalah(id)) });
  });
}
