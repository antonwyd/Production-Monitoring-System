import { notFound } from "next/navigation";
import AppShell from "@/components/AppShell";
import { BarelHeader } from "@/components/barel/ui";
import PdcaWorkspace from "@/components/press/PdcaWorkspace";
import { requirePageRole } from "@/lib/auth";
import { lossLine } from "@/lib/barel/data";
import { LINES, type Line } from "@/lib/barel/logic";
import { todayJakarta } from "@/lib/dates";
import { supaReady } from "@/lib/db/supa";
import { getMasalah } from "@/lib/press/pdca";
import { hakDari, STEPS, type StepKey } from "@/lib/press/pdca-logic";

export const metadata = { title: "Barrel: PDCA" };
export const dynamic = "force-dynamic";

export default async function BarelPdcaDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ step?: string }> }) {
  const session = await requirePageRole(["leader", "manager", "admin", "ppic"]);
  if (!supaReady()) notFound();
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const d = await getMasalah(id);
  if (!d || d.m.proses !== "barel") notFound();
  const line = (LINES as readonly string[]).includes(d.m.line ?? "") ? (d.m.line as Line) : null;
  const loss = line ? await lossLine(line, d.m.tanggal_mulai.slice(0, 7)) : [];
  const q = await searchParams;
  const step = STEPS.some((s) => s.key === q.step) ? (q.step as StepKey) : undefined;
  const hak = hakDari(session.role);
  return (
    <AppShell session={session} active="barel-pdca">
      <div className="w-full px-4 pb-10 pt-6 lg:px-6">
        <BarelHeader active="pdca" canInput={hak.edit} canPlan={hak.edit || session.role === "ppic"} title={`Masalah #${d.m.id}`} sub={<a href="/barel/pdca" className="font-medium text-brand-600 hover:underline">← Kembali ke daftar PDCA</a>} />
        <PdcaWorkspace proses="barel" masalah={d.m} tindakan={d.tindakan} catatan={d.catatan} mesin={[]} loss={loss} hak={hak} today={todayJakarta()} stepAwal={step} />
      </div>
    </AppShell>
  );
}
