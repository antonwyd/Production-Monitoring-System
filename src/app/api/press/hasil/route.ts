import { z } from "zod";
import { handle, readJson } from "@/lib/api";
import { HttpError, requireApiRole } from "@/lib/auth";
import { isValidDate } from "@/lib/dates";
import { hapusHasil, simpanHasil, simpanKirim } from "@/lib/press/data";
import { KATEGORI_4M } from "@/lib/press/logic";

const Body = z.object({
  tanggal: z.string(),
  rows: z
    .array(
      z.object({
        mesin_id: z.number().int(),
        type: z.string().max(40).nullable(),
        plan: z.number().min(0),
        pcs_ok: z.number().int().min(0),
        jam_jalan: z.number().min(0).max(24).nullable(),
        jam_ot: z.number().min(0).max(24).nullable(),
        operator: z.string().max(60).nullable(),
        mc_status: z.enum(["running", "mati"]),
        penyebab: z.string().max(500).nullable(),
        kategori_4m: z.enum(KATEGORI_4M).nullable(),
        catatan: z.string().max(500).nullable(),
      }),
    )
    .max(100),
  /** Out to Barrel per MC hari itu (qty 0 = hapus). */
  kirim: z.array(z.object({ mesin_id: z.number().int(), type: z.string().max(40).nullable(), qty: z.number().int().min(0).max(100_000_000) })).max(100).default([]),
});

export async function POST(req: Request) {
  return handle(async () => {
    const s = await requireApiRole(["leader", "admin"]);
    const b = Body.parse(await readJson(req));
    if (!isValidDate(b.tanggal)) throw new HttpError(400, "Tanggal tidak valid.");
    const kurang = b.rows.filter((r) => (r.mc_status === "mati" || r.pcs_ok < r.plan) && !r.penyebab?.trim());
    if (kurang.length) throw new HttpError(422, `Penyebab wajib diisi untuk MC mati atau yang hasilnya di bawah plan (${kurang.length} MC).`);
    const n = await simpanHasil(
      b.tanggal,
      b.rows.map(({ plan: _p, ...r }) => ({ ...r, penyebab: r.penyebab?.trim() || null, catatan: r.catatan?.trim() || null, operator: r.operator?.trim() || null })),
      s.name,
    );
    const k = b.kirim.length ? await simpanKirim(b.tanggal, b.kirim, s.name) : 0;
    return Response.json({ ok: true, saved: n, kirim: k });
  });
}

export async function DELETE(req: Request) {
  return handle(async () => {
    const s = await requireApiRole(["leader", "admin"]);
    const u = new URL(req.url);
    const tanggal = u.searchParams.get("tanggal") ?? "";
    const mesinId = Number(u.searchParams.get("mesin_id"));
    if (!isValidDate(tanggal) || !Number.isInteger(mesinId)) throw new HttpError(400, "Parameter tidak valid.");
    const ok = await hapusHasil(tanggal, mesinId, s.name);
    return Response.json({ ok });
  });
}
