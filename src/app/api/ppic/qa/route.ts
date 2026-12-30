import { z } from "zod";
import { handle, readJson } from "@/lib/api";
import { HttpError, requireApiRole } from "@/lib/auth";
import { isValidMonth, SECTIONS } from "@/lib/monthly";
import { PLAN_EDIT } from "@/lib/ppic";
import { simpanAwalQa } from "@/lib/qa/planQa";

const n = z.number().finite().min(0);
const Body = z.object({
  month: z.string(),
  section: z.string(),
  production: n,
  workDays: z.array(z.number().int().min(1).max(31)).max(31),
  hoursNormal: n,
  units: n,
  productivity: n,
  note: z.string().max(1000),
});

/** Plan Awal QA per section (hanya PPIC / admin). Disimpan ke tab "Plan Bulanan". */
export async function POST(req: Request) {
  return handle(async () => {
    const s = await requireApiRole(PLAN_EDIT);
    const b = Body.parse(await readJson(req));
    if (!isValidMonth(b.month)) throw new HttpError(400, "Bulan tidak valid.");
    if (!SECTIONS.some((x) => x.key === b.section))
      throw new HttpError(400, "Section tidak dikenal.");
    if (!b.production) throw new HttpError(422, "Isi plan produksi.");
    if (!b.workDays.length)
      throw new HttpError(422, "Pilih minimal satu hari kerja.");
    await simpanAwalQa(
      {
        ...b,
        production: Math.round(b.production),
        units: Math.round(b.units),
        workDays: [...new Set(b.workDays)].sort((x, y) => x - y),
      },
      s.name,
      s.role,
    );
    return Response.json({ ok: true });
  });
}
