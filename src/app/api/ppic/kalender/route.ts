import { z } from "zod";
import { handle } from "@/lib/api";
import { HttpError, requireApiRole } from "@/lib/auth";
import { audit } from "@/lib/db/supa";
import { simpanKalenderKerja } from "@/lib/kalenderKerja";
import { PLAN_EDIT } from "@/lib/ppic";

const Body = z.object({
  bulan: z.string().regex(/^\d{4}-\d{2}$/),
  hari: z
    .array(
      z.object({
        tanggal: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        status: z.enum(["Libur", "Masuk", "Default"]),
        keterangan: z.string().trim().max(120).nullable(),
      }),
    )
    .max(31),
});

/** Kalender kerja PPIC (libur & Sabtu/Minggu masuk) per bulan. Hanya PPIC/admin. */
export async function POST(req: Request) {
  return handle(async () => {
    const s = await requireApiRole(PLAN_EDIT);
    const p = Body.safeParse(await req.json());
    if (!p.success) throw new HttpError(400, "Data kalender tidak valid.");
    const { bulan, hari } = p.data;
    if (hari.some((h) => !h.tanggal.startsWith(bulan))) throw new HttpError(400, "Tanggal di luar bulan.");
    await simpanKalenderKerja(hari.map((h) => ({ ...h, keterangan: h.keterangan || null })), s.name);
    await audit(s.name, "kalender_kerja", bulan, "ubah kalender kerja", null, hari.filter((h) => h.status !== "Default"));
    return Response.json({ ok: true });
  });
}
