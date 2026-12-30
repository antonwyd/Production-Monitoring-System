import { z } from "zod";
import { handle, readJson } from "@/lib/api";
import { HttpError, requireApiRole } from "@/lib/auth";
import { isValidDate } from "@/lib/dates";
import { hapusHasil, simpanHasil } from "@/lib/molding/data";
import { KATEGORI_4M } from "@/lib/press/logic";

const Body = z.object({
  tanggal: z.string(),
  rows: z
    .array(
      z.object({
        mesin_id: z.number().int(),
        type: z.string().trim().min(1, "Type wajib diisi.").max(60),
        plan: z.number().min(0),
        pcs_ok: z.number().int().min(0),
        jam_jalan: z.number().min(0).max(24).nullable(),
        jam_ot: z.number().min(0).max(24).nullable(),
        operator: z.string().max(60).nullable(),
        mc_status: z.enum(["running", "mati"]),
        penyebab: z.string().max(500).nullable(),
        kategori_4m: z.enum(KATEGORI_4M).nullable(),
        catatan: z.string().max(500).nullable(),
        oiban: z
          .array(z.object({ lot: z.string().trim().min(1, "Lot wajib diisi.").max(20), dari: z.number().int().min(1), sampai: z.number().int().min(1), qty: z.number().int().min(1) }))
          .max(40)
          .optional(),
      }),
    )
    .min(1)
    .max(60),
});

/**
 * Hasil harian Molding. Satu baris = MC + type (hari ganti type boleh 2 baris per MC).
 * Penyebab wajib kalau MC mati atau total hasil MC di bawah plan.
 */
export async function POST(req: Request) {
  return handle(async () => {
    const s = await requireApiRole(["leader", "admin"]);
    const b = Body.parse(await readJson(req));
    if (!isValidDate(b.tanggal)) throw new HttpError(400, "Tanggal tidak valid.");
    const perMc = new Map<number, { plan: number; pcs: number; mati: boolean; penyebab: boolean }>();
    for (const r of b.rows) {
      const x = perMc.get(r.mesin_id) ?? { plan: 0, pcs: 0, mati: true, penyebab: false };
      x.plan = Math.max(x.plan, r.plan);
      x.pcs += r.pcs_ok;
      x.mati = x.mati && r.mc_status === "mati";
      x.penyebab = x.penyebab || !!r.penyebab?.trim();
      perMc.set(r.mesin_id, x);
    }
    const kurang = [...perMc.values()].filter((x) => (x.mati || x.pcs < x.plan) && !x.penyebab);
    if (kurang.length) throw new HttpError(422, `Penyebab wajib diisi untuk MC mati atau yang hasilnya di bawah plan (${kurang.length} MC).`);
    const types = b.rows.map((r) => `${r.mesin_id}|${r.type.toUpperCase()}`);
    if (new Set(types).size !== types.length) throw new HttpError(422, "Satu MC tidak boleh punya 2 baris dengan type yang sama.");
    try {
      const n = await simpanHasil(
        b.tanggal,
        b.rows.map(({ plan: _p, ...r }) => ({ ...r, type: r.type.toUpperCase(), penyebab: r.penyebab?.trim() || null, catatan: r.catatan?.trim() || null, operator: r.operator?.trim() || null })),
        s.name,
      );
      return Response.json({ ok: true, saved: n });
    } catch (e) {
      throw new HttpError(422, e instanceof Error ? e.message : "Gagal menyimpan.");
    }
  });
}

export async function DELETE(req: Request) {
  return handle(async () => {
    const s = await requireApiRole(["leader", "admin"]);
    const u = new URL(req.url);
    const tanggal = u.searchParams.get("tanggal") ?? "";
    const mesinId = Number(u.searchParams.get("mesin_id"));
    const type = u.searchParams.get("type");
    if (!isValidDate(tanggal) || !Number.isInteger(mesinId)) throw new HttpError(400, "Parameter tidak valid.");
    return Response.json({ ok: await hapusHasil(tanggal, mesinId, type || null, s.name) });
  });
}
