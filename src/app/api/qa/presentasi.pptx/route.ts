import { handle } from "@/lib/api";
import { requireApiRole } from "@/lib/auth";
import { deckPptx } from "@/lib/deck/pptx";
import { deckQa } from "@/lib/deck/qa";
import { laporanQa } from "@/lib/deck/qaLaporan";

/** GET /api/qa/presentasi.pptx?month=YYYY-MM */
export async function GET(req: Request) {
  return handle(async () => {
    await requireApiRole(["leader", "manager", "admin"]);
    const d = deckQa(await laporanQa(new URL(req.url).searchParams.get("month")));
    const buf = await deckPptx(d);
    return new Response(new Uint8Array(buf), {
      headers: { "Content-Type": "application/vnd.openxmlformats-officedocument.presentationml.presentation", "Content-Disposition": `attachment; filename="${d.file}"` },
    });
  });
}
