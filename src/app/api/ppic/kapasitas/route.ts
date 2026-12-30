import { handle } from "@/lib/api";
import { HttpError, requireApiRole } from "@/lib/auth";
import { bacaKapasitas } from "@/lib/kapasitasXlsx";
import { simpanKapasitas } from "@/lib/kapasitasData";
import { PLAN_EDIT } from "@/lib/ppic";

/** Upload master kapasitas (Excel template). ?preview=1 = baca saja, tanpa simpan. Hanya PPIC/admin. */
export async function POST(req: Request) {
  return handle(async () => {
    const s = await requireApiRole(PLAN_EDIT);
    const preview = new URL(req.url).searchParams.get("preview") === "1";
    const fd = await req.formData();
    const f = fd.get("file");
    if (!(f instanceof File))
      throw new HttpError(400, "Pilih file Excel dulu.");
    if (f.size > 5_000_000)
      throw new HttpError(400, "File terlalu besar (maks 5 MB).");
    let d;
    try {
      d = await bacaKapasitas(await f.arrayBuffer());
    } catch (e) {
      throw new HttpError(
        400,
        e instanceof Error ? e.message : "File tidak bisa dibaca.",
      );
    }
    if (preview) return Response.json({ ok: true, data: d });
    try {
      const n = await simpanKapasitas(d, s.name, f.name);
      return Response.json({ ok: true, jenis: d.jenis, baris: n });
    } catch (e) {
      throw new HttpError(
        400,
        e instanceof Error ? e.message : "Gagal menyimpan.",
      );
    }
  });
}
