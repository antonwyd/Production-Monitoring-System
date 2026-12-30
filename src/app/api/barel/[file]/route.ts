import { handle } from "@/lib/api";
import { HttpError, requireApiRole } from "@/lib/auth";
import { laporanBarel } from "@/lib/barel/data";
import { laporanBarelCsv, namaFileBarel } from "@/lib/barel/csv";
import { laporanBarelXlsx } from "@/lib/barel/excel";
import { laporanBarelPdf } from "@/lib/barel/pdf";
import { addDays, todayJakarta } from "@/lib/dates";
import { daftarMasalah } from "@/lib/press/pdca";

/** GET /api/barel/laporan.xlsx|.pdf|.csv ?bulan=YYYY-MM&sd=YYYY-MM-DD → Production_Report_BARREL_<sd>.<ext> */
export async function GET(req: Request, ctx: { params: Promise<{ file: string }> }) {
  return handle(async () => {
    const ses = await requireApiRole(["leader", "manager", "admin", "ppic"]);
    const { file } = await ctx.params;
    const pdf = file === "laporan.pdf";
    const csv = file === "laporan.csv";
    if (!pdf && !csv && file !== "laporan.xlsx") throw new HttpError(404, "Format tidak dikenal.");
    const u = new URL(req.url).searchParams;
    const today = todayJakarta();
    const b = u.get("bulan");
    const bulan = b && /^\d{4}-\d{2}$/.test(b) ? b : addDays(today, -1).slice(0, 7);
    const s = u.get("sd");
    const sd = s && /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : "";
    const [r, pdca] = await Promise.all([laporanBarel(bulan, sd, addDays(today, -1)), daftarMasalah("barel")]);
    if (csv)
      return new Response(laporanBarelCsv(r), {
        headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${namaFileBarel(r.sd, "csv")}"` },
      });
    const buf = pdf ? laporanBarelPdf(r, pdca, ses.name) : await laporanBarelXlsx(r, pdca);
    const name = namaFileBarel(r.sd, pdf ? "pdf" : "xlsx");
    return new Response(new Uint8Array(buf), {
      headers: {
        "Content-Type": pdf ? "application/pdf" : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `${pdf ? "inline" : "attachment"}; filename="${name}"`,
      },
    });
  });
}
