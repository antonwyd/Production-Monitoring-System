import { z } from "zod";
import { handle } from "@/lib/api";
import { HttpError, requireApiRole } from "@/lib/auth";
import { simpanInduk } from "@/lib/planIndukData";
import { KELOMPOK, SECTION_INDUK } from "@/lib/planInduk";
import { PLAN_EDIT } from "@/lib/ppic";

const SEC = SECTION_INDUK.map((s) => s.k) as [string, ...string[]];
const KEL = KELOMPOK.map((k) => k.k) as [string, ...string[]];
const Body = z.object({
  bulan: z.string().regex(/^\d{4}-\d{2}$/),
  pic: z.string().trim().max(80).nullable().default(null),
  update_tgl: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .default(null),
  catatan: z.string().trim().max(1000).nullable().default(null),
  sel: z
    .array(
      z.object({
        section: z.enum(SEC),
        kelompok: z.enum(KEL),
        part: z.string().trim().max(60),
        d: z.string().trim().max(4),
        qty: z.number().min(0).max(1_000_000_000),
        urut: z.number().int().min(0).max(10000),
      }),
    )
    .min(1)
    .max(3000),
});

/** Monthly Production Plan PPIC (FR/PPC/02): ganti seluruh isi satu bulan. Hanya PPIC/admin. */
export async function POST(req: Request) {
  return handle(async () => {
    const s = await requireApiRole(PLAN_EDIT);
    const p = Body.safeParse(await req.json());
    if (!p.success) throw new HttpError(400, "Data Monthly Production Plan tidak valid.");
    const { bulan, sel, pic, update_tgl, catatan } = p.data;
    try {
      const n = await simpanInduk(
        bulan,
        sel as never,
        { pic: pic || null, update_tgl, catatan: catatan || null },
        s.name,
      );
      return Response.json({ ok: true, sel: n });
    } catch (e) {
      throw new HttpError(
        422,
        e instanceof Error ? e.message : "Gagal menyimpan Monthly Production Plan.",
      );
    }
  });
}
