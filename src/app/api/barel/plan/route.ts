import { PLAN_EDIT } from "@/lib/ppic";
import { z } from "zod";
import { handle, readJson } from "@/lib/api";
import { HttpError, requireApiRole } from "@/lib/auth";
import { isValidDate } from "@/lib/dates";
import { cekKunciPlan, simpanPlan } from "@/lib/barel/data";

const n = z.number().finite().min(0);
const Body = z.object({
  bulan: z.string().regex(/^\d{4}-\d{2}$/),
  setting: z
    .array(z.object({ line: z.enum(["kakei", "jiki"]), plan_pcs: n, plan_mc_hari: n, kap_mc_hari: n.nullable(), mc_per_jam: n.nullable(), jam_normal: n.nullable(), menit_hari: n.max(1440).nullable(), loss_terencana: n.max(1440).nullable() }))
    .length(2),
  planType: z.array(z.object({ line: z.enum(["kakei", "jiki"]), type_id: z.number().int(), plan_pcs: n })).max(400),
  qty: z.array(z.object({ id: z.number().int(), qty_kakei: n.nullable(), qty_jiki: n.nullable(), aktif: z.boolean() })).max(200),
  kalender: z.array(z.object({ tanggal: z.string(), status: z.enum(["Kerja", "Libur", "Default"]), keterangan: z.string().max(120).nullable() })).max(31),
});

export async function POST(req: Request) {
  return handle(async () => {
    const s = await requireApiRole(PLAN_EDIT);
    const b = Body.parse(await readJson(req));
    if (b.kalender.some((k) => !isValidDate(k.tanggal) || !k.tanggal.startsWith(b.bulan))) throw new HttpError(400, "Tanggal kalender tidak valid.");
    await cekKunciPlan(b, s.role);
    await simpanPlan(b, s.name);
    return Response.json({ ok: true });
  });
}
