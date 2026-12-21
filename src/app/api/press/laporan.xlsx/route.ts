import { handle } from "@/lib/api";
import { requireApiRole } from "@/lib/auth";
import { todayJakarta } from "@/lib/dates";
import { dashboard, stokPress } from "@/lib/press/data";
import { laporanPressXlsx } from "@/lib/press/excel";
import { daysOfMonth } from "@/lib/press/logic";
import { daftarMasalah } from "@/lib/press/pdca";

/** GET /api/press/laporan.xlsx?bulan=YYYY-MM&sd=YYYY-MM-DD */
export async function GET(req: Request) {
  return handle(async () => {
    await requireApiRole(["leader", "manager", "admin", "ppic"]);
    const u = new URL(req.url).searchParams;
    const today = todayJakarta();
    const b = u.get("bulan");
    const bulan = b && /^\d{4}-\d{2}$/.test(b) ? b : today.slice(0, 7);
    const days = daysOfMonth(bulan);
    const s = u.get("sd");
    const sd = s && /^\d{4}-\d{2}-\d{2}$/.test(s) && s.startsWith(bulan) ? s : today < days[0] ? days[0] : today > days.at(-1)! ? days.at(-1)! : today;
    const [{ uploads, rows, hasil }, stok, pdca] = await Promise.all([dashboard(bulan, sd), stokPress(bulan, sd), daftarMasalah()]);
    const buf = await laporanPressXlsx({ bulan, sd, days, rows, hasil: hasil.filter((h) => h.tanggal <= sd), stok: stok.rows, kirim: stok.kirimBulan.filter((k) => k.tanggal <= sd), revisi: uploads.at(-1)?.revisi ?? null, pdca });
    return new Response(new Uint8Array(buf), {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="Laporan-Press-${bulan}.xlsx"`,
      },
    });
  });
}
