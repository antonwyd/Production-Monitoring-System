import { handle } from "@/lib/api";
import { requireApiRole } from "@/lib/auth";
import { laporanBarelQuery } from "@/lib/barel/laporan";
import { deckBarel } from "@/lib/deck/barel";
import { deckPptx } from "@/lib/deck/pptx";

/** GET /api/barel/presentasi.pptx?bulan=YYYY-MM&sd=YYYY-MM-DD */
export async function GET(req: Request) {
  return handle(async () => {
    await requireApiRole(["leader", "manager", "admin", "ppic"]);
    const { r, pdca } = await laporanBarelQuery(new URL(req.url).searchParams);
    const d = deckBarel(r, pdca);
    const buf = await deckPptx(d);
    return new Response(new Uint8Array(buf), {
      headers: { "Content-Type": "application/vnd.openxmlformats-officedocument.presentationml.presentation", "Content-Disposition": `attachment; filename="${d.file}"` },
    });
  });
}
