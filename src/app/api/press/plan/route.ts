import { handle } from "@/lib/api";
import { HttpError, requireApiRole } from "@/lib/auth";
import { daftarMesin, daftarUpload, simpanPlan } from "@/lib/press/data";
import { parsePlanXlsx } from "@/lib/press/planXlsx";

/** Upload Excel plan PPIC. ?preview=1 hanya membaca file; tanpa itu disimpan sebagai revisi baru. */
export async function POST(req: Request) {
  return handle(async () => {
    const s = await requireApiRole(["ppic", "admin"]);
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
    const revisiBaru = lama.length ? lama.at(-1)!.revisi + 1 : 0;
    if (new URL(req.url).searchParams.get("preview")) {
      return Response.json({ bulan: parsed.bulan, pic: parsed.pic ?? null, tanggalRevisi: parsed.tanggalRevisi ?? null, warnings: parsed.warnings, rows: ringkas, revisiBaru });
    }
    try {
      const r = await simpanPlan(parsed, s.name, String(form.get("alasan") ?? ""), file.name);
      return Response.json({ ok: true, ...r, bulan: parsed.bulan });
    } catch (e) {
      throw new HttpError(422, e instanceof Error ? e.message : "Gagal menyimpan plan.");
    }
  });
}
