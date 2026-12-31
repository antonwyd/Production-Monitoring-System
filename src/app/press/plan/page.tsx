import AppShell from "@/components/AppShell";
import PlanSectionView from "@/components/plan/PlanSectionView";
import { PressHeader } from "@/components/press/ui";
import { geserBulan, namaBulan, Stepper } from "@/components/press/ui";
import { requirePageRole } from "@/lib/auth";
import { addDays, todayJakarta } from "@/lib/dates";
import { supaReady } from "@/lib/db/supa";
import { planSection } from "@/lib/planSection";
import { bolehEditPlan } from "@/lib/ppic";

export const metadata = { title: "Press: Monthly Production Plan" };
export const dynamic = "force-dynamic";

/** Plan section ini saja, dari Monthly Production Plan PPIC (hanya lihat). */
export default async function Page({ searchParams }: { searchParams: Promise<{ bulan?: string }> }) {
  const session = await requirePageRole(["leader", "manager", "admin", "ppic"]);
  const q = (await searchParams).bulan;
  const bulan = q && /^\d{4}-\d{2}$/.test(q) ? q : addDays(todayJakarta(), -1).slice(0, 7);
  const d = supaReady() ? await planSection("press", bulan) : null;
  const step = <Stepper label={namaBulan(bulan)} prev={`/press/plan?bulan=${geserBulan(bulan, -1)}`} next={`/press/plan?bulan=${geserBulan(bulan, 1)}`} />;
  return (
    <AppShell session={session} active="press-plan">
      <div className="w-full px-4 pb-6 pt-6 lg:px-6">
        <PressHeader actions={step} active="plan" canInput={session.role === "leader" || session.role === "admin"} title="Monthly Production Plan · Press" sub="Plan bulanan Press dari Monthly Production Plan PPIC. Target harian tiap MC = kapasitasnya." />
        {d ? <PlanSectionView d={d} modul="press" bulan={bulan} canPpic={bolehEditPlan(session.role)} /> : <div className="card p-6">Database produksi belum disambungkan.</div>}
      </div>
    </AppShell>
  );
}
