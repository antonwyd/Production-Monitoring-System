import { redirect } from "next/navigation";
import AppShell from "@/components/AppShell";
import PlanPressView from "@/components/press/PlanPressView";
import { geserBulan, namaBulan, Pill, PressHeader, Stepper } from "@/components/press/ui";
import { requirePageRole } from "@/lib/auth";
import { todayJakarta } from "@/lib/dates";
import { supaReady } from "@/lib/db/supa";
import { dataPlan } from "@/lib/press/data";
import { bolehEditPlan } from "@/lib/ppic";

export const metadata = { title: "Press: Plan PPIC · PPCIMS" };
export const dynamic = "force-dynamic";

/** Plan Press di section Press: hanya lihat. PPIC/admin diarahkan ke modul PPIC untuk mengedit. */
export default async function PressPlanPage({ searchParams }: { searchParams: Promise<{ bulan?: string }> }) {
  const session = await requirePageRole(["leader", "manager", "admin", "ppic"]);
  const q = (await searchParams).bulan;
  const bulan = q && /^\d{4}-\d{2}$/.test(q) ? q : todayJakarta().slice(0, 7);
  if (bolehEditPlan(session.role)) redirect(`/ppic/press?bulan=${bulan}`);
  const d = supaReady() ? await dataPlan(bulan) : null;
  const exec = d?.uploads.at(-1);
  return (
    <AppShell session={session} active="press-plan">
      <div className="w-full px-4 pb-6 pt-6 lg:px-6">
        <PressHeader actions={<Stepper label={namaBulan(bulan)} prev={`/press/plan?bulan=${geserBulan(bulan, -1)}`} next={`/press/plan?bulan=${geserBulan(bulan, 1)}`} />} active="plan" canInput={session.role === "leader"} title="Plan PPIC" sub="Plan produksi Press dari PPIC (hanya lihat). Plan diinput dan diubah oleh PPIC di modul PPIC.">
          {exec ? <Pill tone="brand">Berlaku: {exec.revisi === 0 ? "Plan Awal" : `Eksekusi revisi ${exec.revisi}`}</Pill> : <Pill tone="amber">Belum ada plan</Pill>}
        </PressHeader>
        <PlanPressView bulan={bulan} d={d} canEdit={false} />
      </div>
    </AppShell>
  );
}
