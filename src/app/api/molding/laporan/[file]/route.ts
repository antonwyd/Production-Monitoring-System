import { handle } from "@/lib/api";
import { HttpError, requireApiRole } from "@/lib/auth";
import { lihatMolding } from "@/lib/features";
import {
  moldingCsv,
  moldingPdf,
  moldingXlsx,
  namaFileMolding,
} from "@/lib/molding/laporan";
import { laporanMolding } from "@/lib/molding/laporanData";

const TYPE: Record<string, string> = {
  pdf: "application/pdf",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  csv: "text/csv; charset=utf-8",
};

/** GET /api/molding/laporan/pdf|xlsx|csv?bulan=YYYY-MM&sd=YYYY-MM-DD → Production_Report_MOLDING_<sd>.<ext> */
export async function GET(
  req: Request,
  ctx: { params: Promise<{ file: string }> },
) {
  return handle(async () => {
    const session = await requireApiRole([
      "leader",
      "manager",
      "admin",
      "ppic",
    ]);
    if (!lihatMolding(session.role))
      throw new HttpError(403, "Modul Molding belum dibuka untuk role ini.");
    const { file } = await ctx.params;
    if (!TYPE[file]) throw new HttpError(404, "Format tidak dikenal.");
    const q = new URL(req.url).searchParams;
    const L = await laporanMolding(q.get("bulan"), q.get("sd"));
    const body =
      file === "pdf"
        ? moldingPdf(L, session.name)
        : file === "xlsx"
          ? await moldingXlsx(L, session.name)
          : moldingCsv(L);
    return new Response(
      typeof body === "string" ? body : new Uint8Array(body),
      {
        headers: {
          "Content-Type": TYPE[file],
          "Content-Disposition": `attachment; filename="${namaFileMolding(L.sd, file)}"`,
          "Cache-Control": "no-store",
        },
      },
    );
  });
}
