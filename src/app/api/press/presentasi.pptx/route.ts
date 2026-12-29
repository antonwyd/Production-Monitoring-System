import { handle } from "@/lib/api";
import { requireApiRole } from "@/lib/auth";
import { deckPptx } from "@/lib/deck/pptx";
import { deckPress } from "@/lib/deck/press";
import { laporanPress, periodePress } from "@/lib/press/laporan";

/** GET /api/press/presentasi.pptx?bulan=YYYY-MM&sd=YYYY-MM-DD */
export async function GET(req: Request) {
  return handle(async () => {
    await requireApiRole(["leader", "manager", "admin", "ppic"]);
    const { bulan, sd } = periodePress(new URL(req.url).searchParams);
    const d = deckPress(await laporanPress(bulan, sd));
    const buf = await deckPptx(d);
    return new Response(new Uint8Array(buf), {
      headers: { "Content-Type": "application/vnd.openxmlformats-officedocument.presentationml.presentation", "Content-Disposition": `attachment; filename="${d.file}"` },
    });
  });
}
