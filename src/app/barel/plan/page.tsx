import AppShell from "@/components/AppShell";
import PlanSectionView from "@/components/plan/PlanSectionView";
import { BarelHeader } from "@/components/barel/ui";
import { geserBulan, namaBulan, Stepper } from "@/components/press/ui";
import { requirePageRole } from "@/lib/auth";
import { addDays, todayJakarta } from "@/lib/dates";
import { supaReady } from "@/lib/db/supa";
import { planSection } from "@/lib/planSection";
import { bolehEditPlan } from "@/lib/ppic";

export const metadata = { title: "Barrel: Monthly Production Plan" };
export const dynamic = "force-dynamic";

/** Plan section ini saja, dari Monthly Production Plan PPIC (hanya lihat). */
export default async function Page({ searchParams }: { searchParams: Promise<{ bulan?: string }> }) {
  const session = await requirePageRole(["leader", "manager", "admin", "ppic"]);
  const q = (await searchParams).bulan;
  const bulan = q && /^\d{4}-\d{2}$/.test(q) ? q : addDays(todayJakarta(), -1).slice(0, 7);
  const d = supaReady() ? await planSection("barel", bulan) : null;
  const step = <Stepper label={namaBulan(bulan)} prev={`/barel/plan?bulan=${geserBulan(bulan, -1)}`} next={`/barel/plan?bulan=${geserBulan(bulan, 1)}`} />;
  return (
    <AppShell session={session} active="barel-plan">
      <div className="w-full px-4 pb-6 pt-6 lg:px-6">
        <BarelHeader actions={step} active="plan" canInput={session.role === "leader" || session.role === "admin"} canPlan title="Monthly Production Plan · Barrel" sub="Plan bulanan dari Monthly Production Plan PPIC, dikonversi ke tsubo." />
        {d ? <PlanSectionView d={d} modul="barel" bulan={bulan} canPpic={bolehEditPlan(session.role)} /> : <div className="card p-6">Database produksi belum disambungkan.</div>}
      </div>
    </AppShell>
  );
}
