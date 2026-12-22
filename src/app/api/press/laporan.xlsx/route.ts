import { handle } from "@/lib/api";
import { requireApiRole } from "@/lib/auth";
import { laporanPressXlsx } from "@/lib/press/excel";
import { laporanPress, periodePress } from "@/lib/press/laporan";

/** GET /api/press/laporan.xlsx?bulan=YYYY-MM&sd=YYYY-MM-DD */
export async function GET(req: Request) {
  return handle(async () => {
    await requireApiRole(["leader", "manager", "admin", "ppic"]);
    const { bulan, sd } = periodePress(new URL(req.url).searchParams);
    const buf = await laporanPressXlsx(await laporanPress(bulan, sd));
    return new Response(new Uint8Array(buf), {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="Laporan-Press-${bulan}.xlsx"`,
      },
    });
  });
}
