import { PLAN_EDIT } from "@/lib/ppic";
import { z } from "zod";
import { handle } from "@/lib/api";
import { HttpError, requireApiRole } from "@/lib/auth";
import { daftarMesin, daftarUpload, simpanPlan, simpanPlanManual } from "@/lib/press/data";
import { parsePlanXlsx } from "@/lib/press/planXlsx";
import { planAwalTerkunci } from "@/lib/planLapis";
import { todayJakarta } from "@/lib/dates";

const Manual = z.object({
  bulan: z.string().regex(/^\d{4}-\d{2}$/),
  alasan: z.string().max(500).default(""),
  rows: z
    .array(
      z.object({
        mesin_id: z.number().int(),
        type: z.string().max(60).nullable(),
        harian: z.record(z.string().regex(/^\d{4}-\d{2}-\d{2}$/), z.number().min(0).max(10_000_000)),
      }),
    )
    .min(1)
    .max(200),
});

/**
 * Plan PPIC.
 * - JSON {bulan, alasan, rows}: plan diketik manual di sistem.
 * - multipart file: upload Excel; ?preview=1 hanya membaca file.
 * Keduanya disimpan sebagai revisi baru (0 = Plan Awal).
 */
export async function POST(req: Request) {
  return handle(async () => {
    const s = await requireApiRole(PLAN_EDIT);
    if ((req.headers.get("content-type") ?? "").includes("application/json")) {
      const parsed = Manual.safeParse(await req.json());
      if (!parsed.success) throw new HttpError(400, "Data plan tidak valid.");
      const { bulan, rows, alasan } = parsed.data;
      try {
        const r = await simpanPlanManual(bulan, rows, s.name, alasan, s.role);
        return Response.json({ ok: true, ...r, bulan });
      } catch (e) {
        throw new HttpError(422, e instanceof Error ? e.message : "Gagal menyimpan plan.");
      }
    }
    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) throw new HttpError(400, "Pilih file Excel (.xlsx).");
    if (file.size > 5 * 1024 * 1024) throw new HttpError(400, "File terlalu besar (maks 5 MB).");
    let parsed;
    try {
      parsed = await parsePlanXlsx(Buffer.from(await file.arrayBuffer()));
    } catch (e) {
      throw new HttpError(422, e instanceof Error ? e.message : "File tidak bisa dibaca.");
    }
    const [mesin, lama] = await Promise.all([daftarMesin(), daftarUpload(parsed.bulan)]);
    const kode = new Set(mesin.map((m) => m.kode));
    const ringkas = parsed.rows.map((r) => ({ mc: r.mc, type: r.type, total: Object.values(r.harian).reduce((a, b) => a + b, 0), hariKerja: Object.values(r.harian).filter((q) => q > 0).length, adaDiMaster: kode.has(r.mc) }));
    const revisiBaru = !lama.length || (!planAwalTerkunci(parsed.bulan, todayJakarta()) && lama.length <= 1) ? 0 : lama.at(-1)!.revisi + 1;
    if (new URL(req.url).searchParams.get("preview")) {
      return Response.json({ bulan: parsed.bulan, pic: parsed.pic ?? null, tanggalRevisi: parsed.tanggalRevisi ?? null, warnings: parsed.warnings, rows: ringkas, revisiBaru });
    }
    try {
      const r = await simpanPlan(parsed, s.name, String(form.get("alasan") ?? ""), file.name, s.role);
      return Response.json({ ok: true, ...r, bulan: parsed.bulan });
    } catch (e) {
      throw new HttpError(422, e instanceof Error ? e.message : "Gagal menyimpan plan.");
    }
  });
}
