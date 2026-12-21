import { z } from "zod";
import { handle, readJson } from "@/lib/api";
import { requireApiRole } from "@/lib/auth";
import { tambahType } from "@/lib/barel/data";

const Body = z.object({ type: z.string().trim().min(2).max(40), d: z.enum(["D1", "D2"]) });

export async function POST(req: Request) {
  return handle(async () => {
    const s = await requireApiRole(["leader", "admin", "ppic"]);
    const b = Body.parse(await readJson(req));
    await tambahType(b.type, b.d, s.name);
    return Response.json({ ok: true });
  });
}
